---
name: ui-directions
description: >-
  Définit l'identité et la disposition d'un site ou d'une application (web, mobile ou desktop) avant
  ses specs : trois propositions d'interface qui diffèrent par la disposition (navigation,
  organisation des écrans) et par le thème (couleurs, typographie, formes), combinables en direct
  sur le même écran représentatif, ou reprise fidèle de l'identité d'un site ou d'un code existant.
  Produit tokens.css (bloc @theme Tailwind), propositions.html et une décision écrite, que le skill
  ui-specs reprend. Utiliser dès que la personne parle de direction graphique, charte, thème,
  palette, identité visuelle, disposition ou navigation d'une application à choisir, de pistes ou
  propositions d'interface, ou de reprendre le style d'un site existant, même sans prononcer le mot
  « propositions ».
license: MIT
metadata:
  author: fpasquet
  version: "2.1.3"
---

# Directions d'interface : disposition + thème

Ce skill fixe ce que les specs supposent déjà : **à quoi ressemble le produit** (thème : couleurs, typographie, formes, densité) et **comment il s'organise** (disposition : navigation, organisation des écrans, manière de travailler). Il le fait de deux façons :

- **trois propositions** (étape 1A) quand l'interface reste à inventer : trois dispositions et trois thèmes vraiment différents, sur le même écran, combinables en direct, pour choisir une lettre, une combinaison ou des retouches ;
- **reprise d'un site ou d'un code existant** (étape 1B) quand la fonctionnalité s'ajoute à un produit qui a déjà son identité : on la reproduit fidèlement, sans l'« améliorer ».

Le résultat, `tokens.css` et la décision de `propositions.html`, est repris par le skill `ui-specs` (coquilles, écrans), puis par le code.

Documents, libellés, annotations et échanges sont en français. Le code (scripts, attributs, variables, identifiants techniques) est en anglais ; ses commentaires peuvent être en français.

