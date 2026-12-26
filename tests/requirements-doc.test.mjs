// Scripts du skill requirements-doc sur une copie de l'exemple : création du cahier des charges depuis les specs,
// build et contrôle, vue des changements sur une branche, export vers l'application et sa vérification.
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { lintMermaid } from '../skills/requirements-doc/scripts/diagrams.mjs';
import { copyExample, git, run, tempDir } from './helpers.mjs';

const script = (name) => `skills/requirements-doc/scripts/${name}.mjs`;

/** Copie de l'exemple et cahier des charges créé depuis ses specs. */
function requirements(t) {
  const project = copyExample(t);
  const out = join(project, 'requirements');
  const init = run(script('init'), ['--specs', join(project, 'ui'), '--out', out]);
  assert.equal(init.code, 0, init.output);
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
  assert.match(feature, /^ {2}- \*Exemple\* · Étant donné une demande en cours, quand l'agent la résout, alors elle passe en « Résolue »/m, 'exemples de la règle, en sous-puces');
  assert.doesNotMatch(feature, /seul statut\*\*[^\n]*Étant donné/, 'les exemples ne se mêlent pas au texte de la règle');
  // La partie 3 reprend les specs sans critères à rédiger
  assert.equal(readFileSync(join(out, 'sources', '30-specs.md'), 'utf8').match(/<!-- include: [^>]+ -->/g).join('\n'), '<!-- include: generated/feature-demandes.md -->');
  assert.ok(!existsSync(join(out, 'sources', 'features')), 'aucun fichier de critères');
  for (const file of ['REQUIREMENTS.md', 'requirements.json', 'requirements.md', 'requirements.html', 'publish/requirements.html']) {
    assert.ok(existsSync(join(out, file)), `${file} absent`);
  }
});

