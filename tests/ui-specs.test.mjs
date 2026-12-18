// Scripts du skill ui-specs sur une copie de l'exemple : build et vues de revue, regroupement, publication, assemblage.
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { EXAMPLE, copyExample, git, readJson, run, schema, tempDir, validate } from './helpers.mjs';

const script = (name) => `skills/ui-specs/scripts/${name}.mjs`;

/** Copie de l'exemple, specs construites. */
function builtExample(t, ...args) {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const result = run(script('build'), [ui, ...args]);
  assert.equal(result.code, 0, result.output);
  return { project, ui, site: join(ui, 'site'), output: result.output };
}

test("build construit l'accueil, l'index du lot et une page par écran, sans avertissement", (t) => {
  const { site, output } = builtExample(t);
  for (const page of ['index.html', 'propositions.html', 'demandes/index.html', 'demandes/e1.html', 'demandes/e2.html']) {
    assert.ok(existsSync(join(site, page)), `${page} absent\n${output}`);
  }
  assert.doesNotMatch(output, /WARNING/, output);
  const e1 = readFileSync(join(site, 'demandes', 'e1.html'), 'utf8');
  assert.match(e1, /<meta name="specs-ui-template" content="[0-9.]+">/);
  assert.match(e1, /--color-primary/, 'les tokens du produit sont injectés');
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

test('--changes compare la branche à son point de départ, comme une PR', (t) => {
  const project = copyExample(t);
  git(project, 'init', '-q', '-b', 'main');
  git(project, 'add', '-A');
  git(project, 'commit', '-qm', 'init');
  git(project, 'checkout', '-qb', 'feat');
  const e1 = join(project, 'ui', 'sources', 'demandes', '020-e1.html');
  writeFileSync(e1, readFileSync(e1, 'utf8').replace('Liste des demandes', 'Liste des demandes ouvertes'));
  const { code, output } = run(script('build'), [join(project, 'ui'), '--changes', 'main']);
  assert.equal(code, 0, output);
  assert.match(output, /0 added, 1 modified, 0 moved, 0 removed state\(s\)/);
  const summary = readFileSync(join(project, 'ui', 'site', '_changes', 'summary.md'), 'utf8');
  assert.match(summary, /Modifié · \[E1 · Liste des demandes ouvertes\]\(demandes\/e1\.html#e1\)/);
});

test('split --new ajoute un lot vide, inscrit dans site.json et construit', (t) => {
  const project = copyExample(t);
  const ui = join(project, 'ui');
  const split = run(script('split'), ['--new', 'reporting', '--root', ui]);
  assert.equal(split.code, 0, split.output);
  assert.deepEqual(readJson(join(ui, 'sources', 'site.json')).lots, ['demandes', 'reporting']);
  const build = run(script('build'), [ui]);
  assert.equal(build.code, 0, build.output);
  assert.ok(existsSync(join(ui, 'site', 'reporting', 'index.html')), build.output);
});

test('regroup --plan écrit un plan avec un groupe par lot et liste les règles', (t) => {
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
    grouping: 'features',
    groups: [
      { name: 'file', label: 'File des demandes', screens: ['e1'] },
      { name: 'detail', label: 'Détail', screens: ['e2'] },
    ],
  }));
  const dryRun = run(script('regroup'), [ui, '--dry-run']);
  assert.equal(dryRun.code, 0, dryRun.output);
  assert.match(dryRun.output, /Regroup 1 lots into 2 groups \(features\): 3 rules, 2 open points, none lost\./);
  assert.match(dryRun.output, /Dry run: nothing written\./);
  assert.deepEqual(readJson(join(ui, 'sources', 'site.json')).lots, ['demandes']);

  const apply = run(script('regroup'), [ui]);
  assert.equal(apply.code, 0, apply.output);
  const site = readJson(join(ui, 'sources', 'site.json'));
  assert.deepEqual([site.lots, site.grouping], [['file', 'detail'], 'features']);
  assert.deepEqual(validate(schema('site'), site), []);
  for (const lot of site.lots) assert.deepEqual(validate(schema('lot'), readJson(join(ui, 'sources', lot, 'lot.json'))), [], lot);
  const rules = readdirSync(join(ui, 'sources', 'file')).filter((f) => f.includes('regles')).map((f) => readFileSync(join(ui, 'sources', 'file', f), 'utf8')).join('');
  for (const id of ['DEMA-01', 'DEMA-02', 'DEMA-03']) assert.match(rules, new RegExp(`data-rf="${id}"`), `${id} garde son identifiant`);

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
  assert.ok(published['demandes/e1.html'], 'les pages des lots sont suivies');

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
  for (const path of ['index.html', 'ui/index.html', 'ui/demandes/e1.html', 'ui/_status/index.html', '.stage.json']) {
    assert.ok(existsSync(join(out, path)), `${path} absent\n${output}`);
  }
  assert.ok(!existsSync(join(out, 'ui', '.published.json')), 'les fichiers de suivi ne sont pas copiés');
});

test('stage publie les propositions seules tant que les specs ne sont pas construites', (t) => {
  const project = join(tempDir(t), 'orbe');
  mkdirSync(join(project, 'ui'), { recursive: true });
  for (const file of ['propositions.html', 'tokens.css']) cpSync(join(EXAMPLE, 'ui', file), join(project, 'ui', file));
  const out = join(tempDir(t), 'public');
  const { code, output } = run(script('stage'), [project, out]);
  assert.equal(code, 0, output);
  assert.ok(existsSync(join(out, 'ui', 'propositions.html')), output);
  assert.match(readFileSync(join(out, 'index.html'), 'utf8'), /href="ui\/propositions\.html"/);
});
