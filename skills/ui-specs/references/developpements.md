# Pendant les développements

Une fois les développements lancés, les specs restent **la référence** : elles décrivent ce que l'application fait, écran par écran, et suivent l'implémentation. Lu aux étapes 6 et 7 du `SKILL.md`.

## Sommaire

1. Statut d'implémentation
2. Écarts constatés pendant le développement
3. Specs dans l'application : une PR de specs, puis une PR de code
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

**Un écart constaté pendant le développement** est tranché, puis reporté dans les specs, jamais dans la PR de code : sur la branche de specs si sa PR est ouverte, sinon dans une PR de specs (specs dans l'application, §3), ou dans le dépôt de specs ; le commit cite la PR de code :

1. **Le code a raison** (contrainte technique, meilleure idée validée) : modifier les sources de l'écran, incrémenter l'itération et noter au journal de la fonctionnalité « aligné sur l'implémentation », avec la raison. Garder les identifiants (écrans, états, numéros de règles) : le code et les tests les citent.
2. **Les specs ont raison** : le code est corrigé ; d'ici là, statut `gap` avec une note.
3. **Question ouverte** : point ouvert de la fonctionnalité et de `CONTEXTE.md`, statut `gap`.

Puis, dans l'ordre :

- reconstruire les specs ;
- réextraire le cahier des charges et ajuster les exigences touchées, s'il y en a un (skill `requirements-doc`, « Maintenir ») ;
- publier les artifacts concernés (`prepare-publish.mjs … --check` indique lesquels sont en retard), s'il y en a ;
- versionner les sources et les `.published.json` dans le même commit (un livrable pas encore publié n'en a pas) ;
- dans le code, régénérer l'export du cahier des charges s'il y en a un (`export.mjs`) et, si l'identité a changé, la copie des tokens (`tokens.mjs`), dans la PR de code si elle est encore ouverte (la demander si elle n'est pas connue), sinon dans une PR suivante.

Le code ne modifie jamais les specs : l'ordre est specs, cahier des charges, publication, puis code, export et tokens.

**Numérotation stable.** Une règle fonctionnelle garde son numéro : une nouvelle règle va à la fin de la liste, une règle abandonnée reste avec la mention « Retirée ». Un écran ou un état retiré garde son identifiant réservé. Le site affiche l'identifiant de chaque règle (`RF-DEMA-01`, tiré de sa place ; `data-rf` après un regroupement), que citent le code, les tests, les tickets et le cahier des charges.

## 3. Specs dans l'application : une PR de specs, puis une PR de code

Une PR qui mélange specs et code se relit mal : des centaines de lignes de HTML de maquettes noient le code, et le métier ne relit pas de code. Specs et code passent donc par **deux PR**, la seconde empilée sur la première.

**PR de specs** : ne touche que `specs/`.

1. Créer la branche depuis la branche principale à jour, en la nommant selon la convention du dépôt (`docs/specs-<sujet>`, ou `specs/<sujet>`) ; titre de PR en Conventional Commits (`docs(specs): …`). Le nom n'a pas d'effet sur la CI : la portée se lit dans les fichiers (`pr-scope.mjs`), et une preview porte le numéro de la PR (`pr-<n>/`).
2. Modifier les specs (skills de specfirst), reconstruire, vérifier. Un écran ajouté ou retouché prend le statut `todo` ou `change` (§1) : la PR indique ainsi ce qui reste à développer.
3. Avant d'ouvrir la PR : `node <skill>/scripts/pr-scope.mjs specs --strict` (skill `ui-specs`) doit répondre `specs`. La description de la PR donne le lien de la preview et le résumé des changements (`site/_changes/summary.md`, ou `changes.md` de `stage.mjs`), que la CI peut publier elle-même (`publication.md` §3).
4. Les relecteurs lisent la **vue des changements** (`build.mjs specs/ui --changes`), qui ne montre que les états d'écran ajoutés, modifiés ou retirés, avec leur version d'avant et les textes modifiés, ainsi que les changements du cahier des charges (`build.mjs specs/requirements --changes` du skill `requirements-doc`, s'il y en a un). Leurs retours passent par les commentaires de la PR, sur les lignes des sources.

**PR de code** : ne touche pas `specs/`.

1. Créer la branche **depuis la branche de specs** (`git switch -c feat/<sujet> docs/specs-<sujet>`), et ouvrir la PR **vers la branche de specs** : son diff ne montre que le code. `pr-scope.mjs specs --base docs/specs-<sujet>` répond `code`.
2. Elle contient le code, les tests (qui citent les règles qu'ils vérifient, §4), la copie des tokens si l'identité change (`tokens.mjs` du skill `design-system`) et, s'il y en a un, l'export du cahier des charges (§4).
3. La PR de specs est fusionnée en premier. Si la branche de specs est supprimée à la fusion (réglage « Automatically delete head branches »), GitHub redirige la PR de code vers la branche principale ; sinon, changer sa base à la main. Après une fusion **squash** de la PR de specs, rebaser la branche de code pour en retirer les commits de specs qu'elle contient encore : `git rebase --onto origin/main docs/specs-<sujet> feat/<sujet>` (avec la branche de specs locale, d'avant sa suppression), puis `git push --force-with-lease`, avec l'accord de la personne.

**Statuts et écarts pendant l'implémentation** : jamais dans la PR de code.

- PR de specs encore ouverte : faire un commit sur la branche de specs (écart tranché, statut `doing`), puis rebaser la branche de code dessus (`git rebase docs/specs-<sujet>` depuis la branche de code).
- Le statut s'écrit avec `status.mjs --set` (§1), qui rappelle où le commiter.
- PR de specs déjà fusionnée : ouvrir une petite PR de specs qui cite la PR de code (« E5 livré, orbe-app#123 » ; « aligné sur l'implémentation, orbe-app#123 »). Les statuts `done` de plusieurs PR de code se regroupent volontiers dans une seule.

**Branche mélangée** (une PR qui touche les deux) : la séparer avant d'ouvrir la PR. Depuis la branche principale, `git switch -c docs/specs-<sujet>`, `git checkout <branche> -- specs`, puis un commit ; ensuite, créer la branche de code depuis la branche de specs, `git checkout <branche> -- . ':!specs'`, puis un commit. Vérifier les deux avec `pr-scope.mjs`.

**Dans la CI de l'application** : `pr-scope.mjs specs --base origin/<base de la PR> --strict` refuse une PR mélangée, et sa sortie (`scope=specs`) décide du déploiement de la preview (`publication.md` §3).

L'`AGENTS.md` (ou `CLAUDE.md`) de l'application le résume en quelques lignes : « Specs et cahier des charges : `specs/` (voir `specs/README.md`), la référence fonctionnelle. Une PR de specs ne touche que `specs/`. Le code se développe sur une branche créée depuis la branche de specs, dans sa propre PR qui vise cette branche, et ne touche jamais `specs/`. Un écart ou un statut se reporte sur la branche de specs, ou dans une PR de specs ultérieure. »

## 4. Ce que reçoit le code

| Dans le code | D'où | Commande |
|---|---|---|
| `<styles>/tokens.css` : copie des tokens, avec sa provenance | `<projet>/ui/tokens.css` | `tokens.mjs` du skill `design-system`, dans la PR de code |
| `docs/requirements/` : règles par fonctionnalité, exigences non fonctionnelles, architecture, stack | cahier des charges | `export.mjs` du skill `requirements-doc` : nécessaire depuis un dépôt de specs, **facultatif** dans l'application |

- **Specs dans l'application** : le code et les agents lisent les specs et le cahier des charges sur place (`specs/ui/sources/`, `specs/requirements/sources/`), sans export. Un export reste possible pour donner aux agents un dossier court (`export.mjs specs/requirements --to docs/requirements`), dans la PR de code. La copie des tokens reste une copie : l'identité modifiée dans la PR de specs ne change l'application qu'avec la PR de code.
- Des specs qui déclarent daisyUI (`sources/site.json` → `daisyui`) ne donnent rien de plus à copier : `scaffold.mjs --specs` du skill `design-system` en déduit les classes et la version de daisyUI.
- Rien d'autre : pas de maquettes dans le code. L'export et la copie sont générés et ne se modifient jamais à la main : `export.mjs --verify docs/requirements` (skill `requirements-doc`, dans la CI de l'application) et l'audit du design system (sur les tokens) le signalent.
- **Traçabilité** : un test cite la règle qu'il vérifie dans son nom (« RF-DEMA-01 · rouvre une demande résolue »). `node <skill>/scripts/trace.mjs <projet>/ui` donne, par fonctionnalité, les règles testées, seulement référencées dans le code, ou non couvertes ; il signale les identifiants cités mais définis nulle part ou retirés et, avec le statut d'implémentation, les règles livrées sans test (une règle qui cite des écrans est livrée avec eux, les autres avec toute leur fonctionnalité). Specs dans l'application : tout son dépôt est tracé, hors `specs/`. Depuis un dépôt de specs : `--code` vers un clone de l'application, ou, dans la CI de l'application, le script lancé sur un clone du dépôt de specs avec `--code .`. `--strict` sert à la CI. `--screen e2` se limite aux règles qui citent ces écrans, celles du ticket d'un écran, chacune avec sa couverture ; avec `--strict`, une règle de ces écrans sans test fait échouer la commande : c'est le contrôle de fin de ticket.
- **En CI** : les modèles `templates/ci/app.github.yml` (GitHub Actions) et `templates/ci/app.gitlab-ci.yml` (GitLab) se copient dans l'application. Ils lancent `trace.mjs --strict`, puis, s'il y a un export du cahier des charges, `export.mjs --verify` et, si le skill `design-system` est installé, `tokens.mjs --check --strict`. Specs dans un dépôt à part : renseigner `SPECS_REPO` et un jeton qui lit ce dépôt. Les skills s'y installent aux versions de `skills-lock.json` de l'application, `ui-specs` compris.
- Les ADR que l'équipe écrit pendant les développements restent dans le code, hors du dossier de l'export. Un ADR qui remplace une décision DT du cahier des charges s'y reporte (`requirements-doc`, « Maintenir pendant les développements »).

## 5. Préparer les développements

Quand la personne considère les specs prêtes :

- **Où en est le projet** : `node <skill>/scripts/status.mjs <projet>/ui` donne, par fonctionnalité, les écrans avec leur statut, les points ouverts bloquants qui les visent, les tickets inscrits et la couverture des règles par les tests, puis la prochaine étape : points bloquants à trancher, tickets à créer, écarts à trancher, règles livrées sans test. Il se lit à la place des sources pour reprendre un projet ou en rendre compte (`--json` pour un agent ou un outil).

- Vérifier qu'il ne reste aucun point ouvert bloquant : les points non bloquants finissent leur réponse recommandée par « (non bloquant) » (`redaction-specs.md`). Un point bloquant rend non prêts les tickets de ses écrans.
- Proposer, dans la conversation ou en fin de document, l'**inventaire des composants** : chaque composant récurrent (bouton, badge d'état, carte de demande, panneau…), ses variantes, les écrans où il apparaît. C'est la première liste de tâches front. La référence design (`site/design-system/`) liste déjà les composants de base et les templates partagés ; un composant récurrent qui doit être construit une fois pour tous les écrans gagne à devenir un template de `sources/shared/`.
- Rappeler que `tokens.css` se copie tel quel dans le CSS de l'application (Tailwind v4) et que les classes des maquettes sont réutilisables.
- Si la personne le demande, préparer les tickets : `tickets.mjs` en tire un lot, un ticket parent par fonctionnalité et un ticket court par écran, qui en dépend selon le parcours, avec les annotations et les règles comme critères d'acceptation, puis le skill `tickets` l'envoie dans l'outil de l'équipe (`tickets.md`). Pour une application à construire, `--components` ajoute en tête le ticket des composants de la référence design, dont les écrans dépendent.
