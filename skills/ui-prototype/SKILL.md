---
name: ui-prototype
description: >-
  Transforme des specs UI maquettées (projet du skill ui-specs) en prototype cliquable purement UI, en
  HTML + Tailwind + Alpine.js : les parcours principaux sont câblés (navigation, formulaires, états,
  données simulées gardées dans le navigateur, réinitialisation), avec des scénarios de test guidés pour
  les tests utilisateurs et les démos, publié comme un artifact multi-pages ou sur un site statique.
  Utiliser dès que la personne veut un prototype, une maquette cliquable, une démo interactive, un
  parcours à faire tester, un test utilisateur ou une version « qu'on peut cliquer » à partir de specs
  ou de maquettes existantes, même sans prononcer le mot « prototype ».
license: MIT
metadata:
  author: fpasquet
  version: "3.1.1"
---

# Prototype UI à partir des specs

Ce skill part d'un projet de specs (skill `ui-specs`) et en fait un **prototype cliquable** : mêmes écrans, même identité, et des parcours principaux qui fonctionnent. On navigue, on remplit les formulaires, les listes changent, les états s'enchaînent. Tout est simulé dans le navigateur. Il sert aux **tests utilisateurs** (scénarios guidés, données de départ maîtrisées, observations) et aux **démos**. Ce n'est pas l'application : les specs restent la référence.

Textes de l'interface, scénarios et échanges sont en français. Le code (scripts, attributs, variables, actions, identifiants) est en anglais ; ses commentaires peuvent être en français.

`<skill>` désigne le dossier de ce skill : les scripts se lancent avec `node <skill>/scripts/…` depuis la racine du dépôt qui contient les specs : l'application (dossier `specs/`) ou un dépôt de specs séparé. `<projet>` désigne le dossier du projet dans ce dépôt (`specs` dans l'application), avec `<projet>/ui` pour les specs et `<projet>/prototype` pour le prototype : voir `references/emplacement.md`.

