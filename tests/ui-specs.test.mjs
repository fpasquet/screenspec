// Scripts du skill ui-specs sur une copie de l'exemple : build et vues de revue, regroupement, publication, assemblage.
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { EXAMPLE, copyExample, git, readJson, run, schema, tempDir, validate } from './helpers.mjs';
import { diffFrame } from '../skills/ui-specs/scripts/frame-diff.mjs';
import { contrastWarnings, designReference, dtcgColor, dtcgDimension, parseThemes, templateComponents, themeCss } from '../skills/ui-specs/scripts/design-reference.mjs';
import { claudeDesignSystem } from '../skills/ui-specs/scripts/claude-design-system.mjs';

const script = (name) => `skills/ui-specs/scripts/${name}.mjs`;

/** Copie de l'exemple, specs construites. */
function builtExample(t, ...args) {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const result = run(script('build'), [ui, ...args]);
  assert.equal(result.code, 0, result.output);
  return { project, ui, site: join(ui, 'site'), output: result.output };
}

test("build construit l'accueil, l'index de la fonctionnalité et une page par écran, sans avertissement", (t) => {
  const { site, output } = builtExample(t);
  for (const page of ['index.html', 'propositions.html', 'demandes/index.html', 'demandes/e1.html', 'demandes/e2.html']) {
    assert.ok(existsSync(join(site, page)), `${page} absent\n${output}`);
  }
  assert.doesNotMatch(output, /WARNING|BUDGET|no project brief/, output);
  const e1 = readFileSync(join(site, 'demandes', 'e1.html'), 'utf8');
  assert.match(e1, /<meta name="specs-ui-template" content="[0-9.]+">/);
  assert.match(e1, /--color-primary/, 'les tokens du produit sont injectés');
});

