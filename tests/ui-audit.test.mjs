// Scripts du skill ui-audit : contrôles dans Chrome sur des pages de test et sur les maquettes de l'exemple, rendu du rapport.
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { ROOT, copyExample, readJson, run, tempDir } from './helpers.mjs';

const script = (name) => `skills/ui-audit/scripts/${name}.mjs`;
const fixture = (name) => join(ROOT, 'tests', 'fixtures', 'audit', name);
// Dans un conteneur ou sur un runner Linux, Chrome démarre sans bac à sable
const env = { ...process.env, CHROME_ARGS: process.env.CHROME_ARGS ?? '--no-sandbox' };
const noChrome = (output) => /No Chrome\/Chromium found/.test(output);

test('audit relève chaque défaut volontaire de la page de test, et --strict échoue', { timeout: 120_000 }, (t) => {
  const out = tempDir(t);
  const { code, output } = run(script('audit'), [fixture('defauts.html'), '--out', out, '--no-screenshots', '--strict'], { env });
  if (noChrome(output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
  assert.equal(code, 1, output);
  const { issues } = readJson(join(out, 'audit.json'));
  const found = (check, size) => issues.some((i) => i.check === check && (!size || i.size === size));
  const expected = [
    ['lang', 'desktop'], ['alt', 'desktop'], ['label', 'desktop'], ['placeholder', 'desktop'], ['name', 'desktop'],
    ['headings', 'desktop'], ['mouse-only', 'desktop'], ['focus-visible', 'desktop'], ['clipped', 'desktop'],
    ['viewport', 'mobile'], ['target-small', 'mobile'], ['tiny-text', 'mobile'],
  ];
  for (const [check, size] of expected) assert.ok(found(check, size), `${check} (${size}) non relevé\n${output}`);
  const pairs = issues.filter((i) => i.check === 'contrast' && i.size === 'desktop').map((i) => i.key);
  assert.deepEqual(pairs.sort(), ['#aaaaaa sur #ffffff', '#cecece sur #ffffff'], 'contraste en hexadécimal et en oklch');
  const checks = readFileSync(join(out, 'checks.md'), 'utf8');
  assert.match(checks, /## Bloquants \(\d+\)/);
  assert.match(checks, /contraste 2,32:1 au lieu de 4,5:1 \(WCAG 1\.4\.3\)/);
  assert.match(checks, /## Non vérifié automatiquement/);
});

test('audit ne relève rien sur une page propre, la parcourt au clavier et la capture', { timeout: 120_000 }, (t) => {
  const out = tempDir(t);
  const { code, output } = run(script('audit'), [fixture('propre.html'), '--out', out, '--strict'], { env });
  if (noChrome(output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
  assert.equal(code, 0, output);
  assert.match(output, /Blocking: 0 · To review: 0/);
  const { pages } = readJson(join(out, 'audit.json'));
  assert.deepEqual(pages[0].sizes.desktop.keyboard.order, ['input#email', 'button « Enregistrer »', "a « page d'aide »"]);
  for (const file of ['propre-desktop.png', 'propre-mobile.png']) assert.ok(existsSync(join(out, 'captures', file)), file);
});

test('un nouveau passage dit ce qui est corrigé depuis le précédent', { timeout: 120_000 }, (t) => {
  const dir = tempDir(t);
  const out = join(dir, 'audit');
  const page = join(dir, 'page.html');
  copyFileSync(fixture('defauts.html'), page);
  const first = run(script('audit'), [page, '--out', out, '--no-screenshots'], { env });
  if (noChrome(first.output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
  const before = readJson(join(out, 'audit.json')).issues.length;
  copyFileSync(fixture('propre.html'), page);
  const { code, output } = run(script('audit'), [page, '--out', out, '--no-screenshots'], { env });
  assert.equal(code, 0, output);
  assert.match(output, new RegExp(`\\(1 page\\(s\\) in both runs\\): ${before} fixed, 0 new\\.`));
  assert.match(readFileSync(join(out, 'checks.md'), 'utf8'), new RegExp(`- Corrigés \\(${before}\\) :`));
});

test("audit des maquettes de l'exemple : chaque état seul et à son format, aucun défaut bloquant", { timeout: 180_000 }, (t) => {
  const project = copyExample(t);
  const build = run('skills/ui-specs/scripts/build.mjs', [join(project, 'ui')]);
  assert.equal(build.code, 0, build.output);
  const out = join(project, 'audit');
  const { code, output } = run(script('audit'), [join(project, 'ui', 'site'), '--out', out, '--strict', '--no-baseline'], { env });
  if (noChrome(output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
  assert.equal(code, 0, output);
  // Les pages du site des specs sont des documents de travail : l'audit prend les maquettes de parcours.html
  assert.match(output, /Specs site: auditing its mockups/);
  assert.match(output, /Audited 2 page\(s\)/);
  assert.match(output, /Blocking: 0/);
  for (const name of ['demandes-e1', 'demandes-e2']) {
    for (const size of ['desktop', 'mobile']) assert.ok(existsSync(join(out, 'captures', `${name}-${size}.png`)), `${name}-${size}.png`);
  }
  const audit = JSON.parse(readFileSync(join(out, 'audit.json'), 'utf8'));
  assert.match(audit.pages[0].file, /demandes[\\/]parcours\.html$/);
  // La ligne qui ouvre le détail (data-goto) n'est pas atteinte au clavier : le constat AUD-01 de l'exemple
  assert.ok(audit.issues.some((i) => i.check === 'mouse-only' && i.page === 'demandes-e1' && /tr\.h-row/.test(i.text)), JSON.stringify(audit.issues));
  // Le format de chaque état : rien en tablette pour Orbe mobile, dont E1 a pourtant une maquette tablette, sans --sizes
  const mobile = copyExample(t, 'orbe-mobile');
  assert.equal(run('skills/ui-specs/scripts/build.mjs', [join(mobile, 'ui')]).code, 0);
  const phone = run(script('audit'), [join(mobile, 'ui', 'site'), '--out', join(mobile, 'audit'), '--platform', 'mobile', '--no-screenshots'], { env });
  assert.equal(phone.code, 0, phone.output);
  assert.match(phone.output, /Audited 3 page\(s\) in mobile/);
  assert.deepEqual(JSON.parse(readFileSync(join(mobile, 'audit', 'audit.json'), 'utf8')).pages.map((p) => p.name), ['demandes-e1', 'demandes-e2', 'demandes-e2-android']);
});

test('render met le rapport en page : badges, annexe des contrôles, captures copiées ou incluses', (t) => {
  const dir = tempDir(t);
  writeFileSync(join(dir, 'rapport.md'), readFileSync(join(ROOT, 'skills/ui-audit/templates/rapport.md'), 'utf8'));
  writeFileSync(join(dir, 'checks.md'), '# Contrôles automatiques\n\n## Bloquants (0)\n\nAucun.\n');
  mkdirSync(join(dir, 'captures'));
  // PNG de 1 × 1 pixel
  writeFileSync(join(dir, 'captures', 'paiement-desktop.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));

  const site = run(script('render'), [dir]);
  assert.equal(site.code, 0, site.output);
  assert.match(site.output, /1 screenshot\(s\) copied/);
  assert.doesNotMatch(site.output, /WARNING/);
  const html = readFileSync(join(dir, 'site', 'index.html'), 'utf8');
  assert.match(html, /<html lang="fr">/);
  assert.match(html, /<title>Audit · Nom du produit<\/title>/);
  assert.match(html, /<h1 id="audit-nom-du-produit">/);
  assert.match(html, /<strong class="sev sev-bloquant">Bloquant<\/strong>/);
  assert.match(html, /<table>/);
  assert.match(html, /<figure><img src="captures\/paiement-desktop\.png"/);
  assert.match(html, /<section id="controles" class="annexe">/);
  assert.match(html, /<h2 id="annexe-controles-automatiques">/);
  assert.ok(existsSync(join(dir, 'site', 'captures', 'paiement-desktop.png')));

  const single = run(script('render'), [dir, '--inline', '--out', join(dir, 'inline')]);
  assert.equal(single.code, 0, single.output);
  assert.match(readFileSync(join(dir, 'inline', 'index.html'), 'utf8'), /<img src="data:image\/png;base64,/);
  assert.ok(!existsSync(join(dir, 'inline', 'captures')));
});

test("cible du produit : une application mobile s'audite en mobile seul, document et clavier compris ; --sizes ajoute la tablette", { timeout: 120_000 }, (t) => {
  const out = tempDir(t);
  const mobile = run(script('audit'), [fixture('defauts.html'), '--out', out, '--no-screenshots', '--platform', 'mobile'], { env });
  if (noChrome(mobile.output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
  assert.equal(mobile.code, 0, mobile.output);
  assert.match(mobile.output, /Audited 1 page\(s\) in mobile →/);
  const report = readJson(join(out, 'audit.json'));
  assert.equal(report.platform, 'mobile');
  assert.deepEqual(report.sizes, ['mobile']);
  for (const check of ['lang', 'alt', 'label', 'viewport', 'target-small']) {
    assert.ok(report.issues.some((i) => i.check === check && i.size === 'mobile'), `${check} (mobile) non relevé\n${mobile.output}`);
  }
  assert.ok(report.pages[0].sizes.mobile.keyboard, 'parcours au clavier sur le seul format audité');
  assert.match(readFileSync(join(out, 'checks.md'), 'utf8'), /mobile \(390 × 844\), le .* \(cible : application mobile\)/);

  const shots = tempDir(t);
  const both = run(script('audit'), [fixture('propre.html'), '--out', shots, '--sizes', 'tablet,mobile', '--screens', '1'], { env });
  assert.equal(both.code, 0, both.output);
  assert.match(both.output, /in tablet and mobile/);
  for (const file of ['propre-tablet.png', 'propre-mobile.png']) assert.ok(existsSync(join(shots, 'captures', file)), file);
  assert.ok(!existsSync(join(shots, 'captures', 'propre-desktop.png')));

  assert.equal(run(script('audit'), [fixture('propre.html'), '--platform', 'tv'], { env }).code, 2);
  assert.equal(run(script('audit'), [fixture('propre.html'), '--sizes', 'watch'], { env }).code, 2);
});

test("conformité : chaque écran livré face à sa maquette, planche côte à côte et libellés absents", { timeout: 180_000 }, (t) => {
  const project = copyExample(t);
  assert.equal(run('skills/ui-specs/scripts/build.mjs', [join(project, 'ui')]).code, 0);
  const site = join(project, 'ui', 'site');
  const out = join(project, 'audit', 'conformite');
  const app = `${pathToFileURL(join(ROOT, 'tests', 'fixtures', 'audit'))}/`;
  const { code, output } = run(script('conform'), [site, '--app', app, 'e1=application.html', '--out', out], { env });
  if (noChrome(output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
  assert.equal(code, 0, output);
  // Orbe est un site : desktop et mobile, d'après sources/site.json
  assert.match(output, /Compared 2 screen\(s\) with their mockup/);
  const report = readJson(join(out, 'conformite.json'));
  const desktop = report.results.find((r) => r.size === 'desktop');
  assert.ok(existsSync(join(out, desktop.sheet)), desktop.sheet);
  assert.ok(desktop.changed > 0.02, `part qui diffère : ${desktop.changed}`);
  assert.ok(desktop.missing.includes('Nouvelle demande'), JSON.stringify(desktop.missing));
  assert.ok(desktop.missing.includes('Assignée'), JSON.stringify(desktop.missing));
  assert.ok(!desktop.missing.some((l) => /^(Demandes|Accueil|Clients|Statut)\b/.test(l)), `les nombres ne comptent pas : ${JSON.stringify(desktop.missing)}`);
  assert.deepEqual(desktop.extra, ['Exporter']);
  const md = readFileSync(join(out, 'conformite.md'), 'utf8');
  assert.match(md, /\| demandes · E1 \| desktop \| \d+ % \| \d+ \| \[captures\/demandes-e1-desktop\.png\]/);
  assert.match(md, /status\.mjs <projet>\/ui --set e2=gap/);

  // La maquette face à elle-même, par un fichier de correspondances : rien ne diffère
  const frame = `${pathToFileURL(join(site, 'demandes', 'parcours.html'))}?step=e2-mobile`;
  const map = join(project, 'audit', 'conformite.json');
  writeFileSync(map, JSON.stringify({ states: { 'demandes/e2': frame } }));
  const same = run(script('conform'), [site, '--map', map, '--sizes', 'mobile', '--out', out], { env });
  assert.equal(same.code, 0, same.output);
  const identical = readJson(join(out, 'conformite.json')).results;
  assert.deepEqual(identical.map((r) => [r.state, r.size, r.changed, r.missing.length, r.extra.length]), [['e2', 'mobile', 0, 0, 0]]);

  assert.equal(run(script('conform'), [site, '--app', app, 'e9=application.html'], { env }).code, 2, 'état inconnu');
  assert.equal(run(script('conform'), [site, 'e1=application.html'], { env }).code, 2, 'adresse relative sans --app');
});

test("conformité d'une application mobile : le format de sa cible, sans les variantes", { timeout: 120_000 }, (t) => {
  const project = copyExample(t, 'orbe-mobile');
  assert.equal(run('skills/ui-specs/scripts/build.mjs', [join(project, 'ui')]).code, 0);
  const site = join(project, 'ui', 'site');
  const frame = `${pathToFileURL(join(site, 'demandes', 'parcours.html'))}?step=e2-mobile`;
  const { code, output } = run(script('conform'), [site, `e2=${frame}`, '--out', join(project, 'conformite')], { env });
  if (noChrome(output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
  assert.equal(code, 0, output);
  assert.deepEqual(readJson(join(project, 'conformite', 'conformite.json')).results.map((r) => [r.state, r.size, r.changed]), [['e2', 'mobile', 0]]);
});

test("parcours à blanc : un clic à la fois, l'écran tel qu'un utilisateur le voit, et à part le cadre des specs atteint", { timeout: 180_000 }, (t) => {
  const project = copyExample(t);
  assert.equal(run('skills/ui-specs/scripts/build.mjs', [join(project, 'ui')]).code, 0);
  const flow = join(project, 'ui', 'site', 'demandes', 'parcours.html');
  const out = join(project, 'audit', 'parcours', 't1');
  const start = run(script('walk'), [flow, '--out', out], { env });
  if (noChrome(start.output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
  assert.equal(start.code, 0, start.output);
  assert.match(start.output, /\[\d+\] button « Nouvelle demande »/);
  assert.match(start.output, /\[\d+\] link « Accueil »/, 'un lien sans adresse reste un lien');
  assert.doesNotMatch(start.output, /e1-desktop|data-goto|\bE1\b/, "rien des specs dans ce que lit l'agent");
  const row = start.output.match(/\[(\d+)\] row « #4821 Remboursement non reçu après retour Camille Roux /)?.[1];
  assert.ok(row, start.output);

  // Un clic sur la ligne ouvre le détail ; le champ de réponse n'y est que dessiné : un clic dessus ne change rien
  const opened = run(script('walk'), [flow, '--out', out, '--click', row], { env });
  assert.equal(opened.code, 0, opened.output);
  assert.match(opened.output, /^Step 1 · after click \d+ · desktop 1440 × 900/);
  assert.match(opened.output, /button « Résoudre »/);
  assert.doesNotMatch(opened.output, /Nothing changed/);
  const drawn = run(script('walk'), [flow, '--out', out, '--click', row, '--at', '500,680'], { env });
  assert.equal(drawn.code, 0, drawn.output);
  assert.match(drawn.output, /Nothing changed on screen after this action/);
  const journal = readJson(join(out, 'walk.json'));
  assert.deepEqual(journal.steps.map((s) => [s.action, s.frame, s.changed]), [['start', 'e1-desktop', undefined], ['click', 'e2-desktop', true], ['at', 'e2-desktop', false]]);
  assert.ok(existsSync(join(out, 'step-2.png')));
  assert.equal(run(script('walk'), [flow, '--out', out, '--at', '2000,10'], { env }).code, 2, 'hors de la capture');

  // Une vraie page : un champ se remplit
  const page = pathToFileURL(fixture('propre.html')).href;
  const typed = run(script('walk'), [page, '--out', join(out, 'page'), '--type', '1', 'ines@exemple.fr'], { env });
  assert.equal(typed.code, 0, typed.output);
  assert.match(typed.output, /\[1\] field « Adresse e-mail » = « ines@exemple\.fr »/);

  // Un autre départ et un autre format
  const phone = run(script('walk'), [flow, '--from', 'e2', '--size', 'mobile', '--out', out], { env });
  assert.equal(phone.code, 0, phone.output);
  assert.equal(readJson(join(out, 'walk.json')).steps[0].frame, 'e2-mobile');

  assert.equal(run(script('walk'), [flow, '--out', out, '--click', '999'], { env }).code, 2, "pas d'élément 999");
  assert.equal(run(script('walk'), [flow, '--from', 'e9'], { env }).code, 2, 'état inconnu');
  assert.equal(run(script('walk'), [fixture('propre.html')], { env }).code, 2, "ni un parcours ni une adresse");
});

test('test utilisateur : results.mjs dépouille les notes (réussite par tâche, écrans, SUS) et refuse une note illisible', (t) => {
  const out = tempDir(t);
  const { code, output } = run(script('results'), [fixture('seance'), '--out', out]);
  assert.equal(code, 0, output);
  assert.doesNotMatch(output, /WARNING/, output);
  const r = readJson(join(out, 'resultats.json'));
  assert.deepEqual(r.participants, ['P1', 'P2', 'P3', 'P4', 'P5']);
  // Une ligne sans résultat ajoute une observation sans recompter la tâche ; le temps médian ne compte que les réussites
  assert.deepEqual(r.tasks.map((x) => [x.id, x.tested, x.success, x.partial, x.failure, x.medianTime, x.medianEase]), [['T1', 5, 3, 1, 1, 55, 5], ['T2', 3, 2, 0, 1, 35, 6]]);
  assert.deepEqual(r.screens.map((s) => [s.screen, s.participants, s.tasks]), [['e2', ['P1', 'P2', 'P4'], ['T1', 'T2']], ['e1', ['P2', 'P3'], ['T1']]]);
  assert.deepEqual(r.sus, { scores: { P1: 75, P2: 100, P3: 50 }, mean: 75, median: 75 });
  const md = readFileSync(join(out, 'resultats.md'), 'utf8');
  assert.match(md, /\| T1 \| 3\/5 \| 1\/5 \| 1\/5 \| 55 s \| 5 \|/);
  assert.match(md, /\| E2 \| 3\/5 \(P1, P2, P4\) \| T1, T2 \|/);
  assert.match(md, /- P4 · T1 · E2 : Ne trouve pas le champ de réponse sous le fil « Où est-ce que je réponds \? »/, 'une cellule sur deux lignes tient sur une');
  assert.match(md, /Moyenne 75, médiane 75 sur 100/);
  assert.doesNotMatch(md, /\d %/, 'des tendances, pas des pourcentages');
  // Le modèle de notes a les colonnes que le script lit
  assert.equal(readFileSync(join(ROOT, 'skills', 'ui-audit', 'templates', 'observations.csv'), 'utf8').trim(), 'participant,tache,resultat,temps,facilite,ecran,observation,citation');

  // Un nom au lieu d'un pseudonyme est signalé ; un résultat illisible arrête, avec sa ligne
  const session = tempDir(t);
  const notes = readFileSync(join(fixture('seance'), 'observations.csv'), 'utf8');
  writeFileSync(join(session, 'observations.csv'), notes.replace('P5;T1', 'Camille;T1'));
  const named = run(script('results'), [session]);
  assert.equal(named.code, 0, named.output);
  assert.match(named.output, /WARNING: .*observations\.csv:\d+: participant "Camille" is not a pseudonym/);
  writeFileSync(join(session, 'observations.csv'), notes.replace('P3;T1;Partielle', 'P3;T1;Bof'));
  const bad = run(script('results'), [session]);
  assert.equal(bad.code, 2, bad.output);
  assert.match(bad.output, /observations\.csv:4: resultat "Bof" not understood/);
  assert.equal(run(script('results'), [tempDir(t)]).code, 2, 'sans observations.csv');
});
