# design-system

Skill qui crée, maintient ou migre le **design system d'une application React** (Next.js ou Vite) avec Tailwind CSS v4, shadcn/ui sur Radix et Storybook, ou daisyUI. Il s'organise en trois couches :

1. **Tokens** : couleurs, polices, tailles, rayons, hauteurs et ombres, en source unique (bloc `@theme`).
2. **Classes sémantiques** à la daisyUI (`btn`, `btn-primary`, `card`), dans `@layer components`, le CSS de chaque composant à côté de lui.
3. **Composants shadcn/ui** dont les variantes posent ces classes : `<Button variant="primary" size="sm">` rend `btn btn-primary btn-sm`.

Les conventions viennent d'un projet réel :

- un dossier par composant ;
- les variantes par des classes, les états par les attributs ARIA ;
- aucune valeur arbitraire de Tailwind ;
- Storybook documente chaque état, avec un contrôle d'accessibilité bloquant ;
- le lint vérifie les classes.

## Ce que fait ce skill

- **Créer à partir de l'existant** : l'audit relève les couleurs en dur et les classes répétées ; on en tire tokens, classes et composants, puis on remplace par lots.
- **Maintenir** : ajouter un composant shadcn (rangé et réécrit par script), un token, une variante ; mettre à jour shadcn, Storybook ou Tailwind.
- **Migrer** depuis shadcn/ui d'origine, daisyUI, Tailwind v3, CSS Modules, Sass, styled-components ou une bibliothèque (MUI, Chakra…), par lots.
- **Garder daisyUI** : ses classes deviennent les classes sémantiques, et son thème pointe vers les tokens.
- **Suivre les specs** : avec [`ui-specs`](../ui-specs/README.md), l'application garde une copie de leurs tokens, avec sa provenance, et l'audit signale une copie en retard ou modifiée à la main.
- **Décrire le design system** en fichiers ouverts (`reference.mjs`) : tokens DTCG, contrastes, une fiche par composant, lisibles par tout agent ou outil.

Il pose le socle sans écraser aucun fichier : configuration Storybook et Vitest, règles ESLint, feuilles de tokens, de thème et de composants, pages de documentation et la mémoire `DESIGN-SYSTEM.md`.

## Exemples de demandes

- « Mets en place un design system sur `apps/web` à partir de ce qui existe. »
- « Ajoute le composant Select de shadcn en suivant nos conventions. »
- « On migre de Tailwind v3 et de nos CSS Modules vers des classes sémantiques et Storybook. »
- « Les couleurs ont changé dans les specs : mets à jour les tokens de l'application. »
- « On utilise daisyUI : branche-le sur nos tokens et fais-en le design system. »

## Installation

```bash
npx skills add fpasquet/specfirst --skill design-system
```

Les scripts demandent Node.js 18+, sans dépendance ; les paquets à installer dans l'application sont affichés avec leurs versions testées ensemble. Usage des scripts : [Scripts](https://specfirst.pages.dev/docs/reference/scripts#design-system).
