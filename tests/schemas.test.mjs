// Les schémas de schemas/ décrivent le format des projets : l'exemple doit les respecter, les erreurs courantes
// doivent être refusées, et ce que les scripts écrivent (split, scaffold) doit déjà être valide.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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

test('les exemples respectent les schémas', () => {
  for (const example of [EXAMPLE, join(ROOT, 'examples', 'orbe-mobile')]) {
    const site = readJson(join(example, 'ui', 'sources', 'site.json'));
    valid('site', site);
    for (const feature of site.features) valid('feature', readJson(join(example, 'ui', 'sources', feature, 'feature.json')));
    valid('prototype', readJson(join(example, 'prototype', 'src', 'prototype.json')));
  }
});

test('site.json : variantes acceptées et erreurs refusées', () => {
  valid('site', { title: 'X', features: [], intro: 'Un seul paragraphe', daisyui: '5.7.50', extra: 1 });
  valid('site', { title: 'X', features: ['a-b'], daisyui: { version: '5.7.50', theme: { '--color-primary': 'oklch(0.5 0.1 250)' } } });
  invalid('site', { features: [] });
  invalid('site', { title: 'X', lots: ['a'] });
  invalid('site', { title: 'X', features: ['Connexion'] });
  invalid('site', { title: 'X', features: ['a', 'a'] });
  invalid('site', { title: 'X', features: [], daisyui: '5' });
  invalid('site', { title: 'X', features: [], daisyui: { version: '5.7.50', css: true } });
  for (const platform of ['web', 'mobile', 'desktop']) valid('site', { title: 'X', features: [], platform });
  invalid('site', { title: 'X', features: [], platform: 'ios' });
});

