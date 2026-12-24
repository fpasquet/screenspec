# ui-directions

Skill pour agents IA (Claude Code, Cursor, Codex…) qui fixe **l'identité et la disposition d'une application avant ses specs** : trois propositions d'interface à choisir ou combiner, ou la reprise fidèle de l'identité d'un site existant.

## Ce que fait ce skill

1. **Cadre** le point de départ : interface à inventer, produit existant ou charte fournie (dans ce cas, il écrit seulement `tokens.css`). Le besoin se résume dans le **brief** du projet (contexte, objectifs, périmètre, contraintes), que les specs affichent sur leur accueil.
2. **Propose trois interfaces** qui diffèrent par la disposition (navigation, organisation des écrans) et par le thème (palette, typographie, formes, densité), sur le même écran, aux formats de la cible. On choisit une lettre, une combinaison (« disposition C avec le thème A ») ou des retouches.
3. **Ou reprend un site existant** : couleurs, polices, rayons et navigation, depuis une URL ou un dossier de code, chaque valeur avec son origine.
4. **Vérifie** les contrastes (WCAG AA) des trois thèmes, et que les trois dispositions se distinguent à taille réduite.
5. **Fige la décision** : le thème dans `tokens.css`, la disposition dans la mémoire du projet, un encadré « Décision » dans `propositions.html`.

[`ui-specs`](../ui-specs/README.md) reprend ensuite le brief, l'identité et la disposition pour maquetter les écrans.

## Exemples de demandes

- « On démarre un back-office pour gérer les abonnements presse, rien n'est défini côté UI : propose-moi des directions. »
- « A et C se ressemblent trop, refais C avec une navigation par onglets. »
- « Je prends la disposition B avec le thème de C, mais en clair. »
- « Reprends le style de notre espace client <https://exemple.fr/compte> pour la future page d'alertes. »

## Installation

```bash
npx skills add fpasquet/specfirst --skill ui-directions ui-specs
```

Les scripts demandent Node.js 18+, sans dépendance, et Chrome ou Chromium pour les captures d'un site existant (`CHROME_PATH`, `CHROME_ARGS`). Usage des scripts, tous communs à d'autres skills : [Scripts](https://specfirst.pages.dev/docs/reference/scripts#communs).