`<skill>` désigne le dossier de ce skill : les scripts se lancent avec `node <skill>/scripts/…` depuis la racine du dépôt qui contient les specs. `<projet>` désigne le dossier des livrables du projet (`specs` dans l'application, voir `references/emplacement.md`) ; propositions et identité sont dans `<projet>/ui/`.

**Dans le chat claude.ai** (pas d'outil Artifact multi-fichiers, bac à sable `/mnt/user-data/`) : lire d'abord `references/claude-ai.md`. Il remplace la reprise d'un projet, la publication et les contrôles en navigateur décrits ici ; tout le reste s'applique.

## Économiser le contexte (à lire en premier)

Une page de propositions pèse vite 100 Ko : trois dispositions dans les formats de la cible, trois thèmes. Ne relire que ce qui sert.

1. **`<projet>/ui/CONTEXTE.md` est la mémoire du projet.** En reprise, le lire en premier et s'en contenter autant que possible. Le créer depuis `templates/contexte.md` à l'étape 0 s'il n'existe pas, le mettre à jour à la fin de chaque étape (« Identité et disposition », « Décisions »), et le garder sous 200 lignes : le skill `ui-specs` le reprend tel quel.
2. **Modifier `propositions.html` par morceaux.** Chercher le bloc à changer (`data-product-theme`, `tpl-desktop-b`, section « À valider ») plutôt que relire tout le fichier.
3. **Relire ses captures en commençant par le moins cher** : d'abord les alertes de `capture.mjs`, puis les vignettes (`--thumbnails`, quelques centaines de tokens pour les trois dispositions), puis deux ou trois combinaisons (`--themes`). Ne capturer un cadre isolé qu'en cas de doute.
4. **Lire le rapport d'extraction avant les captures** (étape 1B) : il donne les valeurs exactes ; les captures servent à leur attribuer un rôle.
5. **Déléguer sobrement.** C'est le modèle principal qui conçoit et juge les propositions. Un sous-agent peut lancer les scripts ou reporter des retouches signalées ; il reçoit le chemin de `CONTEXTE.md` et sa tâche, pas un résumé du projet.
6. **Publier seulement ce qui a changé** : un retour se traite dans le même fichier et le même artifact, jamais dans une nouvelle page.

| Tâche | À lire |
|---|---|
| Trois propositions | `propositions.md`, `qualite-ui.md` §1 à §6, `tokens.md` §2 |
| Application mobile ou desktop | `propositions.md` §6, puis `plateformes.md` du skill `ui-specs` §3 et §4 (conventions, coquilles) |
| Reprendre un site ou un code existant | `identite-existante.md`, `tokens.md` §2 |
| Revue avant publication | `qualite-ui.md` §9 |
| Nouveau projet, emplacement | `emplacement.md` |
| Publication hors artifact, site statique | `publication.md` |
| Chat claude.ai | `claude-ai.md` |

## Fichiers produits

Les skills de specfirst rangent les livrables d'un projet dans un seul dossier, `<projet>/` (`emplacement.md` §2). Ce skill écrit dans `<projet>/ui/`, que le skill `ui-specs` complète ensuite :

```
<projet>/ui/
├── CONTEXTE.md          mémoire du projet (créée ici, reprise par ui-specs)
├── tokens.css           identité : bloc @theme Tailwind, source unique des couleurs, polices, rayons
├── propositions.html    trois propositions, comparatif, « À valider », puis encadré « Décision » (jamais supprimé)
├── sources/brief.mdx    brief du projet : contexte, objectifs, périmètre, contraintes (repris par ui-specs)
└── captures/            (étape 1B) captures du site existant, à côté du rapport d'extraction
```

Les captures de vérification vont dans un dossier temporaire (le scratchpad de la session s'il existe), jamais dans le projet. Dans le dépôt, versionner `CONTEXTE.md`, `tokens.css`, `propositions.html`, `sources/brief.mdx` et `captures/`.

## Ressources du skill

Les références sont dans la table ci-dessus. Scripts et gabarits :

| Fichier | Rôle |
|---|---|
| `templates/propositions.html` | Page de comparaison : trois dispositions, trois thèmes, combinables en direct, comparatif, « À valider » |
| `templates/tokens.css`, `templates/contexte.md`, `templates/brief.mdx` | Fichier d'identité, mémoire du projet, brief du projet |
| `scripts/check-contrast.mjs` | Contrôle WCAG AA des tokens (`tokens.css`) et des trois thèmes de `propositions.html` |
| `scripts/capture.mjs` | Contrôles et captures : `--thumbnails` (test de la vignette), `--themes c,a,b` (combinaisons), `--frames` |
| `scripts/extract-identity.mjs` | Rapport d'identité d'une URL ou d'un dossier de code (couleurs, variables, polices, rayons, navigation, daisyUI), captures avec `--screenshots` |
| `scripts/prepare-publish.mjs` | Prépare la publication de `propositions.html` comme document isolé |
| `scripts/bundle.mjs` | Version autonome en un seul fichier HTML, sans réseau |
| `scripts/pack.mjs` | Archive le dossier du projet en `.zip` et la restaure (`--extract`), pour reprendre d'une conversation à l'autre |

Le template contient un produit fictif (« Orbe », demandes clients) qui montre le niveau de finition attendu : en remplacer tout le contenu. Certains fichiers sont partagés avec d'autres skills de specfirst et portent en tête « Copie de shared/… » : ne pas les modifier ici.

**Où poser les questions.** Une question ne doit jamais exister seulement dans la conversation. Les choix fermés passent par l'outil de questions interactives s'il existe (AskUserQuestion), avec une option recommandée. Tout ce qui attend une réponse est aussi reporté dans la section « À valider » de `propositions.html` et dans `CONTEXTE.md`. Le message indique ce qui est attendu.

## Étape 0 · Cadrer

1. **Où ?** Le projet vit dans `<projet>/` : `specs/` dans l'application, ou un dossier d'un dépôt de specs. Pour un nouveau projet, demander l'emplacement et la publication s'ils ne sont pas connus (questions et options recommandées dans `emplacement.md` §1 et `publication.md` §1). Créer `<projet>/ui/CONTEXTE.md` depuis `templates/contexte.md` et y noter les réponses.
2. **Reprise ?** Si `<projet>/ui/propositions.html` ou `tokens.css` existe, lire `CONTEXTE.md` et reprendre à l'étape utile. Ne pas revenir sur une décision déjà prise sans demande explicite.
3. **Quel chemin ?**
   - **interface à inventer** → étape 1A ;
   - **produit existant** (site, application, back-office de la personne ou de son organisation) → étape 1B ;
   - **charte, design system ou tokens fournis** → pas de propositions : écrire `tokens.css` depuis `templates/tokens.css` avec les valeurs fournies et leur origine, vérifier les contrastes et écrire le brief (point 5), puis passer à `ui-specs`. Seule la disposition peut encore faire l'objet de propositions (étape 1A, thème fixe).
4. **Ce qu'il faut savoir** : cible du produit (site ou application web responsive, application mobile iOS et Android, application desktop), utilisateurs et usages, contraintes imposées (marque, logo, police, accessibilité, mode sombre), ton recherché, densité (`propositions.md` §1). La cible fixe les formats des propositions ; la noter dans `CONTEXTE.md` → « Cible ». Pour une reprise : pages concernées, moyen d'accès (code, URL, captures), ce qui ne doit pas changer (`identite-existante.md` §1).

5. **Brief** : le besoin compris se résume dans `<projet>/ui/sources/brief.mdx`, depuis `templates/brief.mdx` : `## Contexte` (le produit, ses utilisateurs, le problème résolu), `## Objectifs` (vérifiables), `## Périmètre` (« **Inclus** », « **Exclus** ») et `## Contraintes` (facultatives), dans cet ordre ; dans chaque partie, les paragraphes puis la liste, et plus aucun `{{…}}`. Une page, moins de 250 mots. Les propositions servent ces utilisateurs et ces contraintes. Ce que le brief suppose (un objectif, une exclusion) devient une question de « À valider » ; `ui-specs` le reprend, l'affiche sur l'accueil des specs et refuse un écart au format. Un brief existant se garde : le compléter, ne pas le réécrire.

S'il manque des informations, les demander **toutes dans un seul message**. Si la demande suffit, ne rien demander : écrire les hypothèses et produire. Sans nom de produit, en choisir un provisoire et le signaler.

## Étape 1A · Trois propositions : disposition + thème

Suivre `references/propositions.md`. Une proposition associe une **disposition** et un **thème**. Les trois propositions diffèrent sur les deux plans (§2 et §3), sur le **même écran représentatif** (§6), avec le même contenu réel, dans les formats de la cible : desktop et mobile pour un site, le téléphone pour une application mobile, la fenêtre pour une application desktop. Partir de `templates/propositions.html` : chaque disposition a son balisage, et des boutons appliquent n'importe quel thème à n'importe quelle disposition (§4).

Vérifier :

```bash
node <skill>/scripts/check-contrast.mjs <projet>/ui/propositions.html                          # les trois thèmes
node <skill>/scripts/capture.mjs <projet>/ui/propositions.html <tmp>/captures --thumbnails     # test de la vignette
node <skill>/scripts/capture.mjs <projet>/ui/propositions.html <tmp>/captures --themes c,a,b   # combinaisons croisées
```

Le **test de la vignette** (`thumbnails.png`, ou `thumbnails-mobile.png` pour une application mobile) : à taille réduite, les trois dispositions se distinguent au premier coup d'œil ; sinon elles ne diffèrent que par l'habillage, et il faut les reprendre. Appliquer ensuite la grille de `qualite-ui.md` §9, corriger les trois défauts les plus visibles, puis recapturer. Sans navigateur, le signaler.

Publier (voir « Publier » plus bas), puis demander un choix : une lettre, une combinaison (« disposition C, thème A ») ou une proposition avec retouches (`propositions.md` §7). **Si l'inventaire des écrans est déjà connu, le présenter au même point d'arrêt** dans la section « À valider » : la personne tranche les deux d'un coup, et `ui-specs` part de cet inventaire.

Après un retour (« A et C se ressemblent »), refaire l'étape dans le même fichier et le même artifact, avec un encadré « Depuis la version précédente ». Si rien ne convient, un second tour à deux propositions part de ce qui a plu ; au-delà, demander franchement la contrainte non dite.

## Étape 1B · Reprendre un site existant

Suivre `references/identite-existante.md`. Ne reproduire que le produit de la personne ou de son organisation : un site tiers sert d'inspiration de structure, jamais de modèle visuel.

```bash
node <skill>/scripts/extract-identity.mjs https://exemple.fr/espace-client --screenshots <projet>/ui/captures
node <skill>/scripts/extract-identity.mjs ./chemin/du/front                 # code source : valeurs exactes, fichiers à lire
```

Croiser le rapport et les captures (la fréquence d'une couleur ne dit pas son rôle), puis écrire `tokens.css` avec les **valeurs exactes** et l'origine de chacune en commentaire, sans les corriger : un contraste insuffisant se signale dans les points ouverts (§3). Pour un site sous daisyUI, faire correspondre son thème au vocabulaire commun, et déclarer `"daisyui": "<version>"` dans `sources/site.json` à la première fonctionnalité des specs. Un site sous Tailwind qui a ses propres noms de tokens les garde.

Vérifier avec `check-contrast.mjs <projet>/ui/tokens.css`, puis noter dans `CONTEXTE.md` l'identité, la disposition observée (navigation, en-tête, gabarits) et les pages capturées. La suite se fait dans les specs : reproduction d'une page en **E0 · Existant** à côté de sa capture, validation de la fidélité, options d'intégration si l'emplacement de la fonctionnalité est incertain (`site-existant.md` du skill `ui-specs`).

## Publier

Selon `CONTEXTE.md` → « Publication » (`publication.md` §1) ; les fichiers locaux font foi.

- **Artifact** (outil Artifact s'il existe) : `propositions.html` se publie comme **document isolé**, qui deviendra une page du site des specs :

  ```bash
  node <skill>/scripts/prepare-publish.mjs <projet>/ui/propositions.html <tmp>/propositions.html
  ```

  Passer la copie préparée à l'outil Artifact, avec un titre de deux à quatre mots, et noter l'URL dans `CONTEXTE.md`. Dans le chat claude.ai : version autonome (`claude-ai.md` §3).
- **Site statique** : tant que les specs ne sont pas construites, `stage.mjs` du skill `ui-specs` publie `propositions.html` seul ; ensuite, `build.mjs` le copie dans le site des specs. Sans `ui-specs`, le publier comme document isolé ou le faire ouvrir en local (`bundle.mjs` pour une version sans réseau).

Terminer par le chemin, le lien, un résumé court des trois propositions (ou de l'identité reprise) et le choix attendu.

## Étape 2 · Figer la décision

Un choix composite se reformule précisément avant d'être appliqué. S'il reste ambigu sans moyen de demander, retenir l'interprétation la plus plausible, l'écrire comme hypothèse et la poser en première question. Puis (`propositions.md` §8) :

- **thème** : recopier les valeurs `--t-*` du thème retenu dans `tokens.css`, au format `@theme` standard (`--color-primary: #…`), avec la source et la date, et relancer `check-contrast.mjs`. Un thème dérivé (« le thème de C, mais en clair ») est un nouveau jeu de tokens : le construire, le vérifier et le montrer sous la décision, appliqué à la disposition retenue ;
- **disposition** : la décrire dans `CONTEXTE.md` → « Identité et disposition » (navigation, organisation des écrans, interactions, contenu de la coquille de chaque format de la cible). Le skill `ui-specs` en fait les coquilles `tpl-shell-<format>` à la première fonctionnalité ;
- **`propositions.html`** : ajouter en tête un encadré « Décision » (choix, retouches, date, réponses aux questions) et marquer « À valider » comme tranché. **Ne jamais supprimer `propositions.html`** : il montre pourquoi ce choix a été fait, et le site des specs le reprend ;
- republier, et mettre `CONTEXTE.md` à jour (« Décisions », « Prochaine étape »).

## Étape 3 · Passer aux specs

L'identité et la disposition sont prêtes : le skill `ui-specs` reprend `CONTEXTE.md`, `tokens.css`, la décision et le brief, et commence par l'inventaire des écrans (son étape 2). La cible devient `platform` dans `sources/site.json` (`split.mjs --platform`, `plateformes.md` du skill `ui-specs`). Le dire dans le message de fin, avec ce qui reste ouvert.

Plus tard, un changement d'identité passe toujours par `tokens.css` (puis un build des specs) ; une disposition remise en cause pour tout le produit se retravaille ici, dans le même `propositions.html`, avec un nouvel encadré « Décision ». Une disposition d'écran qui fait débat se règle dans les specs, par des variantes (`E5-A`, `E5-B`).

## Ce que ce skill ne fait pas

- Il ne maquette pas les écrans du produit au-delà de l'écran représentatif : c'est le rôle de `ui-specs`.
- Il ne copie pas l'identité d'un produit tiers : un site extérieur sert d'inspiration de structure, jamais de modèle visuel.
- Il n'« améliore » pas une identité existante : il la reproduit et signale ses défauts.
- Il ne pose pas les tokens dans le code de l'application : `tokens.css` s'y copie tel quel au passage aux développements (`ui-specs`, étape 6).
