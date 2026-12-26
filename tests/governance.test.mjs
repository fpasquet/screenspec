// Scripts du skill governance : registre des apprentissages (learnings.mjs) et partie automatique de l'audit (audit.mjs).
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT, git, run, tempDir } from './helpers.mjs';

const script = (name) => `skills/governance/scripts/${name}.mjs`;
const template = (name) => readFileSync(join(ROOT, 'skills', 'governance', 'templates', name), 'utf8');

/** Dépôt git d'application avec une constitution remplie (gabarit sans ses {{…}}). */
function repository(t) {
  const repo = tempDir(t, 'specfirst-gov-');
  git(repo, 'init', '-q');
  const constitution = template('constitution.md')
    .split('\n')
    .filter((line) => !line.includes('{{'))
    .join('\n');
  writeFileSync(join(repo, 'AGENTS.md'), `# Orbe\n${constitution.replace(/^# .*\n/, '')}`);
  mkdirSync(join(repo, 'docs'), { recursive: true });
  writeFileSync(join(repo, 'docs', 'gouvernance.md'), template('gouvernance.md').replace('{{JJ/MM/AAAA}}', '01/12/2026'));
  return repo;
}

/** Apprentissage complet, aux champs donnés. */
function learning(repo, id, slug, title, { date = '14/10/2026', fields = '', body = true } = {}) {
  const dir = join(repo, 'docs', 'learnings');
  mkdirSync(dir, { recursive: true });
  const sections = body ? '\n## Contexte\n\nLe total différait d\'un centime (RF-FACT-04).\n\n## Leçon\n\nArrondir chaque ligne, puis additionner.\n\n## Où vérifier\n\n`src/totals.ts`.\n' : '\n## Contexte\n\n## Leçon\n';
  writeFileSync(join(dir, `${id}-${slug}.md`), `# ${id} · ${title}\n\n- **Date** : ${date}\n- **Domaine** : Paiement\n${fields}${sections}`);
}

