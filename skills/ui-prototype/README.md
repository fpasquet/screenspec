# ui-prototype

Skill pour agents IA (Claude Code, Cursor, Codex…) qui transforme des specs UI maquettées (skill [`ui-specs`](../ui-specs/README.md)) en **prototype cliquable** en HTML + Tailwind + Alpine.js :

- parcours principaux câblés ;
- données simulées gardées dans le navigateur, avec réinitialisation ;
- scénarios de test guidés ;
- mode démo.

Il est publié comme un artifact claude.ai multi-pages, ou sur le site statique des specs (preview par PR comprise). Le prototype suit les specs, pas le code : `drift.mjs` indique quels écrans ont changé depuis leur reprise.

## Installation

```bash
npx skills add fpasquet/screenspec --skill ui-specs ui-prototype
```

À installer avec `ui-specs`, dont il lit le projet (`<projet>/ui/`). Le README du dépôt décrit les autres modes (global, versions épinglées, CI, chat claude.ai).

## Exemples de demandes

- « Fais-moi un prototype cliquable des specs pour les tests utilisateurs. »
- « Câble le parcours de premier usage, avec un scénario guidé pour la démo de jeudi. »
- « Sur le prototype, la création de projet doit aussi marcher depuis le mobile. »
- « Les specs ont changé : remets le prototype à jour. »

## Contenu

| Chemin | Rôle |
|---|---|
| `SKILL.md` | Méthode : cadrage, scaffold, données et actions, câblage, scénarios, contrôle, publication |
| `references/alpine.md` | Conventions de câblage d'une page (états, listes, formulaires, navigation, actions, pièges) |
| `references/scenarios.md` | Écrire les scénarios, préparer un test utilisateur ou une démo |
| `references/redacteur.md` | Consigne courte des sous-agents rédacteurs (lire peu, câbler, contrôler une fois) |
| `references/emplacement.md`, `publication.md`, `claude-ai.md` | Où vit le projet, artifact ou site statique, chat claude.ai (partagés) |
| `templates/fiche.md` | Fiche de câblage d'une page (`<projet>/prototype/fiches/eN.md`) |
| `templates/store.js` | État simulé partagé (store Alpine `app`), presets, déroulé des scénarios, observations |
| `templates/assemble.js` | Assemblage des coquilles et blocs repris des specs (`data-use`, `data-slot`…) |
| `templates/chrome.html` | Panneau « Scénarios » et message de confirmation (habillage du prototype) |
| `templates/check-hook.js` | Contrôles lus par `check.mjs`, actifs avec `?check` |
| `templates/prototype.md` | Mémoire du prototype (`PROTOTYPE.md`) |
| `scripts/scaffold.mjs` | Crée `<projet>/prototype/src/` depuis `<projet>/ui/sources/` (une page par écran) |
| `scripts/build.mjs` | Construit `<projet>/prototype/site/` : accueil, une page par écran (CSS compilé), socle `proto.js`, données `data.js` ; daisyUI quand les specs le déclarent |
| `scripts/check.mjs` | Liens, presets, erreurs JS et Alpine, icônes, débordement, étapes de scénario ; planches des scénarios et des pages |
| `scripts/outline.mjs` | Résumé des états d'une page avec leurs lignes, ou des coquilles (`--shells`), pour lire peu |
| `scripts/prepare-publish.mjs` | Prépare la publication incrémentale avec l'outil Artifact (pages, `proto.js`, `data.js`) ; `--check` : artifact en retard sur le site local |
| `scripts/drift.mjs` | Écrans modifiés dans les specs depuis leur reprise dans le prototype (`--mark` après la reprise) |
| `scripts/daisyui.mjs`, `bundle.mjs`, `pack.mjs` | daisyUI dans les pages, version autonome en un seul fichier, archive du projet (partagés) |

Les fichiers marqués « partagé » sont des copies de `shared/`, à la racine du dépôt : c'est là qu'ils se modifient, avant `npm run sync`.

## Démarrage rapide

```sh
node ui-prototype/scripts/scaffold.mjs --specs <projet>/ui --out <projet>/prototype
(cd <projet>/prototype && npm install)
node ui-prototype/scripts/build.mjs <projet>/prototype
node ui-prototype/scripts/check.mjs <projet>/prototype --scenarios
```

Prérequis : Node 18+ et Chrome ou Chromium pour les contrôles. Dans le dossier du prototype, lancer `npm install` une fois. Il installe la CLI Tailwind (CSS compilé au build), Alpine.js et Lucide, qui sont alors servis depuis le site. Sans cette installation, le build passe par les CDN, en versions figées.

## Reprendre un prototype de `prototype-ui`

Le format est le même : un prototype de `prototype-ui` 2.x (`fpasquet/skills`), rangé à côté de ses specs dans `<projet>/prototype/`, se reprend tel quel. Un projet qui suit l'ancienne disposition (`specs-ui/`, `prototype-ui/` à la racine) se réorganise d'abord avec `migrate-layout.mjs` de `specs-ui`.
