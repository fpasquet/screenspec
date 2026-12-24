# ui-prototype

Skill pour agents IA (Claude Code, Cursor, Codex…) qui transforme des specs UI maquettées ([`ui-specs`](../ui-specs/README.md)) en **prototype cliquable** en HTML + Tailwind + Alpine.js :

- parcours principaux câblés ;
- données simulées gardées dans le navigateur, avec réinitialisation ;
- scénarios de test guidés et mode démo, et sur l'accueil le brief des specs (contexte, objectifs, périmètre) ;
- pour une application mobile, chaque écran dans un téléphone.

Il se publie comme artifact claude.ai ou sur le site statique des specs. Le prototype suit les specs, pas le code : `drift.mjs` indique les écrans modifiés depuis leur reprise.

## Exemples de demandes

- « Fais-moi un prototype cliquable des specs pour les tests utilisateurs. »
- « Câble le parcours de premier usage, avec un scénario guidé pour la démo de jeudi. »
- « Les specs ont changé : remets le prototype à jour. »

## Installation

```bash
npx skills add fpasquet/specfirst --skill ui-specs ui-prototype
```

Les scripts demandent Node.js 18+ et Chrome ou Chromium pour les contrôles. `npm install` dans le dossier du prototype installe la CLI Tailwind, Alpine.js et Lucide ; sans cela, le build passe par les CDN. Usage des scripts : [Scripts](https://specfirst.pages.dev/docs/reference/scripts#ui-prototype).
