// Scripts du skill requirements-doc sur une copie de l'exemple : création du cahier des charges depuis les specs,
// build et contrôle, vue des changements sur une branche, export vers l'application et traçabilité par les tests.
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { lintMermaid } from '../skills/requirements-doc/scripts/diagrams.mjs';
import { copyExample, git, run, schema, tempDir, validate } from './helpers.mjs';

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

test('validation par écran : le cahier des charges dit qui a validé chaque écran, et ce qui est à revalider', (t) => {
  const { project, out, output } = requirements(t);
  assert.doesNotMatch(output, /NOTE: screens not validated/, "l'exemple est validé, avec la même empreinte que dans les specs");
  const generated = join(out, 'sources', 'generated');
  assert.match(readFileSync(join(generated, 'inventaire.md'), 'utf8'), /\| Implémentation \| Validation \| Specs \|\n[\s\S]*\| Demandes \| E1 \| [^\n]*\| Livré \| Validé par Nora L\. \(responsable support\) le 18\u00a0déc\.\u00a02026 \|/);
  assert.match(readFileSync(join(out, 'requirements.md'), 'utf8'), /`demandes\/e2\.html` · implémentation : \*\*[^*]+\*\* · validation : \*\*validé par Nora L\. \(responsable support\) le 18\u00a0déc\.\u00a02026\*\*/);

  // E2 retouché dans les specs : à revalider, dans l'extraction, le cahier des charges, son contrôle et ses tickets
  const mdx = join(project, 'ui', 'sources', 'demandes', '030-e2.mdx');
  writeFileSync(mdx, readFileSync(mdx, 'utf8').replace('faut-il une confirmation ?', 'une confirmation est demandée.'));
  const extract = run(script('extract'), [out]);
  assert.match(extract.output, /^NOTE: screens not validated in the specs, the requirements describe them as they stand and may still change: demandes\/e2 \(changed since validated\)\./m);
  assert.equal(run(script('build'), [out]).code, 0);
  assert.match(readFileSync(join(out, 'requirements.md'), 'utf8'), /validation : \*\*à revalider, modifié depuis sa validation par Nora L\. \(responsable support\) le 18\u00a0déc\.\u00a02026\*\*/);
  assert.match(run(script('check'), [out]).output, /^NOTE: screens not validated in the specs, to say when delivering the requirements: E2 \(à revalider\)\.$/m);
  const lot = run(script('tickets'), [out, '--no-images']);
  assert.equal(lot.code, 0, lot.output);
  assert.match(lot.output, /^NOTE: screens not validated in the specs, their tickets may still change: demandes\/e2 \(changed since validated\)\./m);
  assert.match(readFileSync(join(out, 'publish', '_tickets', 'demandes-e2.md'), 'utf8'), /^`demandes\/e2\.html` · implémentation : [^\n]* · validation : \*\*à revalider/m);

  // Sans validation inscrite ni site.json → validation : pas de colonne ni de mention
  const feature = join(project, 'ui', 'sources', 'demandes', 'feature.json');
  const { validation, ...rest } = JSON.parse(readFileSync(feature, 'utf8'));
  assert.ok(validation);
  writeFileSync(feature, JSON.stringify(rest, null, 2));
  assert.doesNotMatch(run(script('extract'), [out]).output, /NOTE/);
  assert.doesNotMatch(readFileSync(join(generated, 'inventaire.md'), 'utf8'), /Validation/);
  assert.doesNotMatch(readFileSync(join(generated, 'feature-demandes.md'), 'utf8'), /validation :/);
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

test('lot de tickets : un parent et un ticket par écran, critères répartis, inscription commune avec le lot des specs, puis évolution', (t) => {
  const { project, out } = requirements(t);
  appendFileSync(
    join(out, 'sources', '50-exigences-non-fonctionnelles.md'),
    "\n- **NF-20** · L'historique d'une demande (RF-DEMA-03) se charge en moins de 300 ms.\n- **NF-21** · Le statut d'une demande (RF-DEMA-01) se met à jour sans recharger la page.\n",
  );
  const file = join(out, 'sources', 'features', 'demandes-criteres.md');
  appendFileSync(file, "- **CA-DEMA-03** · Étant donné une réponse en brouillon, quand l'agent veut résoudre la demande, alors « Résoudre » reste désactivé (E2, règle 3).\n");
  const lot = join(out, 'publish', '_tickets');
  const result = run(script('tickets'), [out, '--url', 'https://specs.example/requirements/']);
  assert.equal(result.code, 0, result.output);
  assert.match(result.output, /3 ticket\(s\) for the new requirements:\n {2}demandes · Demandes · règles et critères d'acceptation\n {2}demandes-e1 · Demandes · E1 Liste des demandes · under demandes\n {2}demandes-e2 · Demandes · E2 Détail d'une demande · under demandes · after demandes-e1\n/);
  assert.match(result.output, /NOTE: « Demandes » E1: no acceptance criterion cites it \(E1\), its screen rules serve as criteria\./);
  assert.doesNotMatch(result.output, /NOTE: « Demandes » E2/);
  const index = JSON.parse(readFileSync(join(lot, 'tickets.json'), 'utf8'));
  assert.deepEqual(validate(schema('tickets'), index), []);
  assert.deepEqual([index.source, index.root, index.images, index.tickets[0].record, index.tickets[0].screens], ['requirements-doc', '../../..', false, { file: 'ui/sources/demandes/feature.json' }, ['e1', 'e2']]);
  assert.deepEqual(index.tickets.slice(1).map((x) => [x.id, x.scope, x.parent, x.depends ?? null, x.record]), [
    ['demandes-e1', 'screen', 'demandes', null, { file: 'ui/sources/demandes/feature.json', item: { screens: ['e1'] } }],
    ['demandes-e2', 'screen', 'demandes', ['demandes-e1'], { file: 'ui/sources/demandes/feature.json', item: { screens: ['e2'] } }],
  ]);
  // Parent : règles, écrans dans l'ordre, critères qui ne visent pas un seul écran, exigences liées
  const body = readFileSync(join(lot, 'demandes.md'), 'utf8');
  assert.match(body, /^\*\*Cahier des charges\*\* : \[3\.1 Demandes\]\(https:\/\/specs\.example\/requirements\/#31-demandes\)/);
  assert.match(body, /## Écrans\n\nUn ticket par écran, à prendre dans cet ordre :\n\n- E1 · Liste des demandes\n- E2 · Détail d'une demande \(après E1\)\n/);
  assert.match(body, /^- \[ \] \*\*CA-DEMA-01\*\* · Étant donné une demande résolue/m, 'critère à cocher');
  assert.match(body, /## Exigences, décisions et risques liés\n\n- \[NF-20\]\(https:\/\/specs\.example\/requirements\/#nf-20\) · L'historique/);
  assert.doesNotMatch(body, /CA-DEMA-03|## E1 · |<a id=|<!--/, 'le détail des écrans est dans leurs tickets');
  // Écran : sa section, son statut, comment l'atteindre, ses critères à cocher, ses règles
  const e2 = readFileSync(join(lot, 'demandes-e2.md'), 'utf8');
  assert.match(e2, /^\*\*Cahier des charges\*\* : \[E2 · Détail d'une demande\]\(https:\/\/specs\.example\/requirements\/#e2\)/);
  assert.match(e2, /^`demandes\/e2\.html` · implémentation : \*\*Écart/m);
  assert.match(e2, /\*\*Pour tester\*\* : depuis \[E1\]\(https:\/\/specs\.example\/requirements\/#e1\) au clic sur une ligne\.\n/, 'renvoi absolu avec --url');
  assert.match(e2, /## Critères d'acceptation\n\n- \[ \] \*\*CA-DEMA-03\*\* · /);
  assert.match(e2, /## Règles de l'écran\n\n1\. Statut, priorité/);
  assert.doesNotMatch(e2, /Ensuite|CA-DEMA-01|À respecter aussi/);
  // Sans critère qui le cite, les règles de l'écran servent de critères
  assert.match(readFileSync(join(lot, 'demandes-e1.md'), 'utf8'), /## Critères d'acceptation\n\nAucun critère du cahier des charges ne cite E1 : ses règles servent de critères\.\n\n- \[ \] 1\. Un onglet par statut/);
  // --by feature : le chapitre entier en un ticket
  assert.equal(run(script('tickets'), [out, '--by', 'feature', '--url', 'https://specs.example/requirements/']).code, 0);
  const single = readFileSync(join(lot, 'demandes.md'), 'utf8');
  assert.equal(single.match(/^## E1 · Liste des demandes$/gm)?.length, 1, "titre de l'écran sans répétition");
  assert.match(single, /\[E2 · Détail\]\(https:\/\/specs\.example\/requirements\/#e2\)/);

  // Specs publiées : le chapitre lie déjà chaque écran, le ticket ne double pas le lien
  const site = join(project, 'ui', 'sources', 'site.json');
  writeFileSync(site, JSON.stringify({ ...JSON.parse(readFileSync(site, 'utf8')), url: 'https://specs.example/ui/' }));
  assert.equal(run(script('extract'), [out]).code, 0);
  assert.equal(run(script('tickets'), [out]).code, 0);
  assert.match(readFileSync(join(lot, 'demandes.md'), 'utf8'), /^\*\*Specs\*\* : \[Demandes\]\(https:\/\/specs\.example\/ui\/demandes\/index\.html\)$/m);
  assert.match(readFileSync(join(lot, 'demandes-e1.md'), 'utf8'), /^\[specs\]\(https:\/\/specs\.example\/ui\/demandes\/e1\.html\) · `demandes\/e1\.html` · implémentation/m);
  assert.equal(JSON.parse(readFileSync(join(lot, 'tickets.json'), 'utf8')).tickets[2].spec, 'https://specs.example/ui/demandes/e2.html');

  // Inscrit dans les specs : le lot des specs le rappelle, comme le prochain lot du cahier des charges
  const recorded = run(script('tickets'), [out, '--record', 'demandes', '--ticket', 'ENG-7']);
  assert.equal(recorded.code, 0, recorded.output);
  assert.deepEqual(JSON.parse(readFileSync(join(project, 'ui', 'sources', 'demandes', 'feature.json'), 'utf8')).tickets, [{ ref: 'ENG-7' }]);
  assert.match(run('skills/ui-specs/scripts/tickets.mjs', [join(project, 'ui'), '--no-images']).output, /EXISTING: demandes already has ENG-7/);

  git(project, 'init', '-q');
  git(project, 'add', '.');
  git(project, 'commit', '-qm', 'base');
  writeFileSync(file, readFileSync(file, 'utf8').replace('il ne la voit pas', 'elle ne lui est jamais montrée').replace('« Résoudre » reste désactivé', '« Résoudre » reste grisé'));
  appendFileSync(file, "- **CA-DEMA-04** · Étant donné une demande, quand un agent change son statut, alors l'historique le note (RF-DEMA-03).\n");
  const nf = join(out, 'sources', '50-exigences-non-fonctionnelles.md');
  writeFileSync(nf, readFileSync(nf, 'utf8').replace('300 ms', '200 ms'));
  const changes = run(script('tickets'), [out, '--changes', 'HEAD']);
  assert.equal(changes.code, 0, changes.output);
  assert.match(changes.output, /demandes · Demandes · évolution : 2 critères modifiés, 1 critère ajouté\n {2}demandes-e2 · Demandes · E2 · évolution : 1 critère modifié · under demandes\n/);
  assert.match(changes.output, /EXISTING: demandes already has ENG-7/);
  assert.match(changes.output, /NOTE: Requirements, decisions or risks changed, without ticket: NF-20 \(modified\)/);
  const change = readFileSync(join(lot, 'demandes.md'), 'utf8');
  assert.match(change, /- Modifié · \*\*CA-DEMA-02\*\*\n {2}- avant : .*il ne la voit pas.*\n {2}- après : .*jamais montrée/);
  assert.match(change, /- Ajouté · \*\*CA-DEMA-04\*\* : à vérifier ci-dessous\./);
  assert.match(change, /## Écrans\n\nUn ticket par écran modifié, à prendre dans cet ordre :\n\n- E2 · Détail d'une demande\n/);
  assert.match(change, /## Critères d'acceptation à vérifier\n\n- \[ \] \*\*CA-DEMA-02\*\* · .*\n- \[ \] \*\*CA-DEMA-04\*\* · /);
  assert.doesNotMatch(change, /CA-DEMA-01|CA-DEMA-03/, 'seul ce qui change, hors écrans');
  // Exigences liées aux changements : NF-20 cite RF-DEMA-03, que cite le critère ajouté ; NF-21 ne touche rien qui change
  assert.match(change, /## Exigences, décisions et risques liés aux changements\n\n- \*\*NF-20\*\* · /);
  assert.doesNotMatch(change, /NF-21/);
  assert.match(body, /NF-21/, 'le ticket complet garde toutes les exigences de la fonctionnalité');
  const changeE2 = readFileSync(join(lot, 'demandes-e2.md'), 'utf8');
  assert.match(changeE2, /^Évolution du cahier des charges pour « Demandes », écran E2, depuis `HEAD`/);
  assert.match(changeE2, /\*\*Pour tester\*\* : depuis E1 au clic sur une ligne\./);
  assert.match(changeE2, /- Modifié · \*\*CA-DEMA-03\*\*\n {2}- avant : .*reste désactivé.*\n {2}- après : .*reste grisé/);
  assert.doesNotMatch(changeE2, /CA-DEMA-02|À respecter aussi/);
});
