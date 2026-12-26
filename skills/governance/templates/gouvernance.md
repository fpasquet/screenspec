# Gouvernance

Comment l'équipe travaille avec des agents à partir des specs. La constitution ([AGENTS.md](../AGENTS.md)) est lue par les agents à chaque session ; ce guide s'adresse aux personnes.

- **Dernier audit** : {{JJ/MM/AAAA}}

## Où sont les règles

| Fichier | Contenu |
|---|---|
| `AGENTS.md` | Constitution : specs, commandes, règles du projet, prêt et terminé, 100 lignes au plus |
| `<dossier>/AGENTS.md` | Règles d'un dossier (API, base de données, interface), lues quand on y travaille |
| `CLAUDE.md` et autres | Un lien vers l'`AGENTS.md` du même dossier, jamais une deuxième version des règles |
| `docs/learnings/` | Apprentissages (`LRN-NNN`), un par fichier, avec leur index |
| `specs/requirements/decisions/` | Décisions d'architecture (`ADR-NNN`), une par fichier |

## Registres

Les registres sont la mémoire de l'équipe, en git. Chaque entrée s'écrit dans la PR concernée, et la relecture vérifie qu'elle y est.

| Événement | Registre | Quand |
|---|---|---|
| Piège découvert, bug résolu, erreur d'un agent | `docs/learnings/LRN-NNN-sujet.md` | dans la PR qui le découvre |
| Décision d'architecture | `specs/requirements/decisions/ADR-NNN-sujet.md` | proposée dans la PR qui la prend, acceptée par une personne |

Avant de reprendre un sujet, lire les apprentissages de son domaine dans l'index.

## La règle des deux erreurs

Une règle ne s'ajoute que si la même erreur est arrivée deux fois.

1. **Première fois** : on corrige. Si l'erreur peut revenir, elle devient un apprentissage dans la PR.
2. **Deuxième fois** : l'apprentissage est marqué « Répétée le », et une règle d'une ligne s'écrit dans l'`AGENTS.md` du dossier concerné, en citant l'apprentissage. La PR est relue par une autre personne, qui vérifie que la règle n'en contredit aucune.

Une règle qu'un outil peut faire respecter (linter, test, CI) devient plutôt une vérification de cet outil.

## Audit mensuel

Trente minutes en équipe, une fois par mois :

- [ ] lancer l'audit automatique (`audit.mjs`, skill `governance`) et traiter ce qu'il signale ;
- [ ] relire `AGENTS.md` et les règles des dossiers : retirer celles qui ne correspondent plus au code ;
- [ ] chercher les règles qui se contredisent, et trancher dans une PR ;
- [ ] relire l'index des apprentissages : retirer ceux qui sont devenus faux (leur numéro ne resert jamais) ;
- [ ] noter la date de l'audit ci-dessus (`audit.mjs --record`).

## Signaux d'alarme

| Signal | Remède |
|---|---|
| `AGENTS.md` dépasse 150 lignes | Déplacer les règles d'un dossier dans son `AGENTS.md` |
| La même correction donnée deux fois à un agent | Règle des deux erreurs : apprentissage, puis règle |
| Aucun apprentissage ni décision depuis deux mois | Les PR ne les écrivent plus : en parler à l'audit |
| Un agent ignore une règle répétée | La reformuler, ou la confier à un outil (hook, linter, test) |
| Deux règles se contredisent | PR pour trancher |
