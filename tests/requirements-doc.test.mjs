// Scripts du skill requirements-doc sur une copie de l'exemple : création du cahier des charges depuis les specs,
// build et contrôle, vue des changements sur une branche, export vers l'application et traçabilité par les tests.
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { copyExample, git, run, tempDir } from './helpers.mjs';

const script = (name) => `skills/requirements-doc/scripts/${name}.mjs`;

const CRITERIA = `<!-- Critères d'acceptation de la fonctionnalité Demandes. -->

#### Critères d'acceptation

- **CA-DEMA-01** · Étant donné une demande résolue, quand l'agent la rouvre, alors son statut repasse à « à traiter » (RF-DEMA-01).
- **CA-DEMA-02** · Étant donné une note interne, quand le client consulte la demande, alors il ne la voit pas (RF-DEMA-02).
`;

/** Copie de l'exemple et cahier des charges créé depuis ses specs, critères de la fonctionnalité Demandes rédigés. */
function requirements(t) {
  const project = copyExample(t);
  const out = join(project, 'requirements');
  const init = run(script('init'), ['--specs', join(project, 'ui'), '--out', out, '--prototype', join(project, 'prototype')]);
  assert.equal(init.code, 0, init.output);
  writeFileSync(join(out, 'sources', 'features', 'demandes-criteres.md'), CRITERIA);
  const build = run(script('build'), [out]);
  assert.equal(build.code, 0, build.output);
  return { project, out, output: `${init.output}${build.output}` };
}

test('init extrait des specs la cible, les écrans et les règles, sans lire leurs sources', (t) => {
  const { out, output } = requirements(t);
  assert.match(output, /Extracted 1 feature\(s\), 2 screen state\(s\)/);
  const generated = join(out, 'sources', 'generated');
  const inventory = readFileSync(join(generated, 'inventaire.md'), 'utf8');
  assert.match(inventory, /\*\*Cible du produit\*\* : site ou application web responsive/);
  assert.match(inventory, /\| Demandes \| E2 \| Détail d'une demande \| \[E2\]\(#e2\) \| Écart/, 'statut et écart des specs');
  const feature = readFileSync(join(generated, 'feature-demandes.md'), 'utf8');
  assert.match(feature, /\*\*RF-DEMA-01\*\* · \*\*Une demande a un seul statut\*\*/, 'identifiant de règle tiré du MDX');
  for (const file of ['REQUIREMENTS.md', 'requirements.json', 'requirements.md', 'requirements.html', 'publish/requirements.html']) {
    assert.ok(existsSync(join(out, file)), `${file} absent`);
  }
});

test('check signale les gabarits non remplis, et rien d’autre sur un cahier des charges neuf', (t) => {
  const { out } = requirements(t);
  const check = run(script('check'), [out]);
  assert.equal(check.code, 1, check.output);
  assert.match(check.output, /Problems \(1\):\n {2}- unfilled placeholders/);
  assert.match(check.output, /identifiers: 3 RF-…/);
});

test('build --changes : critères ajoutés et modifiés depuis la branche de base, identifiant par identifiant', (t) => {
  const { project, out } = requirements(t);
  git(project, 'init', '-q');
  git(project, 'add', '.');
  git(project, 'commit', '-qm', 'base');
  const file = join(out, 'sources', 'features', 'demandes-criteres.md');
  writeFileSync(file, readFileSync(file, 'utf8').replace('il ne la voit pas', 'elle ne lui est jamais montrée'));
  appendFileSync(file, "- **CA-DEMA-03** · Étant donné une demande, quand un agent change son statut, alors l'historique le note (RF-DEMA-03).\n");
  const build = run(script('build'), [out, '--changes', 'HEAD']);
  assert.equal(build.code, 0, build.output);
  assert.match(build.output, /2 identifier\(s\) \(1 added, 1 modified\)/);
  const changes = readFileSync(join(out, 'changes.md'), 'utf8');
  assert.match(changes, /\*\*CA-DEMA-02\*\* · \*\*Modifié\*\*\n {2}- \*Avant\* : .*il ne la voit pas/);
  assert.match(changes, /\*\*CA-DEMA-03\*\* · \*\*Ajouté\*\*/);
});

test("export vers l'application, puis traçabilité des critères par ses tests", (t) => {
  const { out } = requirements(t);
  const app = join(tempDir(t), 'orbe-app');
  mkdirSync(join(app, 'tests'), { recursive: true });
  git(app, 'init', '-q');
  writeFileSync(join(app, 'tests', 'demandes.test.js'), "test('CA-DEMA-01 · rouvre une demande résolue', () => {});\n");
  const exported = join(app, 'docs', 'requirements');
  const result = run(script('export'), [out, '--to', exported]);
  assert.equal(result.code, 0, result.output);
  for (const file of ['README.md', 'export.json', 'architecture.md', 'features/demandes.md']) {
    assert.ok(existsSync(join(exported, file)), `${file} absent`);
  }
  for (const internal of ['risques.md', 'annexes.md']) assert.ok(!existsSync(join(exported, internal)), `${internal} exporté`);
  assert.match(readFileSync(join(exported, 'features', 'demandes.md'), 'utf8'), /CA-DEMA-02/);
  const check = run(script('export'), [out, '--check']);
  assert.equal(check.code, 0, check.output);
  assert.match(check.output, /is up to date/);
  const trace = run(script('trace'), [exported, '--strict']);
  assert.equal(trace.code, 0, trace.output);
  assert.match(trace.output, /demandes\s+1\s+0\s+1\s+2\s+50 %/);
  writeFileSync(join(exported, 'features', 'demandes.md'), 'modifié à la main\n');
  assert.notEqual(run(script('trace'), [exported, '--strict']).code, 0, "l'export modifié à la main est signalé");
});
