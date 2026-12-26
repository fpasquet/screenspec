# ui-specs

Skill pour agents IA (Claude Code, Cursor, Codex…) qui produit des **spécifications UI maquettées en HTML + Tailwind CSS**, pour valider le fonctionnement et le rendu d'une application avant de la développer. Elles se font pour un site responsive, une application mobile (iOS, Android) ou une application desktop (macOS, Windows, Linux) et couvrent les écrans annotés, les parcours, les règles fonctionnelles, les points ouverts et le journal des itérations.

## Ce que fait ce skill

1. **Cadre** le projet : où vivent les specs, comment elles se lisent, d'où vient l'identité, quelle est la cible. Le besoin se résume dans un **brief** d'une page (contexte, objectifs, périmètre, contraintes), sur l'accueil du site.
2. **Part d'une identité** : celle choisie avec [`ui-directions`](../ui-directions/README.md), une charte fournie, ou un produit existant reproduit en écran « E0 · Existant ».
3. **Inventorie** les écrans et les parcours, par fonctionnalités, et les fait valider avant de dessiner.
4. **Rédige les specs** par écran : le texte en MDX, chaque maquette dans son fichier HTML, aux formats de la cible. `build.mjs` en construit un site, une page par écran, et un parcours cliquable par fonctionnalité, qui enchaîne les maquettes au clic (`data-goto`) pour un test utilisateur ou une démo.
5. **Itère** sur les retours (commentaires de l'artifact ou de la PR, ou conversation) sans toucher aux écrans déjà validés.
6. **Publie** le site comme artifact claude.ai ou sur un site statique, avec une preview par PR et une **vue des changements** qui ne montre que les états d'écran ajoutés, modifiés ou retirés. Le build signale aussi un écran ou une fonctionnalité trop longs pour se valider d'un coup.
7. **Prépare les tickets** pour n'importe quel outil de suivi : un parent par fonctionnalité, un ticket court par écran, avec captures et critères d'acceptation. Le skill [`tickets`](../tickets/README.md) les envoie.
8. **Suit l'implémentation** : chaque écran porte son statut (À développer, En cours, À faire évoluer, Livré, Écart), et l'accueil du site résume les **changements à venir** : écrans et états pas encore livrés, écarts, tickets, dernière itération des specs. Les tests citent les règles qu'ils vérifient (`RF-DEMA-01`, affiché par le site), et `trace.mjs` mesure leur couverture. Une règle peut porter des exemples « Étant donné …, quand …, alors … », dont `scenarios.mjs` tire des scénarios Gherkin étiquetés par la règle. `status.mjs` dit où en est le projet et la prochaine étape, et écrit le statut d'un écran livré.

Avec le site, il livre une **référence design** (`site/design-system/`) : l'identité et les composants en fichiers ouverts, tokens au format DTCG compris. La mémoire du projet, `ui/CONTEXTE.md`, permet de reprendre le travail sans relire les specs.

## Exemples de demandes

- « L'identité est validée : maquette la fonctionnalité Abonnements, la liste et la fiche abonné. »
- « Voici notre charte (bleu #003b71, police Marianne) : maquette le parcours de dépôt de dossier, desktop et mobile. »
- « Maquette l'application mobile de suivi des livraisons, pour iOS et Android. »
- « Sur E3, remplace la modale par un panneau latéral et ajoute un filtre par auteur. »
- « Rends le parcours "traiter une demande" cliquable pour le test utilisateur de jeudi. »
- « Traite les commentaires laissés sur les specs de la PR. »
- « E5 est livré ; sur E3 le code n'affiche pas Codex, note l'écart. »
- « Prépare le lot de tickets des écrans modifiés sur cette branche. »

## Installation

```bash
npx skills add fpasquet/specfirst --skill ui-directions ui-specs
```

Les scripts demandent Node.js 18+, sans dépendance, et Chrome ou Chromium pour les captures (`CHROME_PATH`, `CHROME_ARGS`). Les maquettes chargent Tailwind et les polices depuis un CDN ; `bundle.mjs` en fait une version autonome. Usage des scripts : [Scripts](https://specfirst.pages.dev/docs/reference/scripts#ui-specs).
