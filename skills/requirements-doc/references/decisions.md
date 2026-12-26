# Décisions d'architecture (ADR)

Chaque décision structurante (architecture, stack, infrastructure) s'écrit dans un fichier, `<projet>/requirements/decisions/ADR-NNN-<sujet>.md`. Le registre ainsi formé est la seule source des décisions : le build les reprend toutes dans la partie 6.7, l'export les envoie à l'application avec l'architecture, et le code cite celle qu'il applique. Une décision ne s'écrit donc ni dans `REQUIREMENTS.md` ni à la main dans `60-architecture.md`.

Sommaire : 1. Le fichier · 2. Statuts · 3. Au cadrage, puis pendant les développements · 4. Le code cite ses décisions · 5. Contrôles · 6. Cahier des charges d'avant la 9.0.0

## 1. Le fichier

```sh
node <skill>/scripts/decisions.mjs <projet>/requirements --new "File dans PostgreSQL"
```

Le script crée le fichier au numéro suivant, au statut « proposée », daté du jour, depuis `templates/decision.md`. Il reste à remplir :

```markdown
# ADR-003 · File dans PostgreSQL

- **Statut** : acceptée
- **Date** : 20/11/2026
- **Justifiée par** : RF-DEMA-01, [E2](#e2), NF-04
- **Remplace** : ADR-001

## Contexte

Le besoin et les contraintes qui obligent à décider, avec les identifiants qui les portent.

## Décision

Ce qui est retenu, en une ou deux phrases à l'indicatif.

## Options écartées

- Redis : un service de plus à exploiter pour une seule file.

## Conséquences

Ce que la décision impose ou rend plus difficile : code, exploitation, coûts, décisions qui en découlent.
```

- **Nom** : `ADR-` et trois chiffres, puis le sujet en minuscules sans accents (`ADR-003-file-postgres.md`). Le titre du fichier reprend le même numéro.
- **Justifiée par** (facultatif) : les règles, écrans et exigences qui obligent à décider. `check.mjs` signale un identifiant qui n'existe pas.
- **Remplace** (facultatif) : la ou les décisions que celle-ci remplace.
- **Sections** : Contexte, Décision et Conséquences sont obligatoires ; Options écartées dit ce qui a été envisagé, ou qu'il n'y avait pas d'autre option. Une sous-partie s'écrit en `###`. Pas de diagramme dans une décision : il va dans la partie 6, 7 ou 8, que la décision cite.
- **Court** : une décision tient en une page. Une analyse longue avant de trancher est une réflexion (`references/dossiers.md`), que la décision cite.

## 2. Statuts

| Statut | Sens |
|---|---|
| `proposée` | Écrite, pas encore validée par une personne |
| `acceptée` | Validée : le code la suit |
| `remplacée par ADR-007` | Une décision acceptée prend sa place ; celle-ci reste, pour l'historique |
| `abandonnée` | Jamais appliquée, ou retirée sans remplaçante |

```mermaid
stateDiagram-v2
  state "Proposée" as Proposee
  state "Acceptée" as Acceptee
  state "Remplacée" as Remplacee
  state "Abandonnée" as Abandonnee
  [*] --> Proposee : decisions.mjs --new
  Proposee --> Acceptee : une personne valide
  Proposee --> Abandonnee : écartée
  Acceptee --> Remplacee : une décision acceptée la remplace
  Acceptee --> Abandonnee : retirée sans remplaçante
```

Il montre qu'une décision passe toujours par une personne avant d'être suivie, et qu'aucune ne disparaît.

Un numéro ne sert qu'une fois et un fichier ne se supprime jamais : une décision qui ne tient plus est remplacée ou abandonnée. Pour remplacer, la nouvelle décision note `Remplace : ADR-001` et, une fois acceptée, l'ancienne passe à `remplacée par ADR-003` dans le même changement.

## 3. Au cadrage, puis pendant les développements

- **Au cadrage** (étape 2 de `SKILL.md`) : les options se présentent à la personne (`references/architecture.md` §3). Chaque choix qu'elle fait devient un fichier au statut `acceptée` ; une recommandation qu'elle n'a pas encore tranchée reste `proposée` et se note dans « À valider » de `REQUIREMENTS.md`.
- **Pendant les développements** : une décision prise en codant s'écrit au statut `proposée`, dans la même PR que le code qui l'applique quand les specs sont dans l'application (`developpements.md` §3 du skill `ui-specs`), sinon dans une PR du dépôt de specs qui cite celle du code. La personne qui relit l'accepte ou la refuse ; un agent propose une décision, il ne l'accepte jamais lui-même.

## 4. Le code cite ses décisions

Là où il applique une décision qui ne se devine pas, le code la cite en commentaire : `// ADR-003 : la file vit dans PostgreSQL (SKIP LOCKED)`. Une décision remplacée ou abandonnée se repère ainsi dans le code.

```sh
node <skill>/scripts/decisions.mjs <projet>/requirements                     # specs dans l'application : tout le dépôt
node <skill>/scripts/decisions.mjs <projet>/requirements --code ../<app>     # depuis un dépôt de specs
node <skill>/scripts/decisions.mjs <projet>/requirements --strict            # CI : code de sortie 1 si une citation est signalée
```

Le script signale une décision citée qui n'existe pas, une décision remplacée ou abandonnée que le code suit encore, et une décision encore proposée : en CI (`--strict`, modèles de CI de l'application, `templates/ci/` du skill `ui-specs`), une PR qui applique une décision non acceptée ne passe pas. Le Markdown n'est pas lu : l'export cite toutes les décisions, remplacées comprises.

## 5. Contrôles

- `build.mjs` écrit l'index (`sources/generated/decisions.md`, à versionner) avant d'assembler : la partie 6.7 l'inclut (`<!-- include: generated/decisions.md -->`).
- `decisions.mjs` et `check.mjs` signalent un nom ou un titre mal formé, un numéro en double, un statut ou une date (`JJ/MM/AAAA`) invalide, une remplaçante absente ou pas encore acceptée, une décision acceptée qui remplace une décision encore acceptée, une section obligatoire vide, un gabarit `{{…}}` non rempli. Un numéro manquant n'est qu'une note.
- `build.mjs --changes` suit chaque décision par son identifiant : ajoutée, modifiée, remplacée ou abandonnée (comptées comme retirées).

## 6. Cahier des charges d'avant la 9.0.0

Les décisions **DT-xx** s'écrivaient dans la partie 6.7. `check.mjs` signale chaque identifiant `DT-` restant. Chacune devient un fichier au même numéro (`DT-03` donne `decisions/ADR-003-<sujet>.md`, sur le modèle de `templates/decision.md`), avec son texte, sa date et son statut (`acceptée`, ou `remplacée par ADR-…`). Puis `DT-03` devient `ADR-003` dans les sources et dans le code, et la partie 6.7 ne garde que son titre et l'inclusion de l'index.
