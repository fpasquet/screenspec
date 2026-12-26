# requirements-doc

Skill qui produit le **cahier des charges technique** d'une équipe de développement à partir des specs ([`ui-specs`](../ui-specs/README.md)), qui restent la référence fonctionnelle. Il est livré en Markdown et en page HTML lisible (sommaire, recherche par identifiant, diagrammes, copie du Markdown), publiée comme artifact ou sur un site statique. Il couvre :

- présentation tirée du brief des specs, rôles, et règles et écrans repris des specs par fonctionnalité ;
- identité visuelle et exigences non fonctionnelles ;
- architecture et diagrammes, stack technique, infrastructure et exploitation ;
- décisions d'architecture (ADR), un fichier chacune, que le code cite ;
- risques et points ouverts.

Il ne chiffre pas et ne planifie pas. Il rédige aussi, à la demande, des réflexions qui préparent une décision, des dossiers techniques et des calculateurs de coûts ou de dimensionnement.

## Ce que fait ce skill

- **Suit les specs** : il en extrait les écrans, les règles et les points ouverts sans les réécrire, et signale ce qui a changé. Sa présentation reprend leur **brief** : contexte, objectifs, périmètre, contraintes.
- **Se relit par ses changements** : sur une branche, `build.mjs --changes` montre les règles, exigences et décisions ajoutées, modifiées (avant et après) ou retirées.
- **Tient le registre des décisions** : une décision par fichier, proposée puis acceptée par une personne, remplacée ou abandonnée mais jamais supprimée. `decisions.mjs` signale une décision que le code cite mais qui n'existe pas, ne tient plus ou n'est pas encore acceptée.
- **Sert le code** : depuis un dépôt de specs, l'application reçoit un **export** en Markdown, que sa CI vérifie (`export.mjs --verify`). Les tests citent les règles des specs (`RF-CONN-03`), dont `trace.mjs` du skill `ui-specs` mesure la couverture.

## Exemples de demandes

- « Fais le cahier des charges à partir des specs. »
- « Prépare le document pour l'équipe de dev : architecture, stack et infrastructure. »
- « Qu'est-ce qui change dans le cahier des charges sur cette branche ? »
- « Quelles exigences non fonctionnelles manquent pour la mise en production ? »
- « On passe la file de messages dans PostgreSQL : écris la décision qui remplace la file Redis. »
- « Avant de choisir l'hébergement, compare les coûts des deux options dans une réflexion. »

## Installation

```bash
npx skills add fpasquet/specfirst --skill ui-specs requirements-doc
```

Dans le dépôt d'une application dont les specs vivent ailleurs, il ne sert qu'à vérifier l'export en CI (`export.mjs --verify docs/requirements`). Les scripts demandent Node.js 18+, sans dépendance. Usage des scripts : [Scripts](https://specfirst.pages.dev/docs/reference/scripts#requirements-doc).