test('feature.json : statuts et identifiants', () => {
  valid('feature', { screens: { e12: 'Profil' }, status: { e12: 'change', e12b: 'todo', e13: { status: 'gap', note: '…' } } });
  // Variante d'un état (040-e5-a.mdx) : sa propre clé
  valid('feature', { status: { e5: 'change', 'e5-a': 'todo' } });
  invalid('feature', { status: { 'E5-a': 'todo' } });
  invalid('feature', { status: { e1: 'finished' } });
  invalid('feature', { status: { e1: { note: 'sans statut' } } });
  invalid('feature', { screens: { E1: 'Majuscule' } });
  invalid('feature', { screens: { e1a: 'Un état, pas un écran' } });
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

test('split.mjs --new écrit un site.json et un feature.json valides', (t) => {
  const ui = join(tempDir(t), 'ui');
  const { code, output } = run('skills/ui-specs/scripts/split.mjs', ['--new', 'connexion', '--root', ui]);
  assert.equal(code, 0, output);
  valid('site', readJson(join(ui, 'sources', 'site.json')));
  valid('feature', readJson(join(ui, 'sources', 'connexion', 'feature.json')));
});

// Frontmatter de chaque source MDX d'un dossier de fonctionnalité, lu par mdx.mjs
async function frontmatters(dir) {
  const { parseMdx } = await import('../skills/ui-specs/scripts/mdx.mjs');
  return readdirSync(dir).filter((f) => f.endsWith('.mdx')).map((f) => [f, parseMdx(readFileSync(join(dir, f), 'utf8'), `x/${f}`).data]);
}

test("sources MDX : l'exemple et ce qu'écrit split.mjs respectent le schéma du frontmatter", async (t) => {
  const ui = join(tempDir(t), 'ui');
  run('skills/ui-specs/scripts/split.mjs', ['--new', 'connexion', '--root', ui]);
  run('skills/ui-specs/scripts/split.mjs', ['--new', 'profil', '--root', ui]);
  for (const dir of [join(EXAMPLE, 'ui', 'sources', 'demandes'), join(ui, 'sources', 'connexion'), join(ui, 'sources', 'profil')]) {
    const files = await frontmatters(dir);
    assert.ok(files.length >= 4, dir);
    for (const [file, data] of files) assert.deepEqual(validate(schema('mdx'), data), [], `${dir}/${file}`);
  }
});

test('sources MDX : frontmatters refusés', () => {
  valid('mdx', { id: 'e3b', title: 'Erreurs', badge: 'Modifié', from: '[E3a](#e3a) à l\'envoi' });
  valid('mdx', { kicker: 'Orbe · Specs UI', title: 'Demandes', pills: ['Itération 1'] });
  valid('mdx', { title: 'Points ouverts' });
  invalid('mdx', { id: 'E3', title: 'Majuscule' });
  invalid('mdx', { id: 'e3', title: 'Badge', badge: 'Neuf' });
  invalid('mdx', { id: 'e3', title: 'Une <b>balise</b>' });
  invalid('mdx', { kicker: 'Orbe', title: 'Pastilles vides', pills: [] });
  invalid('mdx', { title: 'Clé inconnue', status: 'done' });
  invalid('mdx', { title: '' });
});

test('scaffold.mjs écrit un prototype.json valide', (t) => {
  const project = join(tempDir(t), 'orbe');
  const ui = join(project, 'ui');
  run('skills/ui-specs/scripts/split.mjs', ['--new', 'connexion', '--root', ui]);
  const out = join(project, 'prototype');
  const { code, output } = run('skills/ui-prototype/scripts/scaffold.mjs', ['--specs', ui, '--out', out]);
  assert.equal(code, 0, output);
  assert.ok(existsSync(join(out, 'src', 'pages')), output);
  const prototype = readJson(join(out, 'src', 'prototype.json'));
  valid('prototype', prototype);
  assert.ok(prototype.pages.length && prototype.pages.every((p) => p.feature && !('lot' in p)), 'pages[].feature, plus de lot');
});

test('design-system.json : index de la référence design', () => {
  const index = { format: 1, name: 'Orbe', readme: 'README.md', tokens: { file: 'tokens.json', format: 'dtcg-2025.10', count: 34 }, sources: ['tokens.css'], components: [{ id: 'shell-desktop', name: 'Coquille desktop', file: 'components/shell-desktop.md', source: 'sources/shared/shells.html' }], skipped: [] };
  valid('design-system', index);
  invalid('design-system', { ...index, format: 2 });
  invalid('design-system', { ...index, sources: [] });
  invalid('design-system', { ...index, tokens: { ...index.tokens, format: 'style-dictionary' } });
  invalid('design-system', { ...index, components: [{ ...index.components[0], id: 'Shell Desktop' }] });
  invalid('design-system', { ...index, skipped: [{ name: '--x' }] });
  // Depuis le code (design-system) : composant React avec son import, page des aperçus
  valid('design-system', { ...index, page: 'index.html', components: [{ id: 'button', kind: 'react', name: 'Button', file: 'components/button.md', source: 'src/shared/ui/button/button.tsx', import: '@/shared/ui/button' }] });
  invalid('design-system', { ...index, components: [{ ...index.components[0], kind: 'widget' }] });
});

test('tickets.json : lot de tickets, et tickets inscrits dans feature.json et site.json', () => {
  const ticket = { id: 'demandes', title: 'Demandes · Traitement des demandes clients', kind: 'new', feature: 'demandes', scope: 'feature', screens: ['e1', 'e2'], file: 'demandes.md', attachments: ['images/e1-desktop.png'], spec: null, existing: [] };
  const index = { format: 1, project: 'Orbe', kind: 'new', commit: null, images: true, tickets: [ticket], notes: [] };
  valid('tickets', index);
  valid('tickets', { ...index, kind: 'changes', base: { ref: 'main', commit: 'abc1234' }, commit: 'def5678', dirty: true, tickets: [{ ...ticket, kind: 'identity', feature: null, scope: 'project', screens: [], existing: [{ ref: 'ACME-12', url: 'https://acme.example/browse/ACME-12' }] }] });
  invalid('tickets', { ...index, kind: 'update' });
  invalid('tickets', { ...index, tickets: [{ ...ticket, id: 'Demandes E2' }] });
  invalid('tickets', { ...index, tickets: [{ ...ticket, existing: [{ url: 'https://acme.example' }] }] });
  valid('feature', { label: 'Demandes', tickets: [{ ref: 'owner/app#42', screens: ['e2'], commit: 'abc1234' }] });
  invalid('feature', { label: 'Demandes', tickets: [{ ref: 'ACME-12', screens: ['E2'] }] });
  valid('site', { title: 'Orbe', features: ['demandes'], tickets: [{ ref: 'ACME-13' }] });
});
