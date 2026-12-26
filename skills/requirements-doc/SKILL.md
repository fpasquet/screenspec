---
name: requirements-doc
description: >-
  Rédige le cahier des charges technique d'un produit, publié en page HTML (sommaire, recherche
  par identifiant, diagrammes) et livré en Markdown, à partir de specs UI et fonctionnelles
  (projet du skill ui-specs), qui restent la référence fonctionnelle : présentation tirée du
  brief, rôles, règles et écrans repris des specs, identité visuelle, exigences non
  fonctionnelles, architecture, stack, infrastructure, risques. L'architecture est déduite des
  specs, proposée en options puis validée. Utiliser dès que la personne parle de cahier des
  charges, CDC, spécifications techniques, dossier de conception, document pour les devs,
  architecture ou stack à partir des specs, décision d'architecture (ADR) citée par le code,
  exigences non fonctionnelles, fonctionnalités réorganisées dans les specs, export des exigences
  vers l'application, changements du cahier des charges sur une branche, réflexion avant de
  trancher, dossier technique lu dans le code ou calculateur, même sans prononcer le mot « cahier
  des charges ».
license: MIT
metadata:
  author: fpasquet
  version: "9.0.1"
---

# Cahier des charges à partir des specs

Ce skill part d'un projet de specs (skill `ui-specs`) et produit le **cahier des charges** de l'équipe de développement. Les sources sont en Markdown, une par partie. Le build les assemble en deux formats :

- un document **Markdown**, pour un outil de documentation, et dont la partie utile au code s'**exporte** vers le dépôt de l'application (étape 6) ;
- une **page HTML**, publiée comme artifact ou sur un site statique : sommaire qui suit la lecture, recherche par identifiant, pastilles RF / NF / ADR / RQ, diagrammes, thème clair et sombre, boutons « Copier le Markdown », pour le document entier ou une partie. La partie fonctionnelle et UI vient des specs **par extraction**, sans réécriture ni critères d'acceptation : les specs restent la référence, et les tests du code citent leurs règles. La partie technique (architecture, stack, infrastructure) est **proposée puis validée** avec la personne. Le cahier des charges ne découpe pas en lots, ne chiffre pas et ne planifie pas les développements : ces décisions se prennent ailleurs, avec l'équipe.

Document et échanges en français. Code des scripts en anglais ; commentaires en français. `<skill>` désigne le dossier de ce skill. `<projet>` désigne le dossier du projet : `specs` quand les specs vivent dans l'application, ou son dossier dans un dépôt de specs (`references/emplacement.md`) ; les scripts se lancent depuis la racine du dépôt. Aucune dépendance : Node suffit.

