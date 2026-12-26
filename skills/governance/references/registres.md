# Registres : apprentissages et décisions

Les registres sont la mémoire de l'équipe, versionnée avec le code. Deux registres, un fichier par entrée :

| Registre | Dossier | Tenu par |
|---|---|---|
| Apprentissages `LRN-007` | `docs/learnings/` | ce skill, `learnings.mjs` |
| Décisions d'architecture `ADR-003` | `<projet>/requirements/decisions/` | le skill `requirements-doc`, `decisions.mjs` |

Chaque entrée s'écrit dans la PR qui la fait naître, et la relecture vérifie qu'elle y est. Un numéro ne sert qu'une fois : une entrée retirée laisse un trou dans la numérotation.

## 1. Un apprentissage

Un piège découvert, un bug dont la cause surprend, une erreur d'un agent, une méthode qui a marché et qu'on veut reprendre. Pas un journal de ce qui a été fait : la PR et ses commits le disent déjà.

```bash
node <skill>/scripts/learnings.mjs --new "Le total des remises s'arrondit ligne par ligne" --domain Paiement
```

crée `docs/learnings/LRN-NNN-<sujet>.md` au numéro suivant, daté du jour, depuis `templates/learning.md` :

```markdown
# LRN-007 · Le total des remises s'arrondit ligne par ligne

- **Date** : 14/10/2026
- **Domaine** : Paiement
- **Répétée le** : 02/11/2026
- **Règle** : apps/api/AGENTS.md

## Contexte

Le total d'une facture différait d'un centime du devis (RF-FACT-04)…

## Leçon

Arrondir chaque ligne, puis additionner : jamais l'inverse.

## Où vérifier

`apps/api/src/billing/totals.ts`, test `totals.test.ts`.
```

- **Contexte** et **Leçon** sont obligatoires ; **Où vérifier** est recommandé. La leçon est actionnable : ce qu'il faut faire, en une ou deux phrases.
- Citer les identifiants en jeu (écran, règle, décision, PR) : ils relient l'apprentissage aux specs.
- `Répétée le` et `Règle` ne s'écrivent qu'à la deuxième fois (§3).
- Le domaine reprend ceux de l'équipe (ceux de l'index) : n'en inventer un que s'il manque vraiment.

## 2. Index et contrôles

`learnings.mjs`, sans option, réécrit l'index du `README.md` du dossier (entre ses marques), puis signale :

- un fichier mal nommé, un titre qui ne correspond pas, un numéro en double, une date qui n'est pas au format JJ/MM/AAAA, une section obligatoire vide, un gabarit non rempli ;
- un champ `Règle` qui nomme un fichier absent, ou qui ne cite pas l'apprentissage ;
- un apprentissage cité dans le dépôt (code, Markdown, fichiers de règles) qui n'existe pas ;
- un apprentissage répété qui n'est pas encore une règle.

`--strict` fait échouer la commande sur une citation inconnue : c'est la forme de la CI.

## 3. La règle des deux erreurs

Une règle ne s'ajoute que si la même erreur est arrivée deux fois. Elle évite les constitutions qui gonflent d'une règle par incident.

1. **Première fois** : corriger. Si l'erreur peut revenir (piège du code, malentendu d'un agent), écrire un apprentissage dans la PR. Une correction ponctuelle, qui ne reviendra pas, ne s'écrit nulle part.
2. **Deuxième fois**, sur un sujet qui a déjà son apprentissage :
   - `learnings.mjs --repeat LRN-007` inscrit `Répétée le` ;
   - écrire la règle, une ligne, dans l'`AGENTS.md` du dossier concerné (la constitution si elle vaut partout), avec l'identifiant de l'apprentissage comme raison : « Arrondir chaque ligne avant d'additionner (LRN-007). » ;
   - vérifier qu'aucune règle existante ne la contredit ;
   - remplir le champ `Règle` de l'apprentissage avec le chemin du fichier ;
   - une PR relue par une autre personne.
3. **Si un outil peut la faire respecter** (test, règle de linter, contrôle de CI, hook de l'agent), préférer l'outil : une vérification ne s'oublie pas. La règle écrite renvoie alors à l'outil.

Un apprentissage déjà devenu règle et qui revient encore : la règle n'est pas suivie. La reformuler ou la confier à un outil, à l'audit.

## 4. Élaguer

À l'audit, un apprentissage devenu faux (le code a changé, la bibliothèque aussi) se retire : supprimer le fichier, et les citations qui le nomment. Son numéro ne resert jamais, et l'index se réécrit. Un apprentissage toujours vrai mais devenu règle reste : il dit pourquoi la règle existe.

## 5. Décisions d'architecture

Les décisions vivent dans le cahier des charges (skill `requirements-doc`, `references/decisions.md`) : une par fichier, proposée dans la PR qui la prend, acceptée par une personne, citée par le code. Ce skill ne les écrit pas ; `audit.mjs` signale seulement un registre qui ne reçoit plus de décision.