test('learnings : --new, index, gabarit à remplir, citations inconnues, --repeat puis règle', (t) => {
  const repo = repository(t);
  const cwd = { cwd: repo };

  let { code, output } = run(script('learnings'), [], cwd);
  assert.equal(code, 2, output);
  assert.match(output, /No learnings register in docs\/learnings/);

  ({ code, output } = run(script('learnings'), ['--new', "Le total des remises s'arrondit ligne par ligne", '--domain', 'Paiement'], cwd));
  assert.equal(code, 0, output);
  const dir = join(repo, 'docs', 'learnings');
  assert.deepEqual(readdirSync(dir).sort(), ['LRN-001-le-total-des-remises-s-arrondit.md', 'README.md']);
  const created = readFileSync(join(dir, 'LRN-001-le-total-des-remises-s-arrondit.md'), 'utf8');
  assert.match(created, /^# LRN-001 · Le total des remises s'arrondit ligne par ligne$/m);
  assert.match(created, /^- \*\*Domaine\*\* : Paiement$/m);
  assert.match(created, /^- \*\*Date\*\* : \d{2}\/\d{2}\/\d{4}$/m);
  assert.match(readFileSync(join(dir, 'README.md'), 'utf8'), /\| \[LRN-001\]\(LRN-001-le-total-des-remises-s-arrondit\.md\) \| Le total des remises s'arrondit ligne par ligne \| Paiement \|/);

  // Gabarit non rempli : problème ; citation inconnue : signalée, bloquante avec --strict seulement
  mkdirSync(join(repo, 'src'));
  writeFileSync(join(repo, 'src', 'totals.ts'), '// LRN-001 : arrondir chaque ligne\n// LRN-042 : faute de frappe\n');
  ({ code, output } = run(script('learnings'), [], cwd));
  assert.equal(code, 1, output);
  assert.match(output, /LRN-001: 3 template placeholder\(s\)/);
  assert.match(output, /LRN-042 \(src\/totals\.ts:2\)/);

  learning(repo, 'LRN-001', 'le-total-des-remises-s-arrondit', "Le total des remises s'arrondit ligne par ligne");
  ({ code, output } = run(script('learnings'), [], cwd));
  assert.equal(code, 0, output);
  ({ code, output } = run(script('learnings'), ['--strict'], cwd));
  assert.equal(code, 1, output);
  writeFileSync(join(repo, 'src', 'totals.ts'), '// LRN-001 : arrondir chaque ligne\n');

  // Deuxième fois : --repeat, signalé tant que la règle n'est pas écrite, puis règle qui cite l'apprentissage
  ({ code, output } = run(script('learnings'), ['--repeat', 'LRN-001'], cwd));
  assert.equal(code, 0, output);
  assert.match(output, /It becomes a rule now/);
  assert.match(readFileSync(join(dir, 'LRN-001-le-total-des-remises-s-arrondit.md'), 'utf8'), /^- \*\*Domaine\*\* : Paiement\n- \*\*Répétée le\*\* : \d{2}\/\d{2}\/\d{4}$/m);
  ({ code, output } = run(script('learnings'), ['--strict'], cwd));
  assert.equal(code, 0, output);
  assert.match(output, /Repeated, not yet a rule \(1\)/);
  assert.match(readFileSync(join(dir, 'README.md'), 'utf8'), /\*\*à écrire\*\* \(répétée le/);

  const file = join(dir, 'LRN-001-le-total-des-remises-s-arrondit.md');
  writeFileSync(file, readFileSync(file, 'utf8').replace(/(- \*\*Répétée le\*\* : .*)/, '$1\n- **Règle** : src/AGENTS.md'));
  ({ code, output } = run(script('learnings'), [], cwd));
  assert.equal(code, 1, output);
  assert.match(output, /its rule file "src\/AGENTS\.md" does not exist/);
  writeFileSync(join(repo, 'src', 'AGENTS.md'), '# Code\n\n- Arrondir chaque ligne avant d\'additionner.\n');
  ({ code, output } = run(script('learnings'), [], cwd));
  assert.match(output, /does not cite LRN-001/);
  writeFileSync(join(repo, 'src', 'AGENTS.md'), '# Code\n\n- Arrondir chaque ligne avant d\'additionner (LRN-001).\n');
  ({ code, output } = run(script('learnings'), ['--strict'], cwd));
  assert.equal(code, 0, output);
  assert.match(output, /No problem found/);
  assert.match(readFileSync(join(dir, 'README.md'), 'utf8'), /\| `src\/AGENTS\.md` \|/);

  // Registre incohérent : nom, titre, numéro en double, date
  learning(repo, 'LRN-003', 'doublon', 'Doublon', { date: '2026-10-14' });
  writeFileSync(join(dir, 'LRN-004-doublon-bis.md'), '# LRN-003 · Doublon bis\n\n- **Date** : 15/10/2026\n\n## Contexte\n\nx\n\n## Leçon\n\ny\n');
  writeFileSync(join(dir, 'piege.md'), '# Piège\n');
  ({ code, output } = run(script('learnings'), ['--json'], cwd));
  assert.equal(code, 1, output);
  const { problems, notes } = JSON.parse(output);
  assert.ok(problems.some((p) => /LRN-003: date "2026-10-14" is not written JJ\/MM\/AAAA/.test(p)), problems.join('\n'));
  assert.ok(problems.some((p) => /its heading says LRN-003, its file name LRN-004/.test(p)), problems.join('\n'));
  assert.ok(problems.some((p) => /LRN-003 is used twice/.test(p)), problems.join('\n'));
  assert.ok(problems.some((p) => /piege\.md: the file name must be LRN-NNN/.test(p)), problems.join('\n'));
  assert.ok(notes.some((n) => /numbers not in the register: LRN-002/.test(n)), notes.join('\n'));
});

test('audit : constitution, règles des dossiers, CLAUDE.md, registres muets, dernier audit, --record', (t) => {
  const repo = repository(t);
  const cwd = { cwd: repo };
  learning(repo, 'LRN-001', 'arrondi', 'Arrondi des remises', { date: '14/10/2026' });
  symlinkSync('AGENTS.md', join(repo, 'CLAUDE.md'));

  let { code, output } = run(script('audit'), ['--today', '20/12/2026', '--strict'], cwd);
  assert.equal(code, 0, output);
  assert.match(output, /Constitution: AGENTS\.md, \d+ lines\./);
  assert.match(output, /Learnings: 1 in docs\/learnings, last on 14\/10\/2026/);
  assert.match(output, /Learnings in docs\/learnings: no new entry for 67 days/);
  assert.doesNotMatch(output, /Problems/);
  assert.doesNotMatch(output, /CLAUDE\.md sits next to AGENTS\.md/);
  assert.match(output, /Still to read yourself/);

  // Problèmes : gabarit, lien cassé, citation inconnue ; signaux : dossier trop long, CLAUDE.md qui diverge, prêt absent
  const constitution = readFileSync(join(repo, 'AGENTS.md'), 'utf8');
  writeFileSync(join(repo, 'AGENTS.md'), constitution.replace('## Prêt', '## Avant').concat('\n- Lancer : `{{commande}}`\n- Voir [le guide](docs/absent.md).\n- Voir LRN-009.\n'));
  mkdirSync(join(repo, 'api'));
  writeFileSync(join(repo, 'api', 'AGENTS.md'), `# API\n\n${Array.from({ length: 110 }, (_, i) => `- Règle ${i + 1}.`).join('\n')}\n`);
  writeFileSync(join(repo, 'api', 'CLAUDE.md'), '# API pour Claude\n\n- Une autre version des règles.\n');
  ({ code, output } = run(script('audit'), ['--today', '20/12/2026', '--json'], cwd));
  assert.equal(code, 0, output);
  const report = JSON.parse(output);
  const has = (list, re) => assert.ok(report[list].some((m) => re.test(m)), `${list} : ${re}\n${report[list].join('\n')}`);
  has('problems', /^AGENTS\.md: 1 template placeholder/);
  has('problems', /^AGENTS\.md: broken link to docs\/absent\.md/);
  has('problems', /^LRN-009 is cited but not in docs\/learnings \(AGENTS\.md:\d+\)/);
  has('alarms', /^api\/AGENTS\.md has 112 lines/);
  has('alarms', /^api\/CLAUDE\.md sits next to AGENTS\.md without pointing to it/);
  has('alarms', /^AGENTS\.md has no definition of ready/);
  assert.equal(run(script('audit'), ['--today', '20/12/2026', '--strict'], cwd).code, 1);

  // Dernier audit trop ancien, puis --record
  ({ output } = run(script('audit'), ['--today', '20/01/2027'], cwd));
  assert.match(output, /last audit on 01\/12\/2026, 50 days ago/);
  ({ code, output } = run(script('audit'), ['--today', '20/01/2027', '--record'], cwd));
  assert.equal(code, 0, output);
  assert.match(readFileSync(join(repo, 'docs', 'gouvernance.md'), 'utf8'), /^- \*\*Dernier audit\*\* : 20\/01\/2027$/m);
  assert.doesNotMatch(run(script('audit'), ['--today', '20/01/2027'], cwd).output, /last audit on/);

  // Décisions du cahier des charges : nombre et registre muet
  const decisions = join(repo, 'specs', 'requirements', 'decisions');
  mkdirSync(decisions, { recursive: true });
  writeFileSync(join(decisions, 'ADR-001-file-postgres.md'), '# ADR-001 · File dans PostgreSQL\n\n- **Statut** : acceptée\n- **Date** : 02/09/2026\n');
  ({ output } = run(script('audit'), ['--today', '20/12/2026'], cwd));
  assert.match(output, /Decisions: 1 in specs\/requirements\/decisions/);
  assert.match(output, /Decisions in specs\/requirements\/decisions: no new entry for 109 days/);
});

test('audit : sans constitution ni registre', (t) => {
  const repo = tempDir(t, 'specfirst-gov-');
  git(repo, 'init', '-q');
  const { code, output } = run(script('audit'), ['--strict'], { cwd: repo });
  assert.equal(code, 1, output);
  assert.match(output, /no constitution: write AGENTS\.md/);
  assert.match(output, /NOTE: no learnings register yet/);
  assert.match(output, /NOTE: no docs\/gouvernance\.md/);
});
