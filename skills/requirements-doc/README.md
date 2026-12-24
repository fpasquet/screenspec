# requirements-doc

Skill qui produit le **cahier des charges** d'une équipe de développement à partir des specs ([`ui-specs`](../ui-specs/README.md), et du prototype [`ui-prototype`](../ui-prototype/README.md) s'il existe). Il est livré en Markdown et en page HTML lisible (sommaire, recherche par identifiant, diagrammes, copie du Markdown), publiée comme artifact ou sur un site statique. Il couvre :

- spécifications fonctionnelles et UI par fonctionnalité, avec critères d'acceptation ;
- identité visuelle et exigences non fonctionnelles ;
- architecture et diagrammes, stack technique, infrastructure et exploitation ;
- risques et points ouverts.

Il ne chiffre pas et ne planifie pas. Il rédige aussi, à la demande, des réflexions qui préparent une décision, des dossiers techniques et des calculateurs de coûts ou de dimensionnement.

## Ce que fait ce skill

- **Suit les specs** : il en extrait les écrans, les règles et les points ouverts sans les réécrire, et signale ce qui a changé. Sa présentation reprend leur **brief** : contexte, objectifs, périmètre, contraintes.
- **Se relit par ses changements** : sur une branche, `build.mjs --changes` montre les critères ajoutés, modifiés (avant et après) ou retirés.
- **Sert le code** : les tests citent les critères (`CA-CONN-27`), et la CI mesure leur couverture (`trace.mjs`). Depuis un dépôt de specs, l'application reçoit un **export** en Markdown.
- **Prépare les tickets** : un parent par fonctionnalité, un ticket court par écran avec ses critères à cocher, que le skill [`tickets`](../tickets/README.md) envoie.

## Exemples de demandes

- « Fais le cahier des charges à partir des specs. »
- « Prépare le document pour l'équipe de dev : architecture, stack et infrastructure. »
- « Qu'est-ce qui change dans le cahier des charges sur cette branche ? »
- « Quels critères d'acceptation de la fonctionnalité Connexion ne sont pas encore testés ? »
- « Avant de choisir l'hébergement, compare les coûts des deux options dans une réflexion. »

## Installation

```bash
npx skills add fpasquet/specfirst --skill ui-specs requirements-doc
```

Dans le dépôt d'une application dont les specs vivent ailleurs, il ne sert qu'à la traçabilité en CI (`trace.mjs docs/requirements --strict`). Les scripts demandent Node.js 18+, sans dépendance. Usage des scripts : [Scripts](https://specfirst.pages.dev/docs/reference/scripts#requirements-doc).
