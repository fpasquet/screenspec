# ui-audit

Skill pour agents IA (Claude Code, Cursor, Codex…) qui **audite l'UX et l'accessibilité d'une interface existante** : site en ligne, application en local, maquettes des specs construites. Il livre un rapport priorisé qu'une équipe peut reprendre tel quel.

## Ce que fait ce skill

1. **Cadre** l'audit : interface et accès, utilisateurs, objectif, une page par gabarit.
2. **Mesure** chaque page dans Chrome, aux formats de la cible : titres, textes alternatifs, champs et boutons sans nom, contrastes (WCAG AA), parcours au clavier, cibles tactiles, débordements. Il capture chaque page.
3. **Relit les captures** avec une grille (usage, composition, accessibilité WCAG 2.2 AA, mobile, états, contenu). Chaque mesure sert de preuve, pas de verdict.
4. **Écrit le rapport** : synthèse, cinq priorités au plus, constats `AUD-NN` avec gravité, effort, preuve et recommandation.
5. **Refait l'audit** après corrections, en indiquant ce qui est corrigé et ce qui est nouveau.
6. **Compare chaque écran livré à sa maquette** quand l'application suit des specs (`conform.mjs`) : planche côte à côte avec les différences, libellés absents de part et d'autre. Chaque écart se corrige dans le code, ou s'inscrit dans les specs comme écart.
7. **Fait essayer un parcours à un agent qui n'a pas lu les specs** (`walk.mjs`), avant un test utilisateur : sur le parcours cliquable des specs ou une application de recette, jamais la production. Ses détours et ses abandons sont des pistes, à vérifier avec des utilisateurs.
8. **Prépare et dépouille un test avec des utilisateurs** : protocole (objectifs, tâches, accueil, questionnaire SUS), grille de notes, puis `results.mjs` (réussite par tâche, écrans où l'on bloque, score SUS) et une synthèse qui revient dans les specs. La séance, une personne la mène avec de vrais utilisateurs.

Les écrans à repenser passent ensuite par [`ui-specs`](../ui-specs/README.md), une identité à revoir par [`ui-directions`](../ui-directions/README.md).

## Exemples de demandes

- « Fais un audit UX de notre espace client <https://exemple.fr/compte>, surtout sur mobile. »
- « Avant la mise en ligne, vérifie l'accessibilité de l'appli qui tourne sur localhost:3000. »
- « On a corrigé les points du dernier audit : refais-le et dis-moi ce qui reste. »
- « Les écrans E1 et E2 sont livrés sur localhost:3000 : sont-ils conformes aux maquettes ? »
- « Avant le test utilisateur de jeudi, vérifie qu'on comprend comment répondre à une demande sans aide. »
- « Voici les notes des cinq séances de test : fais-en la synthèse et dis ce qu'il faut changer dans les specs. »

## Installation

```bash
npx skills add fpasquet/specfirst --skill ui-audit
```

Les scripts demandent Node.js 18+, sans dépendance, et Chrome ou Chromium pour les mesures ; sans navigateur, l'audit se fait sur des captures fournies. Une page derrière une connexion : cookie dans la variable `AUDIT_COOKIE`, jamais dans un fichier. En CI, `audit.mjs <site> --no-screenshots --strict` échoue s'il reste un défaut bloquant. Usage des scripts : [Scripts](https://specfirst.pages.dev/docs/reference/scripts#ui-audit).