test('la présentation reprend le brief des specs, partie par partie, et suit ses changements', (t) => {
  const { project, out } = requirements(t);
  const presentation = readFileSync(join(out, 'sources', '10-presentation.md'), 'utf8');
  for (const [section, file] of [['1.2 Contexte et enjeux', 'contexte'], ['1.3 Objectifs', 'objectifs'], ['1.4 Périmètre', 'perimetre'], ['1.5 Contraintes', 'contraintes']])
    assert.match(presentation, new RegExp(`### ${section}\\n\\n<!-- include: generated/brief-${file}\\.md -->\\n`));
  const doc = readFileSync(join(out, 'requirements.md'), 'utf8');
  assert.match(doc, /<\/a>1\.2 Contexte et enjeux\s+L'équipe support d'une boutique en ligne/);
  assert.match(doc, /<\/a>1\.4 Périmètre\s+- \*\*Inclus\*\* : la file de l'équipe/);
  assert.match(doc, /<\/a>1\.5 Contraintes\s+- Les clients écrivent toujours/);

  // Le brief change : l'extraction suit ; une partie retirée des specs manque au cahier des charges, qui le signale
  const brief = join(project, 'ui', 'sources', 'brief.mdx');
  writeFileSync(brief, readFileSync(brief, 'utf8').replace(/\n## Contraintes[\s\S]*$/, '\n').replace('les statistiques de l\'équipe.', 'les statistiques de l\'équipe, les modèles de réponse ([E2](#e2)).'));
  const extract = run(script('extract'), [out]);
  assert.equal(extract.code, 0, extract.output);
  assert.match(extract.output, /removed: brief-contraintes\.md/);
  assert.match(readFileSync(join(out, 'sources', 'generated', 'brief-perimetre.md'), 'utf8'), /les modèles de réponse \(\[E2\]\(#e2\)\)\./);
  assert.match(run(script('build'), [out]).output, /WARNING: missing included files: generated\/brief-contraintes\.md/);
});

test('check signale les gabarits non remplis, et rien d’autre sur un cahier des charges neuf', (t) => {
  const { out } = requirements(t);
  const check = run(script('check'), [out]);
  assert.equal(check.code, 1, check.output);
  assert.match(check.output, /Problems \(1\):\n {2}- unfilled placeholders/);
  assert.match(check.output, /identifiers: 3 RF-…/);
});

test('build --changes : règles des specs ajoutées et modifiées depuis la branche de base, identifiant par identifiant', (t) => {
  const { project, out } = requirements(t);
  git(project, 'init', '-q');
  git(project, 'add', '.');
  git(project, 'commit', '-qm', 'base');
  // Les règles changent dans les specs ; l'extraction les reprend
  const rules = join(project, 'ui', 'sources', 'demandes', '010-regles.mdx');
  writeFileSync(rules, readFileSync(rules, 'utf8').replace("n'est visible que de l'équipe", "n'est jamais montrée au client"));
  appendFileSync(rules, '- **Une demande résolue se rouvre** si le client répond dans les 7 jours.\n');
  assert.equal(run(script('extract'), [out]).code, 0);
  const build = run(script('build'), [out, '--changes', 'HEAD']);
  assert.equal(build.code, 0, build.output);
  assert.match(build.output, /2 identifier\(s\) \(1 added, 1 modified\)/);
  const changes = readFileSync(join(out, 'changes.md'), 'utf8');
  assert.match(changes, /\*\*RF-DEMA-02\*\* · \*\*Modifié\*\*\n {2}- \*Avant\* : .*n'est visible que de l'équipe/);
  assert.match(changes, /\*\*RF-DEMA-04\*\* · \*\*Ajouté\*\*/);
});

test("export vers l'application, puis vérification de l'export dans sa CI", (t) => {
  const { out } = requirements(t);
  const app = join(tempDir(t), 'orbe-app');
  mkdirSync(app, { recursive: true });
  git(app, 'init', '-q');
  const exported = join(app, 'docs', 'requirements');
  const result = run(script('export'), [out, '--to', exported]);
  assert.equal(result.code, 0, result.output);
  for (const file of ['README.md', 'export.json', 'architecture.md', 'features/demandes.md']) {
    assert.ok(existsSync(join(exported, file)), `${file} absent`);
  }
  for (const internal of ['risques.md', 'annexes.md']) assert.ok(!existsSync(join(exported, internal)), `${internal} exporté`);
  assert.match(readFileSync(join(exported, 'features', 'demandes.md'), 'utf8'), /\*\*RF-DEMA-02\*\*/);
  const readme = readFileSync(join(exported, 'README.md'), 'utf8');
  assert.match(readme, /`trace\.mjs` du skill `ui-specs`/);
  assert.match(readme, /export\.mjs --verify docs\/requirements/);
  assert.doesNotMatch(readme, /CA-|critère/);
  assert.ok(!('screens' in JSON.parse(readFileSync(join(exported, 'export.json'), 'utf8'))));
  const check = run(script('export'), [out, '--check']);
  assert.equal(check.code, 0, check.output);
  assert.match(check.output, /is up to date/);

  const verify = run(script('export'), ['--verify', exported]);
  assert.equal(verify.code, 0, verify.output);
  assert.match(verify.output, /is intact: \d+ file\(s\) as exported/);
  writeFileSync(join(exported, 'features', 'demandes.md'), 'modifié à la main\n');
  rmSync(join(exported, 'stack.md'));
  const edited = run(script('export'), ['--verify', exported]);
  assert.equal(edited.code, 1, "l'export modifié à la main est signalé");
  assert.match(edited.output, /2 file\(s\) edited or removed since the export:\n {2}- features\/demandes\.md\n {2}- stack\.md \(removed\)/);
  assert.equal(run(script('export'), ['--verify', app]).code, 2, 'un dossier sans export.json est refusé');
});

test('regroup suit les fonctionnalités des specs et retire les critères d’un cahier des charges d’avant la 8.0.0', (t) => {
  const { out } = requirements(t);
  const part = join(out, 'sources', '30-specs.md');
  // Partie 3 d'un cahier des charges 7.x : critères inclus après l'extraction, plus un chapitre rédigé à la main
  writeFileSync(part, readFileSync(part, 'utf8').replace('<!-- include: generated/feature-demandes.md -->\n', '<!-- include: generated/feature-demandes.md -->\n\n<!-- include: features/demandes-criteres.md -->\n') + '\n### 3.2 Notifications\n\nRédigé à la main.\n');
  const regroup = run(script('regroup'), [out]);
  assert.equal(regroup.code, 0, regroup.output);
  assert.match(regroup.output, /Regroup the requirements on 1 feature\(s\) of the specs: demandes/);
  const text = readFileSync(part, 'utf8');
  assert.doesNotMatch(text, /criteres/);
  assert.match(text, /### 3\.1 Demandes\n\n<!-- include: generated\/feature-demandes\.md -->\n\n### 3\.2 Notifications\n\nRédigé à la main\./);
});

// Partie technique avec des diagrammes, dont trois que mermaid ne sait pas rendre
const ARCHITECTURE = `## 6. Architecture

### 6.2 Composants

\`\`\`mermaid
flowchart LR
  front[Front (Next.js)] --> api["API (Node)"]
\`\`\`

### 6.4 Modèle de données et cycles de vie

\`\`\`mermaid
erDiagram
  DEMANDE ||--o{ MESSAGE : "a pour réponse"
\`\`\`

\`\`\`mermaid
stateDiagram-v2
  state "Résolue" as Resolue
  [*] --> En cours
  Resolue --> [*] : rouvrir (RF-DEMA-01)
\`\`\`

\`\`\`mermaid
sequenceDiagram
  Client->>API: répond ; note
\`\`\`
`;

test('check relève les diagrammes que mermaid ne sait pas rendre, avec leur section, et compte les autres', (t) => {
  const { out } = requirements(t);
  writeFileSync(join(out, 'sources', '60-architecture.md'), ARCHITECTURE);
  assert.equal(run(script('build'), [out]).code, 0);
  const check = run(script('check'), [out]);
  assert.equal(check.code, 1, check.output);
  assert.match(check.output, /4 diagram\(s\) \(1 flowchart, 1 erDiagram, 1 stateDiagram-v2, 1 sequenceDiagram\)/);
  assert.match(check.output, /diagram under "6\.2 Composants", line 2: parentheses, brackets or quotes in an unquoted label "Front \(Next\.js\)"/);
  assert.match(check.output, /diagram under "6\.4 Modèle de données et cycles de vie", line 3: state id "En cours" with a space or a hyphen: write state "En cours" as EnCours/);
  assert.match(check.output, /line 2: semicolon in a sequence diagram/);
  assert.doesNotMatch(check.output, /relation label/, 'libellé de relation entre guillemets');
});

test('diagrammes : règles vérifiées sur mermaid 11.4.1, sans erreur signalée à tort', () => {
  const ok = [
    'flowchart TD\n  front["Front (Next.js)"] --> api',
    'flowchart TD\n  a[Équipe support : API] --> b[Détail d\'une demande]',
    'flowchart TD\n  db[(Base)] --> a([Stade]) --> b[[Sous]] --> c{Choix ?} --> d{{Hexagone}}',
    'flowchart TD\n  a -->|"appel (HTTPS)"| b\n  a -- appel (HTTPS) --> c',
    'flowchart TD\n  A@{ shape: rect, label: "x (y)" } --> b',
    '%%{init: {"theme": "neutral"}}%%\nflowchart TD\n  a --> b',
    '---\ntitle: Contexte\n---\ngraph TD\n  a --> b',
    'stateDiagram-v2\n  state "En attente client" as EnAttente\n  [*] --> ÀTraiter\n  EnAttente --> a_traiter : « Résoudre » (RF-DEMA-01)',
    'stateDiagram-v2\n  state Ouverte {\n    [*] --> EnCours\n  }\n  note right of Ouverte : visible',
    'erDiagram\n  "Pièce jointe" }o--|| DEMANDE : "jointe à"\n  PIECE-JOINTE }o..|| DEMANDE : est-liee\n  DEMANDE {\n    string statut PK\n    string[] tags\n  }',
    'sequenceDiagram\n  participant E as Équipe support\n  Équipe->>API: répond (e-mail), ticket #12',
  ];
  for (const code of ok) assert.deepEqual(lintMermaid(code), [], code);
  const broken = [
    ['flowchart TD\n  c{Choix (oui)} --> d', /unquoted label "Choix \(oui\)"/],
    ['flowchart TD\n  a -->|appel (HTTPS)| b', /unquoted label "appel \(HTTPS\)"/],
    ['flowchart TD\n  a[Le "client"] --> b[Liste [E1]]', /unquoted label "Le "client""/],
    ['stateDiagram-v2\n  [*] --> a-traiter', /state id "a-traiter"/],
    ['stateDiagram-v2\n  A --> B : règle : RF-01', /colon in the transition label/],
    ['erDiagram\n  demande ||--o{ RÉPONSE : contient', /entity "RÉPONSE" with an accent/],
    ['erDiagram\n  DEMANDE ||--o{ MESSAGE : réponse', /relation label "réponse"/],
    ['erDiagram\n  DEMANDE ||--o{ MESSAGE : a pour réponse', /relation label "a pour réponse"/],
    ['erDiagram\n  DEMANDE {\n    date créée_le\n  }', /attribute "créée_le"/],
    ['sequenceDiagram\n  Note over A: un ; deux', /semicolon/],
    ['sequenceDiagramm\n  A->>B: x', /unknown diagram type "sequenceDiagramm"/],
  ];
  for (const [code, message] of broken) assert.match(lintMermaid(code).map((e) => e.message).join('\n'), message, code);
});

/** Décision d'architecture écrite dans le registre (decisions/), comme la personne l'a validée. */
function decision(out, id, slug, title, { status = 'acceptée', fields = '', decided = 'Ce qui est retenu.' } = {}) {
  mkdirSync(join(out, 'decisions'), { recursive: true });
  const text = `# ${id} · ${title}\n\n- **Statut** : ${status}\n- **Date** : 14/10/2026\n${fields}\n## Contexte\n\nUn envoi lent ne doit pas bloquer [E2](#e2) (RF-DEMA-01).\n\n## Décision\n\n${decided}\n\n## Options écartées\n\n- Envoi direct : bloque la réponse.\n\n## Conséquences\n\nUn service de plus à exploiter.\n`;
  writeFileSync(join(out, 'decisions', `${id}-${slug}.md`), text);
}

test('décisions : une par fichier, reprises en 6.7 avec leur statut, registre contrôlé et changements suivis', (t) => {
  const { project, out } = requirements(t);
  assert.match(readFileSync(join(out, 'sources', '60-architecture.md'), 'utf8'), /### 6\.7 Décisions d'architecture\n\n<!--[^>]*-->\n<!-- include: generated\/decisions\.md -->/);
  assert.match(readFileSync(join(out, 'requirements.md'), 'utf8'), /Aucune décision d'architecture n'est encore enregistrée\./);

  // Nouvelle décision : numéro suivant, proposée, datée du jour, gabarit à remplir
  const created = run(script('decisions'), [out, '--new', 'File de messages et workers']);
  assert.equal(created.code, 0, created.output);
  assert.match(created.output, /Created .*decisions\/ADR-001-file-de-messages-et-workers\.md: ADR-001, proposed, dated \d{2}\/\d{2}\/\d{4}/);
  const draft = run(script('decisions'), [out]);
  assert.equal(draft.code, 1, 'gabarit non rempli');
  assert.match(draft.output, /ADR-001: \d+ unfilled placeholder\(s\)/);

  // Un remplacement incohérent : remplaçante absente, puis encore proposée
  decision(out, 'ADR-001', 'file-de-messages-et-workers', 'File de messages et workers', { status: 'remplacée par ADR-002', fields: '- **Justifiée par** : RF-DEMA-01, [E2](#e2)\n' });
  assert.match(run(script('decisions'), [out]).output, /ADR-001: replaced by ADR-002, which does not exist/);
  decision(out, 'ADR-002', 'file-postgres', 'File dans PostgreSQL', { status: 'proposée', fields: '- **Remplace** : ADR-001\n' });
  assert.match(run(script('decisions'), [out]).output, /ADR-001: replaced by ADR-002, which is proposée: accept it first/);
  decision(out, 'ADR-002', 'file-postgres', 'File dans PostgreSQL', { fields: '- **Remplace** : ADR-001\n' });
  decision(out, 'ADR-004', 'monolithe', 'Monolithe modulaire', { status: 'retenue' });
  const register = run(script('decisions'), [out]);
  assert.equal(register.code, 1, register.output);
  assert.match(register.output, /Register problems \(1\):\n {2}- ADR-004: status "retenue" is not one of/);
  assert.match(register.output, /NOTE: missing number\(s\): ADR-003; a decision is never deleted/);
  decision(out, 'ADR-003', 'monolithe', 'Monolithe modulaire', { status: 'abandonnée' });
  rmSync(join(out, 'decisions', 'ADR-004-monolithe.md'));
  const clean = run(script('decisions'), [out]);
  assert.equal(clean.code, 0, clean.output);
  assert.match(clean.output, /Decisions in .*decisions: 3 \(1 remplacée, 1 acceptée, 1 abandonnée\), index written\.\nCode: not scanned/);

  // Le build reprend le registre en 6.7 : tableau, puis chaque décision entière, avec sa pastille
  const build = run(script('build'), [out]);
  assert.equal(build.code, 0, build.output);
  const doc = readFileSync(join(out, 'requirements.md'), 'utf8');
  assert.match(doc, /\| \[ADR-001\]\(#adr-001\) \| File de messages et workers \| Remplacée par ADR-002 \| 14\/10\/2026 \|/);
  assert.match(doc, /- \*\*ADR-002 · File dans PostgreSQL\*\* · Acceptée, 14\/10\/2026 · remplace ADR-001\n\n {2}\*\*Contexte\.\*\* Un envoi lent/);
  assert.match(doc, / {2}\*\*Options écartées\.\*\*\n\n {2}- Envoi direct : bloque la réponse\./);
  assert.match(readFileSync(join(out, 'requirements.html'), 'utf8'), /<strong class="id id-adr" id="adr-002">ADR-002<\/strong>/);
  const check = run(script('check'), [out]);
  assert.match(check.output, /identifiers: 3 RF-…, \d+ NF-…, 3 ADR-…/);
  assert.match(check.output, /Problems \(1\):\n {2}- unfilled placeholders/, 'registre en ordre');

  // Une décision changée sur une branche se suit par son identifiant ; un ancien identifiant DT est signalé
  git(project, 'init', '-q');
  git(project, 'add', '.');
  git(project, 'commit', '-qm', 'base');
  decision(out, 'ADR-002', 'file-postgres', 'File dans PostgreSQL', { fields: '- **Remplace** : ADR-001\n', decided: 'La file passe dans PostgreSQL.' });
  const changes = run(script('build'), [out, '--changes', 'HEAD']);
  assert.equal(changes.code, 0, changes.output);
  assert.match(readFileSync(join(out, 'changes.md'), 'utf8'), /\*\*ADR-002\*\* · \*\*Modifié\*\*/);
  appendFileSync(join(out, 'sources', '70-stack.md'), '\nFile choisie en DT-03.\n');
  run(script('build'), [out]);
  assert.match(run(script('check'), [out]).output, /decision identifiers from before requirements-doc 9\.0\.0 \(1\): DT-03; each becomes decisions\/ADR-0nn-<subject>\.md/);
});

test('décisions citées dans le code : inconnue, remplacée, encore proposée ; --strict pour la CI', (t) => {
  // Specs dans l'application : specs/ui et specs/requirements, le reste du dépôt est le code
  const app = join(tempDir(t), 'app');
  mkdirSync(join(app, 'src'), { recursive: true });
  git(app, 'init', '-q');
  const project = copyExample(t);
  const out = join(app, 'specs', 'requirements');
  run('skills/requirements-doc/scripts/init.mjs', ['--specs', join(project, 'ui'), '--out', out]);
  decision(out, 'ADR-001', 'redis', 'File Redis', { status: 'remplacée par ADR-002' });
  decision(out, 'ADR-002', 'file-postgres', 'File dans PostgreSQL', { fields: '- **Remplace** : ADR-001\n' });
  decision(out, 'ADR-003', 'cache', 'Cache des listes', { status: 'proposée' });
  writeFileSync(join(app, 'src', 'queue.ts'), '// ADR-002 : la file vit dans PostgreSQL\nexport const queue = 1; // ADR-001\n// ADR-003, ADR-009\n');
  writeFileSync(join(app, 'src', 'notes.md'), 'ADR-007 cité dans du Markdown : ignoré\n');
  const report = run(script('decisions'), [out], { cwd: app });
  assert.equal(report.code, 0, report.output);
  assert.match(report.output, /Code: 1 file\(s\) scanned, 4 decision\(s\) cited \(ADR-001, ADR-002, ADR-003, ADR-009\)/);
  assert.match(report.output, /ADR-001 is replaced by ADR-002: the code still follows it \(src\/queue\.ts:2\)/);
  assert.match(report.output, /ADR-003 is still proposed: a person accepts it before the code that applies it merges \(src\/queue\.ts:3\)/);
  assert.match(report.output, /ADR-009 is cited but not in the register \(src\/queue\.ts:3\)/);
  assert.equal(run(script('decisions'), [out, '--strict'], { cwd: app }).code, 1);
  // Décision acceptée, code à jour : la CI passe
  decision(out, 'ADR-003', 'cache', 'Cache des listes');
  writeFileSync(join(app, 'src', 'queue.ts'), '// ADR-002, ADR-003\n');
  const strict = run(script('decisions'), [out, '--strict'], { cwd: app });
  assert.equal(strict.code, 0, strict.output);
  assert.match(strict.output, /No problem found\./);
});
