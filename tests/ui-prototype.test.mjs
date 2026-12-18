// Scripts du skill ui-prototype sur une copie de l'exemple : build, suivi des specs, résumé des pages, contrôle dans Chrome.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { copyExample, run } from './helpers.mjs';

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
  assert.match(e1, /\$store\.app\.go\('e2\.html\?id=d-4821'\)/, 'le câblage de la page est conservé');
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

  const e2 = join(project, 'ui', 'sources', 'demandes', '030-e2.html');
  writeFileSync(e2, readFileSync(e2, 'utf8').replace('Résoudre', 'Clore'));
  const drift = run(script('drift'), [prototype, '--strict']);
  assert.equal(drift.code, 1, drift.output);
  assert.match(drift.output, /specs changed since the last sync \(1\): E2/);

  assert.equal(run(script('drift'), [prototype, '--mark', 'e2']).code, 0);
  assert.match(run(script('drift'), [prototype, '--strict']).output, /in sync with the specs/);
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
