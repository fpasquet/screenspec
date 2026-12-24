# Journal des versions

## 4.0.0 · 24/12/2026

- Retrait de la lecture de `pages[].lot` (prototype.json d'avant la 1.2.0) : seul `pages[].feature` regroupe les écrans sur l'accueil ; le schéma perd `lot`.
- `daisyui.mjs` (partagé) ne relit plus les feuilles de daisyUI des anciens caches (`~/.cache/screenspec`, `~/.cache/specs-ui`) : elles se retéléchargent une fois.

## 3.1.1 · 24/12/2026

- `publication.md` (partagé) précise que `developpements.md` est une référence de ui-specs.

## 3.1.0 · 24/12/2026

- **Brief des specs** sur l'accueil du prototype : `build.mjs` lit `sources/brief.mdx` des specs (ui-specs 5.2.0) et l'affiche replié (contexte, objectifs, périmètre, contraintes), pour qui anime un test ou une démo. Un lien vers un écran mène à sa page du prototype, ou devient du texte si le prototype ne l'a pas.
- `drift.mjs` suit le brief : modifié, il demande de relire les scénarios au regard de ses objectifs et de son périmètre, puis `--mark brief`.
- Cadrage et `scenarios.md` : les parcours câblés et les scénarios servent les objectifs du brief et restent dans son périmètre.

## 3.0.2 · 24/12/2026

- `mdx.mjs` (copie de `shared/`) lit aussi le brief des specs (`sources/brief.mdx`) ; le prototype ne l'emploie pas.

## 3.0.1 · 23/12/2026

- README raccourci : ce que fait le skill, exemples, installation. L'usage des scripts est sur la page Scripts de la documentation, la liste des fichiers dans le dépôt.

## 3.0.0 · 23/12/2026

- Les specs d'avant `ui-specs` 3.0.0 (`site.json` → `lots`, `lot.json`) ne sont plus lues, et `scaffold.mjs` renvoie des specs aux états en HTML vers `ui-specs` 4.x, puisque `to-mdx.mjs` a quitté `ui-specs` 5.0.0.

## 2.2.2 · 23/12/2026

- Le dépôt `fpasquet/screenspec` devient `fpasquet/specfirst` : `npx skills add fpasquet/specfirst --skill ui-prototype`. L'ancienne adresse redirige vers la nouvelle.
- daisyUI : le cache passe dans `~/.cache/specfirst/`, et l'ancien `~/.cache/screenspec/` est relu.

## 2.2.1 · 23/12/2026

- `requirements-doc` rejoint le dépôt : `claude-ai.md`, `emplacement.md` et `publication.md` ne le présentent plus comme le skill d'un autre dépôt.

## 2.2.0 · 23/12/2026

- Les pages reprennent les blocs de thème qui suivent `@theme` dans `tokens.css` des specs (`.dark`, `[data-theme="<nom>"]`) : la classe ou l'attribut du thème sur `<html>` suffit à passer le prototype en sombre.

## 2.1.0 · 22/12/2026

- **Cible du produit** des specs (`site.json` → `platform`) :
  - `build.mjs` : pour une application mobile, chaque écran s'affiche dans un téléphone (390 × 844) sur un écran large, et en plein écran sur un téléphone ; les éléments fixes et les hauteurs d'écran (`h-dvh`) se rapportent au téléphone, l'accueil garde toute la largeur ;
  - `check.mjs` contrôle et capture aux formats de la cible : desktop et mobile pour un site, mobile seul pour une application mobile, desktop seul pour une application desktop ;
  - `scaffold.mjs` ne signale plus de maquette mobile manquante pour une application desktop.
- `SKILL.md`, `alpine.md`, `redacteur.md` : un seul format à câbler pour une application.

## 2.0.3 · 22/12/2026

- `mdx.mjs` (copie de `shared/`) : format tablette et formats de maquette permis par la cible du produit (`site.json` → `platform`).
- `scaffold.mjs` : le cadre tablette d'un état des specs ne devient pas un état du prototype ; un état sans maquette desktop (application mobile) reste visible à toutes les tailles.

## 2.0.2 · 21/12/2026

- `mdx.mjs` (copie de `shared/`) : `status` et `note` sont refusés dans le frontmatter d'un état, avec un renvoi à `feature.json`, où vit le statut d'implémentation.

## 2.0.1 · 21/12/2026

- `references/publication.md` (copie de `shared/`) : la vue des changements de `ui-specs` montre une maquette modifiée avant et après, côte à côte, les zones changées encadrées.

## 2.0.0 · 21/12/2026

- **Specs en MDX uniquement** (rupture, suit `ui-specs` 4.0.0) : `scaffold.mjs` ne lit plus d'état d'écran écrit en HTML ; il les liste et demande de convertir les specs avec `to-mdx.mjs` du skill `ui-specs`, qui ne change aucune page. `drift.mjs` suit les sources `NNN-eN*.mdx` et le dossier de leurs maquettes : les empreintes d'un projet déjà en MDX ne changent pas.
- `mdx.mjs` (copie de `shared/`) : en-tête mis à jour.

## 1.3.0 · 21/12/2026

- `mdx.mjs` (copie de `shared/`) : un état MDX peut avoir plusieurs cadres de la même taille (`<Frame src="e4c/jira-desktop.html" label="Jira" />`). `scaffold.mjs` en tire un état par cadre, comme d'une source HTML (`e4c`, `e4c-jira`), et `drift.mjs` suit déjà le dossier des maquettes.

## 1.2.3 · 21/12/2026

- `mdx.mjs` (copie de `shared/`) : conversion des états d'écran du HTML vers le MDX, pour `to-mdx.mjs` du skill `ui-specs`. Rien ne change pour le prototype.

## 1.2.2 · 21/12/2026

- `daisyui.mjs` tire le thème daisyUI relié aux tokens de `scripts/daisyui-theme.mjs`, copie de `shared/` commune avec `design-system` : le prototype et l'application déclarent le même thème. Pages construites inchangées.

## 1.2.1 · 21/12/2026

- `references/emplacement.md` (copie de `shared/`) : `design-system` est un skill de screenspec, qui lit le même format ; seul `requirements-doc` vient de `fpasquet/skills`.

## 1.2.0 · 21/12/2026

- **Fonctionnalités des specs** (`ui-specs` 3.0.0) : `scaffold.mjs`, `build.mjs` et `drift.mjs` lisent `site.json` → `features` et `feature.json`, et toujours `lots` et `lot.json` d'un projet plus ancien.
- **`prototype.json` → `pages[].feature`** remplace `pages[].lot`, encore lu. `scaffold.mjs` écrit `feature`.
- **Copies de `shared/`** : `emplacement.md` (droits de lecture, sans chiffrage), `bundle.mjs` et `mdx.mjs` (commentaires).

## 1.1.6 · 21/12/2026

- **`mdx.mjs`**, recopié de `shared/` : commentaires mis à jour, l'annexe d'identité des specs étant remplacée par une page générée (`ui-specs` 2.1.0). Aucun changement de comportement.

## 1.1.5 · 21/12/2026

- **Retours de relecture**, recopié de `shared/` : le bouton « Retours » des specs est retiré (`ui-specs` 2.0.0). Les retours passent par les commentaires de l'artifact ou de la PR, ou par écrit dans la conversation : `publication.md`, `emplacement.md` et `claude-ai.md` le disent.
- Les observations du prototype ne changent pas.

## 1.1.4 · 21/12/2026

- **README** : la section « Reprendre un prototype de `prototype-ui` » est retirée. Le format des projets ne change pas.
- **`publication.md`** : ne renvoie plus à la recette Google Cloud de la documentation, retirée. L'exemple Cloudflare Pages reste le seul décrit.

## 1.1.3 · 19/12/2026

- **`mdx.mjs`**, recopié de `ui-specs` 1.2.0 : il lit aussi l'en-tête et les sections d'index en MDX (le prototype ne lit que les états d'écran). Une valeur du frontmatter qui commence par « # », ou qui contient un deux-points suivi d'une espace, s'écrit entre guillemets, comme l'exige YAML.

## 1.1.2 · 19/12/2026

- **Exemple Cloudflare de `publication.md`** : le workflow fait maintenant ce que dit le texte. Une étape « Cloudflare » vérifie les secrets (sans eux, avertissement, site construit sans déploiement ni commentaire de PR, CI verte : cas d'une PR depuis un fork) et crée le projet Pages au premier passage, avant que « Destination » ne lise son sous-domaine. Auparavant, la requête de « Destination » échouait sans secrets, et rien ne créait le projet.

## 1.1.1 · 19/12/2026

- **Relecture du français**, sens inchangé : `SKILL.md`, `README.md`, `alpine.md`, `redacteur.md`, `scenarios.md`, commentaire de `drift.mjs`, et les copies de `shared/` (`claude-ai.md`, `emplacement.md`, `publication.md`).
- **`alpine.md`** : l'exemple d'action écrit l'apostrophe de « l’agent » en typographique, comme le demande le §11 ; l'apostrophe droite fermait la chaîne JS.

## 1.1.0 · 19/12/2026

- **États écrits en MDX** (skill `ui-specs` 1.1.0, essai) : `scaffold.mjs` lit `NNN-<id>.mdx` avec ses maquettes `<id>/desktop.html` et `<id>/mobile.html`, rendus par `scripts/mdx.mjs` (copie de `shared/`) comme dans le site des specs. Un écart au format arrête le scaffold avec le fichier et la ligne.
- **`drift.mjs`** compte ces maquettes dans l'empreinte de leur écran : une maquette modifiée seule est signalée. L'empreinte d'un écran passé en MDX change une fois ; `--mark` le reprend.

## 1.0.2 · 19/12/2026

- **`emplacement.md`** (copie de `shared/`) : le dossier `audit/` du skill `ui-audit` figure dans la structure d'un projet et dans le `.gitignore` (`specs/audit/site/`).

## 1.0.1 · 18/12/2026

- **Accueil du prototype** : les liens de « Tous les écrans » ont une zone cliquable de 28 px de haut au lieu de 16, assez espacée pour le doigt (WCAG 2.5.8). Relevé par un audit d'accessibilité de l'exemple Orbe.

## 1.0.0 · 18/12/2026

- **Première version stable**, installée depuis `fpasquet/screenspec` (`npx skills add fpasquet/screenspec --skill ui-specs ui-prototype`). Le format du prototype (`prototype.json`) est décrit par le schéma JSON du dépôt et vérifié par ses tests sur l'exemple Orbe ; [documentation](https://fpasquet.github.io/screenspec/).
- **`publication.md`** (copie de `shared/`) : `stage.mjs` publie les propositions seules tant que les specs ne sont pas construites.

## 0.1.0 · 18/12/2026

- **Reprise de `prototype-ui` 2.7.0** (dépôt `fpasquet/skills`), sous le nom `ui-prototype`. Le format du prototype ne change pas : `<projet>/prototype/src/`, `prototype.json`, `PROTOTYPE.md`, fiches, `site/.published.json`, `src/specs-sync.json`. Un prototype de `prototype-ui` se reprend tel quel ; à son premier build, chaque page et `proto.js` changent de commentaires (le skill y est nommé `ui-prototype`), et la publication suivante les renvoie une fois. Vérifié sur un projet de test : les deux builds ne diffèrent que par ces commentaires.
- **Specs lues dans `ui-specs`** : `build.mjs` et `drift.mjs` cherchent les specs dans `prototype.json` → `specs`, sinon dans `../ui`. Le repli sur `../specs-ui` (disposition 1.x) est retiré, comme le renvoi à `migrate-layout.mjs`.
- **Références locales** : `emplacement.md`, `publication.md` et `claude-ai.md` sont des copies de `shared/`, au lieu de renvois au skill `specs-ui`. `daisyui.mjs`, `bundle.mjs` et `pack.mjs` aussi : le chat claude.ai n'a plus besoin des scripts d'un autre skill pour la version autonome et l'archive du projet.
- **Rôles des modèles** : « modèle intermédiaire » et « modèle rapide », avec Sonnet et Haiku comme exemples chez Claude.
- **`prepare-publish.mjs`** : le message de fin donne le vrai chemin du prototype à passer à `--confirm`.
