// Scripts du skill ui-prototype sur une copie de l'exemple : build, suivi des specs, résumé des pages, contrôle dans Chrome.
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { EXAMPLE, copyExample, run, tempDir } from './helpers.mjs';

const script = (name) => `skills/ui-prototype/scripts/${name}.mjs`;

/** Copie de l'exemple, prototype construit (Tailwind depuis le CDN : aucune installation). */
function builtPrototype(t) {
  const project = copyExample(t);
  const prototype = join(project, 'prototype');
  const result = run(script('build'), [prototype, '--cdn']);
  assert.equal(result.code, 0, result.output);
  return { project, prototype, site: join(prototype, 'site'), output: result.output };
}

test("build produit l'accueil, une page par écran, les données et le moteur du prototype", (t) => {
  const { site, output } = builtPrototype(t);
  for (const file of ['index.html', 'e1.html', 'e2.html', 'data.js', 'proto.js']) {
    assert.ok(existsSync(join(site, file)), `${file} absent\n${output}`);
  }
  assert.match(output, /1 scenario\(s\)/);
  assert.doesNotMatch(output, /WARNING/, output);
  const e1 = readFileSync(join(site, 'e1.html'), 'utf8');
  assert.match(e1, /--color-primary/, "l'identité vient des specs");
  assert.match(e1, /\.dark \{\s*--color-canvas: #0f1318;/, 'thème sombre des specs : la classe dark suffit');
  assert.match(e1, /\$store\.app\.go\('e2\.html\?id=d-4821'\)/, 'le câblage de la page est conservé');
});

test("l'accueil reprend le brief des specs, replié ; drift le suit", (t) => {
  const { project, prototype, site } = builtPrototype(t);
  const home = readFileSync(join(site, 'index.html'), 'utf8');
  assert.match(home, /<details[^>]*data-brief>\s*<summary[^>]*>Brief : contexte, objectifs, périmètre, contraintes<\/summary>[\s\S]*?boîte mail partagée[\s\S]*?data-part="Objectifs"[\s\S]*?<b class="font-semibold">Inclus<\/b>[\s\S]*?<\/details>/);
  assert.match(run(script('drift'), [prototype]).output, /in sync with the specs/, "l'exemple a repris son brief");

  // Un lien vers un écran du prototype y mène ; vers un écran qu'il n'a pas, il devient du texte
  const brief = join(project, 'ui', 'sources', 'brief.mdx');
  writeFileSync(brief, readFileSync(brief, 'utf8').replace("le détail d'une demande,", "le détail d'une demande ([E2](#e2)), les modèles ([E9](#e9)),"));
  assert.equal(run(script('build'), [prototype, '--cdn']).code, 0);
  const linked = readFileSync(join(site, 'index.html'), 'utf8');
  assert.match(linked, /<a href="e2\.html" class="text-primary hover:underline">E2<\/a>\), les modèles \(E9\)/);
  assert.match(run(script('drift'), [prototype]).output, /specs changed since the last sync \(1\): brief \(check that the scenarios still serve/);
});

test('un second build ne change aucune page', (t) => {
  const { prototype } = builtPrototype(t);
  const { code, output } = run(script('build'), [prototype, '--cdn']);
  assert.equal(code, 0, output);
  assert.match(output, /No page changed\./);
});

test('drift voit un écran modifié dans les specs, puis --mark le note comme repris', (t) => {
  const project = copyExample(t);
  const prototype = join(project, 'prototype');
  assert.match(run(script('drift'), [prototype, '--strict']).output, /in sync with the specs/);

  // E2 est en MDX : sa maquette desktop modifiée seule suffit
  const e2 = join(project, 'ui', 'sources', 'demandes', 'e2', 'desktop.html');
  writeFileSync(e2, readFileSync(e2, 'utf8').replace('Résoudre', 'Clore'));
  const drift = run(script('drift'), [prototype, '--strict']);
  assert.equal(drift.code, 1, drift.output);
  assert.match(drift.output, /specs changed since the last sync \(1\): E2/);

  assert.equal(run(script('drift'), [prototype, '--mark', 'e2']).code, 0);
  assert.match(run(script('drift'), [prototype, '--strict']).output, /in sync with the specs/);
});

test("scaffold tire d'un état MDX la page de son écran, maquettes comprises", (t) => {
  const project = copyExample(t);
  const prototype = join(project, 'prototype');
  const specs = join(project, 'ui');
  const { code, output } = run(script('scaffold'), ['--specs', specs, '--out', prototype, '--pages', 'e2']);
  assert.equal(code, 0, output);
  // E2 est déjà câblée : la version des specs va dans src/_from-specs/
  const page = readFileSync(join(prototype, 'src', '_from-specs', 'e2.html'), 'utf8');
  assert.match(page, /Généré depuis ui-specs \(demandes : 030-e2\.mdx\)/);
  assert.match(page, /<section data-state="e2"/);
  assert.match(page, /class="hidden lg:block h-dvh w-full[^"]*"/, 'maquette desktop');
  assert.match(page, /class="lg:hidden h-dvh w-full[^"]*"/, 'maquette mobile');

  const source = join(specs, 'sources', 'demandes', '030-e2.mdx');
  writeFileSync(source, readFileSync(source, 'utf8').replace('## Annotations', '<Capture src="e2.png" />\n\n## Annotations'));
  const broken = run(script('scaffold'), ['--specs', specs, '--out', prototype, '--pages', 'e2']);
  assert.equal(broken.code, 1, broken.output);
  assert.match(broken.output, /sources\/demandes\/030-e2\.mdx:\d+: /);
});

test("outline résume les états d'une page sans la lire en entier", (t) => {
  const project = copyExample(t);
  const { code, output } = run(script('outline'), [join(project, 'prototype'), 'e2', '--chars', '80']);
  assert.equal(code, 0, output);
  assert.match(output, /== E2 · Détail d'une demande/);
  assert.match(output, /état e2 \(\?state=e2\) · lignes \d+–\d+/);
  assert.match(output, /mobile : oui/);
});

test('check : aucun problème dans Chrome, en desktop et en mobile, scénarios compris', { timeout: 120_000 }, (t) => {
  const { prototype } = builtPrototype(t);
  // Dans un conteneur ou sur un runner Linux, Chrome démarre sans bac à sable
  const env = { ...process.env, CHROME_ARGS: process.env.CHROME_ARGS ?? '--no-sandbox' };
  const { code, output } = run(script('check'), [prototype], { env });
  if (/No Chrome\/Chromium found/.test(output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
  assert.equal(code, 0, output);
  assert.match(output, /Checked 3 page\(s\) and 2 scenario step\(s\)/);
  assert.match(output, /No problem found\./);
});

/** Specs d'une application (ui-specs : split --new --platform) et son prototype construit, pages non câblées. */
function appPrototype(t, platform) {
  const project = tempDir(t);
  const ui = join(project, 'ui');
  const prototype = join(project, 'prototype');
  mkdirSync(ui, { recursive: true });
  cpSync(join(EXAMPLE, 'ui', 'tokens.css'), join(ui, 'tokens.css'));
  for (const [path, args] of [
    ['skills/ui-specs/scripts/split.mjs', ['--new', 'demandes', '--root', ui, '--platform', platform]],
    [script('scaffold'), ['--specs', ui, '--out', prototype]],
    [script('build'), [prototype, '--cdn']],
  ]) {
    const result = run(path, args);
    assert.equal(result.code, 0, result.output);
  }
  return prototype;
}

test("application mobile : chaque écran dans un téléphone sur un écran large, contrôlé en mobile seulement", { timeout: 120_000 }, (t) => {
  const prototype = appPrototype(t, 'mobile');
  const e1 = readFileSync(join(prototype, 'site', 'e1.html'), 'utf8');
  assert.match(e1, /<body>\n<div data-proto-device>/, "l'écran est dans le téléphone");
  assert.match(e1, /@media \(min-width: 640px\)[\s\S]*\[data-proto-device\] \.h-dvh/, 'hauteur d\'écran rapportée au téléphone');
  assert.doesNotMatch(readFileSync(join(prototype, 'site', 'index.html'), 'utf8'), /data-proto-device/, "l'accueil garde toute la largeur");
  const env = { ...process.env, CHROME_ARGS: process.env.CHROME_ARGS ?? '--no-sandbox' };
  const { code, output } = run(script('check'), [prototype], { env });
  if (/No Chrome\/Chromium found/.test(output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
  assert.equal(code, 0, output);
  assert.match(output, /Checked 3 page\(s\) and 0 scenario step\(s\), in mobile\./);
});

test('application desktop : pas de maquette mobile attendue, contrôle en desktop seulement', { timeout: 120_000 }, (t) => {
  const prototype = appPrototype(t, 'desktop');
  const page = readFileSync(join(prototype, 'src', 'pages', 'e1.html'), 'utf8');
  assert.match(page, /class="block h-dvh w-full[^"]*"/, 'la fenêtre reste visible à toutes les tailles');
  assert.doesNotMatch(page, /Pas de maquette mobile/);
  assert.doesNotMatch(readFileSync(join(prototype, 'site', 'e1.html'), 'utf8'), /data-proto-device/);
  const env = { ...process.env, CHROME_ARGS: process.env.CHROME_ARGS ?? '--no-sandbox' };
  const { code, output } = run(script('check'), [prototype], { env });
  if (/No Chrome\/Chromium found/.test(output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
  assert.equal(code, 0, output);
  assert.match(output, /Checked 3 page\(s\) and 0 scenario step\(s\), in desktop\./);
});
