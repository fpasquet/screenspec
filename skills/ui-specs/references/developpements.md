# Pendant les développements

Une fois les développements lancés, les specs restent **la référence** : elles décrivent ce que l'application fait, écran par écran, et suivent l'implémentation. Lu aux étapes 6 et 7 du `SKILL.md`.

## Sommaire

1. Statut d'implémentation
2. Écarts constatés pendant le développement
3. Specs dans l'application : une PR pour les specs et le code
4. Ce que reçoit le code
5. Préparer les développements

## 1. Statut d'implémentation

L'activer dans `sources/site.json` (`"implementation": true`), puis le tenir à jour dans le `feature.json` de chaque fonctionnalité :

```json
"status": { "e1": "done", "e2": "doing", "e3": { "status": "gap", "note": "Codex pas encore pris en charge" }, "e4": "change", "e4d": "todo" }
```

- Valeurs : `todo` (À développer, par défaut), `doing` (En cours), `done` (Livré), `change` (À faire évoluer : l'écran est livré, mais des états ajoutés ou retouchés restent à développer ; la note précise lesquels), `gap` (Écart : l'application diffère des specs ; la note précise en quoi). Un statut change dès qu'on l'apprend, par exemple `doing` quand une demande cite un écran en développement.
- **`status.mjs --set`** écrit le statut sans retoucher `feature.json` à la main : `node <skill>/scripts/status.mjs <projet>/ui --set e2=done`, ou `--set e2=gap --note "…"`. `gap`, et `change` sur un écran, demandent leur note ; un écran passé en `done` perd les statuts de ses états ; `todo` retire la clé d'un écran. Sans option, `status.mjs` dit où en est le projet (ci-dessous, §5).
- Un état peut porter son propre statut, sous son identifiant (`"e4d": "todo"`) : un écran livré auquel on ajoute un état passe en `change` ; l'état ajouté est marqué `todo`, un état retouché `change`, et les autres restent « Livré ». Une fois tout développé, l'écran repasse en `done` et les statuts d'état sont retirés. Un écran `change` dont aucun état n'a son statut est signalé par `build.mjs` : tous ses états s'afficheraient « Livré ». Sa note s'affiche après « À faire évoluer » : elle commence par les états qui évoluent et ce qui change (« E5b : … »), puis, s'il le faut, « Déjà livré : … » sans liste d'états, pour qu'un état inchangé n'y apparaisse pas comme à faire évoluer.
- Le build remplace le badge « Nouveau » de chaque état par le statut (celui de l'état s'il en a un, sinon celui de l'écran), met une pastille dans la navigation et affiche l'avancement sur l'index des fonctionnalités et l'accueil. L'accueil résume les **changements à venir** : par fonctionnalité, les écrans non livrés avec leur statut et leur note, les états à développer d'un écran qui évolue, le ticket de chaque écran (`feature.json` → `tickets`) et la dernière entrée du journal. Sans statut d'implémentation, il les tire des badges « Nouveau » et « Modifié » des états : les poser avec soin sur un produit existant (« Existant » pour un état inchangé). Le cahier des charges reprend les statuts à l'extraction.
- Le statut vit dans `feature.json`, pas dans le frontmatter des sources MDX (`build.mjs` y refuse `status` et `note`) : il suit le code, pas la conception. Le mettre à jour ne touche aucune source d'écran : le diff des specs reste celui de la conception. Une variante a sa propre clé (`"e5-a": "todo"`). Un état renommé ou retiré laisse la sienne : `build.mjs` signale un statut qui ne nomme plus aucun écran ni état.

## 2. Écarts constatés pendant le développement

**Pour repérer les écarts**, la recette de conformité du skill `ui-audit` (`conform.mjs`) met chaque écran livré face à sa maquette, au même format, avec les libellés absents de part et d'autre.

**Un écart constaté pendant le développement** est tranché par une personne (un agent propose la décision, il ne la prend pas), puis reporté dans les specs : dans la PR qui livre le code quand les specs sont dans l'application (§3), sinon dans le dépôt de specs, avec un commit qui cite la PR de code :

1. **Le code a raison** (contrainte technique, meilleure idée validée) : modifier les sources de l'écran, incrémenter l'itération et noter au journal de la fonctionnalité « aligné sur l'implémentation », avec la raison. Garder les identifiants (écrans, états, numéros de règles) : le code et les tests les citent.
2. **Les specs ont raison** : le code est corrigé ; d'ici là, statut `gap` avec une note.
3. **Question ouverte** : point ouvert de la fonctionnalité et de `CONTEXTE.md`, statut `gap`.

Puis, dans l'ordre :

- reconstruire les specs ;
- réextraire le cahier des charges et ajuster les exigences touchées, s'il y en a un (skill `requirements-doc`, « Maintenir ») ;
- publier les artifacts concernés (`prepare-publish.mjs … --check` indique lesquels sont en retard), s'il y en a ;
- versionner les sources et les `.published.json` dans le même commit (un livrable pas encore publié n'en a pas) ;
- dans le code, régénérer l'export du cahier des charges s'il y en a un (`export.mjs`) et, si l'identité a changé, la copie des tokens (`tokens.mjs`), dans la PR de code si elle est encore ouverte (la demander si elle n'est pas connue), sinon dans une PR suivante.

Le code suit les specs, jamais l'inverse : dans une PR comme d'une PR à l'autre, l'ordre est specs, cahier des charges, publication, puis code, export et tokens.

**Numérotation stable.** Une règle fonctionnelle garde son numéro : une nouvelle règle va à la fin de la liste, une règle abandonnée reste avec la mention « Retirée ». Un écran ou un état retiré garde son identifiant réservé. Le site affiche l'identifiant de chaque règle (`RF-DEMA-01`, tiré de sa place ; `data-rf` après un regroupement), que citent le code, les tests, les tickets et le cahier des charges.

## 3. Specs dans l'application : une PR pour les specs et le code

Une évolution passe par **une seule PR**, qui porte les specs puis le code qui les livre. Une fois la PR fusionnée, l'écran est livré et les specs décrivent ce que fait l'application : ni branches empilées, ni rebase, ni PR de statut à part.

1. **Les specs d'abord.** Créer la branche depuis la branche principale à jour, nommée selon la convention du dépôt (`feat/<sujet>`). Modifier les specs (skills de specfirst), reconstruire, vérifier, puis les commiter à part (`docs(specs): …`). Un écran ajouté ou retouché prend le statut `todo` ou `change` (§1).
2. **La relecture des specs.** Ouvrir la PR en brouillon dès ce commit. Sa description donne le lien de la preview et le résumé des changements (`site/_changes/summary.md`, ou `changes.md` de `stage.mjs`), que la CI peut publier elle-même (`publication.md` §3). Le métier lit la **vue des changements**, pas le diff : `build.mjs specs/ui --changes` ne montre que les états d'écran ajoutés, modifiés ou retirés, avec leur version d'avant et les textes modifiés, et `build.mjs specs/requirements --changes` (skill `requirements-doc`) les changements du cahier des charges, s'il y en a un. Les retours passent par les commentaires de la PR. Le code commence une fois les specs validées et sans point ouvert bloquant.
3. **Le code ensuite**, dans ses propres commits sur la même branche : le code, les tests qui citent les règles qu'ils vérifient (§4), la copie des tokens si l'identité change (`tokens.mjs` du skill `design-system`) et, s'il y en a un, l'export du cahier des charges (§4). Les développeurs relisent le code sans les maquettes : `git diff origin/main... -- . ':!specs'`, ou le filtre de fichiers de la forge.
4. **Statuts et écarts dans la même PR.** Un écart tranché (§2) devient un commit de specs sur la branche. Avant la fusion, l'écran livré passe en `done` (`status.mjs --set`, §1).

**Une PR qui ne touche que les specs** reste naturelle quand aucun code ne suit tout de suite : cadrage d'une fonctionnalité, réorganisation (`regroup.mjs`), correction de texte. Les tickets de ses écrans livrent ensuite chacun leur code et leur statut, dans leur propre PR.

**Une équipe qui préfère séparer** specs et code (relecture métier longue, plusieurs PR de code pour une même spec) ajoute `--strict` à `pr-scope.mjs`, qui refuse alors une PR qui touche les deux. Les statuts et les écarts passent dans ce cas par une PR de specs qui cite la PR de code.

**Dans la CI de l'application** : `pr-scope.mjs specs --base origin/<base de la PR>` dit si la PR touche les specs (`specs=true`), ce qui décide du déploiement de la preview (`publication.md` §3).

L'`AGENTS.md` (ou `CLAUDE.md`) de l'application le résume en quelques lignes : « Specs et cahier des charges : `specs/` (voir `specs/README.md`), la référence fonctionnelle. Une évolution passe par une PR : les specs d'abord, relues sur la preview, puis le code, ses tests et le statut des écrans livrés. Un écart entre le code et les specs se tranche avec la personne, puis se reporte dans les specs de la même PR. »

## 4. Ce que reçoit le code

| Dans le code | D'où | Commande |
|---|---|---|
| `<styles>/tokens.css` : copie des tokens, avec sa provenance | `<projet>/ui/tokens.css` | `tokens.mjs` du skill `design-system`, dans la PR qui change le code |
| `docs/requirements/` : règles par fonctionnalité, exigences non fonctionnelles, architecture, stack | cahier des charges | `export.mjs` du skill `requirements-doc` : nécessaire depuis un dépôt de specs, **facultatif** dans l'application |

- **Specs dans l'application** : le code et les agents lisent les specs et le cahier des charges sur place (`specs/ui/sources/`, `specs/requirements/sources/`), sans export. Un export reste possible pour donner aux agents un dossier court (`export.mjs specs/requirements --to docs/requirements`). La copie des tokens reste une copie : une identité modifiée dans les specs ne change l'application qu'à la copie suivante (`tokens.mjs`).
- Des specs qui déclarent daisyUI (`sources/site.json` → `daisyui`) ne donnent rien de plus à copier : `scaffold.mjs --specs` du skill `design-system` en déduit les classes et la version de daisyUI.
- Rien d'autre : pas de maquettes dans le code. L'export et la copie sont générés et ne se modifient jamais à la main : `export.mjs --verify docs/requirements` (skill `requirements-doc`, dans la CI de l'application) et l'audit du design system (sur les tokens) le signalent.
- **Traçabilité** : un test cite la règle qu'il vérifie dans son nom (« RF-DEMA-01 · rouvre une demande résolue »). `node <skill>/scripts/trace.mjs <projet>/ui` donne, par fonctionnalité, les règles testées, seulement référencées dans le code, ou non couvertes ; il signale les identifiants cités mais définis nulle part ou retirés et, avec le statut d'implémentation, les règles livrées sans test (une règle qui cite des écrans est livrée avec eux, les autres avec toute leur fonctionnalité). Specs dans l'application : tout son dépôt est tracé, hors `specs/`. Depuis un dépôt de specs : `--code` vers un clone de l'application, ou, dans la CI de l'application, le script lancé sur un clone du dépôt de specs avec `--code .`. `--strict` sert à la CI. `--screen e2` se limite aux règles qui citent ces écrans, celles du ticket d'un écran, chacune avec sa couverture et, si elle a des exemples, le nombre de tests qui la citent ; avec `--strict`, une règle de ces écrans sans test fait échouer la commande : c'est le contrôle de fin de ticket.
- **Scénarios** : une règle qui a des exemples (« Étant donné …, quand …, alors … », `redaction-specs.md`) donne ses scénarios Gherkin : `node <skill>/scripts/scenarios.mjs <projet>/ui [--screen e2] [--out <dossier>]` écrit un fichier `.feature` par fonctionnalité, un scénario par exemple, étiqueté par sa règle (`@RF-DEMA-01`). Un fichier qui existe déjà reste tel quel, sauf avec `--force`. Les définitions des étapes s'écrivent dans l'application, avec l'outil de l'équipe (Cucumber, playwright-bdd, pytest-bdd…) ; sans outil Gherkin, chaque exemple devient un test ordinaire qui cite la règle. `trace.mjs` compte un scénario comme un test.
- **En CI** : les modèles `templates/ci/app.github.yml` (GitHub Actions) et `templates/ci/app.gitlab-ci.yml` (GitLab) se copient dans l'application. Ils lancent `trace.mjs --strict`, puis, s'il y a un export du cahier des charges, `export.mjs --verify` ; si le cahier des charges a un registre de décisions, `decisions.mjs --strict` (skill `requirements-doc`) ; si le skill `design-system` est installé, `tokens.mjs --check --strict` ; si le skill `governance` est installé, `audit.mjs --strict` (constitution `AGENTS.md`, apprentissages cités). Specs dans un dépôt à part : renseigner `SPECS_REPO` et un jeton qui lit ce dépôt. Les skills s'y installent aux versions de `skills-lock.json` de l'application, `ui-specs` compris.
- **Décisions d'architecture** : une décision prise pendant les développements s'écrit dans le registre du cahier des charges (`<projet>/requirements/decisions/`, skill `requirements-doc`), au statut « proposée », dans la PR qui l'applique (§3) ; une personne l'accepte. Le code cite la décision qu'il applique (« ADR-003 : … »), et `decisions.mjs --strict` signale une citation inconnue, remplacée, abandonnée ou encore proposée.

## 5. Préparer les développements

Quand la personne considère les specs prêtes :

- **Où en est le projet** : `node <skill>/scripts/status.mjs <projet>/ui` donne, par fonctionnalité, les écrans avec leur statut, les points ouverts bloquants qui les visent, les tickets inscrits et la couverture des règles par les tests, puis la prochaine étape : points bloquants à trancher, tickets à créer, écarts à trancher, règles livrées sans test. Il se lit à la place des sources pour reprendre un projet ou en rendre compte (`--json` pour un agent ou un outil).

- Vérifier qu'il ne reste aucun point ouvert bloquant : les points non bloquants finissent leur réponse recommandée par « (non bloquant) » (`redaction-specs.md`). Un point bloquant rend non prêts les tickets de ses écrans.
- Proposer, dans la conversation ou en fin de document, l'**inventaire des composants** : chaque composant récurrent (bouton, badge d'état, carte de demande, panneau…), ses variantes, les écrans où il apparaît. C'est la première liste de tâches front. La référence design (`site/design-system/`) liste déjà les composants de base et les templates partagés ; un composant récurrent qui doit être construit une fois pour tous les écrans gagne à devenir un template de `sources/shared/`.
- Rappeler que `tokens.css` se copie tel quel dans le CSS de l'application (Tailwind v4) et que les classes des maquettes sont réutilisables.
- Si la personne le demande, préparer les tickets : `tickets.mjs` en tire un lot, un ticket parent par fonctionnalité et un ticket court par écran, qui en dépend selon le parcours, avec les annotations et les règles comme critères d'acceptation, puis le skill `tickets` l'envoie dans l'outil de l'équipe (`tickets.md`). Pour une application à construire, `--components` ajoute en tête le ticket des composants de la référence design, dont les écrans dépendent.