test('brief.mdx : contexte, objectifs, périmètre et contraintes, sur l\'accueil ; ses changements nommés dans la vue des changements ; son absence signalée', async (t) => {
  const { parseMdx, stringifyMdx, MdxError } = await import('../skills/ui-specs/scripts/mdx.mjs');
  const text = readFileSync(join(EXAMPLE, 'ui', 'sources', 'brief.mdx'), 'utf8');
  const doc = parseMdx(text, 'brief.mdx');
  assert.equal(doc.kind, 'brief');
  assert.deepEqual(doc.parts.map((p) => p.title), ['Contexte', 'Objectifs', 'Périmètre', 'Contraintes']);
  assert.equal(stringifyMdx(doc), text, 'le MDX relu redonne la source');
  const errors = [
    [text.replace('## Objectifs', '## Buts'), /brief\.mdx:\d+: unknown heading "## Buts" \(expected, in this order: "## Contexte", "## Objectifs"/],
    [text.replace(/## Objectifs[\s\S]*?(?=## Périmètre)/, ''), /missing "## Objectifs"/],
    [text.replace('## Contraintes', '## Objectifs'), /"## Objectifs" given twice/],
    [text.replace('## Contexte\n', '## Périmètre\n'), /"## Périmètre" given twice|comes before/],
    [text.replace('## Contraintes\n\n', '## Contraintes\n\n- Un point.\n\nUn paragraphe.\n\n'), /the paragraphs of "## Contraintes" go before its list/],
    [readFileSync('skills/ui-specs/templates/brief.mdx', 'utf8'), /brief\.mdx:7: placeholder "\{\{…\}\}" left from the template/],
  ];
  for (const [source, message] of errors) assert.throws(() => parseMdx(source, 'brief.mdx'), (e) => e instanceof MdxError && message.test(e.message), String(message));

  // Sur l'accueil, entre la présentation et les changements à venir
  const { project, ui } = builtExample(t);
  const home = readFileSync(join(ui, 'site', 'index.html'), 'utf8');
  assert.match(home, /<section id="brief"[\s\S]*?<h2[^>]*>Brief<\/h2>[\s\S]*?boîte mail partagée[\s\S]*?data-part="Objectifs"[\s\S]*?data-part="Périmètre"[\s\S]*?<b class="text-doc-fg">Exclus<\/b>[\s\S]*?data-part="Contraintes"[\s\S]*?<\/section>\s*<section id="a-venir"/);

  // Vue des changements : les parties modifiées, nommées
  git(project, 'init', '-q', '-b', 'main');
  git(project, 'add', '-A');
  git(project, 'commit', '-qm', 'init');
  git(project, 'checkout', '-qb', 'feat');
  const briefFile = join(ui, 'sources', 'brief.mdx');
  writeFileSync(briefFile, text.replace('les statistiques de l\'équipe.', 'les statistiques de l\'équipe, les modèles de réponse.'));
  assert.equal(run(script('build'), [ui, '--changes', 'main']).code, 0);
  assert.match(readFileSync(join(ui, 'site', '_changes', 'summary.md'), 'utf8'), /\n- Brief modifié \(accueil\) : Périmètre\.\n/);
  // Un lien vers un écran, comme ailleurs dans les specs (#e2), mène à sa page
  writeFileSync(briefFile, text.replace("le détail d'une demande,", "le détail d'une demande ([E2](#e2)),"));
  const linked = run(script('build'), [ui]);
  assert.equal(linked.code, 0, linked.output);
  assert.doesNotMatch(linked.output, /unresolved|WARNING/i);
  assert.match(readFileSync(join(ui, 'site', 'index.html'), 'utf8'), /<section id="brief"[\s\S]*?<a href="demandes\/e2\.html#e2"[^>]*>E2<\/a>/);
  rmSync(briefFile);
  const without = run(script('build'), [ui, '--changes', 'main']);
  assert.equal(without.code, 0, without.output);
  assert.match(without.output, /NOTE: no project brief: write sources\/brief\.mdx from templates\/brief\.mdx/, 'un projet sans brief est signalé');
  assert.match(readFileSync(join(ui, 'site', '_changes', 'summary.md'), 'utf8'), /\n- Brief retiré\.\n/);
  assert.doesNotMatch(readFileSync(join(ui, 'site', 'index.html'), 'utf8'), /id="brief"/, 'sans brief, pas de section');
});

test("l'accueil résume les changements à venir : écrans non livrés avec leur note, états à développer, tickets, dernière itération", (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const dir = join(ui, 'sources', 'demandes');
  // E1 livré qui évolue : un état E1b ajouté, à développer ; E2 en écart ; le ticket de E1
  cpSync(join(dir, 'e1'), join(dir, 'e1b'), { recursive: true });
  for (const f of readdirSync(join(dir, 'e1b'))) writeFileSync(join(dir, 'e1b', f), readFileSync(join(dir, 'e1b', f), 'utf8').replaceAll('data-frame="e1-', 'data-frame="e1b-'));
  writeFileSync(join(dir, '025-e1b.mdx'), readFileSync(join(dir, '020-e1.mdx'), 'utf8').replace('id: e1\n', 'id: e1b\n').replace('title: Liste des demandes\n', 'title: "Liste des demandes : filtre par agent"\n').replace('badge: Nouveau', 'badge: Modifié').replaceAll('e1/', 'e1b/'));
  const featureFile = join(dir, 'feature.json');
  const feature = readJson(featureFile);
  feature.status = { e1: { status: 'change', note: 'E1b : filtre par agent.' }, e1b: 'todo', e2: feature.status.e2 };
  feature.tickets = [{ ref: 'ORB-12', url: 'https://tickets.example/ORB-12', screens: ['e1'] }];
  writeFileSync(featureFile, JSON.stringify(feature));
  assert.deepEqual(validate(schema('feature'), readJson(featureFile)), []);
  const build = run(script('build'), [ui]);
  assert.equal(build.code, 0, build.output);
  const home = readFileSync(join(ui, 'site', 'index.html'), 'utf8');
  const section = home.match(/<section id="a-venir"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(section, /<h2[^>]*>Changements à venir<\/h2>/);
  assert.match(section, /data-status="change"[^>]*>À faire évoluer<\/span> <a href="demandes\/e1\.html"[^>]*><span[^>]*>E1<\/span> Liste des demandes<\/a> <a href="https:\/\/tickets\.example\/ORB-12"[^>]*>ORB-12<\/a>/);
  assert.match(section, /data-status="todo"[^>]*>À développer<\/span> <a href="demandes\/e1\.html#e1b"/, "l'état ajouté, sous son écran");
  assert.match(section, /data-status="gap"[^>]*>Écart<\/span> <a href="demandes\/e2\.html"[^>]*>[\s\S]*?L'historique n'affiche pas encore les notes internes\./);
  assert.match(section, /Dernière itération des specs[\s\S]*?Itération 1[\s\S]*?<a href="demandes\/e1\.html#e1"/, 'la dernière entrée du journal, liens réécrits depuis l\'accueil');

  // Tout est livré : rien à venir, pas de section
  writeFileSync(featureFile, JSON.stringify({ ...feature, status: { e1: 'done', e2: 'done' } }));
  assert.equal(run(script('build'), [ui]).code, 0);
  assert.doesNotMatch(readFileSync(join(ui, 'site', 'index.html'), 'utf8'), /id="a-venir"/);
});

test("sans statut d'implémentation, les changements à venir sont les états marqués Nouveau ou Modifié", (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const siteFile = join(ui, 'sources', 'site.json');
  writeFileSync(siteFile, JSON.stringify({ ...readJson(siteFile), implementation: false }));
  const build = run(script('build'), [ui]);
  assert.equal(build.code, 0, build.output);
  const home = readFileSync(join(ui, 'site', 'index.html'), 'utf8');
  assert.match(home, /data-mark="new"[^>]*>Nouveau<\/span> Nouvelle fonctionnalité, 2 écrans\s:\s<a href="demandes\/e1\.html"/);
  // Un état existant retouché : l'écran apparaît comme modifié, avec ses seuls états marqués
  const e2 = join(ui, 'sources', 'demandes', '030-e2.mdx');
  writeFileSync(e2, readFileSync(e2, 'utf8').replace('badge: Nouveau', 'badge: Modifié'));
  const e1 = join(ui, 'sources', 'demandes', '020-e1.mdx');
  writeFileSync(e1, readFileSync(e1, 'utf8').replace('badge: Nouveau', 'badge: Existant'));
  assert.equal(run(script('build'), [ui]).code, 0);
  const section = readFileSync(join(ui, 'site', 'index.html'), 'utf8').match(/<section id="a-venir"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(section, /data-mark="changed"[^>]*>Modifié<\/span> <a href="demandes\/e2\.html"/);
  assert.doesNotMatch(section, /demandes\/e1\.html"/, "un écran existant n'est pas à venir");
});

test('budgets : le build signale un état, un écran ou une fonctionnalité trop longs, réglables dans site.json', (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const siteFile = join(ui, 'sources', 'site.json');
  const site = readJson(siteFile);
  const budgets = { annotations: 3, annotationWords: 30, noteWords: 25, states: null, screenWords: 160, screens: 1, rules: 2, openPoints: 1 };
  writeFileSync(siteFile, JSON.stringify({ ...site, budgets }));
  assert.deepEqual(validate(schema('site'), readJson(siteFile)), []);
  const { code, output } = run(script('build'), [ui]);
  assert.equal(code, 0, output);
  for (const line of [
    /^BUDGET: demandes\/e1: 4 annotations \(budget 3\): split the state \(E1a, E1b\)/m,
    /^BUDGET: demandes\/e1 annotation 2: 33 words \(budget 30\): one behaviour per annotation/m,
    /^BUDGET: demandes\/e1: note of 29 words \(budget 25\)/m,
    /^BUDGET: demandes\/e1: 1\d\d words, about 1 min to read \(budget 160\)/m,
    /^BUDGET: demandes: 2 screens \(budget 1\): split the feature \(regroup\.mjs\)/m,
    /^BUDGET: demandes\/regles: 3 rules \(budget 2\)/m,
    /^BUDGET: demandes\/ouverts: 2 open points \(budget 1\)/m,
  ])
    assert.match(output, line);
  assert.doesNotMatch(output, /states|WARNING/, 'budget retiré (null), réglages valides');

  // Une PR ne rappelle que les dépassements de ce qu'elle touche : E2 et la fonctionnalité, pas E1
  git(project, 'init', '-q', '-b', 'main');
  git(project, 'add', '-A');
  git(project, 'commit', '-qm', 'init');
  git(project, 'checkout', '-qb', 'feat');
  const mdx = join(ui, 'sources', 'demandes', '030-e2.mdx');
  writeFileSync(mdx, readFileSync(mdx, 'utf8').replace('faut-il une confirmation ?', 'une confirmation est demandée.'));
  assert.equal(run(script('build'), [ui, '--changes', 'main']).code, 0);
  const summary = readFileSync(join(ui, 'site', '_changes', 'summary.md'), 'utf8');
  assert.match(summary, /\nBudgets dépassés, plus longs à relire et à valider : E2 · 4 annotations \(budget 3\) ; .*2 écrans \(budget 1\) ; 3 règles \(budget 2\) ; 2 points ouverts \(budget 1\)\.\n/);
  assert.doesNotMatch(summary, /E1 · /);
  assert.match(readFileSync(join(ui, 'site', '_changes', 'index.html'), 'utf8'), /Budgets dépassés<\/b>, plus longs à relire et à valider\s: E2 · 4 annotations/);

  // false les retire tous ; une clé inconnue ou une valeur invalide est signalée
  writeFileSync(siteFile, JSON.stringify({ ...site, budgets: false }));
  assert.doesNotMatch(run(script('build'), [ui]).output, /BUDGET/);
  writeFileSync(siteFile, JSON.stringify({ ...site, budgets: { screens: 0, pages: 3 } }));
  assert.match(run(script('build'), [ui]).output, /WARNING: unknown or invalid budgets in sources\/site\.json → budgets \(.*\): screens: 0, pages: 3/);
});

test('un second build ne change aucune page', (t) => {
  const { ui } = builtExample(t);
  const { code, output } = run(script('build'), [ui]);
  assert.equal(code, 0, output);
  assert.match(output, /No page changed\./);
});

test('--status ne garde que les écrans à développer ou en écart', (t) => {
  const { site, output } = builtExample(t, '--status');
  assert.ok(existsSync(join(site, '_status', 'index.html')), output);
  const pages = readdirSync(join(site, '_status', 'demandes'));
  assert.deepEqual(pages.filter((p) => /^e\d/.test(p)), ['e2.html'], 'E1 est livré, E2 a un écart');
});

test("--changes refuse une référence aux sources HTML (d'avant la 4.0.0), et renvoie à ui-specs 4.x", async (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  // Sur main, un projet d'avant la 4.0.0 : sources en HTML. La branche les passe en MDX
  const mdxSources = join(project, 'mdx-sources');
  cpSync(join(ui, 'sources', 'demandes'), mdxSources, { recursive: true });
  await backToHtml(join(ui, 'sources', 'demandes'));
  git(project, 'init', '-q', '-b', 'main');
  git(project, 'add', '-A');
  git(project, 'commit', '-qm', 'init');
  git(project, 'checkout', '-qb', 'feat');
  rmSync(join(ui, 'sources', 'demandes'), { recursive: true });
  cpSync(mdxSources, join(ui, 'sources', 'demandes'), { recursive: true });
  const { code, output } = run(script('build'), [ui, '--changes', 'main']);
  assert.equal(code, 1, output);
  assert.match(output, /demandes\/020-e1\.html/);
  assert.match(output, /ui-specs 4\.x/);
});

test('--changes montre une maquette modifiée avant et après, côte à côte, les zones changées encadrées', (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  git(project, 'init', '-q', '-b', 'main');
  git(project, 'add', '-A');
  git(project, 'commit', '-qm', 'init');
  const frame = join(ui, 'sources', 'demandes', 'e2', 'desktop.html');
  const contact = '<p class="text-xs text-muted">camille.roux@exemple.fr · 6 commandes</p>';
  writeFileSync(frame, readFileSync(frame, 'utf8')
    .replace('Remboursement non reçu après retour', 'Remboursement toujours non reçu')
    .replace(contact, `${contact}\n        <p class="mt-2 text-xs text-warning">Cliente fidèle</p>`));
  const { code, output } = run(script('build'), [ui, '--changes', 'main']);
  assert.equal(code, 0, output);
  const page = readFileSync(join(ui, 'site', '_changes', 'demandes', 'e2.html'), 'utf8');
  assert.equal([...page.matchAll(/data-frame-diff="([^"]+)"/g)].map((m) => m[1]).join(), 'e2-desktop', 'seule la maquette desktop a changé');
  const marked = [...page.matchAll(/<(\w+) data-diff="(before|after)"[^>]*>([^<]*)/g)].map((m) => `${m[2]} ${m[1]} ${m[3]}`);
  assert.deepEqual(marked, ['before h3 Remboursement non reçu après retour', 'after h3 Remboursement toujours non reçu', 'after p Cliente fidèle']);
  assert.match(page, /Avant · 1 zone<\/figcaption>/);
  assert.match(page, /Après · 2 zones<\/figcaption>/);
  assert.equal(page.match(/data-frame="e2-desktop"/g).length, 1, 'les copies ne reprennent pas data-frame');
});

test('frame-diff : encadre l\'élément touché, le plus extérieur, sans déborder sur un voisin semblable', () => {
  const marks = (html) => [...html.matchAll(/<(\w+) data-diff="\w+"[^>]*>([^<]*)/g)].map((m) => `${m[1]} ${m[2]}`);
  const list = '<ul class="p-2"><li class="r">A</li><li class="r">B</li></ul>';
  // Élément ajouté entre deux éléments semblables : le nouveau, pas son voisin
  assert.deepEqual(marks(diffFrame(list, list.replace('<li class="r">B', '<li class="r">A</li><li class="r">B')).after), ['li A']);
  assert.deepEqual(marks(diffFrame(list, '<ul class="p-2"><li class="r">B</li></ul>').before), ['li A']);
  // Classe changée : l'élément lui-même, des deux côtés
  const cls = diffFrame(list, list.replace('p-2', 'p-4'));
  assert.deepEqual([cls.removed, cls.added], [1, 1]);
  assert.match(cls.after, /^<ul data-diff="after" class="p-4">/);
  // Nouvel élément autour d'un autre : seul le plus extérieur est encadré
  assert.deepEqual(marks(diffFrame('<div><p>x</p></div>', '<div><section><p>x</p></section></div>').after), ['section ']);
  // Espaces et commentaires : aucun changement
  const same = diffFrame(list, `<!-- note -->\n${list.replace('><', '>\n  <')}`);
  assert.deepEqual([same.removed, same.added], [0, 0]);
});

test('build refuse une source HTML d\'état, d\'en-tête ou de section d\'index, et renvoie à ui-specs 4.x ; une section libre reste en HTML', async (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const dir = join(ui, 'sources', 'demandes');
  writeFileSync(join(dir, '060-ecarts.html'), '<section id="ecarts" class="mt-16"><h2>Écarts</h2><p>Texte libre.</p></section>\n');
  const free = run(script('build'), [ui]);
  assert.equal(free.code, 0, free.output);
  await backToHtml(dir);
  const { code, output } = run(script('build'), [ui]);
  assert.equal(code, 1, output);
  assert.match(output, /HTML sources no longer read since ui-specs 4\.0\.0 .*: demandes\/000-header\.html, demandes\/010-regles\.html, demandes\/020-e1\.html, demandes\/030-e2\.html, demandes\/040-ouverts\.html, demandes\/050-journal\.html\./);
  assert.match(output, /Convert the project with ui-specs 4\.x, pages unchanged \(to-mdx\.mjs, https:\/\/github\.com\/fpasquet\/specfirst\/tree\/9ce88a5\/skills\/ui-specs\)/);
  const regroup = run(script('regroup'), [ui, '--plan']);
  assert.equal(regroup.code, 1, regroup.output);
  assert.match(regroup.output, /HTML sources no longer read since ui-specs 4\.0\.0: demandes\/000-header\.html/);
});

test("build et regroup refusent un projet d'avant la 3.0.0 (lots), et renvoient à ui-specs 4.x", (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const sitePath = join(ui, 'sources', 'site.json');
  const { features, ...site } = readJson(sitePath);
  writeFileSync(sitePath, JSON.stringify({ ...site, lots: features }, null, 2));
  for (const [name, args] of [['build', [ui]], ['regroup', [ui, '--plan']]]) {
    const result = run(script(name), args);
    assert.equal(result.code, 1, result.output);
    assert.match(result.output, /sources\/site\.json: "lots" \(before ui-specs 3\.0\.0\) is no longer read\. Move the project to features with ui-specs 4\.x/);
  }
});

test('source MDX : texte et maquettes à part, rendus comme une source HTML', (t) => {
  const { site } = builtExample(t);
  const e2 = readFileSync(join(site, 'demandes', 'e2.html'), 'utf8');
  assert.match(e2, /<section data-source="demandes\/030-e2\.mdx" id="e2" class="mt-16 /);
  const e1 = readFileSync(join(site, 'demandes', 'e1.html'), 'utf8');
  assert.match(e1, /<section data-source="demandes\/020-e1\.mdx" id="e1" class="mt-10 /, 'premier état de la fonctionnalité moins espacé, comme dans le gabarit');
  assert.match(e2, /Desktop · 1280 × 820<\/p>/, 'la taille vient de la maquette');
  assert.match(e2, /data-frame="e2-desktop"[\s\S]*data-frame="e2-mobile"/);
  assert.match(e2, /<b class="text-doc-fg">Réponse au client<\/b>/, 'Markdown en ligne rendu avec les classes du document');
  assert.match(e2, /<span><b class="font-semibold text-doc-fg">Depuis<\/b> <a href="e1\.html#e1" class="font-semibold text-doc-accent hover:underline">E1<\/a> au clic sur une ligne<\/span>/, "liens réécrits vers la page de l'écran");
});

test('parcours.html : les maquettes de la fonctionnalité au clic (data-goto), liées depuis l\'en-tête et chaque état ; une cible inconnue est signalée', (t) => {
  const { ui, site } = builtExample(t);
  const flow = readFileSync(join(site, 'demandes', 'parcours.html'), 'utf8');
  const steps = [...flow.matchAll(/data-step="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(steps, ['e1-desktop', 'e1-mobile', 'e2-desktop', 'e2-mobile']);
  assert.match(flow, /data-step="e2-mobile" data-state="e2" data-screen="e2" data-size="mobile" data-label="Mobile" data-title="E2 · Détail d'une demande" data-spec="e2.html#e2" data-w="390" data-h="844"/);
  // Les cadres n'y sont pas des data-frame : capture.mjs ne les contrôle qu'une fois, dans leur page d'écran
  assert.doesNotMatch(flow, /<div\b[^>]*\bdata-frame=/);
  assert.match(flow, /data-flow-frame="e1-desktop"/);
  assert.match(flow, /<tr data-goto="e2"/);
  assert.match(flow, /<template id="tpl-shell-desktop">/, 'les coquilles des maquettes sont dans la page');
  const index = readFileSync(join(site, 'demandes', 'index.html'), 'utf8');
  assert.match(index, /<a href="parcours\.html#e1" class="ml-2 [^"]*">▶ Parcourir<\/a><\/div>/, 'au bout du parcours de l\'en-tête');
  assert.match(index, /<a href="parcours\.html"[^>]*>▶ Parcours<\/a>/, 'dans la navigation');
  const e2 = readFileSync(join(site, 'demandes', 'e2.html'), 'utf8');
  assert.match(e2, /<a href="parcours\.html#e2-desktop" [^>]*>▶ Parcourir<\/a><\/h2>/);
  // Une cible sans maquette : signalée, avec le fichier
  const mockup = join(ui, 'sources', 'demandes', 'e1', 'desktop.html');
  writeFileSync(mockup, readFileSync(mockup, 'utf8').replace('data-goto="e2"', 'data-goto="e9"'));
  const { code, output } = run(script('build'), [ui]);
  assert.equal(code, 0, output);
  assert.match(output, /WARNING: data-goto with no mocked-up screen or state, the clickable flow stops there \(1\): e9 \(demandes\/e1\/desktop\.html\)/);
  assert.doesNotMatch(output, /no click reaches/, 'E2 reste atteinte depuis la maquette mobile de E1');
  // Plus aucun clic ne mène à E2 : le parcours ne la montre jamais
  const phone = join(ui, 'sources', 'demandes', 'e1', 'mobile.html');
  writeFileSync(phone, readFileSync(phone, 'utf8').replaceAll('data-goto="e2"', 'data-goto="e1"'));
  const unreachable = run(script('build'), [ui]);
  assert.equal(unreachable.code, 0, unreachable.output);
  assert.match(unreachable.output, /WARNING: screens no click reaches from the first screen of their feature, the clickable flow never shows them \(1\): demandes\/e2\. Add a data-goto/);
});

test('parcours.html : une application mobile commence sur le téléphone', (t) => {
  const project = copyExample(t, 'orbe-mobile');
  const ui = join(project, 'ui');
  const result = run(script('build'), [ui]);
  assert.equal(result.code, 0, result.output);
  assert.doesNotMatch(result.output, /WARNING/, result.output);
  const site = join(ui, 'site', 'demandes');
  assert.match(readFileSync(join(site, 'parcours.html'), 'utf8'), /<div data-flow data-size="mobile"/);
  assert.match(readFileSync(join(site, 'e1.html'), 'utf8'), /href="parcours\.html#e1-mobile"/, 'le lien d\'un état vise son cadre mobile, pas la tablette');
});

test('build signale le statut d\'un écran ou d\'un état qui n\'existe plus', (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const file = join(ui, 'sources', 'demandes', 'feature.json');
  const feature = readJson(file);
  feature.status = { ...feature.status, e2b: 'todo', e9: 'done' };
  writeFileSync(file, JSON.stringify(feature, null, 2));
  const { code, output } = run(script('build'), [ui]);
  assert.equal(code, 0, output);
  assert.match(output, /WARNING: implementation status of a screen or state that does not exist \(renamed or removed\?\): demandes\/e2b, demandes\/e9\./);
});

test('source MDX : un écart au format arrête le build, avec le fichier et la ligne', (t) => {
  const cases = [
    [(mdx) => mdx.replace('<Frame src="e2/mobile.html" />', '<Capture src="e2/mobile.png" />'), /030-e2\.mdx:\d+: unknown component/],
    [(mdx) => mdx.replace('badge: Nouveau', 'badge: Nouveau\nowner: support'), /030-e2\.mdx:5: unknown key "owner"/],
    [(mdx) => mdx.replace('badge: Nouveau', 'badge: Nouveau\nstatus: done'), /030-e2\.mdx:5: no "status" in the frontmatter: the implementation status of a state goes in feature\.json → status/],
    [(mdx) => mdx.replace('4. Historique', '5. Historique'), /annotation 5 out of order/],
    [(mdx) => mdx.replace(/\n4\. Historique.*\n/, '\n'), /marker\(s\) 4 in the mockups without an annotation/],
    [(mdx) => mdx.replace('la demande (statut', 'la demande <b>(statut'), /no HTML tag nor braces/],
    [(mdx) => mdx.replace('<Frame src="e2/desktop.html" />\n\n<Frame src="e2/mobile.html" />', '<Frame src="e2/mobile.html" />\n\n<Frame src="e2/desktop.html" />'), /desktop mockups go before mobile ones/],
    [(mdx) => mdx.replace('<Frame src="e2/desktop.html" />', '<Frame src="e2/desktop.html" label="**Jira**" />'), /label="\*\*Jira\*\*": plain text/],
    [(mdx) => mdx.replace('<Frame src="e2/desktop.html" />', '<Frame src="e2/desktop.html" />\n\n<Frame src="e2/desktop.html" label="Encore" />'), /two desktop mockups/],
  ];
  for (const [edit, expected] of cases) {
    const project = copyExample(t);
    const file = join(project, 'ui', 'sources', 'demandes', '030-e2.mdx');
    writeFileSync(file, edit(readFileSync(file, 'utf8')));
    const { code, output } = run(script('build'), [join(project, 'ui')]);
    assert.equal(code, 1, output);
    assert.match(output, expected);
  }
  const project = copyExample(t);
  const frame = join(project, 'ui', 'sources', 'demandes', 'e2', 'mobile.html');
  writeFileSync(frame, readFileSync(frame, 'utf8').replace('data-frame="e2-mobile"', 'data-frame="e3-mobile"'));
  assert.match(run(script('build'), [join(project, 'ui')]).output, /data-frame="e3-mobile" on the root element, expected "e2-mobile"/);
});

test('source MDX : variantes (cadres Jira, disposition E2-A) construites, un pas chacune dans le parcours', async (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const dir = join(ui, 'sources', 'demandes');
  const desktop = readFileSync(join(dir, 'e2', 'desktop.html'), 'utf8');
  writeFileSync(join(dir, 'e2', 'jira-desktop.html'), desktop.replace('data-frame="e2-desktop"', 'data-frame="e2-jira-desktop"'));
  const e2 = join(dir, '030-e2.mdx');
  writeFileSync(e2, readFileSync(e2, 'utf8').replace('<Frame src="e2/desktop.html" />', '<Frame src="e2/desktop.html" label="Messagerie" />\n\n<Frame src="e2/jira-desktop.html" label="Jira" />'));
  mkdirSync(join(dir, 'e2-a'));
  writeFileSync(join(dir, 'e2-a', 'desktop.html'), '<div data-frame="e2-a-desktop" class="h-[820px] w-[1280px] bg-surface p-6">Variante A</div>\n');
  writeFileSync(join(dir, '035-e2-a.mdx'), '---\nid: e2-a\ntitle: Détail, conversation pleine largeur\n---\n\nÀ choisir si les échanges sont longs.\n\n<Frame src="e2-a/desktop.html" />\n');
  const build = run(script('build'), [ui]);
  assert.equal(build.code, 0, build.output);
  const page = readFileSync(join(ui, 'site', 'demandes', 'e2.html'), 'utf8');
  assert.match(page, /Desktop · Messagerie · 1280 × 820<\/p>[\s\S]*Desktop · Jira · 1280 × 820<\/p>\n\s*<div class="w-fit[^"]*">\n\s*<div data-frame="e2-jira-desktop"/);
  assert.match(page, /text-doc-accent">E2-A<\/span>Détail, conversation pleine largeur/, 'variante de disposition en capitales');

  const flow = readFileSync(join(ui, 'site', 'demandes', 'parcours.html'), 'utf8');
  const steps = [...flow.matchAll(/<div data-step="(e2[^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(steps, ['e2-desktop', 'e2-jira-desktop', 'e2-mobile', 'e2-a-desktop']);
  assert.match(flow, /<div data-step="e2-jira-desktop" data-state="e2" data-screen="e2" data-size="desktop" data-variant="jira" data-label="Desktop · Jira"/);
});

test('source MDX : un cadre tablette se place entre desktop et mobile ; un ordre inversé arrête le build', async (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const dir = join(ui, 'sources', 'demandes');
  const desktop = readFileSync(join(dir, 'e2', 'desktop.html'), 'utf8');
  writeFileSync(join(dir, 'e2', 'tablet.html'), desktop.replace('data-frame="e2-desktop"', 'data-frame="e2-tablet"').replace('h-[820px] w-[1280px]', 'h-[1180px] w-[820px]'));
  const e2 = join(dir, '030-e2.mdx');
  const source = readFileSync(e2, 'utf8');
  writeFileSync(e2, source.replace('<Frame src="e2/mobile.html" />', '<Frame src="e2/tablet.html" />\n\n<Frame src="e2/mobile.html" />'));
  const build = run(script('build'), [ui]);
  assert.equal(build.code, 0, build.output);
  const page = readFileSync(join(ui, 'site', 'demandes', 'e2.html'), 'utf8');
  assert.match(page, /Desktop · 1280 × 820<\/p>[\s\S]*Tablette · 820 × 1180<\/p>\n\s*<div class="w-fit[^"]*">\n\s*<div data-frame="e2-tablet"[\s\S]*Mobile · 390 × 844/);
  // Le parcours garde le cadre tablette, à son format
  assert.match(readFileSync(join(ui, 'site', 'demandes', 'parcours.html'), 'utf8'), /<div data-step="e2-tablet" data-state="e2" data-screen="e2" data-size="tablet"/);

  writeFileSync(e2, source.replace('<Frame src="e2/mobile.html" />', '<Frame src="e2/mobile.html" />\n\n<Frame src="e2/tablet.html" />'));
  const refused = run(script('build'), [ui]);
  assert.equal(refused.code, 1, refused.output);
  assert.match(refused.output, /demandes\/030-e2\.mdx:\d+: tablet mockups go before mobile ones \(order: desktop, tablet, mobile\)/);
});

test('cible du produit : le build refuse un format de maquette hors de la cible, ou une cible inconnue', (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const sitePath = join(ui, 'sources', 'site.json');
  const site = readJson(sitePath);
  writeFileSync(sitePath, JSON.stringify({ ...site, platform: 'mobile' }, null, 2));
  const mobile = run(script('build'), [ui]);
  assert.equal(mobile.code, 1, mobile.output);
  assert.match(mobile.output, /demandes\/020-e1\.mdx: e1\/desktop\.html is a desktop mockup, but the product target \(sources\/site\.json → platform: "mobile"\) only has tablet, mobile mockups/);
  writeFileSync(sitePath, JSON.stringify({ ...site, platform: 'desktop' }, null, 2));
  assert.match(run(script('build'), [ui]).output, /e1\/mobile\.html is a mobile mockup, but the product target \(sources\/site\.json → platform: "desktop"\) only has desktop mockups/);
  writeFileSync(sitePath, JSON.stringify({ ...site, platform: 'tv' }, null, 2));
  assert.match(run(script('build'), [ui]).output, /sources\/site\.json: unknown platform "tv" \(expected: web, mobile, desktop\)/);
  writeFileSync(sitePath, JSON.stringify({ ...site, platform: 'web' }, null, 2));
  assert.equal(run(script('build'), [ui]).code, 0);
});

test('--changes nomme le cadre changé, variante comprise', async () => {
  const { mdxReasons } = await import('../skills/ui-specs/scripts/mdx.mjs');
  const parts = (frames) => ({ texts: new Map(), frames: new Map(frames) });
  const before = parts([['desktop', 'a'], ['jira-desktop', 'b']]);
  const after = parts([['desktop', 'a'], ['jira-desktop', 'c'], ['mobile', 'm'], ['tablet', 't']]);
  assert.deepEqual(mdxReasons(before, after), ['maquette desktop (jira)', 'maquette tablette ajoutée', 'maquette mobile ajoutée']);
});

test('--changes nomme ce qui change dans une source MDX : annotation, maquette, sans « maquette ou texte »', (t) => {
  const project = copyExample(t);
  git(project, 'init', '-q', '-b', 'main');
  git(project, 'add', '-A');
  git(project, 'commit', '-qm', 'init');
  git(project, 'checkout', '-qb', 'feat');
  const dir = join(project, 'ui', 'sources', 'demandes');
  const mdx = join(dir, '030-e2.mdx');
  writeFileSync(mdx, readFileSync(mdx, 'utf8').replace('faut-il une confirmation ?', 'une confirmation est demandée.'));
  const mobile = join(dir, 'e2', 'mobile.html');
  writeFileSync(mobile, readFileSync(mobile, 'utf8').replace('Répondre…', 'Écrire une réponse…'));
  const { code, output } = run(script('build'), [join(project, 'ui'), '--changes', 'main']);
  assert.equal(code, 0, output);
  const summary = readFileSync(join(project, 'ui', 'site', '_changes', 'summary.md'), 'utf8');
  assert.match(summary, /Modifié · \[E2 · Détail d'une demande\]\(demandes\/e2\.html#e2\) · annotation 3 · maquette mobile/);
  assert.doesNotMatch(summary, /maquette ou texte/);
  const page = readFileSync(join(project, 'ui', 'site', '_changes', 'demandes', 'e2.html'), 'utf8');
  assert.match(page, /Textes modifiés · 1 modifié</, 'le diff de texte ne lit pas les données des maquettes');
  assert.match(page, /<del class="[^"]*">faut-il /, 'mots retirés surlignés');
  assert.match(page, /<ins class="[^"]*">est demandée\.<\/ins>/, 'mots ajoutés surlignés');
});

test('--changes apparie un texte retouché, même renuméroté ; un texte réécrit reste retiré puis ajouté', async () => {
  const { mdxTextDiff } = await import('../skills/ui-specs/scripts/mdx.mjs');
  const parts = (texts) => ({ texts: new Map(texts.map((t, i) => [`annotation${i + 1}`, `${i + 1}. ${t}`])), frames: new Map() });
  const before = parts(['Statut modifiable dans le panneau.', 'Historique antichronologique des changements de champs.', 'Résoudre revient à la liste.']);
  // Une annotation insérée en tête renumérote les suivantes ; la deuxième d'avant est retouchée, la troisième réécrite
  const after = parts([
    'Pièces jointes du client.',
    'Statut modifiable dans le panneau.',
    "Historique antichronologique des changements de champs, avec l'auteur.",
    'Une confirmation précède la clôture.',
  ]);
  const diff = mdxTextDiff(before, after);
  assert.deepEqual(
    diff.changed.map((c) => [c.before, c.after]),
    [
      ['1. Statut modifiable dans le panneau.', '2. Statut modifiable dans le panneau.'],
      ['2. Historique antichronologique des changements de champs.', "3. Historique antichronologique des changements de champs, avec l'auteur."],
    ],
  );
  assert.deepEqual(diff.removed, ['3. Résoudre revient à la liste.']);
  assert.deepEqual(diff.added, ['1. Pièces jointes du client.', '4. Une confirmation précède la clôture.']);
});

test("source MDX : l'en-tête, les règles, les points ouverts et le journal rendus comme dans le gabarit", (t) => {
  const { site } = builtExample(t);
  const index = readFileSync(join(site, 'demandes', 'index.html'), 'utf8');
  assert.match(index, /<header data-source="demandes\/000-header\.mdx">/);
  assert.match(index, /<span class="rounded-full border border-doc-line bg-doc-card px-2\.5 py-0\.5">Interface[^<]*<a href="\.\.\/identite\.html" class="text-doc-accent hover:underline">voir l'identité<\/a><\/span>/, "pastille avec lien vers la page d'identité");
  assert.match(index, /<a href="e2\.html#e2" class="rounded-full [^"]*">E2 Détail<\/a><span class="text-doc-muted">→<\/span>/, "parcours : liens réécrits vers la page de l'écran");
  assert.match(index, /<section data-source="demandes\/010-regles\.mdx" id="regles" class="mt-6 /);
  assert.match(index, /<li><code class="[^"]*">RF-DEMA-01<\/code><b>Une demande a un seul statut<\/b>/, 'identifiant affiché, point clé en gras sans classe, comme dans le gabarit');
  assert.match(index, /<span class="block" data-example><span class="font-medium">Exemple<\/span> · Étant donné une demande en cours, quand l'agent la résout/, 'exemples sous leur règle, dans le même <li>');
  assert.match(index, /<li><code class="[^"]*">RF-DEMA-03<\/code><b>Toute modification est tracée<\/b>/, 'règles numérotées par leur place');
  assert.match(index, /<section data-source="demandes\/040-ouverts\.mdx" id="ouverts" /);
  assert.match(index, /<td class="px-4 py-2\.5 text-doc-muted">Support<\/td><td class="px-4 py-2\.5"><a href="e2\.html#e2" /, '« À trancher par » en retrait');
  assert.match(index, /<b class="font-semibold">Itération 1<\/b> <span class="text-doc-muted">· [^<]*<\/span><p class="mt-1 text-doc-muted">Première version/);
});

test("identite.html : générée depuis tokens.css, groupes, usages et composants ; plus d'annexe dans la fonctionnalité", (t) => {
  const { site } = builtExample(t);
  const page = readFileSync(join(site, 'identite.html'), 'utf8');
  assert.match(page, /<h1 [^>]*>Identité visuelle<\/h1>/);
  assert.match(page, /<h2 class="text-xl font-semibold">Polices<\/h2>\s*<p [^>]*>Charger les mêmes familles/, 'groupe : titre et note du commentaire');
  assert.match(page, /<p [^>]*>--color-overlay<\/p><p [^>]*>#10182880<\/p><p [^>]*>Sombre\s:\s#000000a6<\/p>/, 'couleur : nom, valeur et valeur sombre');
  assert.match(page, /<div class="flex-1 bg-primary"><\/div><div class="flex-1 bg-primary" style="--color-primary: #86a8ff"><\/div><\/div><p [^>]*>--color-primary<\/p><p [^>]*>#2554c7<\/p><p [^>]*>Sombre\s:\s#86a8ff<\/p>/, 'couleur à thème : aperçu clair et sombre côte à côte');
  assert.match(page, /<section id="themes"[\s\S]*Pour les astreintes de nuit[\s\S]*classe <code[^>]*>dark<\/code>[\s\S]*style="--color-canvas: #0f1318;/, 'thème sombre : note, activation et composants rendus dans le thème');
  assert.match(page, /<section id="contrastes"[\s\S]*<th[^>]*>Clair<\/th><th[^>]*>Sombre<\/th>[\s\S]*text-on-primary[\s\S]*bg-primary/, 'contrastes de chaque thème');
  assert.doesNotMatch(page.match(/<section id="contrastes"[\s\S]*?<\/section>/)[0], /text-doc-gap/, "aucune paire d'Orbe sous le seuil");
  assert.match(page, /\.dark \{\s*--color-canvas: #0f1318;/, 'bloc du thème dans la page');
  assert.match(page, /--color-surface<\/p><p [^>]*>#ffffff<\/p><p [^>]*>Sombre\s:\s#171c23<\/p><p [^>]*>cartes, panneaux, barres<\/p>/, "usage tiré du commentaire de la ligne");
  assert.match(page, /class="font-display text-lg/, 'police : aperçu dans la police');
  assert.match(page, /rounded-control border-2/, 'rayon : aperçu');
  assert.match(page, /<section id="composants"[\s\S]*bg-primary px-4 font-medium text-on-primary">Principal</, 'composants de base');
  assert.match(page, /bg-success-soft [^"]*text-success">success</, "pastille d'état pour chaque couleur -soft");
  assert.match(page, /href="propositions\.html"/, 'renvoi aux propositions');
  assert.match(readFileSync(join(site, 'index.html'), 'utf8'), /<a href="identite\.html" [^>]*>Identité visuelle →<\/a>/, "lien depuis l'accueil");
  assert.doesNotMatch(readFileSync(join(site, 'demandes', 'index.html'), 'utf8'), /Annexe · Identité/);
});

test('check-contrast et build contrôlent chaque thème : une paire sous le seuil en sombre est signalée', (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const file = join(ui, 'tokens.css');
  writeFileSync(file, readFileSync(file, 'utf8').replace('--color-muted: #a2acb8;', '--color-muted: #4a5260;'));
  const check = run(script('check-contrast'), [file]);
  assert.equal(check.code, 1, check.output);
  assert.match(check.output, /tokens\.css · \.dark \(on @theme\)\n[\s\S]*FAIL {5}2\.17 \(min 4\.5\) {2}muted on surface {2}#4a5260 \/ #171c23/);
  assert.match(check.output, /4 required pair\(s\) below the WCAG AA threshold\./);
  const build = run(script('build'), [ui]);
  assert.equal(build.code, 0, build.output);
  assert.match(build.output, /WARNING: contrast 2\.17 below 4\.5:1 for muted on surface \(theme dark\): change a value in the tokens\./);
  const page = readFileSync(join(ui, 'site', 'identite.html'), 'utf8');
  assert.match(page, /font-semibold text-doc-gap">2,17 · échec</, 'échec visible sur la page');
  assert.match(readFileSync(join(ui, 'site', 'design-system', 'README.md'), 'utf8'), /\| `text-muted` \| `bg-surface` \| 4,5:1 \| 5,93 \| \*\*2,17\*\* \(échec\) \|/);
});

test('build : les liens « #identite » mènent à identite.html', (t) => {
  const { site } = builtExample(t);
  const index = readFileSync(join(site, 'demandes', 'index.html'), 'utf8');
  assert.match(index, /href="\.\.\/identite\.html"/);
  assert.doesNotMatch(index, /href="#identite"/);
});

test('build : référence design dans site/design-system, liée depuis identite.html et valide', (t) => {
  const { site, output } = builtExample(t);
  const dir = join(site, 'design-system');
  assert.match(output, /Design reference: .*design-system\/README\.md \(34 tokens, 5 components; themes: light, dark\)\./);
  assert.doesNotMatch(output, /NOTE: tokens left out/, 'tous les tokens d\'Orbe ont une valeur DTCG');
  const index = readJson(join(dir, 'design-system.json'));
  assert.deepEqual(validate(schema('design-system'), index), []);
  assert.equal(index.name, 'Orbe');
  assert.deepEqual(index.sources, ['tokens.css', 'sources/shared/shells.html']);
  assert.deepEqual(index.components.map((c) => [c.id, c.name]), [['button', 'Bouton'], ['input', 'Champ de saisie'], ['badge', "Pastille d'état"], ['shell-desktop', 'Coquille desktop'], ['shell-mobile', 'Coquille mobile']]);
  for (const c of index.components) assert.ok(existsSync(join(dir, c.file)), c.file);
  const tokens = readJson(join(dir, 'tokens.json'));
  const count = Object.entries(tokens).filter(([k]) => !k.startsWith('$')).reduce((n, [, group]) => n + Object.keys(group).length, 0);
  assert.equal(count, 34);
  assert.deepEqual(tokens.color.primary.$value, { colorSpace: 'srgb', components: [0.1451, 0.3294, 0.7804], hex: '#2554c7' });
  assert.equal(tokens.color.primary.$extensions['com.github.fpasquet.specfirst'].variable, '--color-primary');
  assert.equal(tokens.color.overlay.$value.alpha, 0.502, 'couleur #rrggbbaa : alpha');
  assert.deepEqual(tokens.radius.control.$value, { value: 0.375, unit: 'rem' });
  assert.equal(tokens.font.display.$type, 'fontFamily');
  assert.ok(Array.isArray(tokens.font.display.$value));
  assert.equal(tokens.shadow.card.$type, 'shadow');
  const readme = readFileSync(join(dir, 'README.md'), 'utf8');
  assert.match(readme, /^# Orbe · référence design\n\nIdentité visuelle et composants d'Orbe, /);
  assert.match(readme, /Générée depuis `tokens\.css` et `sources\/shared\/shells\.html`/);
  assert.match(readme, /\| `color` \| `bg-<nom>`, `text-<nom>`/);
  assert.match(readme, /\| `--color-primary` \| `#2554c7` \|/);
  assert.match(readme, /\| \[Coquille mobile\]\(components\/shell-mobile\.md\) \| Barre du haut \+ barre d'onglets en bas\. \|/);
  const shell = readFileSync(join(dir, 'components', 'shell-desktop.md'), 'utf8');
  assert.match(shell, /^# Coquille desktop\n/);
  assert.match(shell, /- `content` : rempli par l'écran/);
  assert.match(shell, /```html\n<div class="absolute inset-0 flex">/, 'balisage désindenté');
  assert.match(readFileSync(join(dir, 'components', 'button.md'), 'utf8'), /\| `danger` \| Une action destructrice, confirmée\. \|/);
  const page = readFileSync(join(site, 'identite.html'), 'utf8');
  assert.match(page, /<section id="reference" [\s\S]*href="design-system\/README\.md"/);
  assert.match(page, /href="design-system\/components\/shell-mobile\.md"[^>]*>Coquille mobile</);
});

test('build : la référence design suit les sources, un composant retiré perd sa fiche', (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const extra = join(ui, 'sources', 'shared', 'panneaux.html');
  writeFileSync(extra, '<!-- Panneau latéral : détail ouvert à droite de la liste -->\n<template id="tpl-panel">\n  <aside class="w-96 border-l border-line bg-surface"><div data-slot="body"></div></aside>\n</template>\n');
  let result = run(script('build'), [ui]);
  assert.equal(result.code, 0, result.output);
  assert.ok(existsSync(join(ui, 'site', 'design-system', 'components', 'panel.md')));
  assert.deepEqual(readJson(join(ui, 'site', 'design-system', 'design-system.json')).sources, ['tokens.css', 'sources/shared/panneaux.html', 'sources/shared/shells.html']);
  result = run(script('build'), [ui]);
  assert.match(result.output, /No page changed\./, 'rien ne change sans changement de source');
  rmSync(extra);
  result = run(script('build'), [ui]);
  assert.equal(result.code, 0, result.output);
  assert.ok(!existsSync(join(ui, 'site', 'design-system', 'components', 'panel.md')));
  assert.match(result.output, /Removed pages and files without source: design-system\/components\/panel\.md/);
  assert.match(result.output, /Changed pages \(\d+\): .*design-system\/README\.md/);
});

test('build --claude-design-system : la référence en système du type « Design System » de claude.ai', (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const dir = join(project, 'claude');
  const env = { ...process.env, SOURCE_DATE_EPOCH: '1798000000' };
  let result = run(script('build'), [ui, '--claude-design-system', dir], { env });
  assert.equal(result.code, 0, result.output);
  assert.match(result.output, /claude\.ai design system: .*claude\/project\/ \(15 files: 25 colors, themes light, dark, 5 components and the cover\)\./);
  assert.doesNotMatch(result.output, /NOTE: left out/, 'tous les tokens d\'Orbe passent');
  const p = join(dir, 'project');

  // Index : marqueur, page en lecture seule (le système suit le code), dernier changement daté
  const at = '2026-12-23T04:26:40Z';
  const index = readJson(join(p, 'design-system.json'));
  assert.deepEqual(
    { v: index.v, layout: index.layout, createdOnFiles: index.createdOnFiles, title: index.title, namespace: index.namespace, editing: index.editing, docs: index.docs },
    { v: 3, layout: 'files', createdOnFiles: { v: 1, at }, title: 'Orbe', namespace: 'Orbe', editing: 'code', docs: { readme: 'project/README.md', sections: [] } },
  );
  assert.equal(index.lastChange.at, at);
  assert.ok(index.lastChange.by && index.lastChange.via);

  // Tokens en listes : noms valides et uniques, couleurs par thème, une note d'usage chacun
  const tokens = readJson(join(p, 'tokens.json'));
  assert.deepEqual(tokens.color.themes, [{ id: 'light', name: 'Clair' }, { id: 'dark', name: 'Sombre' }]);
  const names = ['color', 'spacing', 'radius', 'shadow'].flatMap((f) => tokens[f].tokens.map((x) => x.name));
  for (const name of names) assert.match(name, /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/);
  assert.equal(new Set(names).size, names.length);
  assert.ok([...tokens.color.tokens, ...tokens.spacing.tokens].every((x) => x.usage));
  assert.deepEqual(tokens.color.tokens.find((x) => x.name === 'color-primary').value, { light: '#2554c7', dark: '#86a8ff' });
  assert.equal(tokens.spacing.tokens.find((x) => x.name === 'spacing-control').usage, 'h-control : hauteur des boutons et champs.');
  assert.equal(tokens.type.families.sans, '"Public Sans", ui-sans-serif, system-ui, sans-serif');
  assert.deepEqual(tokens.type.groups, [], 'échelle de texte par défaut de Tailwind');
  assert.equal(tokens.meta.source, 'specfirst');

  // tokens.css compilé : un bloc par thème, le reste dans :root
  const css = readFileSync(join(p, 'tokens.css'), 'utf8');
  assert.match(css, /^\/\* Orbe — generated from tokens\.json \*\/\n:root, \[data-theme="light"\] \{\n {2}--color-canvas: #f5f6f8;/);
  assert.match(css, /\[data-theme="dark"\] \{[^}]*--color-primary: #86a8ff;/);
  assert.match(css, /\n:root \{[^}]*--spacing-control: 2\.5rem;[^}]*--font-sans: "Public Sans"/);

  // Livre de marque : sans titre, thèmes du système et du produit, contrastes, composants
  const readme = readFileSync(join(p, 'README.md'), 'utf8');
  assert.doesNotMatch(readme, /^# /);
  assert.match(readme, /- Employer seulement les tokens de ce système, par leurs classes Tailwind CSS v4/);
  assert.match(readme, /\| Sombre \(`dark`\) \| `data-theme="dark"` sur `<html>` \| classe `dark` sur `<html>` ou un ancêtre \|/);
  assert.match(readme, /## Contrastes[\s\S]*\| `text-on-primary` \| `bg-primary` \| 4,5:1 \| 6,62 \| 7,71 \|/);
  assert.match(readme, /## Icônes\n\nLucide 0\.469\.0/);
  assert.match(readme, /\| Coquille mobile \| `ShellMobile` \| Barre du haut \+ barre d'onglets en bas\. \|/);
  assert.doesNotMatch(readme, /Non synchronisé/);

  // Fiches et aperçus : marqueur en ligne 1, Tailwind fixé, tokens du produit pour les classes
  assert.match(readFileSync(join(p, 'components', 'Button', 'README.md'), 'utf8'), /^# Bouton\n\nDéclenche une action/);
  const button = readFileSync(join(p, 'components', 'Button', 'preview.html'), 'utf8');
  assert.match(button, /^<!-- @dsCard group="Composants de base" height=88 -->\n<!doctype html>/);
  assert.match(button, /@tailwindcss\/browser@4\.1\.13/);
  assert.match(button, /<style type="text\/tailwindcss">\n@theme \{[\s\S]*--color-primary: #2554c7;/);
  assert.match(button, /<button type="button" class="[^"]*bg-primary[^"]*">Principal<\/button>/);
  const shell = readFileSync(join(p, 'components', 'ShellMobile', 'preview.html'), 'utf8');
  assert.match(shell, /^<!-- @dsCard group="Composants partagés" height=760 width=390 -->/);
  assert.match(shell, /lucide@0\.469\.0\/dist\/umd\/lucide\.min\.js/);
  assert.match(shell, /data-nav="accueil" aria-current="page"/, 'première entrée active');
  assert.match(shell, /data-slot="content"[^>]*><div style="[^"]*dashed[^"]*">content<\/div><\/main>/, 'emplacement montré');
  assert.doesNotMatch(shell, /<iframe|<object|<embed|<noscript/);

  // Couverture : dossier nu, blocs liés aux tokens, tous à droite du nom
  const cover = readFileSync(join(p, 'components', 'Cover', 'preview.html'), 'utf8');
  assert.match(cover, /^<!-- @dsCard height=288 -->\n/);
  assert.deepEqual(readdirSync(join(p, 'components', 'Cover')), ['preview.html']);
  assert.match(cover, /\.c-primary \{ fill: var\(--color-primary\); \}/);
  assert.match(cover, /Blocs : color-primary 192×240, /);
  assert.ok([...cover.matchAll(/<rect [^>]*x="([\d.]+)"/g)].every((m) => Number(m[1]) >= 480), 'rien ne croise le nom');
  assert.match(cover, />Orbe<\/p>/);

  // Nouvelle synchronisation : l'index publié, copié dans le dossier, garde ses clés
  const published = { ...index, title: 'Orbe (support)', groups: ['Logos'], assetGroups: { Logos: { name: 'Logos', tile: 'l', order: [], files: {} } } };
  writeFileSync(join(p, 'design-system.json'), JSON.stringify(published));
  result = run(script('build'), [ui, '--claude-design-system', dir], { env });
  assert.equal(result.code, 0, result.output);
  assert.match(result.output, /index of the published system kept/);
  const merged = readJson(join(p, 'design-system.json'));
  assert.deepEqual([merged.title, merged.groups, merged.assetGroups, merged.createdOnFiles], [published.title, published.groups, published.assetGroups, index.createdOnFiles]);

  // Index sans marqueur, dossier d'un autre contenu : refusés, rien d'écrit
  writeFileSync(join(p, 'design-system.json'), JSON.stringify({ title: 'Autre' }));
  result = run(script('build'), [ui, '--claude-design-system', dir]);
  assert.equal(result.code, 1, result.output);
  assert.match(result.output, /has no createdOnFiles or convertedFrom marker/);
  const other = join(project, 'other');
  mkdirSync(join(other, 'project'), { recursive: true });
  writeFileSync(join(other, 'project', 'notes.md'), 'Notes\n');
  result = run(script('build'), [ui, '--claude-design-system', other]);
  assert.equal(result.code, 1, result.output);
  assert.match(result.output, /holds files but no design-system\.json/);
  assert.ok(existsSync(join(other, 'project', 'notes.md')));
});

test('claude-design-system : alias, valeurs écartées, échelle de texte et couverture en bande', () => {
  const theme = `@theme {
  /* Marque */
  --color-primary: oklch(0.55 0.2 260);
  --color-on-primary: white;
  --color-link: var(--color-primary);
  --color-tint: color-mix(in oklab, var(--color-primary) 20%, white);
  /* Surfaces */
  --color-canvas: #ffffff;
  --color-ink: #111111;
  --radius-full: calc(infinity * 1px);
  --radius-control: 4px;
  --text-body: 0.9375rem;
  --text-body--line-height: 1.5;
  --animate-spin: spin 1s linear infinite;
}`;
  const css = `${theme}\n/* Sombre : pour la nuit */\n.dark {\n  --color-canvas: #000000;\n  --color-ink: #eeeeee;\n  --radius-control: 8px;\n}\n`;
  const title = 'Gestionnaire de flotte automobile';
  const reference = designReference({ theme, css, title });
  const { files, skipped } = claudeDesignSystem(reference, { title, css: theme, at: '2026-12-23T00:00:00Z' });
  const tokens = JSON.parse(files.get('tokens.json'));
  const color = (name) => tokens.color.tokens.find((x) => x.name === name);
  assert.equal(color('color-primary').value, 'oklch(0.55 0.2 260)');
  assert.equal(color('color-on-primary').value, '#ffffff', 'couleur nommée convertie');
  assert.equal(color('color-link').value, '{color-primary}', 'var() devient un alias');
  assert.equal(color('color-tint'), undefined);
  assert.deepEqual(skipped.map((s) => s.name), ['--color-tint', '--radius-full', '--radius-control (sombre)', '--animate-spin']);
  assert.deepEqual(tokens.type.groups, [{ name: 'Texte', styles: [{ name: 'text-body', fontSize: '0.9375rem', lineHeight: 1.5 }] }]);
  const compiled = files.get('tokens.css');
  assert.match(compiled, /\[data-theme="dark"\] \{[^}]*--color-link: var\(--color-primary\);/, 'alias redéclaré dans le thème');
  assert.doesNotMatch(compiled, /\.text-body/, 'pas de classe par style de texte');
  const readme = files.get('README.md');
  assert.match(readme, /## Non synchronisé\n\n- `--color-tint` : valeur que la page ne lit pas \(`color-mix/);
  assert.match(readme, /- `--radius-control \(sombre\)` : thème d'un token qui n'est ni une couleur ni une ombre\./);
  assert.doesNotMatch(readme, /Tailles de texte : l'échelle par défaut/, 'le produit a son échelle');
  assert.match(files.get('components/Cover/preview.html'), /Disposition : bande de blocs inégaux en haut/, 'nom trop large pour la zone de gauche');
  assert.equal(JSON.parse(files.get('design-system.json')).namespace, 'GestionnaireDeFlotteAutomobile');
});

test('design-reference : thèmes .dark et [data-theme], resolver DTCG et contrastes de chaque thème', () => {
  const theme = `@theme {
  --color-surface: #ffffff;
  --color-ink: #1d2433;          /* texte principal */
  --color-primary: #2554c7;
  --color-on-primary: #ffffff;
}`;
  const css = `${theme}
/* Sombre : pour la nuit. Deuxième phrase. */
.dark {
  color-scheme: dark;
  --color-surface: #171c23;
  --color-ink: #e7eaee;          /* texte clair */
  /* --color-primary: ; à choisir */
  --color-unknown: #000000;
}
@layer base {
  :root[data-theme="contrast"], [data-theme='contrast'] {
    --color-primary: #777777;
  }
}
.btn { background: red; --color-ink: red; }
`;
  const themes = parseThemes(css, new Set(['--color-surface', '--color-ink', '--color-primary', '--color-on-primary']));
  assert.deepEqual(
    themes.map((t) => [t.name, t.label, t.note, t.selector, t.activation, t.root]),
    [
      ['dark', 'Sombre', 'pour la nuit.', '.dark', { class: 'dark' }, false],
      ['contrast', 'contrast', '', ':root[data-theme="contrast"], [data-theme=\'contrast\']', { attribute: 'data-theme', value: 'contrast' }, false],
    ],
    "un bloc qui déclare autre chose que des variables n'est pas un thème",
  );
  assert.deepEqual(themes[0].tokens, [{ name: '--color-surface', value: '#171c23', note: '' }, { name: '--color-ink', value: '#e7eaee', note: 'texte clair' }], 'ni déclaration en commentaire, ni token inconnu');
  assert.match(themeCss(themes), /^\.dark \{\n {2}--color-surface: #171c23;\n {2}--color-ink: #e7eaee;\n\}/);

  const { files, contrast } = designReference({ title: 'Atlas', theme, css });
  const resolver = JSON.parse(files.get('tokens.resolver.json'));
  assert.equal(resolver.version, '2025.10');
  assert.deepEqual(resolver.sets.base.sources, [{ $ref: 'tokens.json' }]);
  assert.deepEqual(resolver.modifiers.theme.contexts, { light: [], dark: [{ $ref: 'themes/dark.tokens.json' }], contrast: [{ $ref: 'themes/contrast.tokens.json' }] });
  assert.equal(resolver.modifiers.theme.default, 'light');
  assert.deepEqual(resolver.resolutionOrder, [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/theme' }]);
  const dark = JSON.parse(files.get('themes/dark.tokens.json'));
  assert.equal(dark.color.surface.$value.hex, '#171c23');
  assert.equal(dark.color.ink.$description, 'texte clair');
  assert.equal(dark.color.primary, undefined, 'seulement les valeurs redéfinies');
  const index = JSON.parse(files.get('design-system.json'));
  assert.deepEqual(validate(schema('design-system'), index), []);
  assert.equal(index.resolver, 'tokens.resolver.json');
  assert.deepEqual(index.themes.map((t) => [t.name, t.file]), [['light', 'tokens.json'], ['dark', 'themes/dark.tokens.json'], ['contrast', 'themes/contrast.tokens.json']]);

  const pair = (name, text, background) => contrast.find((r) => r.theme === name && r.text === text && r.background === background);
  assert.deepEqual(pair('contrast', 'on-primary', 'primary'), { theme: 'contrast', text: 'on-primary', background: 'primary', min: 4.5, required: true, ratio: 4.48, pass: false });
  assert.equal(pair('dark', 'on-primary', 'primary').ratio, 6.62, 'valeur de base pour un token que le thème ne redéfinit pas');
  assert.deepEqual(contrastWarnings(contrast), [
    'contrast 2.59 below 4.5:1 for primary on surface (theme dark): change a value in the tokens.',
    'contrast 4.48 below 4.5:1 for on-primary on primary (theme contrast): change a value in the tokens.',
    'contrast 4.48 below 4.5:1 for primary on surface (theme contrast): change a value in the tokens.',
  ], 'le primary de base sur la surface sombre échoue aussi');
  const readme = files.get('README.md');
  assert.match(readme, /## Thèmes\n[\s\S]*\| Sombre \(`dark`\) \| classe `dark` sur `<html>` ou un ancêtre \| 2 \| `tokens\.json`, puis `themes\/dark\.tokens\.json` \|/);
  assert.match(readme, /\| `themes\/contrast\.tokens\.json` \| le token que le thème contrast redéfinit, au même format \|/);
  assert.match(readme, /\| Token \| Clair \| Sombre \| contrast \| Usage \|\n\|[-|]+\n\| `--color-surface` \| `#ffffff` \| `#171c23` \| {2}\|/);
  assert.match(readme, /## Contrastes\n[\s\S]*Sous le seuil : `text-primary` sur `bg-surface` \(sombre\), `text-on-primary` sur `bg-primary` \(contrast\)[\s\S]*\*\*4,48\*\* \(échec\)/);
});

test('design-reference : valeurs DTCG, tokens écartés, composants et élision', () => {
  assert.deepEqual(dtcgColor('#fff'), { colorSpace: 'srgb', components: [1, 1, 1], hex: '#ffffff' });
  assert.deepEqual(dtcgColor('rgb(255 0 0 / 50%)'), { colorSpace: 'srgb', components: [1, 0, 0], alpha: 0.5, hex: '#ff0000' });
  assert.deepEqual(dtcgColor('rgba(0, 0, 255, 0.25)'), { colorSpace: 'srgb', components: [0, 0, 1], alpha: 0.25, hex: '#0000ff' });
  assert.equal(dtcgColor('hsl(120 100% 25%)').hex, '#008000');
  assert.deepEqual(dtcgColor('oklch(0.55 0.2 260)'), { colorSpace: 'oklch', components: [0.55, 0.2, 260] });
  assert.deepEqual(dtcgColor('oklch(55% 0.2 260 / 0.8)'), { colorSpace: 'oklch', components: [0.55, 0.2, 260], alpha: 0.8 });
  assert.equal(dtcgColor('var(--color-primary)'), '{color.primary}', 'alias DTCG');
  assert.equal(dtcgColor('color-mix(in oklab, red, blue)'), null);
  assert.deepEqual(dtcgDimension('12px'), { value: 12, unit: 'px' });
  assert.deepEqual(dtcgDimension('0'), { value: 0, unit: 'px' });
  assert.equal(dtcgDimension('1.5em'), null);
  const { files, skipped, tokens, components } = designReference({
    title: 'Atlas',
    theme: `@theme {
  /* Marque */
  --color-primary: #2554c7;
  --color-link: var(--color-primary);
  --spacing-gutter: calc(1rem + 2px);
  --text-lead: 1.25em;
  --text-lead--line-height: 1.5;
  --animate-spin: spin 1s linear infinite;
  --shadow-pop: 0 1px 2px rgb(0 0 0 / 10%), inset 0 0 0 1px #0001;
}`,
  });
  assert.equal(tokens, 3);
  assert.deepEqual(skipped.map((s) => s.name), ['--spacing-gutter', '--text-lead', '--text-lead--line-height', '--animate-spin']);
  const json = JSON.parse(files.get('tokens.json'));
  assert.equal(json.color.link.$value, '{color.primary}');
  assert.equal(json.shadow.pop.$value.length, 2, 'ombre à deux couches');
  assert.equal(json.shadow.pop.$value[1].inset, true);
  assert.deepEqual(components, [], 'pas de composant de base sans les tokens du gabarit');
  assert.match(files.get('README.md'), /composants d'Atlas,/);
  assert.match(files.get('README.md'), /Absents de `tokens\.json` : `--spacing-gutter` \(valeur que DTCG ne sait pas dire \(calc\(1rem \+ 2px\)\)\)/);
  const [plain] = templateComponents('<!-- Une note sans nom -->\n<template id="tpl-note"><p data-slot="text"></p></template>', 'x.html');
  assert.deepEqual([plain.id, plain.name, plain.summary, plain.slots], ['note', 'note', 'Une note sans nom', ['text']]);
});

test('parseTokens : groupes par commentaire, commentaire sur plusieurs lignes, token sans groupe, usage en fin de ligne', async () => {
  const { parseTokens } = await import('../skills/ui-specs/scripts/site.mjs');
  const groups = parseTokens(`@theme {
  --color-a: #000; /* usage A */
  /* Marque : couleurs
     de la marque */
  --color-b: #fff;
  --radius-card: 0.5rem;   /* rounded-card */
  /* Groupe vide */
}`);
  assert.deepEqual(groups, [
    { title: '', note: '', tokens: [{ name: '--color-a', value: '#000', note: 'usage A' }] },
    { title: 'Marque', note: 'Couleurs de la marque', tokens: [{ name: '--color-b', value: '#fff', note: '' }, { name: '--radius-card', value: '0.5rem', note: 'rounded-card' }] },
  ]);
});

test("source MDX d'index : un écart au format arrête le build, avec le fichier et la ligne", (t) => {
  const cases = [
    ['000-header.mdx', (s) => s.replace('title: Traitement', 'title: Traitement :'), /000-header\.mdx:3: quote the value of "title"/],
    ['010-regles.mdx', (s) => s.replace('\n- **Une réponse', '\n\n- **Une réponse'), /010-regles\.mdx:9: the rules are one bullet list/],
    ['010-regles.mdx', (s) => s.replace(", quand l'agent la rouvre", " et l'agent la rouvre"), /010-regles\.mdx:7: an example reads "Étant donné …, quand …, alors …"/],
    ['010-regles.mdx', (s) => s.replace('\n- **Une réponse', '\n  rouverte dans les 30 jours.\n- **Une réponse'), /010-regles\.mdx:8: the text of a rule comes before its examples/],
    ['040-ouverts.mdx', (s) => s.replace('| À trancher par |', '| Qui |'), /040-ouverts\.mdx:5: the columns are \| Question \| Recommandé \| À trancher par \| Écrans \|/],
    ['050-journal.mdx', (s) => s.replace('## Itération 1', '### Itération 1'), /050-journal\.mdx:5: expected an entry title/],
  ];
  for (const [name, edit, expected] of cases) {
    const project = copyExample(t);
    const file = join(project, 'ui', 'sources', 'demandes', name);
    writeFileSync(file, edit(readFileSync(file, 'utf8')));
    const { code, output } = run(script('build'), [join(project, 'ui')]);
    assert.equal(code, 1, output);
    assert.match(output, expected);
  }
  const project = copyExample(t);
  writeFileSync(join(project, 'ui', 'sources', 'demandes', '070-ecarts.mdx'), '---\ntitle: Écarts\n---\n\nTexte.\n');
  assert.match(run(script('build'), [join(project, 'ui')]).output, /070-ecarts\.mdx:1: an MDX source is a screen state/);
});

test("--changes compare une section d'index MDX règle par règle, point par point", (t) => {
  const project = copyExample(t);
  git(project, 'init', '-q', '-b', 'main');
  git(project, 'add', '-A');
  git(project, 'commit', '-qm', 'init');
  git(project, 'checkout', '-qb', 'feat');
  const dir = join(project, 'ui', 'sources', 'demandes');
  const rules = join(dir, '010-regles.mdx');
  writeFileSync(rules, readFileSync(rules, 'utf8').replace('Seule une demande résolue peut être rouverte.', 'Une demande résolue peut être rouverte pendant 30 jours.'));
  const open = join(dir, '040-ouverts.mdx');
  writeFileSync(open, `${readFileSync(open, 'utf8')}| Faut-il prévenir le client d'une réouverture ? | Oui, par e-mail | Support | [E2](#e2) |\n`);
  const { code, output } = run(script('build'), [join(project, 'ui'), '--changes', 'main']);
  assert.equal(code, 0, output);
  const summary = readFileSync(join(project, 'ui', 'site', '_changes', 'summary.md'), 'utf8');
  assert.match(summary, /Modifié · \[Règles fonctionnelles\]\(demandes\/index\.html#regles\)/);
  assert.match(summary, /Modifié · \[Points ouverts\]\(demandes\/index\.html#ouverts\)/);
  const page = readFileSync(join(project, 'ui', 'site', '_changes', 'demandes', 'index.html'), 'utf8');
  assert.match(page, /Textes modifiés · 1 modifié<[\s\S]*?<ins [^>]*>[^<]*30 jours\.<\/ins>/, 'la règle retouchée, mots changés surlignés');
  assert.match(page, /Textes modifiés · 1 ajouté<[\s\S]*?Point ouvert[^<]*Faut-il prévenir le client[^<]*Oui, par e-mail/, 'le point ajouté, seul');
});

test("htmlToMdx : le HTML d'une section redonne sa source MDX ; ce qui sort du format reste en HTML", async () => {
  const { htmlToMdx, parseMdx, renderMdx } = await import('../skills/ui-specs/scripts/mdx.mjs');
  const dir = join(EXAMPLE, 'ui', 'sources', 'demandes');
  const html = (name) => renderMdx(parseMdx(readFileSync(join(dir, name), 'utf8'), `demandes/${name}`));
  for (const name of ['000-header.mdx', '010-regles.mdx', '040-ouverts.mdx', '050-journal.mdx']) {
    assert.equal(htmlToMdx(html(name), `demandes/${name}`), readFileSync(join(dir, name), 'utf8'), name);
  }
  // Identifiant de règle (posé par regroup.mjs) : il ouvre la puce
  const marked = htmlToMdx(html('010-regles.mdx').replace('<li>', '<li data-rf="DEMA-01">'), 'demandes/010-regles.mdx');
  assert.match(marked, /^- `DEMA-01` \*\*Une demande a un seul statut\*\*/m);
  // Texte libre ou balise hors du Markdown en ligne : pas de MDX
  const open = html('040-ouverts.mdx');
  assert.equal(htmlToMdx(open.replace('</h2>', '</h2>\n  <p>Points à trancher avant la recette.</p>'), 'demandes/040-ouverts.mdx'), null);
  assert.equal(htmlToMdx(open.replace('>Support<', '><i>Support</i><'), 'demandes/040-ouverts.mdx'), null);
});

/** Remet les sources MDX d'une fonctionnalité en HTML, comme les écrirait une personne avec le gabarit. */
async function backToHtml(dir) {
  const { loadFrames, parseMdx, renderMdx } = await import('../skills/ui-specs/scripts/mdx.mjs');
  let first = true;
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.mdx')).sort()) {
    const doc = parseMdx(readFileSync(join(dir, name), 'utf8'), `demandes/${name}`);
    let html = renderMdx(doc, loadFrames(doc, dir, `demandes/${name}`));
    // Le premier état de la fonctionnalité est moins espacé, comme dans le gabarit
    if (doc.kind === 'state' && first) [html, first] = [html.replace(/^(<section\b[^>]*\bclass=")mt-16\b/, '$1mt-10'), false];
    writeFileSync(join(dir, name.replace(/\.mdx$/, '.html')), `<!-- ===== ${name} ===== -->\n${html}\n`);
    rmSync(join(dir, name));
    if (doc.kind === 'state') rmSync(join(dir, doc.data.id), { recursive: true });
  }
}

/** Projet neuf : tokens d'Orbe, première fonctionnalité « demandes » découpée dans le gabarit. */
function splitProject(t) {
  const ui = join(tempDir(t), 'ui');
  mkdirSync(join(ui, 'sources'), { recursive: true });
  cpSync(join(EXAMPLE, 'ui', 'tokens.css'), join(ui, 'tokens.css'));
  writeFileSync(join(ui, 'sources', 'site.json'), '{ "title": "Essai", "features": [] }\n');
  const split = run(script('split'), ['--new', 'demandes', '--root', ui]);
  assert.equal(split.code, 0, split.output);
  return { ui, dir: join(ui, 'sources', 'demandes'), output: split.output };
}

test('split --new : la première fonctionnalité découpe le gabarit en sources MDX, maquettes à part', (t) => {
  const { ui, dir, output } = splitProject(t);
  assert.match(output, /header \+ 5 sections: 6 in MDX/);
  assert.deepEqual(readdirSync(dir, { recursive: true }).sort(), [
    '000-header.mdx', '010-regles.mdx', '020-e1.mdx', '030-e2.mdx', '040-ouverts.mdx', '050-journal.mdx',
    'e1', 'e1/desktop.html', 'e1/mobile.html', 'e2', 'e2/desktop.html', 'e2/mobile.html', 'feature.json',
  ]);
  assert.match(readFileSync(join(dir, 'e1', 'desktop.html'), 'utf8'), /^<div data-frame="e1-desktop"/);
  const build = run(script('build'), [ui]);
  assert.equal(build.code, 0, build.output);
  assert.doesNotMatch(build.output, /WARNING/, build.output);
  assert.match(readFileSync(join(ui, 'site', 'demandes', 'e1.html'), 'utf8'), /<section [^>]*id="e1" class="mt-10/, 'premier état moins espacé, comme dans le gabarit');
});

test('split --new --platform : une application mobile ou desktop ne reprend que les cadres et coquilles de sa cible', (t) => {
  for (const [platform, frames, shells] of [
    ['mobile', ['e1/mobile.html', 'e2/mobile.html'], ['tpl-shell-mobile']],
    ['desktop', ['e1/desktop.html', 'e2/desktop.html'], ['tpl-shell-desktop']],
  ]) {
    const ui = join(tempDir(t), 'ui');
    mkdirSync(ui, { recursive: true });
    cpSync(join(EXAMPLE, 'ui', 'tokens.css'), join(ui, 'tokens.css'));
    const split = run(script('split'), ['--new', 'demandes', '--root', ui, '--platform', platform]);
    assert.equal(split.code, 0, split.output);
    assert.match(split.output, new RegExp(`Platform "${platform}": mockups in`));
    const site = readJson(join(ui, 'sources', 'site.json'));
    assert.equal(site.platform, platform);
    assert.deepEqual(Object.keys(site).slice(-2), ['platform', 'features'], 'cible avant la liste des fonctionnalités');
    const dir = join(ui, 'sources', 'demandes');
    assert.deepEqual(readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.html')).sort(), frames);
    assert.doesNotMatch(readFileSync(join(dir, '030-e2.mdx'), 'utf8'), new RegExp(platform === 'mobile' ? 'desktop' : 'mobile\\.html'));
    assert.deepEqual([...readFileSync(join(ui, 'sources', 'shared', 'shells.html'), 'utf8').matchAll(/<template id="([^"]+)"/g)].map((m) => m[1]), shells);
    const build = run(script('build'), [ui]);
    assert.equal(build.code, 0, build.output);
    assert.doesNotMatch(build.output, /WARNING/, build.output);
    // Le parcours commence dans le format du produit : le téléphone pour une application mobile
    assert.match(readFileSync(join(ui, 'site', 'demandes', 'parcours.html'), 'utf8'), new RegExp(`<div data-flow data-size="${platform}"`));
  }
  // Une cible déjà inscrite ne change pas avec --platform
  const ui = join(tempDir(t), 'ui');
  mkdirSync(join(ui, 'sources'), { recursive: true });
  writeFileSync(join(ui, 'sources', 'site.json'), '{ "title": "Essai", "platform": "mobile", "features": [] }\n');
  const refused = run(script('split'), ['--new', 'demandes', '--root', ui, '--platform', 'desktop']);
  assert.equal(refused.code, 1, refused.output);
  assert.match(refused.output, /sources\/site\.json says platform "mobile": change it there/);
  assert.equal(run(script('split'), ['--new', 'demandes', '--root', ui, '--platform', 'tv']).code, 2);
});

test('split --new ajoute une fonctionnalité vide, inscrite dans site.json et construite', (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const split = run(script('split'), ['--new', 'reporting', '--root', ui]);
  assert.equal(split.code, 0, split.output);
  assert.deepEqual(readdirSync(join(ui, 'sources', 'reporting')).sort(), ['000-header.mdx', '010-regles.mdx', '900-ouverts.mdx', '910-journal.mdx', 'feature.json']);
  assert.deepEqual(readJson(join(ui, 'sources', 'site.json')).features, ['demandes', 'reporting']);
  assert.deepEqual(readJson(join(ui, 'sources', 'reporting', 'feature.json')).label, 'reporting', 'libellé sans « Lot »');
  const build = run(script('build'), [ui]);
  assert.equal(build.code, 0, build.output);
  assert.ok(existsSync(join(ui, 'site', 'reporting', 'index.html')), build.output);
});

test('regroup --plan écrit un plan avec un groupe par fonctionnalité et liste les règles', (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const { code, output } = run(script('regroup'), [ui, '--plan']);
  assert.equal(code, 0, output);
  const plan = readJson(join(ui, 'regroup.json'));
  assert.deepEqual(plan.groups.map((g) => [g.name, g.screens]), [['demandes', ['e1', 'e2']]]);
  assert.match(output, /DEMA-01 \(règle 1\)/, 'les règles sont listées avec leur identifiant');
});

test("regroup : un plan par fonctionnalités se simule, puis s'applique sans perdre de règle ni casser le build", (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  writeFileSync(join(ui, 'regroup.json'), JSON.stringify({
    groups: [
      { name: 'file', label: 'File des demandes', screens: ['e1'] },
      { name: 'detail', label: 'Détail', screens: ['e2'] },
    ],
  }));
  const dryRun = run(script('regroup'), [ui, '--dry-run']);
  assert.equal(dryRun.code, 0, dryRun.output);
  assert.match(dryRun.output, /Regroup 1 features into 2 groups: 3 rules, 2 open points, none lost\./);
  assert.match(dryRun.output, /Dry run: nothing written\./);
  assert.deepEqual(readJson(join(ui, 'sources', 'site.json')).features, ['demandes']);

  const apply = run(script('regroup'), [ui]);
  assert.equal(apply.code, 0, apply.output);
  const site = readJson(join(ui, 'sources', 'site.json'));
  assert.deepEqual(site.features, ['file', 'detail']);
  assert.deepEqual(validate(schema('site'), site), []);
  for (const feature of site.features) assert.deepEqual(validate(schema('feature'), readJson(join(ui, 'sources', feature, 'feature.json'))), [], feature);
  // Les sections d'index de l'exemple sont en MDX : elles le restent, identifiants des règles compris
  const files = readdirSync(join(ui, 'sources', 'file'));
  for (const name of ['000-header.mdx', '010-regles.mdx', '900-ouverts.mdx', '910-journal.mdx']) assert.ok(files.includes(name), `${name} absent : ${files.join(', ')}`);
  const rules = readFileSync(join(ui, 'sources', 'file', '010-regles.mdx'), 'utf8');
  for (const id of ['DEMA-01', 'DEMA-02', 'DEMA-03']) assert.match(rules, new RegExp(`^- \`${id}\` \\*\\*`, 'm'), `${id} garde son identifiant`);
  assert.match(readFileSync(join(ui, 'sources', 'file', '910-journal.mdx'), 'utf8'), /^## Maintenance · /m, 'entrée de journal du regroupement');

  const build = run(script('build'), [ui]);
  assert.equal(build.code, 0, build.output);
  assert.doesNotMatch(build.output, /WARNING/, build.output);
  assert.ok(existsSync(join(ui, 'site', 'detail', 'e2.html')), build.output);
});

test('prepare-publish : toutes les pages, puis confirmation et état à jour', (t) => {
  const { site } = builtExample(t);
  const out = tempDir(t);
  const prepare = run(script('prepare-publish'), [site, out, '--all']);
  assert.equal(prepare.code, 0, prepare.output);
  assert.ok(existsSync(join(out, 'index.html')), prepare.output);
  assert.doesNotMatch(readFileSync(join(out, 'index.html'), 'utf8'), /<!DOCTYPE/i, "l'enveloppe est retirée");

  const confirm = run(script('prepare-publish'), [site, '--confirm']);
  assert.equal(confirm.code, 0, confirm.output);
  const published = readJson(join(site, '.published.json'));
  assert.deepEqual(validate(schema('published'), published), []);
  assert.ok(published['demandes/e1.html'], 'les pages des fonctionnalités sont suivies');
  assert.ok(published['design-system/tokens.json'], 'la référence design est publiée avec les pages');

  const check = run(script('prepare-publish'), [site, '--check', '--strict']);
  assert.equal(check.code, 0, check.output);
  assert.match(check.output, /published, up to date/);
});

test('stage assemble les specs et leurs vues de revue, sans les fichiers de suivi', (t) => {
  const { project, site } = builtExample(t, '--status');
  writeFileSync(join(site, '.published.json'), '{}\n');
  const out = join(tempDir(t), 'public');
  const { code, output } = run(script('stage'), [project, out]);
  assert.equal(code, 0, output);
  for (const path of ['index.html', 'ui/index.html', 'ui/demandes/e1.html', 'ui/_status/index.html', 'ui/design-system/README.md', 'ui/design-system/tokens.json', '.stage.json']) {
    assert.ok(existsSync(join(out, path)), `${path} absent\n${output}`);
  }
  assert.ok(!existsSync(join(out, 'ui', '.published.json')), 'les fichiers de suivi ne sont pas copiés');
});

test('stage publie les propositions seules tant que les specs ne sont pas commencées, brief compris', (t) => {
  const project = join(tempDir(t), 'orbe');
  mkdirSync(join(project, 'ui', 'sources'), { recursive: true });
  for (const file of ['propositions.html', 'tokens.css', 'sources/brief.mdx']) cpSync(join(EXAMPLE, 'ui', file), join(project, 'ui', file));
  const out = join(tempDir(t), 'public');
  const { code, output } = run(script('stage'), [project, out]);
  assert.equal(code, 0, output);
  assert.doesNotMatch(output, /specs not built/, 'le brief de ui-directions ne fait pas des specs');
  assert.ok(existsSync(join(out, 'ui', 'propositions.html')), output);
  assert.match(readFileSync(join(out, 'index.html'), 'utf8'), /href="ui\/propositions\.html"/);
});

// ---------- Tickets (tickets.mjs) ----------
const lot = (ui) => join(ui, 'site', '_tickets');

test('tickets : un parent par fonctionnalité et un ticket court par écran, avec leurs dépendances, en Markdown que tout outil reçoit', (t) => {
  const { project, ui } = builtExample(t);
  const result = run(script('tickets'), [ui, '--no-images', '--url', 'https://specs.orbe.dev/main/ui']);
  assert.equal(result.code, 0, result.output);
  assert.match(result.output, /3 ticket\(s\) for the new specs:\n {2}demandes · Demandes · Traitement des demandes clients\n {2}demandes-e1 · Demandes · E1 Liste des demandes · under demandes\n {2}demandes-e2 · Demandes · E2 Détail d'une demande · under demandes · after demandes-e1\n/);
  assert.match(result.output, /^NOT READY: demandes-e2 has 1 blocking open point\(s\): settle them in the specs \(orbe\/ui\/sources\/demandes\/040-ouverts\.mdx\)/m);
  assert.doesNotMatch(result.output, /NOT READY: demandes(-e1)? /, 'le point de E1 est non bloquant');
  const index = readJson(join(lot(ui), 'tickets.json'));
  assert.deepEqual(validate(schema('tickets'), index), []);
  assert.equal(index.kind, 'new');
  assert.equal(index.images, false);
  assert.deepEqual(index.tickets.map((x) => [x.id, x.kind, x.scope, x.screens.join(), x.parent ?? null, x.depends ?? null, x.spec]), [
    ['demandes', 'new', 'feature', 'e1,e2', null, null, 'https://specs.orbe.dev/main/ui/demandes/index.html'],
    ['demandes-e1', 'new', 'screen', 'e1', 'demandes', null, 'https://specs.orbe.dev/main/ui/demandes/e1.html'],
    ['demandes-e2', 'new', 'screen', 'e2', 'demandes', ['demandes-e1'], 'https://specs.orbe.dev/main/ui/demandes/e2.html'],
  ]);
  assert.deepEqual(index.tickets.map((x) => x.blocking ?? null), [null, null, ['Faut-il confirmer avant de résoudre une demande\u202f?']], 'points ouverts bloquants');
  assert.deepEqual([index.root, index.tickets[0].record, index.tickets[2].record], ['../..', { file: 'sources/demandes/feature.json' }, { file: 'sources/demandes/feature.json', item: { screens: ['e2'] } }], 'où inscrire le ticket créé');
  // Parent : objectif, écrans dans l'ordre, règles de la fonctionnalité ; aucun détail d'écran
  const parent = readFileSync(join(lot(ui), 'demandes.md'), 'utf8');
  assert.match(parent, /^\*\*Specs\*\* : \[Demandes\]\(https:\/\/specs\.orbe\.dev\/main\/ui\/demandes\/index\.html\) · source `orbe\/ui\/sources\/demandes`, hors d'un dépôt git\./);
  assert.match(parent, /## Écrans\n\nUn ticket par écran, à prendre dans cet ordre :\n\n- E1 · Liste des demandes\n- E2 · Détail d'une demande \(après E1\)\n/);
  assert.match(parent, /## Règles fonctionnelles\n\n- \[ \] `RF-DEMA-01` \*\*Une demande a un seul statut\*\*/, 'règles avec leur identifiant, que citent les tests');
  assert.match(parent, /^ {2}- \*Exemple\* · Étant donné une demande résolue, quand l'agent la rouvre, alors elle repasse « En cours »\.$/m, 'les exemples sous leur règle');
  assert.doesNotMatch(parent, /Critères d'acceptation|Parcours|Faut-il confirmer/);
  // Écran : sa source, son objectif, comment l'atteindre pour le tester, ses critères, ses points ouverts
  const e2 = readFileSync(join(lot(ui), 'demandes-e2.md'), 'utf8');
  assert.match(e2, /^> \*\*Point ouvert bloquant\*\* : à trancher dans les specs avant de prendre ce ticket\.\n>\n> - Faut-il confirmer avant de résoudre une demande.\? \(à trancher par Support\)\n\n\*\*Specs\*\* : \[E2 · Détail d'une demande\]\(https:\/\/specs\.orbe\.dev\/main\/ui\/demandes\/e2\.html#e2\) · source `orbe\/ui\/sources\/demandes\/030-e2\.mdx`/);
  assert.match(e2, /\*\*Pour tester\*\* : depuis \[E1\]\(https:\/\/specs\.orbe\.dev\/main\/ui\/demandes\/e1\.html#e1\) au clic sur une ligne\.\n/);
  assert.match(e2, /## Critères d'acceptation\n\n- \[ \] 1\. Statut, priorité et personne assignée/);
  assert.match(e2, /\| Faut-il confirmer avant de résoudre une demande.\? \|/);
  assert.doesNotMatch(e2, /comptes professionnels|Ensuite|Règles fonctionnelles/, 'seulement l\'écran');
  for (const id of ['demandes', 'demandes-e1', 'demandes-e2']) assert.doesNotMatch(readFileSync(join(lot(ui), `${id}.md`), 'utf8'), /<[a-z]|\]\(#|!\[/, 'ni HTML, ni lien interne, ni image sans capture');

  // Sans adresse du site, un lien interne garde son seul texte
  assert.equal(run(script('tickets'), [ui, '--no-images']).code, 0);
  assert.match(readFileSync(join(lot(ui), 'demandes-e2.md'), 'utf8'), /\*\*Pour tester\*\* : depuis E1 au clic sur une ligne\./);
  // --by feature : un seul ticket par fonctionnalité
  assert.equal(run(script('tickets'), [ui, '--no-images', '--by', 'feature']).code, 0);
  const single = readJson(join(lot(ui), 'tickets.json'));
  assert.deepEqual(single.tickets.map((x) => [x.id, x.scope, x.screens.join(), x.parent ?? null]), [['demandes', 'feature', 'e1,e2', null]]);
  assert.match(readFileSync(join(lot(ui), 'demandes.md'), 'utf8'), /## E2 · Détail d'une demande\n[\s\S]*\*\*Critères d'acceptation\*\*\n\n- \[ \] 1\. Statut/);
  // Le lot sert l'outil de suivi : stage.mjs ne le déploie pas avec le site
  const out = join(tempDir(t), 'stage');
  assert.equal(run(script('stage'), [project, out]).code, 0);
  assert.ok(existsSync(join(out, 'ui', 'index.html')) && !existsSync(join(out, 'ui', '_tickets')));
});

test('tickets : un point ouvert bloquant rend non prêts les tickets de ses écrans, ou le parent quand il ne cite aucun écran', (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const file = join(ui, 'sources', 'demandes', '040-ouverts.mdx');
  // Le point de E2 devient non bloquant ; un point sans écran, sans réponse recommandée, bloque la fonctionnalité
  const open = readFileSync(file, 'utf8').replace('Oui, une confirmation courte |', 'Oui, une confirmation courte (non bloquant) |');
  writeFileSync(file, `${open}| Faut-il un export CSV ? | — | Produit | — |\n`);
  const result = run(script('tickets'), [ui, '--no-images']);
  assert.equal(result.code, 0, result.output);
  assert.match(result.output, /^NOT READY: demandes has 1 blocking open point\(s\)/m);
  assert.doesNotMatch(result.output, /NOT READY: demandes-e/, 'les points des écrans sont non bloquants');
  const index = readJson(join(lot(ui), 'tickets.json'));
  assert.deepEqual(validate(schema('tickets'), index), []);
  assert.deepEqual(index.tickets.map((x) => [x.id, x.blocking ?? null]), [['demandes', ['Faut-il un export CSV ?']], ['demandes-e1', null], ['demandes-e2', null]]);
  assert.match(readFileSync(join(lot(ui), 'demandes.md'), 'utf8'), /^> \*\*Point ouvert bloquant\*\* : à trancher dans les specs avant de prendre ce ticket\.\n>\n> - Faut-il un export CSV \? \(à trancher par Produit\)\n\n\*\*Specs\*\* : /);
  assert.doesNotMatch(readFileSync(join(lot(ui), 'demandes-e2.md'), 'utf8'), /^> /m, 'aucun encadré sans point bloquant');
  // --by feature : le ticket seul porte les points bloquants de ses écrans et ceux sans écran
  writeFileSync(file, open.replace('Oui, une confirmation courte (non bloquant) |', 'Oui, une confirmation courte |').concat('| Faut-il un export CSV ? | — | Produit | — |\n'));
  assert.equal(run(script('tickets'), [ui, '--no-images', '--by', 'feature']).code, 0);
  assert.equal(readJson(join(lot(ui), 'tickets.json')).tickets[0].blocking.length, 2);
  assert.match(readFileSync(join(lot(ui), 'demandes.md'), 'utf8'), /^> \*\*2 points ouverts bloquants\*\* : /);
});

test('tickets --changes : seulement ce qui change, par fonctionnalité, et un ticket pour les tokens', (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const sources = join(ui, 'sources', 'demandes');
  writeFileSync(join(ui, '.gitignore'), 'site/\n');
  git(project, 'init', '-q', '-b', 'main');
  git(project, 'add', '-A');
  git(project, 'commit', '-qm', 'init');
  git(project, 'checkout', '-qb', 'feat');
  // Un statut d'implémentation qui change n'est pas un changement des specs
  const feature = join(sources, 'feature.json');
  writeFileSync(feature, readFileSync(feature, 'utf8').replace('"e1": "done"', '"e1": "doing"'));
  const none = run(script('tickets'), [ui, '--changes', 'main']);
  assert.equal(none.code, 0, none.output);
  assert.match(none.output, /0 ticket\(s\) for the changes since main \([0-9a-f]+\)\./);

  const edit = (file, from, to) => writeFileSync(join(sources, file), readFileSync(join(sources, file), 'utf8').replace(from, to));
  edit('030-e2.mdx', 'Désactivé tant qu\'une réponse est en brouillon.', 'Désactivé tant qu\'une réponse est en brouillon ; une confirmation courte précède la résolution.');
  edit('e2/desktop.html', /Résoudre</, 'Résoudre la demande<');
  edit('010-regles.mdx', /(- \*\*Toute modification est tracée\*\*[^\n]*)/, '$1\n- **Une demande résolue se rouvre** si le client répond dans les 7 jours.');
  const tokens = readFileSync(join(ui, 'tokens.css'), 'utf8').replace(/--color-primary: #[0-9a-f]+/i, '--color-primary: #1e40af');
  writeFileSync(join(ui, 'tokens.css'), tokens.replace('--color-muted: #a2acb8;', '--color-muted: #b0b8c2;'));
  const result = run(script('tickets'), [ui, '--changes', 'main', '--no-images']);
  assert.equal(result.code, 0, result.output);
  const index = readJson(join(lot(ui), 'tickets.json'));
  assert.deepEqual(validate(schema('tickets'), index), []);
  assert.equal(index.kind, 'changes');
  assert.equal(index.base.ref, 'main');
  assert.equal(index.dirty, true);
  // Un écran et les règles changent : un parent pour la fonctionnalité, un ticket pour l'écran, après le ticket d'identité
  assert.deepEqual(index.tickets.map((x) => [x.id, x.kind, x.title, x.parent ?? null, x.depends ?? null]), [
    ['identite', 'identity', 'Identité · 2 tokens modifiés', null, null],
    ['demandes', 'change', 'Demandes · évolution : E2 modifié, règles fonctionnelles', null, null],
    ['demandes-e2', 'change', 'Demandes · E2 · évolution : E2 modifié', 'demandes', ['identite']],
  ]);
  const parent = readFileSync(join(lot(ui), 'demandes.md'), 'utf8');
  assert.match(parent, /## Ce qui change\n\n- Modifié · E2 · Détail d'une demande : annotation 3, maquette desktop\n- Règles fonctionnelles : changements\n/);
  assert.match(parent, /## Écrans\n\nUn ticket par écran modifié, à prendre dans cet ordre :\n\n- E2 · Détail d'une demande\n/);
  assert.match(parent, /## Règles fonctionnelles \(changements\)\n\n\*\*Textes\*\*\n\n- Ajouté : \*\*Une demande résolue se rouvre\*\*/);
  assert.doesNotMatch(parent, /Maquette desktop|avant : 3\./, 'le détail de l\'écran est dans son ticket');
  const body = readFileSync(join(lot(ui), 'demandes-e2.md'), 'utf8');
  assert.match(body, /\n\nÉvolution des specs de « Demandes », écran E2, depuis `main`/, 'après l\'encadré du point ouvert bloquant');
  assert.match(body, /- Modifié :\n {2}- avant : 3\. « Résoudre »[^\n]*brouillon\. \*\*À valider[^\n]*\n {2}- après : 3\.[^\n]*confirmation courte précède/);
  assert.match(body, /\*\*Pour tester\*\* : depuis E1 au clic sur une ligne\./);
  assert.match(body, /\*\*Maquette desktop\*\* : modifiée\./);
  assert.match(body, /\*\*Critères d'acceptation à revoir\*\*\n\n- \[ \] 3\. « Résoudre »/);
  assert.doesNotMatch(body, /E1 · Liste|Une demande résolue se rouvre/, 'ni E1, qui ne change pas, ni les règles, dans le parent');
  const identity = readFileSync(join(lot(ui), 'identite.md'), 'utf8');
  assert.match(identity, /\| `--color-primary` \| `#2554c7` \| `#1e40af` \|/);
  assert.match(identity, /\| `--color-muted \(sombre\)` \| `#a2acb8` \| `#b0b8c2` \|/, 'valeur du thème sombre');
});

test('tickets --components : un ticket des composants partagés en tête du lot, dont dépendent les tickets à prendre', (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const result = run(script('tickets'), [ui, '--components', '--no-images']);
  assert.equal(result.code, 0, result.output);
  const index = readJson(join(lot(ui), 'tickets.json'));
  assert.deepEqual(validate(schema('tickets'), index), []);
  assert.deepEqual(index.tickets.map((x) => [x.id, x.kind, x.scope, x.depends ?? null]), [
    ['composants', 'components', 'project', null],
    ['demandes', 'new', 'feature', null],
    ['demandes-e1', 'new', 'screen', ['composants']],
    ['demandes-e2', 'new', 'screen', ['composants', 'demandes-e1']],
  ]);
  const components = index.tickets[0];
  assert.equal(components.title, 'Composants · 5 composants partagés');
  assert.deepEqual(components.record, { file: 'sources/site.json', item: { topic: 'components' } });
  const body = readFileSync(join(lot(ui), 'composants.md'), 'utf8');
  assert.match(body, /## Composants de base\n\n[^\n]*\n\n- \*\*Bouton\*\* \(`button`\) : déclenche une action ; sa variante dit son poids\. Variantes : Principal, Secondaire, Discret et Supprimer\.\n/);
  assert.match(body, /### Coquille desktop \(`shell-desktop`\)\n\nNavigation latérale[^\n]*emplacements `content` ; zones `views`, `profile` ; navigation `accueil`[^\n]* Employé par Demandes \(E1, E2\)\.\n/);
  assert.match(body, /\*\*Critères d'acceptation\*\*\n\n- \[ \] Bouton conforme à la référence design \(`components\/button\.md`\) : variantes Principal/);
  assert.match(body, /- \[ \] Coquille mobile conforme au template `tpl-shell-mobile`/);
  assert.match(run('skills/tickets/scripts/lot.mjs', [ui]).output, /^ {2}wave 1: composants\n {2}wave 2: demandes-e1\n {2}wave 3: demandes-e2 \(not ready\)$/m);

  // Inscrit dans site.json avec son sujet : le lot suivant le rappelle à lui seul, pas au ticket d'identité
  assert.equal(run(script('tickets'), [ui, '--record', 'composants', '--ticket', 'ACME-3']).code, 0);
  const site = readJson(join(ui, 'sources', 'site.json'));
  assert.deepEqual(site.tickets, [{ ref: 'ACME-3', topic: 'components' }]);
  assert.deepEqual(validate(schema('site'), site), []);
  assert.match(run(script('tickets'), [ui, '--components', '--no-images']).output, /EXISTING: composants already has ACME-3/);
  assert.deepEqual(readJson(join(lot(ui), 'tickets.json')).tickets[0].existing, [{ ref: 'ACME-3' }]);
});

test('tickets --changes --components : seulement les composants qui changent, après le ticket d\'identité', (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  writeFileSync(join(ui, '.gitignore'), 'site/\n');
  git(project, 'init', '-q', '-b', 'main');
  git(project, 'add', '-A');
  git(project, 'commit', '-qm', 'init');
  assert.match(run(script('tickets'), [ui, '--changes', 'main', '--components', '--no-images']).output, /NOTE: Composants partagés inchangés depuis main : pas de ticket « composants »\./);

  const shells = join(ui, 'sources', 'shared', 'shells.html');
  writeFileSync(shells, readFileSync(shells, 'utf8').replace('></i>Rapports</a>', '></i>Statistiques</a>'));
  writeFileSync(join(ui, 'tokens.css'), readFileSync(join(ui, 'tokens.css'), 'utf8').replace(/--color-primary: #[0-9a-f]+/i, '--color-primary: #1e40af'));
  const result = run(script('tickets'), [ui, '--changes', 'main', '--components', '--no-images']);
  assert.equal(result.code, 0, result.output);
  const index = readJson(join(lot(ui), 'tickets.json'));
  assert.deepEqual(validate(schema('tickets'), index), []);
  const [identity, components, ...others] = index.tickets;
  assert.deepEqual([identity.id, components.id, components.depends, components.title], ['identite', 'composants', ['identite'], 'Composants · 1 composant qui change']);
  assert.ok(others.length > 0, result.output);
  for (const x of others.filter((o) => o.parent || !others.some((c) => c.parent === o.id))) assert.equal(x.depends?.[0], 'composants', `${x.id} attend les composants, et par eux l'identité`);
  assert.ok(others.every((x) => !x.depends?.includes('identite')));
  const body = readFileSync(join(lot(ui), 'composants.md'), 'utf8');
  assert.match(body, /qui changent depuis `main`/);
  assert.match(body, /### Coquille desktop \(`shell-desktop`, modifié\)/);
  assert.doesNotMatch(body, /Coquille mobile|Bouton/, 'ce qui ne change pas : un token modifié change sa valeur (ticket d\'identité), pas les classes du bouton');
});

test('tickets --record : le ticket créé est rappelé au lot suivant, sans doublon', (t) => {
  const { ui } = builtExample(t);
  assert.equal(run(script('tickets'), [ui, '--no-images']).code, 0);

  const recorded = run(script('tickets'), [ui, '--record', 'demandes-e2', '--ticket', 'ACME-12', '--ticket-url', 'https://acme.example/browse/ACME-12']);
  assert.equal(recorded.code, 0, recorded.output);
  const feature = readJson(join(ui, 'sources', 'demandes', 'feature.json'));
  assert.deepEqual(feature.tickets, [{ ref: 'ACME-12', url: 'https://acme.example/browse/ACME-12', screens: ['e2'] }]);
  assert.deepEqual(validate(schema('feature'), feature), []);
  const again = run(script('tickets'), [ui, '--no-images']);
  assert.match(again.output, /EXISTING: demandes-e2 already has ACME-12/);
  assert.doesNotMatch(again.output, /EXISTING: demandes(-e1)? /, 'ni le parent ni un autre écran');
  assert.deepEqual(readJson(join(lot(ui), 'tickets.json')).tickets.map((x) => x.existing), [[], [], [{ ref: 'ACME-12', url: 'https://acme.example/browse/ACME-12', screens: ['e2'] }]], 'le ticket d\'un écran, avec ses écrans');
  assert.match(run(script('build'), [ui]).output, /Changed pages \(1\): index\.html\n/, "le suivi des tickets ne change que l'accueil, qui donne le ticket de chaque écran à venir");

  assert.equal(run(script('tickets'), [ui, '--record', 'demandes-e9', '--ticket', 'X']).code, 1);
  const other = join(tempDir(t), 'other');
  mkdirSync(other);
  writeFileSync(join(other, 'notes.md'), '# Notes\n');
  const refused = run(script('tickets'), [ui, '--out', other, '--no-images']);
  assert.equal(refused.code, 1, refused.output);
  assert.match(refused.output, /holds other files than a ticket lot/);
});

test('tickets sans site construit : le lot sort sans captures, et le dit', (t) => {
  const project = copyExample(t);
  const result = run(script('tickets'), [join(project, 'ui')]);
  assert.equal(result.code, 0, result.output);
  assert.match(result.output, /NOT CAPTURED: .*site is not built/);
  const index = readJson(join(lot(join(project, 'ui')), 'tickets.json'));
  assert.equal(index.images, false);
  assert.deepEqual(index.tickets.flatMap((x) => x.attachments), []);
  assert.doesNotMatch(readFileSync(join(lot(join(project, 'ui')), 'demandes-e1.md'), 'utf8'), /!\[/);
});

test('trace : règles citées par les tests et le code, identifiants inconnus, règles livrées sans test', (t) => {
  const project = copyExample(t);
  const app = join(tempDir(t), 'orbe-app');
  mkdirSync(join(app, 'tests'), { recursive: true });
  mkdirSync(join(app, 'src'), { recursive: true });
  git(app, 'init', '-q');
  writeFileSync(join(app, 'tests', 'demandes.test.js'), "test('RF-DEMA-01 · rouvre une demande résolue', () => {});\ntest('RF-DEMA-09 · inconnue', () => {});\n");
  writeFileSync(join(app, 'src', 'reply.js'), "// RF-DEMA-02 : une note interne ne part jamais par e-mail\n");
  const trace = run(script('trace'), [join(project, 'ui'), '--code', app, '--strict']);
  assert.equal(trace.code, 1, trace.output);
  assert.match(trace.output, /Traced 3 rule\(s\) against 2 code file\(s\)/);
  assert.match(trace.output, /demandes\s+1\s+1\s+1\s+3\s+33 %/);
  assert.match(trace.output, /defined nowhere \(1\): RF-DEMA-09/);
  assert.doesNotMatch(trace.output, /delivered without a test/, 'E2 a un écart : la fonctionnalité n\'est pas livrée');

  // Specs dans l'application : tout son dépôt est tracé, hors specs/ ; une fonctionnalité livrée exige ses tests
  cpSync(join(project, 'ui'), join(app, 'specs', 'ui'), { recursive: true });
  writeFileSync(join(app, 'tests', 'demandes.test.js'), "test('RF-DEMA-01 · rouvre une demande résolue', () => {});\n");
  const feature = join(app, 'specs', 'ui', 'sources', 'demandes', 'feature.json');
  const data = readJson(feature);
  data.status.e2 = 'done';
  writeFileSync(feature, JSON.stringify(data, null, 2));
  const inApp = run(script('trace'), [join(app, 'specs', 'ui'), '--json']);
  assert.equal(inApp.code, 0, inApp.output);
  const report = JSON.parse(inApp.output);
  assert.equal(report.scanned, 2, 'specs/ écarté');
  assert.deepEqual(report.untestedDelivered.map((r) => r.id), ['RF-DEMA-02', 'RF-DEMA-03']);
  assert.equal(run(script('trace'), [join(app, 'specs', 'ui'), '--strict']).code, 1);
});

/** Application d'essai avec les specs de l'exemple dans specs/ et un test qui cite RF-DEMA-01. */
function appWithSpecs(t) {
  const app = join(tempDir(t), 'orbe-app');
  mkdirSync(join(app, 'tests'), { recursive: true });
  git(app, 'init', '-q');
  cpSync(join(copyExample(t), 'ui'), join(app, 'specs', 'ui'), { recursive: true });
  writeFileSync(join(app, 'tests', 'demandes.test.js'), "test('RF-DEMA-01 · rouvre une demande résolue', () => {});\n");
  return { app, ui: join(app, 'specs', 'ui'), feature: join(app, 'specs', 'ui', 'sources', 'demandes', 'feature.json') };
}

test("trace --screen : les règles du ticket d'un écran, chacune avec sa couverture", (t) => {
  const { app, ui } = appWithSpecs(t);
  // La deuxième règle cite E2 : elle se livre avec cet écran
  const rules = join(ui, 'sources', 'demandes', '010-regles.mdx');
  writeFileSync(rules, readFileSync(rules, 'utf8').replace("n'est visible que de l'équipe.", "n'est visible que de l'équipe ([E2](#e2))."));
  const screen = run(script('trace'), [ui, '--screen', 'e2', '--strict']);
  assert.equal(screen.code, 1, 'une règle de E2 sans test');
  assert.match(screen.output, /Traced 1 rule\(s\) of E2 against 1 code file\(s\)/);
  assert.match(screen.output, /RF-DEMA-02 · uncovered · Une réponse part par e-mail/);
  assert.match(screen.output, /rules of E2 without a test \(1\): RF-DEMA-02/);
  assert.equal(run(script('trace'), [ui, '--screen', 'e1']).output.includes('No rule cites E1'), true);

  writeFileSync(join(app, 'tests', 'reply.test.js'), "test('RF-DEMA-02 · la note interne reste interne', () => {});\n");
  const tested = run(script('trace'), [ui, '--screen', 'e2', '--strict', '--json']);
  assert.equal(tested.code, 0, tested.output);
  const report = JSON.parse(tested.output);
  assert.equal(report.code.length, 1, "specs dans l'application : tout son dépôt");
  assert.deepEqual(report.rules.map((r) => [r.id, r.coverage, r.where]), [['RF-DEMA-02', 'tested', [`${relative(process.cwd(), join(app, 'tests', 'reply.test.js'))}:1`]]]);
  assert.equal(run(script('trace'), [ui, '--screen', 'e9']).code, 2, 'écran inconnu');
});

test('scénarios : les exemples d\'une règle deviennent des scénarios Gherkin, que trace compte comme des tests', async (t) => {
  const { app, ui } = appWithSpecs(t);
  rmSync(join(app, 'tests', 'demandes.test.js'));
  const rules = join(ui, 'sources', 'demandes', '010-regles.mdx');
  writeFileSync(rules, readFileSync(rules, 'utf8').replace('peut être rouverte.', 'peut être rouverte ([E2](#e2)).'));

  const printed = run(script('scenarios'), [ui]);
  assert.equal(printed.code, 0, printed.output);
  for (const line of [
    /^# language: fr\nFonctionnalité: Demandes$/m,
    /^ {2}@RF-DEMA-01\n {2}Scénario: Une demande a un seul statut \(exemple 1\)\n {4}Étant donné une demande en cours\n {4}Quand l'agent la résout\n {4}Alors elle passe en « Résolue » et quitte l'onglet « En cours »$/m,
    /^ {4}Alors elle repasse « En cours »$/m,
    /^NOTE: rules without an example, their tests are written by hand \(2\): RF-DEMA-02, RF-DEMA-03$/m,
  ]) assert.match(printed.output, line);
  assert.match(run(script('scenarios'), [ui, '--screen', 'e1']).output, /No rule example for E1/);

  const features = join(app, 'features');
  const wrote = run(script('scenarios'), [ui, '--screen', 'e2', '--out', features]);
  assert.match(wrote.output, /^Wrote .*demandes\.feature: 2 scenario\(s\)\.$/m);
  assert.doesNotMatch(wrote.output, /rules without an example/, '--screen : seulement les règles de E2');
  writeFileSync(join(features, 'demandes.feature'), `${readFileSync(join(features, 'demandes.feature'), 'utf8')}\n  # complété à la main\n`);
  assert.match(run(script('scenarios'), [ui, '--out', features]).output, /demandes\.feature exists, left as is .*--force to replace it/);
  assert.match(readFileSync(join(features, 'demandes.feature'), 'utf8'), /complété à la main/);

  const traced = JSON.parse(run(script('trace'), [ui, '--screen', 'e2', '--json']).output);
  assert.deepEqual(traced.rules.map((r) => [r.id, r.coverage, r.tests, r.examples]), [['RF-DEMA-01', 'tested', 2, 2]], 'un scénario étiqueté compte comme un test');
  assert.match(run(script('trace'), [ui, '--screen', 'e2']).output, /RF-DEMA-01 · tested · .*demandes\.feature:4.* · 2 test citation\(s\) for 2 example\(s\)/);

  const { exampleSteps } = await import('../skills/ui-specs/scripts/mdx.mjs');
  assert.deepEqual(exampleSteps('Given a resolved request, when the agent reopens it, then it is in progress, and the history says so.').map((s) => s.keyword), ['given', 'when', 'then', 'and']);
  assert.equal(exampleSteps('Étant donné une demande résolue, alors rien.'), null, 'sans « quand », pas de scénario');
});

test('status : écrans, points ouverts bloquants, tickets, couverture, puis la prochaine étape', (t) => {
  const { ui, feature } = appWithSpecs(t);
  const status = run(script('status'), [ui]);
  assert.equal(status.code, 0, status.output);
  assert.match(status.output, /^Orbe · 1 feature · implementation tracking on · 1\/3 rule\(s\) tested$/m);
  assert.match(status.output, /^Demandes \(demandes\) · 1\/2 screen\(s\) done · rules 1\/3 tested · no ticket recorded$/m);
  assert.match(status.output, /^ {2}E2 Détail d'une demande · gap: L'historique n'affiche pas encore les notes internes\. · 1 blocking open point$/m);
  const next = status.output.split('Next:\n')[1].trim().split('\n');
  assert.equal(next.length, 3);
  assert.match(next[0], /demandes · E2: settle 1 blocking open point\(s\) in the specs \(sources\/demandes\/040-ouverts\.mdx\) before it is taken: « Faut-il confirmer avant de résoudre une demande\s\? » \(Support\)\./);
  assert.match(next[1], /demandes: no ticket recorded for E2: node tickets\.mjs .* --feature demandes/);
  assert.match(next[2], /demandes · E2: the application differs from the specs/);

  // Ticket inscrit, écran livré : il reste les règles livrées sans test
  const data = readJson(feature);
  data.tickets = [{ ref: 'ENG-9' }];
  data.status.e2 = 'done';
  writeFileSync(feature, JSON.stringify(data, null, 2));
  const report = JSON.parse(run(script('status'), [ui, '--json']).output);
  assert.equal(report.tracking, true);
  assert.deepEqual(report.features[0].tickets, ['ENG-9']);
  assert.deepEqual(report.features[0].rules, { tested: 1, referenced: 0, uncovered: 2, total: 3 });
  assert.deepEqual(report.next.map((n) => [n.kind, n.rule]), [['untested', 'RF-DEMA-02'], ['untested', 'RF-DEMA-03']]);
});

test('status --set écrit le statut dans feature.json, sans toucher aux sources', (t) => {
  const { ui, feature } = appWithSpecs(t);
  const sources = join(ui, 'sources', 'demandes');
  // Un état ajouté à E2 : 031-e2b.mdx
  writeFileSync(join(sources, '031-e2b.mdx'), readFileSync(join(sources, '030-e2.mdx'), 'utf8'));
  const set = (...a) => run(script('status'), [ui, ...a]);

  const change = set('--set', 'e2=change', '--note', 'E2b : réponse avec modèle.');
  assert.equal(change.code, 0, change.output);
  assert.match(change.output, /^demandes · E2: gap → change \(E2b : réponse avec modèle\.\)$/m);
  assert.match(change.output, /in the pull request that delivers the code, or, from a specs repository, in a pull request that cites it/);
  const state = set('--set', 'e2b=todo');
  assert.equal(state.code, 0, state.output);
  assert.deepEqual(readJson(feature).status, { e1: 'done', e2: { status: 'change', note: 'E2b : réponse avec modèle.' }, e2b: 'todo' });

  const done = set('--set', 'demandes/e2=done', '--set', 'e1=todo');
  assert.equal(done.code, 0, done.output);
  assert.match(done.output, /E2: change → done; state statuses removed: e2b/);
  assert.equal(readJson(feature).status.e2, 'done');
  assert.equal(readJson(feature).status.e1, undefined, 'todo, statut par défaut d’un écran, retire la clé');
  assert.deepEqual(validate(schema('feature'), readJson(feature)), []);

  assert.equal(set('--set', 'e2=gap').code, 2, 'un écart demande une note');
  assert.equal(set('--set', 'e2=shipped').code, 2, 'statut inconnu');
  assert.equal(set('--set', 'e9=done').code, 1, 'écran inconnu');
  assert.equal(set('--set', 'e1=done', '--set', 'e2=done', '--note', 'x').code, 2, 'une note pour un seul --set');
  assert.match(set('--set', 'e2b=doing').output, /NOTE: E2 is "done": a state status only counts in a screen that is "change"/);

  const site = join(ui, 'sources', 'site.json');
  writeFileSync(site, readFileSync(site, 'utf8').replace('"implementation": true', '"implementation": false'));
  const off = set('--set', 'e2=done');
  assert.equal(off.code, 1);
  assert.match(off.output, /Implementation tracking is off/);
  assert.match(run(script('status'), [ui]).output, /implementation tracking off[\s\S]*E2 Détail d'une demande · 1 blocking open point/);
});

test('pr-scope.mjs : specs et code dans la même PR, --strict pour une équipe qui les sépare', (t) => {
  const repo = tempDir(t);
  mkdirSync(join(repo, 'specs/ui'), { recursive: true });
  mkdirSync(join(repo, 'src'));
  writeFileSync(join(repo, 'specs/ui/CONTEXTE.md'), '# Contexte\n');
  writeFileSync(join(repo, 'src/app.js'), 'export {};\n');
  git(repo, 'init', '-q', '-b', 'main');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'init');
  git(repo, 'checkout', '-qb', 'feat');
  const scope = (...a) => {
    const output = join(repo, '.output');
    rmSync(output, { force: true });
    const result = run(script('pr-scope'), [join(repo, 'specs'), '--base', 'main', ...a], { env: { ...process.env, GITHUB_OUTPUT: output } });
    return { ...result, github: existsSync(output) ? readFileSync(output, 'utf8') : '' };
  };

  writeFileSync(join(repo, 'src/app.js'), 'export const a = 1;\n');
  git(repo, 'commit', '-qam', 'code');
  const code = scope();
  assert.equal(code.code, 0, code.output);
  assert.match(code.output, /Scope: code/);
  assert.equal(code.github, 'scope=code\nspecs=false\n');

  writeFileSync(join(repo, 'specs/ui/CONTEXTE.md'), '# Contexte\n\nE1 livré.\n');
  git(repo, 'commit', '-qam', 'specs');
  const mixed = scope();
  assert.equal(mixed.code, 0, mixed.output);
  assert.match(mixed.output, /Scope: mixed/);
  assert.doesNotMatch(mixed.output, /own pull request/);
  assert.equal(mixed.github, 'scope=mixed\nspecs=true\n');

  const strict = scope('--strict');
  assert.equal(strict.code, 1, strict.output);
  assert.match(strict.output, /--strict keeps them apart/);
});