**Dans le chat claude.ai** (pas d'outil Artifact multi-fichiers, bac à sable `/mnt/user-data/`) : lire d'abord `references/claude-ai.md`. Il remplace la reprise d'un projet, la publication et les contrôles en navigateur décrits ici ; tout le reste s'applique.

## Économiser les tokens (à lire en premier)

Une page de prototype pèse 35 à 70 Ko (10 000 à 20 000 tokens) et `shells.html` plus de 150 Ko. Lire un fichier entier « pour voir » est la première source de gaspillage. Règles :

1. **`<projet>/prototype/PROTOTYPE.md` est la mémoire** : à lire en premier en reprise, en s'en contentant autant que possible. Le tenir à jour à la fin de chaque étape, sous 150 lignes. `<projet>/ui/CONTEXTE.md` ne se lit qu'au cadrage (étape 1) : ensuite, `data.js` porte les faits du fil rouge.
2. **Résumer avant de lire** : `outline.mjs <projet>/prototype e3 e4` résume chaque état d'une page avec ses lignes (environ douze fois plus court que le HTML), et `outline.mjs <projet>/prototype --shells` fait de même pour les coquilles. Lire ensuite **seulement les lignes utiles** (offset / limit). Jamais `site/`, jamais `shells.html` en entier.
3. **Fiches de câblage enregistrées** dans `<projet>/prototype/fiches/eN.md` (modèle `templates/fiche.md`). Elles sont écrites une fois, puis mises à jour à chaque itération. Le rédacteur reçoit le chemin de sa fiche, pas un long message.
4. **Rédacteurs sobres** : ils lisent `references/redacteur.md` (la consigne courte), pas `alpine.md` en entier. Ils lisent leur page par morceaux, font des modifications ciblées sans relire, lancent `build` et `check` une fois à la fin, n'écrivent aucun script de test et ne lisent aucune capture.
5. **Contrôler avant de regarder** : le texte de `check.mjs` d'abord, puis la planche du scénario (`--scenarios`, une image par étape), et les planches de pages seulement en cas de doute. Desktop d'abord ; la planche mobile seulement pour les écrans dont la portée mobile est complète (pour une application mobile ou desktop, il n'y a que la planche de son format).
6. **Ne câbler que les parcours choisis.** Une page non câblée ne coûte rien : elle montre les maquettes, chaque état étant accessible par `?state=`.
7. **Publier seulement ce qui a changé** : le socle (`proto.js`) et les données (`data.js`) sont hors des pages, une correction du panneau ou des données ne publie donc qu'un seul fichier. Regrouper les retouches avant de publier.

Quand l'agent permet de choisir le modèle d'un sous-agent :

| Rôle | Modèle | Tâches |
|---|---|---|
| Conception | modèle principal | Cadrage, modèle de données, presets, `actions.js`, câblage partagé (`shells.html`, `nav`), **fiches**, scénarios, relecture des planches, `PROTOTYPE.md`, publication |
| Rédaction | modèle intermédiaire (Sonnet chez Claude) | Câbler les pages d'un parcours à partir de leurs fiches |
| Exécution mécanique | modèle rapide (Haiku chez Claude) | Lancer les scripts et rendre compte des résultats ; corriger un lien ou une icône signalés |

Câbler une page demande de comprendre la maquette et de la rendre vivante sans l'abîmer : c'est de la rédaction (modèle intermédiaire). Deux rédacteurs ne touchent jamais les mêmes pages, et **seul le modèle principal modifie `data.js`, `actions.js`, `prototype.json` et `shells.html`**.

| Tâche | À lire |
|---|---|
| Écrire les fiches, câbler les éléments partagés | `PROTOTYPE.md`, sorties d'`outline.mjs`, `references/alpine.md` (sections utiles) |
| Câbler une page (rédacteur) | sa fiche, `references/redacteur.md` |
| Scénarios, séance de test, démo | `references/scenarios.md` |
| Emplacement du projet, publication hors artifact, site statique | `emplacement.md`, `publication.md` |
| Chat claude.ai | `claude-ai.md` |

## Étape 0 · Prérequis

Il faut un projet de specs à jour (`<projet>/ui/` : `sources/site.json`, au moins une fonctionnalité, `CONTEXTE.md`). Sinon, proposer d'abord les specs avec le skill `ui-specs`. Des specs d'avant `ui-specs` 4.0.0 (états en HTML) ou 3.0.0 (lots) se convertissent d'abord avec `ui-specs` 4.x : `scaffold.mjs` les refuse. Si `<projet>/prototype/PROTOTYPE.md` existe, c'est une reprise : lire la mémoire et passer à l'étape utile.

## Étape 1 · Cadrage

Lire `<projet>/ui/CONTEXTE.md` (parcours, personas, faits du fil rouge, inventaire) et le brief des specs (`<projet>/ui/sources/brief.mdx`) s'il existe : les parcours câblés servent ses objectifs et restent dans son périmètre. Demander avec **AskUserQuestion**, avec des choix tirés des specs :

- **les parcours à câbler**, en général 2 à 4 : premier usage, tâche principale, cas d'erreur important ;
- **l'usage** : tests utilisateurs, démo, ou les deux ;
- **les situations de départ** : premier usage, compte rempli, cas d'erreur.

Une question en suspens va aussi dans `PROTOTYPE.md` (« À valider »), jamais seulement dans la conversation.

## Étape 2 · Préparer le prototype

```sh
node <skill>/scripts/scaffold.mjs --specs <projet>/ui --out <projet>/prototype
(cd <projet>/prototype && npm install)          # une fois : Tailwind compilé, Alpine et Lucide servis localement
node <skill>/scripts/build.mjs <projet>/prototype
node <skill>/scripts/drift.mjs <projet>/prototype --mark   # point de départ du suivi des specs
```

L'identité vient des specs : `tokens.css`, polices, et daisyUI quand leur `site.json` le déclare (mêmes feuilles et même thème que les specs ; câblage de ses calques : `references/alpine.md` §9).

Le scaffold écrit :

- `src/pages/eN.html` : chaque état de l'écran en desktop et en mobile (seulement en mobile ou en desktop pour une application : cible des specs, `sources/site.json` → `platform`), sans l'habillage des specs ; **chaque état s'affiche par `?state=<id>`**, et la racine est marquée `data-proto-static` tant que la page n'est pas câblée ;
- `src/shells.html` : coquilles et blocs partagés des specs ;
- `src/data.js`, `src/actions.js`, `src/prototype.json` (avec une table **`nav`** proposée : à relire, `references/alpine.md` §10), `PROTOTYPE.md`, `package.json`.

Sans `npm install`, le build se replie sur les CDN (Tailwind navigateur), ce qui ajoute un léger délai à chaque écran. Relancer le scaffold plus tard ne touche ni aux pages câblées ni à `shells.html` : leur version des specs va dans `src/_from-specs/`.

## Étape 3 · Données et actions

Le modèle principal les écrit avant tout câblage : c'est le contrat commun des pages.

- `src/data.js` → `window.PROTO_DATA` : les objets métier des parcours, avec les **valeurs exactes du fil rouge** et des identifiants stables (`s-1042`). Seulement ce que les parcours affichent ou modifient.
- `window.PROTO_PRESETS` : situations de départ des scénarios, et états garantis des étapes (ils **complètent** sans écraser).
- `src/actions.js` → `window.PROTO_ACTIONS` : une action par geste (`this.data`, `this.notify()`, `this.later(ms, fn)`), sauvegardée automatiquement ; elle renvoie l'objet créé si la page doit y naviguer.

Les noter dans `PROTOTYPE.md`.

## Étape 4 · Câbler

1. **Les éléments partagés, par le modèle principal** : relire `nav`, puis câbler dans `shells.html` ce qui doit suivre les données (barre latérale, en-têtes), en lisant seulement les lignes des templates concernés (`outline.mjs --shells`).
2. **Une fiche par page** dans `fiches/eN.md`, préparée avec `outline.mjs` : états et conditions, données, gestes, paramètres, ce qui reste statique, textes autorisés.
3. **Les rédacteurs** (modèle intermédiaire, pages disjointes) reçoivent : leurs fiches, `references/redacteur.md`, `PROTOTYPE.md`.

Règles :

- **garder la maquette** et n'y ajouter que du comportement ;
- **câbler tous les formats de la page** (desktop et mobile pour un site) ;
- **ne rien inventer hors des specs**, sauf les **états dérivés** qu'un parcours rend inévitables : ils se composent avec les maquettes voisines et se notent dans `PROTOTYPE.md`, conformément à `alpine.md` §2 ;
- **marquer les objets créés dans le prototype** (`fresh`).

Au retour, intégrer les comptes rendus : actions demandées, textes nouveaux et écarts vont dans `PROTOTYPE.md` et dans les fiches.

## Étape 5 · Scénarios

Dans `prototype.json` → `scenarios` : `id`, `title`, `persona`, `goal`, `start`, `preset`, et des `steps` qui **déroulent le scénario type**. Une étape s'écrit `{ "text", "page", "preset" }` : Suivant et Précédent ouvrent son écran avec ses données. Format, panneau, observations, séance de test et démo : `references/scenarios.md`.

## Étape 6 · Construire, contrôler, relire

```sh
node <skill>/scripts/build.mjs <projet>/prototype
node <skill>/scripts/check.mjs <projet>/prototype --scenarios   # --sheet pour les planches de pages
```

`check.mjs` signale ce qui bloque :

- liens absents, presets ou étapes inconnus ;
- restes de l'habillage des specs ;
- erreurs JS ou Alpine, icônes inconnues, blocs non assemblés ;
- débordement horizontal, à chaque format de la cible : desktop et mobile pour un site, mobile seul pour une application mobile, desktop seul pour une application desktop.

Pour une application mobile, chaque écran s'affiche dans un téléphone (390 × 844) sur un écran large, et en plein écran sur un téléphone : les éléments fixes et les hauteurs d'écran (`h-dvh`) se rapportent au téléphone. Pour une application desktop, la page tient lieu de fenêtre (barre de titre dans la coquille des specs).

Chaque étape de chaque scénario est contrôlée sur son écran, avec son état reconstitué (`?scenario=<id>&scenario-step=<n>`). `--pages e2,e13` limite le contrôle (`--pages scenarios` pour les étapes seules). Relire la planche du scénario : bon écran, bon état, histoire qui se suit.

## Étape 7 · Publier

Selon la publication choisie pour le projet (`publication.md` §1) : sur un **site statique**, la CI construit le prototype et le déploie avec les specs (`stage.mjs` du skill `ui-specs` le range dans `prototype/`, `publication.md` §3), et `prototype.json` → `url` note son adresse ; il suffit de versionner les sources. Pour un **artifact**, suivre la suite de cette étape.

Dans le chat claude.ai, la publication est une version autonome en un seul fichier (`claude-ai.md` §3) : la suite de cette étape ne s'applique pas. Dans cette version, chaque page s'affiche dans un cadre sans adresse propre : une action change de page avec `$store.app.go(…)` et lit un paramètre avec `$store.app.param(…)`, jamais par `location` directement.

```sh
node <skill>/scripts/prepare-publish.mjs <projet>/prototype <scratchpad>/prototype-publish
```

Publier avec l'outil Artifact :

- `file_path` : la page principale ;
- `files` : la liste fournie, limitée aux fichiers modifiés (`--all` pour un nouvel artifact : première publication, ou artifact d'un autre compte) ;
- `url` : celle de l'artifact, pour une mise à jour.

Puis lancer `prepare-publish.mjs <projet>/prototype --confirm` et noter l'URL dans `PROTOTYPE.md` et dans `prototype.json` → `artifact`. Chaque visiteur a ses propres données, gardées dans son navigateur. `prepare-publish.mjs <projet>/prototype --check` indique, sans rien préparer, si l'artifact est en retard sur le site local.

Versionner `src/`, `fiches/`, `PROTOTYPE.md`, `site/.published.json` et `src/specs-sync.json` avec les specs : dans `specs/prototype` quand les specs vivent dans l'application, et alors dans la PR de specs, jamais dans une PR de code (`developpements.md` §3 du skill `ui-specs`). Le site construit se reconstruit avec `build.mjs` et reste hors du dépôt, avec `node_modules/`, `.check/` et `.build-tmp/` : le `.gitignore` créé par `scaffold.mjs` ignore `site/*` sauf `site/.published.json`. Un projet plus ancien ajoute ces deux lignes à son `.gitignore`.

## Suivre les specs

`drift.mjs <projet>/prototype` indique quels écrans ont changé dans les specs depuis la dernière reprise (empreintes dans `src/specs-sync.json`), ainsi que l'identité, les coquilles partagées et le brief. Un brief modifié ne change aucune page (l'accueil le reprend au build) : relire les scénarios au regard de ses objectifs et de son périmètre, puis `--mark brief`. Si les specs ont été modifiées après le câblage, relancer `scaffold.mjs`, qui dépose la version des specs dans `src/_from-specs/`. Comparer avec `outline.mjs <projet>/prototype eN --specs` plutôt que de lire les deux pages, reporter les changements dans la page câblée et dans sa fiche, puis supprimer `src/_from-specs/` et lancer `drift.mjs <projet>/prototype --mark eN`. `--pages e7,e8 --force` régénère seulement des pages pas encore câblées (puis `--mark` sur ces écrans).

## Maintenir pendant les développements

Pendant la construction de l'application, le prototype garde son rôle de **support de tests utilisateurs et de démos** ; il ne suit pas le code, il suit les specs.

- **Pages câblées** : à chaque évolution des specs qui les touche (`drift.mjs`), reporter le changement comme ci-dessus, dans le même changement que les specs quand c'est possible.
- **Pages non câblées** : les régénérer (`scaffold.mjs --pages eN --force`), puis `--mark`. Le scaffold dépose aussi les coquilles des specs dans `src/_from-specs/shells.html` : reporter ce qui a changé dans `src/shells.html`, puis supprimer `src/_from-specs/`.
- **Parcours dépassé** : quand l'application livrée couvre un parcours (statut « Livré » dans les specs), les tests utilisateurs se font sur l'application. Noter le parcours « figé » dans `PROTOTYPE.md` plutôt que de continuer à le maintenir.
- Reconstruire, contrôler, republier les fichiers modifiés, et versionner les sources et `site/.published.json` avec les specs.