**Dans le chat claude.ai** (pas d'outil Artifact multi-fichiers, bac à sable `/mnt/user-data/`) : lire d'abord `references/claude-ai.md`. Il remplace la reprise d'un projet et la publication décrites ici ; tout le reste s'applique.

## Économiser les tokens (à lire en premier)

Les specs construites d'un produit pèsent souvent plus d'1 Mo ; le cahier des charges, 150 à 300 Ko de Markdown. Règles :

1. **`<projet>/requirements/REQUIREMENTS.md` est la mémoire** : à lire en premier en reprise, en s'en contentant autant que possible. Elle contient l'avancement par source, les contraintes, les décisions encore proposées et ce qui reste à valider ; les décisions elles-mêmes sont dans `decisions/`, un fichier chacune. La tenir à jour à la fin de chaque étape, sous 150 lignes.
2. **Ne jamais lire les sources des specs** (HTML ou MDX) : `extract.mjs` en tire la matière en Markdown dans `<projet>/requirements/sources/generated/` (environ 7 fois plus court). Le modèle principal lit `generated/inventaire.md` et `<projet>/ui/CONTEXTE.md`, puis seulement les extraits utiles des fonctionnalités (par morceaux).
3. **Ne jamais lire les documents assemblés** (`<projet>/requirements/requirements.md` et `.html`, nommés par `requirements.json` → `output`), ni `<projet>/requirements/publish/`, ni l'export de l'application (`export.mjs --check` indique s'il est à jour). Pour savoir ce qui a changé sur une branche, lire l'en-tête de `changes.md` (`build.mjs --changes`, étape 5) et la sortie du script, pas le détail. Travailler dans `<projet>/requirements/sources/` (une source par partie), puis lancer `build.mjs` et `check.mjs`.
4. **Un fichier par partie** : modifier une partie, c'est modifier sa source, pas relire le document.
5. **Déléguer au bon modèle**, quand l'agent permet de choisir le modèle d'un sous-agent :

| Rôle | Modèle | Tâches |
|---|---|---|
| Conception | modèle principal | Cadrage, questions, architecture, stack, infrastructure, exigences non fonctionnelles, risques, présentation, relecture, publication |
| Exécution mécanique | modèle rapide (Haiku chez Claude) | Lancer `extract`, `build`, `check`, `export` et rendre compte des résultats |

| Tâche | À lire |
|---|---|
| Toute étape | `REQUIREMENTS.md` |
| Plan, identifiants, style | `references/plan.md` |
| Architecture, stack, infrastructure | `references/architecture.md` |
| Décisions d'architecture (ADR) | `references/decisions.md` |
| Réflexion, dossier technique, calculateur | `references/dossiers.md` |
| Emplacement des specs, export vers l'application | `references/emplacement.md`, puis l'étape 6 |
| Une PR pour les specs et le code | `developpements.md` §3 du skill `ui-specs` |
| Publication hors artifact, preview de PR | `references/publication.md` |
| Chat claude.ai | `references/claude-ai.md` |

## Étape 0 · Prérequis et préparation

Les livrables de la chaîne vivent dans le dossier du projet, dans l'application (`specs/`) ou dans un dépôt de specs : `<projet>/ui` (specs), `<projet>/requirements` (ce cahier des charges). Un projet qui suit l'ancienne disposition (`specs-ui/`, `cdc/` à la racine, `cdc.json`, `CDC.md`) se réorganise d'abord avec `migrate-layout.mjs` de `specs-ui` 3.15.0, dans l'historique du dépôt `fpasquet/skills` (voir son README) : les scripts ne lisent que `requirements.json`.

Il faut un projet de specs `ui-specs` (avec `sources/site.json`). Sinon, proposer d'abord les specs (skill `ui-specs`, du même dépôt). Le **brief** des specs (`sources/brief.mdx`), s'il existe, donne le contexte, les objectifs, le périmètre et les contraintes : la présentation l'inclut tel quel. D'autres documents fournis par la personne (notes, ancien cahier des charges) se lisent au cadrage et se citent en documents de référence.

```sh
node <skill>/scripts/init.mjs --specs <projet>/ui --out <projet>/requirements
```

Le script crée `<projet>/requirements/` (`requirements.json`, `REQUIREMENTS.md`, une source par partie avec les valeurs connues déjà remplies), un chapitre par fonctionnalité des specs dans `30-specs.md`, et lance l'extraction. Un dossier existant n'est pas écrasé : c'est une reprise.

## Étape 1 · Cadrage

Lire `<projet>/ui/CONTEXTE.md`, le brief des specs (`<projet>/ui/sources/brief.mdx`) s'il existe, et `<projet>/requirements/sources/generated/inventaire.md`. Puis demander avec **AskUserQuestion** les **contraintes** qui pèsent sur la technique et que le brief ne donne pas déjà : hébergement imposé ou souhaité, compétences de l'équipe (langages, frameworks), sécurité et conformité (SSO, données en UE, audit), volumes attendus, budget d'infrastructure, échéance. Toujours proposer une option « pas de contrainte ». Noter les réponses dans `REQUIREMENTS.md`.

## Étape 2 · Architecture, stack et infrastructure

Suivre `references/architecture.md` :

1. lire les **besoins techniques** dans les règles RF et les écrans (temps réel, événements externes, traitements longs, exécution isolée, secrets, multi-tenant…), chacun rattaché à sa règle ;
2. proposer **2 ou 3 options** par décision structurante, avec une recommandation, par AskUserQuestion (4 questions par série, 2 séries au plus) ;
3. écrire chaque décision dans son fichier, `decisions/ADR-NNN-<sujet>.md` (`decisions.mjs --new`, `references/decisions.md`), puis rédiger `60-architecture.md`, `70-stack.md` et `80-infrastructure.md` (hébergement, environnements, réseau, conteneurs, CI/CD, IaC et secrets, observabilité, sauvegardes, sécurité, coûts) ;
4. y dessiner les diagrammes mermaid qui concernent le produit (`references/architecture.md` §7) : contexte, conteneurs, flux, données, cycle de vie des objets à statuts, déploiement, pipeline.

Rien de technique ne s'écrit comme décidé sans validation : une recommandation non tranchée est notée « à valider ». Une question qui demande une analyse avant de trancher (coûts, faisabilité, plusieurs pistes) passe d'abord par une réflexion, et un sujet à expliquer en détail par un dossier (`references/dossiers.md`).

## Étape 3 · Présentation, rôles, interface et exigences

La partie 3 (`30-specs.md`) ne se rédige pas : elle inclut, par fonctionnalité, les règles, les écrans et leur statut extraits des specs. Une règle floue ou un manque se corrige dans les specs (skill `ui-specs`), puis `extract.mjs` le reprend ; en attendant, c'est un point « À valider ». Le modèle principal rédige :

- `10-presentation.md` : les sous-parties 1.2 à 1.5 incluent le brief des specs (`<!-- include: generated/brief-contexte.md -->`…), à ne pas réécrire ; un enjeu propre au cahier des charges se rédige après l'inclusion. Sans brief, les rédiger, et proposer d'écrire le brief dans les specs. Un cahier commencé avant le brief : remplacer le texte de ces sous-parties par les inclusions ;
- `20-utilisateurs.md` (matrice des rôles depuis les RF) ;
- `40-interface.md` (principes, composants, cible et formats, accessibilité ; les tokens sont générés) ;
- `50-exigences-non-fonctionnelles.md` (chiffrées, en reprenant d'abord les valeurs des specs).

## Étape 4 · Risques et décisions

Les risques **RQ-xx** vont dans `95-risques.md` (partie 9 ; les points ouverts des specs y sont inclus automatiquement), les décisions produit datées dans `99-annexes.md` (partie 10). Ce qui reste à livrer se lit dans les statuts d'implémentation de l'inventaire, quand les specs les suivent.

## Étape 5 · Construire, contrôler, publier

```sh
node <skill>/scripts/build.mjs <projet>/requirements
node <skill>/scripts/check.mjs <projet>/requirements
```

`check.mjs` signale ce qui manque ou casse : parties, gabarits `{{…}}`, liens internes, identifiants non définis ou en double, fonctionnalités et écrans des specs non couverts, diagrammes que mermaid ne sait pas rendre, registre des décisions incohérent. Corriger jusqu'à ce qu'il ne reste aucun problème.

Le build écrit trois fichiers :

- `<projet>/requirements/requirements.md` : le document Markdown ;
- `<projet>/requirements/requirements.html` : la page complète, ouvrable en local, avec les diagrammes rendus ;
- `<projet>/requirements/publish/requirements.html` : la même page sans enveloppe, pour l'outil Artifact (hors du dépôt git : elle se régénère).

On versionne les sources, `decisions/`, `requirements.md`, `sources/generated/` et `.published.json` ; `requirements.html`, `publish/` et `changes.*` restent hors du dépôt (`.gitignore` donné dans `references/emplacement.md` §2).

**Changements sur une branche** (revue des specs d'une PR, ou ce qui reste à développer) :

```sh
node <skill>/scripts/build.mjs <projet>/requirements --changes [<ref>]   # défaut : la branche par défaut (origin/HEAD)
```

Le build écrit aussi `changes.md` et `changes.html` : identifiant par identifiant (RF, NF, ADR, RQ), ce qui est ajouté, modifié (avant et après, mots changés surlignés dans la page), retiré ou supprimé depuis le point de départ de la branche, y compris les modifications qui ne sont pas encore dans un commit, puis le texte modifié hors identifiants, par section. Un identifiant supprimé est signalé : il ne doit jamais disparaître. `stage.mjs` du skill `ui-specs` reprend la page dans le site statique et l'en-tête dans le résumé de la PR.

**Publier.** Selon la publication choisie (`references/publication.md`) : sur un **site statique**, la CI construit et déploie (`requirements.json` → `url` note l'adresse) ; dans un **artifact**, ci-dessous.

Dans le chat claude.ai, publier la version autonome de `requirements.html` et livrer `requirements.md` (`references/claude-ai.md` §3) au lieu de ce qui suit.

**Publier `<projet>/requirements/publish/requirements.html` avec l'outil Artifact** (`prepare-publish.mjs <projet>/requirements` indique s'il y a quelque chose à publier et vers quelle URL). Le titre vient de la balise `<title>`, et l'outil rend les diagrammes `mermaid` lui-même. Republier ce même fichier garde l'URL ; la noter dans `requirements.json` → `artifacts.requirements` et dans `REQUIREMENTS.md`, puis lancer `prepare-publish.mjs <projet>/requirements --confirm` (empreinte dans `.published.json`, à versionner). `--check` indique si l'artifact est en retard sur la page locale. La page ne peut pas faire télécharger de fichier (le lecteur l'interdit) : le Markdown se récupère par les boutons « Copier », ou dans le fichier `.md` local. Mettre à jour la version et le statut dans `00-titre.md` à chaque publication notable.

## Étape 6 · Exporter vers le dépôt de l'application

Depuis un **dépôt de specs**, l'export est la seule partie du cahier des charges que voit le code : ses risques et ses annexes n'ont rien à y faire. Quand les specs sont dans l'application, il est facultatif : le code et les agents lisent le cahier des charges sur place (`sources/`, dont `sources/generated/feature-<feature>.md`), à côté des specs. Un export y sert encore à donner un dossier court (`--to docs/requirements`, accepté dans le même dépôt hors de `specs/`), et se versionne avec le code qu'il accompagne. L'application reçoit ce dont le code et ses tests ont besoin, en Markdown généré, un fichier par partie et par fonctionnalité :

```sh
node <skill>/scripts/export.mjs <projet>/requirements --to ../<app>/docs/requirements   # la première fois
node <skill>/scripts/export.mjs <projet>/requirements                                   # ensuite (requirements.json → export.to)
node <skill>/scripts/export.mjs <projet>/requirements --check                           # l'application est-elle à jour ?
```

- **Parties exportées** : `requirements.json` → `export.parts`, par défaut 10 à 80 (présentation, rôles, specs par fonctionnalité, interface, exigences non fonctionnelles, architecture, stack, infrastructure). Le titre, les risques et les annexes restent internes.
- **Rester interne dans une partie exportée** : encadrer le passage de `<!-- export:skip -->` et `<!-- /export:skip -->` (les coûts de 8.10, déjà encadrés dans le gabarit). Le script signale ce qui ressemble encore à un coût : lire ses notes avant le premier export (`--check` les affiche sans rien écrire), et quand une partie exportée change.
- **Produit** : un `README.md`, un fichier par partie, `features/<feature>.md` par fonctionnalité (règles, écrans, statut) et `export.json` (empreintes) ; l'en-tête d'`export.mjs` détaille les liens réécrits.
- **Dans l'application**, ces fichiers se versionnent dans le même changement que le code qu'ils concernent, et ne s'y modifient jamais : dans sa CI, `export.mjs --verify docs/requirements` signale un fichier modifié à la main ou supprimé (code de sortie 1). Les modèles de CI de l'application (`templates/ci/` du skill `ui-specs`) le lancent.
- **Chemins** : le chemin relatif d'`export.to` suppose le clone de l'application à côté du dépôt de specs ; sinon, passer `--to`. Une destination hors d'un dépôt git, ou un dossier qui ne vient pas d'un export, est refusée sauf `--force`.

## Specs modifiées

Relancer `extract.mjs <projet>/requirements` (la partie fonctionnelle se met à jour seule), puis `check.mjs` : il signale les nouveaux écrans absents et les liens cassés. Mettre à jour les exigences, les décisions et les risques que les changements touchent ; noter la nouvelle version. Puis `export.mjs`, si l'application a un export.

## Réorganiser les fonctionnalités

Après `regroup.mjs` du skill `ui-specs`, qui a rangé les écrans dans leurs nouvelles fonctionnalités :

```sh
node <skill>/scripts/regroup.mjs <projet>/requirements --dry-run
node <skill>/scripts/regroup.mjs <projet>/requirements
```

- Les règles gardent leur identifiant (`data-rf` des specs) : le code et les tests n'ont rien à changer.
- `30-specs.md` et le titre suivent les fonctionnalités.
- Mettre à jour `REQUIREMENTS.md`, puis lancer `build.mjs` et `check.mjs`, et monter la version. `export.mjs` remplace dans l'application les fichiers des anciennes fonctionnalités.

Un cahier des charges d'avant la version 4.0.0 (lots, estimations, planning) se reprend avec requirements-doc 4.x (`regroup.mjs` : [9ce88a5](https://github.com/fpasquet/specfirst/tree/9ce88a5/skills/requirements-doc)).

Un cahier des charges d'avant la version 9.0.0 (décisions **DT** rédigées dans la partie 6.7) : chacune devient un fichier du registre, au même numéro (`references/decisions.md` §6) ; `check.mjs` signale les identifiants `DT-` restants.

Un cahier des charges d'avant la version 8.0.0 (critères d'acceptation **CA**) : `regroup.mjs` retire de `30-specs.md` les inclusions des critères, puis `sources/features/` se supprime. Un test qui citait un critère cite la règle qu'il vérifie.

## Réflexions, dossiers et calculateurs

Trois livrables facultatifs, à côté du cahier des charges, qui préparent ou expliquent une décision sans la remplacer : une **réflexion** (`<projet>/reflexions/<sujet>.md`) analyse une question ouverte avant de la trancher, un **dossier** (`<projet>/dossiers/<sujet>.html`) explique un sujet technique lu dans le code, un **calculateur** (`<projet>/calculateurs/<sujet>.html`) chiffre un coût ou un dimensionnement. Contenu, en-tête et publication : `references/dossiers.md`. Les specs et le cahier des charges font foi.

## Maintenir pendant les développements

Le cahier des charges vit dans `<projet>/requirements/`, dans l'application ou dans un dépôt de specs, dont l'application reçoit alors l'export (étape 6). Il suit les specs, qui suivent l'implémentation (skill `ui-specs`, étape 7) ; dans l'application, ses changements passent par la PR de l'évolution, avant son code (`developpements.md` §3 du skill `ui-specs`). Un dossier suit le code de la même façon (`references/dossiers.md` §2). Les développeurs et le client lisent le document complet dans l'artifact ou sur le site statique.

**Identifiants stables.** Le code et les tests citent les identifiants **RF-…** (règles des specs), **NF-…** et **ADR-…** : un identifiant ne change jamais de sens et n'est jamais réutilisé.

- Les règles **RF** sont numérotées dans les specs (skill `ui-specs`) : une nouvelle règle va à la fin, une règle abandonnée reste, barrée et marquée « Retirée ».
- Une exigence **NF** ou un risque **RQ** abandonné reste, barré et marqué « Retiré (date, raison) ». Une exigence modifiée garde son numéro si la vérification reste la même ; sinon elle est retirée et remplacée.

**Décisions d'architecture.** Les décisions **ADR-…** forment un registre, un fichier par décision dans `<projet>/requirements/decisions/` (`references/decisions.md`) : le cahier des charges les reprend en 6.7, l'export dans `architecture.md`. Une décision prise pendant les développements s'y écrit aussi, au statut « proposée », dans la PR qui l'applique, et une personne l'accepte : un agent ne l'accepte jamais lui-même. Une décision qui ne tient plus est remplacée ou abandonnée, jamais supprimée. Le code cite celle qu'il applique (« ADR-003 : … ») ; `decisions.mjs --strict`, dans les modèles de CI de l'application, signale une citation inconnue, remplacée, abandonnée ou encore proposée.

**Traçabilité avec le code.** Un test cite la règle qu'il vérifie dans son nom (« RF-CONN-03 · refuse une clé d'API »), ou l'exigence (« NF-04 · … »). La couverture des règles se mesure sur les specs, avec `trace.mjs` du skill `ui-specs` (`developpements.md` §4) : règles testées, seulement référencées ou non couvertes, identifiants inconnus ou retirés, règles livrées sans test.

**Tickets.** Ils viennent des specs (`tickets.mjs` du skill `ui-specs`), et le skill `tickets` les envoie. Les exigences non fonctionnelles et les décisions d'architecture ne font pas de ticket : ce sont des conditions de « terminé », que l'équipe rappelle dans ses tickets.

**À chaque évolution** : réextraire, mettre à jour les exigences, les décisions et les risques touchés, `build` (`--changes` pour la relire), `check`, monter la version dans `00-titre.md`, publier, versionner avec les specs (sources, Markdown construit, `.published.json`), puis, s'il y a un export, lancer `export.mjs` et versionner le résultat avec le code concerné (dans la même PR, quand les specs sont dans l'application).
