// Scripts du skill tickets sur une copie de l'exemple : résumé d'un lot tiré des specs, inscription du ticket créé
// (dans les specs et dans le lot), reprise d'un envoi interrompu, garde-fous, et script GitHub sans réseau.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { copyExample, git, readJson, run, schema, tempDir, validate } from './helpers.mjs';
import { lotWaves } from '../skills/tickets/scripts/ticket-lot.mjs';

const script = (name) => `skills/tickets/scripts/${name}.mjs`;
const specsTickets = 'skills/ui-specs/scripts/tickets.mjs';

/** Copie de l'exemple et lot de ses nouvelles specs, sans captures. */
function lotOf(t, extra = []) {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const result = run(specsTickets, [ui, '--no-images', ...extra]);
  assert.equal(result.code, 0, result.output);
  return { ui, dir: join(ui, 'site', '_tickets') };
}

test('lot.mjs résume le lot, inscrit le ticket créé dans les specs et le note envoyé', (t) => {
  const { ui, dir } = lotOf(t);
  const summary = run(script('lot'), [ui]);
  assert.equal(summary.code, 0, summary.output);
  assert.match(summary.output, /^Orbe · new specs · outside git · 3 ticket\(s\), no images$/m);
  assert.match(summary.output, /^ {2}demandes · new · Demandes · Traitement des demandes clients · demandes\.md · to send$/m);
  assert.match(summary.output, /^ {2}demandes-e2 · new · Demandes · E2 Détail d'une demande · demandes-e2\.md · parent: demandes · after: demandes-e1 · not ready: 1 blocking open point\(s\) · to send$/m, 'parent, dépendances, point ouvert bloquant');
  assert.match(summary.output, /^ {2}wave 1: demandes-e1\n {2}wave 2: demandes-e2 \(not ready\)$/m, 'vagues, sans le parent');

  const recorded = run(script('lot'), [dir, '--record', 'demandes', '--ticket', 'ENG-123', '--ticket-url', 'https://linear.app/acme/issue/ENG-123']);
  assert.equal(recorded.code, 0, recorded.output);
  assert.match(recorded.output, /Recorded ENG-123 for "demandes" in .*feature\.json → tickets/);
  const feature = readJson(join(ui, 'sources', 'demandes', 'feature.json'));
  assert.deepEqual(feature.tickets, [{ ref: 'ENG-123', url: 'https://linear.app/acme/issue/ENG-123' }]);
  assert.deepEqual(validate(schema('feature'), feature), []);
  const index = readJson(join(dir, 'tickets.json'));
  assert.deepEqual(validate(schema('tickets'), index), []);
  assert.deepEqual(index.tickets[0].sent, { ref: 'ENG-123', url: 'https://linear.app/acme/issue/ENG-123' });

  // Envoi interrompu : le résumé dit ce qui est déjà envoyé ; inscrire deux fois ne double rien
  assert.match(run(script('lot'), [ui]).output, /3 ticket\(s\), 1 sent, no images[\s\S]*· sent: ENG-123$/m);
  assert.equal(run(script('lot'), [ui, '--record', 'demandes', '--ticket', 'ENG-123']).code, 0);
  assert.equal(readJson(join(ui, 'sources', 'demandes', 'feature.json')).tickets.length, 1);
  // Le lot suivant rappelle le ticket : on le complète plutôt que d'en créer un autre
  const again = run(specsTickets, [ui, '--no-images']);
  assert.match(again.output, /EXISTING: demandes already has ENG-123/);
});

test('lot.mjs inscrit depuis un lot écrit hors du projet, et refuse ce qui ne vient pas du projet', (t) => {
  const out = join(tempDir(t), 'lot');
  const { ui } = lotOf(t, ['--out', out]);
  const recorded = run(script('lot'), [out, '--record', 'demandes-e2', '--ticket', 'acme/app#42']);
  assert.equal(recorded.code, 0, recorded.output);
  assert.deepEqual(readJson(join(ui, 'sources', 'demandes', 'feature.json')).tickets, [{ ref: 'acme/app#42', screens: ['e2'] }]);

  const unknown = run(script('lot'), [out, '--record', 'demandes-e9', '--ticket', 'X']);
  assert.equal(unknown.code, 1);
  assert.match(unknown.output, /No ticket "demandes-e9" in the lot \(lot: demandes, demandes-e1, demandes-e2\)/);
  assert.equal(run(script('lot'), [out, '--record', 'demandes-e1']).code, 2, 'référence manquante');

  const index = readJson(join(out, 'tickets.json'));
  index.tickets[1].record.file = '../../outside.json';
  writeFileSync(join(out, 'tickets.json'), JSON.stringify(index));
  assert.match(run(script('lot'), [out, '--record', 'demandes-e1', '--ticket', 'X']).output, /outside its project/);
  delete index.root;
  writeFileSync(join(out, 'tickets.json'), JSON.stringify(index));
  assert.match(run(script('lot'), [out, '--record', 'demandes-e1', '--ticket', 'X']).output, /\(written by an older version\): build it again/);

  const empty = tempDir(t);
  assert.match(run(script('lot'), [empty]).output, /No ticket lot in/);
  assert.equal(run(script('lot'), []).code, 2);
});

test('github.mjs : usage et ticket illisible, sans appeler GitHub', () => {
  const usage = run(script('github'), []);
  assert.equal(usage.code, 1);
  assert.match(usage.output, /Usage: node github\.mjs show <ticket>/);
  const unreadable = run(script('github'), ['show', 'pas un ticket']);
  assert.equal(unreadable.code, 1);
  assert.match(unreadable.output, /Unreadable ticket: pas un ticket/);
});

test('vagues du lot : en parallèle ce qui ne s\'attend pas, sans les parents, et les cycles signalés', (t) => {
  const lot = [
    { id: 'composants' },
    { id: 'demandes' },
    { id: 'demandes-e1', parent: 'demandes', depends: ['composants'] },
    { id: 'demandes-e2', parent: 'demandes', depends: ['composants', 'demandes-e1'] },
    { id: 'clients', depends: ['composants', 'ACME-9'] },
  ];
  assert.deepEqual(lotWaves(lot), { waves: [['composants'], ['demandes-e1', 'clients'], ['demandes-e2']], cycle: [] }, 'une dépendance hors du lot n\'attend rien');
  assert.deepEqual(lotWaves([{ id: 'a', depends: ['b'] }, { id: 'b', depends: ['a'] }, { id: 'c' }]), { waves: [['c']], cycle: ['a', 'b'] });

  const { ui, dir } = lotOf(t);
  const index = readJson(join(dir, 'tickets.json'));
  index.tickets.find((x) => x.id === 'demandes-e1').depends = ['demandes-e2'];
  writeFileSync(join(dir, 'tickets.json'), `${JSON.stringify(index, null, 2)}\n`);
  assert.match(run(script('lot'), [ui]).output, /^ {2}WARNING: dependency cycle, no wave can take demandes-e1, demandes-e2: fix their depends\.$/m);
});

test('verify.mjs : tests affaiblis, erreurs masquées ou avalées, TODO, depuis le point de départ de la branche', (t) => {
  const repo = tempDir(t);
  const write = (path, text) => {
    mkdirSync(join(repo, path, '..'), { recursive: true });
    writeFileSync(join(repo, path), text);
  };
  git(repo, 'init', '-q', '-b', 'main');
  write('src/total.ts', 'export function total(lignes: number[]) {\n  return lignes.reduce((a, b) => a + b, 0);\n}\n');
  write('src/total.test.ts', "it('RF-1 · additionne', () => {\n  expect(total([1, 2])).toBe(3);\n  expect(total([])).toBe(0);\n});\nit('RF-2 · ignore les négatifs', () => {\n  expect(total([-1])).toBe(0);\n});\n");
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'base');
  git(repo, 'checkout', '-qb', 'ticket');
  const cwd = { cwd: repo };

  write('src/remise.ts', 'export const remise = (x: number) => x * 0.9;\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'remise');
  const clean = run(script('verify'), ['--strict'], cwd);
  assert.equal(clean.code, 0, clean.output);
  assert.match(clean.output, /^Changes since main \([0-9a-f]{7}\): 1 file\(s\), 0 test file\(s\)\.$/m);
  assert.match(clean.output, /No test weakened, no error hidden, no TODO added\./);

  write('src/total.test.ts', "it.skip('RF-1 · additionne', () => {\n  expect(total([1, 2])).toBe(3);\n});\n");
  write('src/total.ts', 'export function total(lignes: number[]) {\n  // TODO: arrondir\n  try { journal(); } catch {}\n  // @ts-expect-error\n  return lignes.reduce((a, b) => a + b, 0);\n}\n');
  write('src/neuf.test.ts', "it.only('seul', () => {});\n");
  write('src/__snapshots__/total.test.ts.snap', 'exports[`total`] = `3`;\n');
  const weak = run(script('verify'), ['--strict', '--base', 'main'], cwd);
  assert.equal(weak.code, 1, weak.output);
  for (const line of [
    /^ {2}- skip: src\/total\.test\.ts:1: test disabled or left to do · it\.skip\('RF-1 · additionne'/m,
    /^ {2}- removed: src\/total\.test\.ts: test removed · RF-2 · ignore les négatifs$/m,
    /^ {2}- asserts: src\/total\.test\.ts: 2 assertion\(s\) fewer than before$/m,
    /^ {2}- only: src\/neuf\.test\.ts:1: test isolated: the others no longer run/m,
    /^ {2}- todo: src\/total\.ts:2: TODO left in the code/m,
    /^ {2}- swallowed: src\/total\.ts:3: error swallowed/m,
    /^ {2}- suppressed: src\/total\.ts:4: type or lint error hidden/m,
    /^NOTE: src\/__snapshots__\/total\.test\.ts\.snap: snapshot changed/m,
  ]) assert.match(weak.output, line);
  assert.doesNotMatch(weak.output, /removed: .*RF-1/, 'un test renommé en .skip est signalé comme désactivé, pas comme supprimé');
  const json = JSON.parse(run(script('verify'), ['--json'], cwd).output);
  assert.equal(json.findings.length, 7);
  assert.equal(run(script('verify'), [], cwd).code, 0, 'sans --strict, le rapport ne bloque pas');

  const outside = tempDir(t);
  assert.equal(run(script('verify'), [], { cwd: outside }).code, 2);
});
