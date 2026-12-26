# governance

Skill pour agents IA (Claude Code, Cursor, Codex…) qui met en place et fait vivre la **gouvernance d'un dépôt où des agents développent à partir des specs** : des règles courtes que les agents suivent, la mémoire de ce que l'équipe a appris, et un audit mensuel pour que l'ensemble reste vrai.

## Ce que fait ce skill

| Mode | Ce qu'il fait |
|---|---|
| **Mettre en place** | Lit le dépôt et ses consignes, puis propose une constitution `AGENTS.md` de 100 lignes au plus : où sont les specs et comment le code les cite, commandes, règles qui ne se devinent pas, définitions de **prêt** et de **terminé** reliées aux écrans, aux règles RF, aux décisions ADR et aux contrôles qui les vérifient. Les règles propres à un dossier vont dans son `AGENTS.md` ; `CLAUDE.md` et les autres noms deviennent un lien. |
| **Noter un apprentissage** | Un piège, un bug surprenant ou une erreur d'agent devient un fichier `LRN-007`, écrit dans la PR qui le découvre, avec son contexte, sa leçon et où la vérifier. L'index du registre se réécrit tout seul. |
| **Ajouter une règle** | Règle des deux erreurs : la même erreur revenue une deuxième fois devient une règle d'une ligne, dans le dossier concerné, qui cite l'apprentissage, sans contredire une règle existante, dans une PR relue. Un outil (test, linter, CI) est préféré quand il peut la faire respecter. |
| **Auditer** | Chaque mois : contrôle automatique (constitution trop longue, liens cassés, prêt ou terminé absents, `CLAUDE.md` qui diverge, apprentissages répétés sans règle, citations inconnues, registres muets), puis relecture des règles périmées ou contradictoires, et un tableau de propositions. |

Le skill propose ; une personne relit et décide. Les décisions d'architecture restent tenues par [`requirements-doc`](../requirements-doc/README.md), que l'audit surveille seulement. Il ne dépend d'aucun agent : les règles vivent dans `AGENTS.md`.

## Exemples de demandes

- « Mets en place la gouvernance du dépôt pour travailler avec des agents. »
- « Notre CLAUDE.md fait 300 lignes, fais-le maigrir. »
- « Note ce piège : le total des remises s'arrondit ligne par ligne. »
- « L'agent a encore oublié de lancer les migrations, c'est la deuxième fois. »
- « Fais l'audit mensuel des règles. »

## Installation

```bash
npx skills add fpasquet/specfirst --skill governance
```

Il demande Node.js 18+ et git. Usage des scripts : [Scripts](https://specfirst.pages.dev/docs/reference/scripts#governance) ; la méthode : [Gouvernance](https://specfirst.pages.dev/docs/equipe/gouvernance).
