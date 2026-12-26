# Constitution et règles des dossiers

## 1. Ce qu'est la constitution

`AGENTS.md`, à la racine du dépôt, est lu par les agents à chaque session. Il dit ce qu'aucun outil ne peut dire : où sont les specs et comment le code les cite, les commandes, les règles qui ne se devinent pas du code, quand un ticket est prêt et quand il est terminé. Gabarit : `templates/constitution.md`.

- **100 lignes au plus.** Chaque ligne coûte du contexte à chaque session, et une règle noyée n'est plus suivie. Au-delà de 150 lignes, c'est un signal d'alarme.
- **Ce qu'un outil fait respecter ne s'écrit pas** : formatage, imports, conventions de nommage vérifiées par le linter, types, messages de commit vérifiés par commitlint. La configuration de l'outil fait foi ; la constitution dit seulement de la lire.
- **Une règle a une raison** : une phrase, ou l'apprentissage qui l'a fait naître (`LRN-007`). Sans raison, elle ne se discute pas à l'audit et ne se retire jamais.
- **Pas de règle de politesse ni d'emphase** (« IMPORTANT », majuscules, répétitions) : une règle claire suffit, et une règle ignorée se confie à un outil.
- **La langue est celle de l'équipe.** Commandes et chemins tels qu'on les tape.

## 2. Règles des dossiers

Une règle qui ne vaut que pour une partie du code (l'API, la base de données, l'interface, les tests de bout en bout) va dans un `AGENTS.md` de ce dossier, lu quand l'agent y travaille. Chacun reste sous 100 lignes et ne répète pas la constitution.

Un agent qui lit un autre nom de fichier (`CLAUDE.md` pour Claude Code, `GEMINI.md`…) reçoit, dans le même dossier, un lien symbolique vers `AGENTS.md`, ou un fichier d'une ligne qui l'importe (`@AGENTS.md` pour Claude Code). Jamais une deuxième version des règles : elles divergent en quelques semaines. `audit.mjs` signale un tel fichier qui ne renvoie pas à `AGENTS.md`.

## 3. Prêt et terminé

Les deux définitions s'écrivent dans la constitution, reliées aux identifiants des specs et aux contrôles qui les vérifient. Le skill `tickets` les lit pour prendre et finir un ticket.

**Prêt** (un ticket se prend) :

- il cite son écran (`E2`) et ses règles (`RF-…`), ou l'exigence (`NF-…`) ou la décision (`ADR-…`) qu'il sert ;
- aucun point ouvert bloquant ne vise ses écrans, ses préalables sont fermés ;
- les décisions qu'il applique sont acceptées ;
- les apprentissages de son domaine sont lus.

**Terminé** (avant la revue) :

| Condition | Contrôle |
|---|---|
| Les contrôles du dépôt passent | la commande de la constitution |
| Chaque règle des écrans du ticket a un test qui la cite | `trace.mjs --strict` (`ui-specs`) |
| Le code ne suit aucune décision proposée, remplacée ou abandonnée | `decisions.mjs --strict` (`requirements-doc`) |
| Aucun apprentissage cité n'est inconnu | `learnings.mjs --strict` |
| Ni test désactivé ou supprimé, ni assertion perdue, ni `TODO`, ni erreur masquée | `verify.mjs --strict` (`tickets`) |
| Les specs des écrans relues face au code, dans un contexte neuf | tableau de la relecture (`tickets`, `livraison.md` §4) |
| Décision prise en codant → ADR proposée ; piège découvert → apprentissage | relecture de la PR |
| Statut des écrans livrés proposé dans les specs | `status.mjs --set e2=done` (`ui-specs`) |

Adapter ces listes au projet : retirer ce qui ne s'applique pas (pas de specs UI, pas de cahier des charges), ajouter ce que l'équipe exige déjà (relecture de sécurité pour l'authentification, test de non-régression pour la base). Ne rien inventer que l'équipe ne fera pas.

## 4. Mettre en place

1. **Lire le dépôt** : `README.md`, `CONTRIBUTING.md`, les `AGENTS.md` et `CLAUDE.md` existants, les scripts du `package.json` ou du `Makefile`, la CI, l'emplacement des specs. Une règle existante qui tient se garde, reformulée au besoin.
2. **Proposer** la constitution remplie, les règles des dossiers qui se justifient déjà, et le guide de l'équipe (`templates/gouvernance.md` dans `docs/gouvernance.md`) ; montrer ce qui est retiré d'un fichier existant et pourquoi.
3. **Écrire après accord**, dans une PR relue par une personne de l'équipe. Créer le registre des apprentissages au premier piège, pas avant.
4. **Contrôler** : `audit.mjs` ne signale aucun problème.

## 5. Modifier la gouvernance

Toute modification de la constitution, des règles des dossiers ou du guide passe par une PR relue par une autre personne. Une règle ne s'ajoute que par la règle des deux erreurs (`registres.md` §3), et seulement si elle ne contredit aucune règle existante : chercher, dans tous les fichiers de règles, celles qui portent sur le même sujet avant de l'écrire.
