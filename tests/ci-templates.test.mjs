// Modèles de CI de l'application (skill ui-specs, templates/ci/) : leurs commandes, lancées telles quelles sur une
// application tirée de l'exemple, passent quand tout est en ordre et échouent sur ce qu'elles doivent signaler.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { test } from 'node:test';
import { EXAMPLE, ROOT, git, run, tempDir } from './helpers.mjs';

const TEMPLATES = join(ROOT, 'skills', 'ui-specs', 'templates', 'ci');
const SKILLS = join(ROOT, 'skills');

// Valeur d'une ligne « clé: valeur  # commentaire » des modèles, sans commentaire ni guillemets
const value = (raw) => raw.replace(/\s+#.*$/, '').trim().replace(/^(['"])(.*)\1$/, '$2');
const keyValues = (block) => Object.fromEntries([...block.matchAll(/^\s+([A-Z_]+): (.*)$/gm)].map((m) => [m[1], value(m[2])]));

/** Job du modèle GitHub : variables du job, puis nom, action et commandes de chaque étape. */
function githubJob() {
  const text = readFileSync(join(TEMPLATES, 'app.github.yml'), 'utf8');
  const env = keyValues(text.match(/^ {4}env:\n((?: {6}.*\n)+)/m)[1]);
  const steps = text.split(/^ {4}steps:\n/m)[1].split(/^ {6}- /m).filter(Boolean).map((chunk) => ({
    name: chunk.match(/^(?: {8})?name: (.+)$/m)?.[1],
    uses: chunk.match(/^(?: {8})?uses: (.+)$/m)?.[1],
    run: chunk.match(/^ {8}run: \|\n((?: {10}.*\n?)+)/m)?.[1].replace(/^ {10}/gm, '') ?? chunk.match(/^ {8}run: (?!\|)(.+)$/m)?.[1],
  }));
  return { env, steps };
}

/** Job du modèle GitLab : ses variables et les lignes de son script. */
function gitlabJob() {
  const text = readFileSync(join(TEMPLATES, 'app.gitlab-ci.yml'), 'utf8');
  return {
    variables: keyValues(text.match(/^ {2}variables:\n((?: {4}.*\n)+)/m)[1]),
    script: [...text.match(/^ {2}script:\n((?: {4}- .*\n?)+)/m)[1].matchAll(/^ {4}- (.*)$/gm)].map((m) => m[1]),
  };
}

const bash = (script, cwd, env) => {
  const result = spawnSync('bash', ['-eo', 'pipefail', '-c', script], { cwd, encoding: 'utf8', env: { ...process.env, ...env } });
  return { code: result.status, output: `${result.stdout}${result.stderr}` };
};

/** Étapes du modèle GitHub qui contrôlent, lancées une à une comme sur un runner ; l'installation des skills est faite. */
function githubChecks(app, overrides = {}) {
  const { env, steps } = githubJob();
  return Object.fromEntries(steps.filter((s) => s.run && s.name !== 'Skills').map((s) => [s.name, bash(s.run, app, { ...env, SKILLS, ...overrides })]));
}

/** Décision d'architecture du registre (specs/requirements/decisions/). */
function decision(app, id, slug, status) {
  const dir = join(app, 'specs', 'requirements', 'decisions');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${id}-${slug}.md`), `# ${id} · File dans PostgreSQL\n\n- **Statut** : ${status}\n- **Date** : 14/10/2026\n\n## Contexte\n\nUn envoi lent ne bloque pas.\n\n## Décision\n\nLa file vit dans PostgreSQL.\n\n## Options écartées\n\n- Redis : un service de plus.\n\n## Conséquences\n\nLa base porte les envois.\n`);
}

/**
 * Application d'essai : specs dans specs/, export du cahier des charges, une décision d'architecture acceptée, copie des
 * tokens, constitution et apprentissage, et un test qui cite une règle, la décision et l'apprentissage.
 */
function application(t) {
  const app = join(tempDir(t), 'app');
  mkdirSync(app);
  git(app, 'init', '-q');
  cpSync(EXAMPLE, join(app, 'specs'), { recursive: true, filter: (src) => basename(src) !== 'site' });
  mkdirSync(join(app, 'src'));
  writeFileSync(join(app, 'src', 'demandes.test.ts'), "// File : ADR-001, arrondi : LRN-001\nit('RF-DEMA-01 · rouvre une demande résolue', () => {});\n");
  decision(app, 'ADR-001', 'file-postgres', 'acceptée');
  writeFileSync(join(app, 'AGENTS.md'), '# Orbe\n\n## Prêt\n\n- Le ticket cite son écran et ses règles.\n\n## Terminé\n\n- `npm test` passe.\n');
  mkdirSync(join(app, 'docs', 'learnings'), { recursive: true });
  writeFileSync(join(app, 'docs', 'learnings', 'LRN-001-arrondi.md'), "# LRN-001 · Arrondi des remises\n\n- **Date** : 14/10/2026\n- **Domaine** : Paiement\n\n## Contexte\n\nUn centime d'écart.\n\n## Leçon\n\nArrondir chaque ligne.\n\n## Où vérifier\n\n`src/demandes.test.ts`.\n");
  const requirements = join(app, 'specs', 'requirements');
  for (const [script, args] of [
    ['skills/requirements-doc/scripts/init.mjs', ['--specs', join(app, 'specs', 'ui'), '--out', requirements]],
    ['skills/requirements-doc/scripts/build.mjs', [requirements]],
    ['skills/requirements-doc/scripts/export.mjs', [requirements, '--to', join(app, 'docs', 'requirements')]],
    ['skills/design-system/scripts/tokens.mjs', [app, '--from', join(app, 'specs', 'ui')]],
  ]) {
    const result = run(script, args, { cwd: app });
    assert.equal(result.code, 0, result.output);
  }
  return app;
}

test('modèle GitHub : les contrôles passent sur une application en ordre, specs dans specs/', (t) => {
  const app = application(t);
  const { steps } = githubJob();
  assert.deepEqual(steps.map((s) => s.name ?? s.uses), ['actions/checkout@v4', 'Specs à part', 'actions/setup-node@v4', 'Skills', 'Règles et tests', 'Export du cahier des charges', "Décisions d'architecture", 'Copie des tokens', 'Gouvernance']);
  const checks = githubChecks(app);
  for (const [name, result] of Object.entries(checks)) assert.equal(result.code, 0, `${name} : ${result.output}`);
  assert.match(checks['Règles et tests'].output, /demandes +1 +0 +2 +3/);
  assert.match(checks['Export du cahier des charges'].output, /is intact/);
  assert.match(checks["Décisions d'architecture"].output, /1 decision\(s\) cited \(ADR-001\)[\s\S]*No problem found/);
  assert.match(checks['Copie des tokens'].output, /is up to date/);
  assert.match(checks.Gouvernance.output, /Learnings: 1 in docs\/learnings, last on 14\/10\/2026, 1 cited/);
  assert.doesNotMatch(checks.Gouvernance.output, /Problems/);
});

test('modèle GitHub : identifiant de règle inconnu, export ou copie des tokens modifiés à la main, décision proposée', (t) => {
  const app = application(t);
  decision(app, 'ADR-001', 'file-postgres', 'proposée');
  appendFileSync(join(app, 'src', 'demandes.test.ts'), "it('RF-DEMA-09 · règle qui n’existe pas', () => {});\n");
  appendFileSync(join(app, 'docs', 'requirements', 'features', 'demandes.md'), '\nAjout à la main.\n');
  appendFileSync(join(app, 'src', 'styles', 'tokens.css'), '/* retouche */\n');
  appendFileSync(join(app, 'src', 'demandes.test.ts'), '// LRN-009 : apprentissage jamais écrit\n');
  const checks = githubChecks(app);
  assert.equal(checks['Règles et tests'].code, 1);
  assert.match(checks['Règles et tests'].output, /defined nowhere \(1\): RF-DEMA-09/);
  assert.equal(checks['Export du cahier des charges'].code, 1);
  assert.match(checks['Export du cahier des charges'].output, /edited or removed since the export:\n {2}- features\/demandes\.md/);
  assert.equal(checks["Décisions d'architecture"].code, 1);
  assert.match(checks["Décisions d'architecture"].output, /ADR-001 is still proposed/);
  assert.equal(checks['Copie des tokens'].code, 1);
  assert.match(checks['Copie des tokens'].output, /edited by hand/);
  assert.equal(checks.Gouvernance.code, 1);
  assert.match(checks.Gouvernance.output, /LRN-009 is cited but not in docs\/learnings/);
});

test('modèle GitHub : sans export ni skill design-system ou governance, leurs contrôles ne font rien ; specs dans un dépôt à part', (t) => {
  const app = application(t);
  rmSync(join(app, 'docs', 'requirements'), { recursive: true });
  appendFileSync(join(app, 'src', 'styles', 'tokens.css'), '/* retouche */\n');
  // Skills installés : ui-specs seul
  const installed = join(tempDir(t), 'skills');
  mkdirSync(installed);
  symlinkSync(join(SKILLS, 'ui-specs'), join(installed, 'ui-specs'));
  // Specs dans un dépôt à part, récupéré dans .specs par l'étape « Specs à part »
  renameSync(join(app, 'specs'), join(app, '.specs'));
  const checks = githubChecks(app, { SKILLS: installed, SPECS_REPO: 'acme/specs' });
  for (const [name, result] of Object.entries(checks)) assert.equal(result.code, 0, `${name} : ${result.output}`);
  assert.equal(checks['Export du cahier des charges'].output, '');
  assert.equal(checks['Copie des tokens'].output, '');
  assert.equal(checks.Gouvernance.output, '', 'sans le skill governance');
  assert.equal(checks["Décisions d'architecture"].output, '', 'sans le skill requirements-doc');
  assert.match(checks['Règles et tests'].output, /demandes +1 +0 +2 +3/, 'les règles viennent de .specs/ui, le code du dépôt');
});

test('modèle GitLab : mêmes contrôles, specs dans specs/ puis dans un projet à part', (t) => {
  const app = application(t);
  const { variables, script } = gitlabJob();
  assert.equal(script[0], 'node scripts/install-skills.mjs');
  const checks = script.slice(1).join('\n');
  const passed = bash(checks, app, { ...variables, SKILLS });
  assert.equal(passed.code, 0, passed.output);
  assert.match(passed.output, /demandes +1 +0 +2 +3[\s\S]*is intact[\s\S]*1 decision\(s\) cited[\s\S]*is up to date[\s\S]*Learnings: 1 in docs\/learnings/);

  appendFileSync(join(app, 'docs', 'requirements', 'features', 'demandes.md'), '\nAjout à la main.\n');
  assert.equal(bash(checks, app, { ...variables, SKILLS }).code, 1, "l'export modifié à la main arrête le job");

  // Projet de specs à part : le clone est remplacé par le dossier déjà en place
  rmSync(join(app, 'docs', 'requirements'), { recursive: true });
  renameSync(join(app, 'specs'), join(app, '.specs'));
  assert.match(checks, /git clone --depth 1 "[^"]+" \.specs;/);
  const apart = bash(checks.replace(/git clone --depth 1 "[^"]+" \.specs;/, ':;'), app, { ...variables, SKILLS, SPECS_REPO: 'acme/specs' });
  assert.equal(apart.code, 0, apart.output);
  assert.match(apart.output, /demandes +1 +0 +2 +3[\s\S]*Decisions in \.specs\/requirements\/decisions: 1[\s\S]*1 decision\(s\) cited/);
});
