# ui-directions

Skill pour agents IA (Claude Code, Cursor, Codex…) qui fixe **l'identité et la disposition d'une application avant ses specs** : trois propositions d'interface à choisir ou combiner, ou la reprise fidèle de l'identité d'un site existant.

## Ce que fait ce skill

1. **Cadre** le point de départ : interface à inventer, produit existant, ou charte fournie (dans ce cas, il écrit seulement `tokens.css`).
2. **Propose trois interfaces** qui diffèrent par la **disposition** (navigation, organisation des écrans, manière de travailler) et par le **thème** (palette, typographie, formes, densité), sur le même écran représentatif, dans les formats de la cible : desktop et mobile pour un site, téléphone pour une application mobile (iOS, Android), fenêtre pour une application desktop. Des boutons appliquent n'importe quel thème à n'importe quelle disposition : on choisit une lettre, une combinaison (« disposition C avec le thème A ») ou des retouches.
3. **Ou reprend un site existant** : extrait couleurs, polices, rayons et navigation depuis une URL ou un dossier de code, avec des captures, et reproduit les valeurs exactes dans `tokens.css`, chacune avec son origine.
4. **Vérifie** les contrastes (WCAG AA) des trois thèmes et le « test de la vignette » : à taille réduite, les trois dispositions doivent se distinguer au premier coup d'œil.
5. **Fige la décision** : thème dans `tokens.css`, disposition décrite dans la mémoire du projet, encadré « Décision » dans `propositions.html`, qui reste pour montrer pourquoi ce choix a été fait.

Le skill [`ui-specs`](../ui-specs/README.md) reprend ensuite l'identité et la disposition pour maquetter les écrans.

```text
<projet>/ui/
├── CONTEXTE.md          mémoire du projet, reprise par ui-specs
├── tokens.css           identité : bloc @theme Tailwind v4
├── propositions.html    trois propositions, comparatif, questions, puis décision
└── captures/            captures du site existant
```

## Structure

```text
ui-directions/
├── SKILL.md                     workflow
├── references/
│   ├── propositions.md          trois dispositions, trois thèmes, écran représentatif, choix
│   ├── identite-existante.md    obtenir, extraire et traduire en tokens l'identité d'un site
│   ├── tokens.md                chargement et vocabulaire des tokens (partagé)
│   ├── qualite-ui.md            principes de qualité UI et grille de revue (partagé)
│   ├── emplacement.md           où vit le projet : application ou dépôt de specs (partagé)
│   ├── publication.md           artifact ou site statique (partagé)
│   └── claude-ai.md             chat claude.ai (partagé)
├── templates/
│   ├── propositions.html        trois dispositions × trois thèmes, combinables en direct
│   ├── tokens.css               identité du produit (partagé)
│   └── contexte.md              mémoire du projet (partagé)
└── scripts/
    ├── extract-identity.mjs     identité d'un site ou d'un code, captures (partagé)
    ├── check-contrast.mjs       contrôle WCAG AA des tokens et des thèmes (partagé)
    ├── contrast.mjs             contrastes WCAG des paires texte / fond (partagé)
    ├── capture.mjs              contrôles et captures : --thumbnails, --themes (partagé)
    ├── prepare-publish.mjs      publication de propositions.html comme document isolé (partagé)
    ├── bundle.mjs               version autonome en un seul fichier HTML (partagé)
    └── pack.mjs                 archive le projet en .zip et le restaure (partagé)
```

Les fichiers marqués « partagé » sont des copies de `shared/`, à la racine du dépôt : c'est là qu'ils se modifient, avant `npm run sync`.

## Prérequis

- **Node.js 18+** pour les scripts (aucune dépendance).
- **Chrome ou Chromium** (facultatif) pour les captures d'un site existant et la vérification du rendu (`CHROME_PATH`, `CHROME_ARGS`).
- Navigateur avec accès à `cdn.jsdelivr.net` et Google Fonts pour afficher les propositions.

## Exemples de demandes

- « On démarre un back-office pour gérer les abonnements presse, rien n'est défini côté UI : propose-moi des directions. »
- « A et C se ressemblent trop, refais C avec une navigation par onglets. »
- « Je prends la disposition B avec le thème de C, mais en clair. »
- « Reprends le style de notre espace client <https://exemple.fr/compte> pour la future page d'alertes. »
- « Voici le dépôt du front : extrais les couleurs et les polices dans tokens.css. »

## Installation

```bash
npx skills add fpasquet/screenspec --skill ui-directions ui-specs
```

Le README du dépôt décrit les autres modes (global, versions épinglées, CI, chat claude.ai).
