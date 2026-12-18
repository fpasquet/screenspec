// Les schémas de schemas/ décrivent le format des projets : l'exemple doit les respecter, les erreurs courantes
// doivent être refusées, et ce que les scripts écrivent (split, scaffold) doit déjà être valide.
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { EXAMPLE, ROOT, readJson, run, schema, tempDir, validate } from './helpers.mjs';

const valid = (name, value) => assert.deepEqual(validate(schema(name), value), [], `${name} devrait être valide`);
const invalid = (name, value) => assert.notDeepEqual(validate(schema(name), value), [], `${name} devrait être refusé`);

test('les schémas sont des JSON Schema 2020-12 avec un $id', () => {
  for (const file of readdirSync(join(ROOT, 'schemas'))) {
    const s = readJson(join(ROOT, 'schemas', file));
    assert.equal(s.$schema, 'https://json-schema.org/draft/2020-12/schema', file);
    assert.match(s.$id, new RegExp(`/schemas/${file.replace('.', '\\.')}$`), file);
  }
});

test("l'exemple respecte les schémas", () => {
  const site = readJson(join(EXAMPLE, 'ui', 'sources', 'site.json'));
  valid('site', site);
  for (const lot of site.lots) valid('lot', readJson(join(EXAMPLE, 'ui', 'sources', lot, 'lot.json')));
  valid('prototype', readJson(join(EXAMPLE, 'prototype', 'src', 'prototype.json')));
});

test('site.json : variantes acceptées et erreurs refusées', () => {
  valid('site', { title: 'X', lots: [], intro: 'Un seul paragraphe', daisyui: '5.7.50', grouping: 'features', extra: 1 });
  valid('site', { title: 'X', lots: ['a-b'], daisyui: { version: '5.7.50', theme: { '--color-primary': 'oklch(0.5 0.1 250)' } } });
  invalid('site', { lots: [] });
  invalid('site', { title: 'X', lots: ['Connexion'] });
  invalid('site', { title: 'X', lots: ['a', 'a'] });
  invalid('site', { title: 'X', lots: [], grouping: 'pages' });
  invalid('site', { title: 'X', lots: [], daisyui: '5' });
  invalid('site', { title: 'X', lots: [], daisyui: { version: '5.7.50', css: true } });
});

test('lot.json : statuts et identifiants', () => {
  valid('lot', { screens: { e12: 'Profil' }, status: { e12: 'change', e12b: 'todo', e13: { status: 'gap', note: '…' } } });
  invalid('lot', { status: { e1: 'finished' } });
  invalid('lot', { status: { e1: { note: 'sans statut' } } });
  invalid('lot', { screens: { E1: 'Majuscule' } });
  invalid('lot', { screens: { e1a: 'Un état, pas un écran' } });
});

test('prototype.json : pages et scénarios', () => {
  const scenario = { id: 's', title: 'T', goal: 'G', start: 'e1.html', steps: [{ text: 'Étape' }] };
  valid('prototype', { title: 'P', pages: [{ screen: 'e1' }], scenarios: [scenario] });
  invalid('prototype', { title: 'P', pages: [{ title: 'Sans écran' }] });
  invalid('prototype', { title: 'P', pages: [], scenarios: [{ ...scenario, steps: [] }] });
  invalid('prototype', { title: 'P', pages: [], scenarios: [{ ...scenario, steps: [{ text: 'x', wait: 2 }] }] });
  invalid('prototype', { title: 'P', pages: [], scenarios: [{ id: 's', title: 'T' }] });
});

test('.published.json : chemins et empreintes SHA-1', () => {
  valid('published', { 'index.html': 'a'.repeat(40), 'demandes/e1.html': '0123456789abcdef0123456789abcdef01234567' });
  invalid('published', { 'index.html': 'abc' });
  invalid('published', { 'index.html': 'A'.repeat(40) });
});

test('split.mjs --new écrit un site.json et un lot.json valides', (t) => {
  const ui = join(tempDir(t), 'ui');
  const { code, output } = run('skills/ui-specs/scripts/split.mjs', ['--new', 'connexion', '--root', ui]);
  assert.equal(code, 0, output);
  valid('site', readJson(join(ui, 'sources', 'site.json')));
  valid('lot', readJson(join(ui, 'sources', 'connexion', 'lot.json')));
});

test('scaffold.mjs écrit un prototype.json valide', (t) => {
  const project = join(tempDir(t), 'orbe');
  const ui = join(project, 'ui');
  run('skills/ui-specs/scripts/split.mjs', ['--new', 'connexion', '--root', ui]);
  const out = join(project, 'prototype');
  const { code, output } = run('skills/ui-prototype/scripts/scaffold.mjs', ['--specs', ui, '--out', out]);
  assert.equal(code, 0, output);
  assert.ok(existsSync(join(out, 'src', 'pages')), output);
  valid('prototype', readJson(join(out, 'src', 'prototype.json')));
});
