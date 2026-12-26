# Journal des versions

## 3.2.1 · 26/12/2026

- Développer (`livraison.md` §2) : une règle qui a des exemples a un test par exemple, ou un scénario Gherkin tiré par `scenarios.mjs` du skill `ui-specs`.

## 3.2.0 · 26/12/2026

- Cycle de livraison (`references/livraison.md`) : préparer avant de coder (définition de prêt, sources des écrans, décisions, apprentissages du domaine, questions avant le plan) ; vérifier avant la revue avec `verify.mjs` (test désactivé, isolé ou supprimé, assertions perdues, erreur masquée ou avalée, `TODO` ajouté), les registres et la définition de terminé ; relire les specs face au code dans un contexte neuf, qui donne le statut proposé des écrans ; nouveau mode Rétro, qui tire de la revue d'une PR des apprentissages, règles, contrôles ou précisions des specs, sans rien appliquer.

## 3.1.1 · 26/12/2026

- Un écart avec les specs se tranche avec la personne et se reporte dans la même PR, comme le statut `done` des écrans livrés.

## 3.1.0 · 25/12/2026

- Finir un ticket tiré des specs : `trace.mjs --screen <écrans> --strict` vérifie que chaque règle de ses écrans a un test, puis le skill propose leur statut `done` (`status.mjs --set`), commité côté specs ; prendre le ticket propose `doing`.

## 3.0.0 · 25/12/2026

- Plus de lot du cahier des charges : requirements-doc ne produit plus de tickets. `lot.mjs` ne cherche plus de lot dans `<projet>/requirements/publish/_tickets/` (le dossier d'un lot reste accepté), et le lot n'a plus de clé `source` (schéma et copie commune `ticket-lot.mjs`). Les exigences non fonctionnelles et les décisions techniques restent des conditions de « terminé », à rappeler dans les tickets.

## 2.5.1 · 24/12/2026

- README : le lot commence par le ticket des composants pour une application à construire et se range en vagues ; prendre un ticket part de la première vague qui reste ; le tri signale les failles et les secrets ; lien vers la page « Travailler par tickets » de la documentation.

## 2.5.0 · 24/12/2026

- **Sans modèle de l'équipe** : `references/modeles.md` donne une structure de repli pour un bug (étapes pour reproduire, attendu, obtenu, environnement, traces nettoyées), une tâche technique (contexte, proposition, impact, risques et retour arrière, vérification) et une fonctionnalité. Elle ne se lit que si l'outil et le dépôt n'ont aucun modèle pour ce type. **Faille de sécurité** : elle ne s'écrit dans aucun ticket, PR, commit ou nom de branche lisible au-delà de ceux qui la traitent. La procédure de l'équipe passe d'abord, sinon le canal privé de l'outil (`outils.md` : signalement privé ou avis de sécurité GitHub, ticket confidentiel GitLab, niveau de sécurité Jira, équipe privée Linear), sinon un signalement rédigé hors du dépôt que la personne transmet ; un secret exposé se révoque d'abord. Le tri signale les bugs sans étapes pour reproduire et les tickets lisibles de tous qui décrivent une faille ou contiennent un secret.

## 2.4.0 · 24/12/2026

- **Vagues** : le résumé de `lot.mjs` range les tickets à prendre en vagues, tirées des dépendances (`wave 1:`…, un ticket pas encore prêt marqué `(not ready)`, un cycle signalé). Les tickets d'une même vague se prennent en parallèle, par plusieurs personnes ou agents ; prendre un ticket part de la première vague qui reste. Le lot de `ui-specs` peut commencer par le ticket des composants (`--components`), inscrit dans `site.json` comme celui de l'identité.

## 2.3.0 · 24/12/2026

- Tickets prêts seulement sans point ouvert bloquant. À l'envoi, un ticket du lot visé par un point ouvert bloquant (`blocking`, `not ready:` dans le résumé de `lot.mjs`) reste au statut d'entrée, avec l'étiquette de l'équipe pour les tickets en attente d'une décision si elle en a une. Prendre un ticket vérifie qu'aucun point bloquant ne vise ses écrans, dans les specs quand on y a accès, sans le trancher soi-même ; le tri signale les tickets prêts malgré un tel point, et les encadrés d'un point déjà tranché.

## 2.2.1 · 23/12/2026

- README raccourci : ce que fait le skill, exemples, installation. L'usage des scripts est sur la page Scripts de la documentation, la liste des fichiers dans le dépôt.

## 2.2.0 · 23/12/2026

- **Parents, sous-tickets et dépendances** : les lots de `ui-specs` 4.9.0 et `requirements-doc` 4.7.0 donnent un ticket parent par fonctionnalité et un ticket court par écran, avec `parent` et `depends`. L'envoi suit l'ordre du lot : le parent d'abord, puis chaque ticket d'écran créé comme son sous-ticket et bloqué par les écrans qui y mènent, avec les références notées dans le lot. Sans sous-ticket ni blocage dans l'outil, « Parent » et « Dépend de » vont en tête du corps.
- Un ticket rappelé (`existing`) se complète s'il a la même portée : celui d'un écran (`screens`) pour un ticket d'écran, celui de la fonctionnalité pour un parent. Un ticket d'écran seul devient le sous-ticket du ticket ouvert de sa fonctionnalité.
- `lot.mjs` montre le parent (`parent:`) et les tickets qui bloquent chacun (`after:`). `outils.md` dit comment relier un parent dans GitLab, Trello et les fichiers Markdown.

## 2.1.0 · 23/12/2026

- **Lot du cahier des charges** : le skill envoie aussi le lot de `tickets.mjs` du skill `requirements-doc`, un ticket par fonctionnalité avec ses critères d'acceptation à cocher. `lot.mjs` accepte le dossier `requirements/` (lot dans `publish/_tickets/`), et son résumé dit « new requirements ».
- Les deux lots inscrivent leurs tickets dans `feature.json` → `tickets` : le second rappelle le ticket créé depuis le premier, qu'on complète au lieu d'en créer un doublon.

## 2.0.0 · 23/12/2026

- **Nouveau nom, tous les outils de suivi** : `github-tickets` devient `tickets` et rejoint le dépôt `fpasquet/specfirst` (`npx skills add fpasquet/specfirst --skill tickets`). Les quatre modes (créer, prendre, finir, trier) ne supposent plus GitHub : ils suivent les conventions de l'outil de l'équipe (GitHub, GitLab, Jira, Linear, Trello, fichiers Markdown), décrites outil par outil dans `references/outils.md`, et passent par son connecteur, sa CLI ou son API.
- **Envoyer les tickets tirés des specs** : nouveau mode, qui reprend l'envoi du lot de `tickets.mjs` (skill `ui-specs`) : doublons, pièces jointes, inscription du ticket créé, specs qui évoluent. `scripts/lot.mjs` résume le lot et inscrit chaque ticket (`--record`) ; le lot note les tickets envoyés, pour reprendre un envoi interrompu sans doublon.
- **Mémoire** : les conventions de l'outil se notent une fois, dans `CONTEXTE.md` (section « Tickets ») pour un projet de specs, sinon dans `TICKETS.md`.
- **Rupture** : `scripts/ticket.mjs` devient `scripts/github.mjs`, avec les mêmes commandes (`show`, `set`), et ses messages passent en anglais comme ceux des autres scripts du dépôt. `GITHUB_TICKETS_PROJECT` reste lu.

Les versions qui suivent sont celles de `github-tickets`, dans le dépôt `fpasquet/skills`.

## 1.1.2 · 19/12/2026

- **Relecture du français**, sens inchangé : `SKILL.md`, README et commentaires du script (« prenable » → « qui peut être pris », « passer en revue prête » → « marquer comme prête pour la revue », accord de « que le dépôt indique »…).

## 1.1.1 · 06/12/2026

- `ticket.mjs` lit le projet d'une personne comme celui d'une organisation (`repositoryOwner`) : il interrogeait
  d'abord une organisation, et l'erreur de GitHub l'arrêtait avant d'essayer la personne. Les champs de ticket de
  l'organisation ne sont plus demandés pour une personne.

## 1.1.0 · 04/12/2026

- `ticket.mjs show` donne les liens du ticket : parent, sous-tickets (terminés sur le total), tickets qui le bloquent
  (ouverts ou tous fermés) et qu'il bloque.
- Créer : un préalable que le dépôt suit dans un ticket à part (specs, documentation, décision) se rédige avec le
  ticket principal, et se lie comme le dépôt le dit (sous-ticket, ticket bloquant : `--parent`, `--blocking`).
- Prendre : un ticket bloqué par un ticket ouvert ne se prend pas ; ce qui bloque est nommé.
- Trier : les tickets bloqués (`is:blocked`) que leur statut dit prêts, et les préalables demandés par le dépôt qui
  manquent, sont signalés.

## 1.0.1 · 04/12/2026

- Recherche de doublons avant de créer un ticket : issues et PR ensemble (`gh search issues --include-prs`),
  formulations variées (singulier et pluriel, synonymes, mots du code) dans chaque langue du dépôt, car la recherche
  de GitHub ne les rapproche pas ; les recherches faites et les résultats proches sont dits à la personne.

## 1.0.0 · 04/12/2026

- Première version : créer, prendre, finir et trier les tickets d'un dépôt GitHub selon ses propres conventions
  (modèles d'issues, labels et leurs descriptions, `CONTRIBUTING.md`, modèle de PR, consignes des agents).
- `scripts/ticket.mjs` : lit un ticket en quelques lignes (type, labels, assignés, champs, statut dans le projet) et
  règle son type, un champ de son projet (Status…) ou un champ de ticket de l'organisation (Priority…), par leurs
  noms ; ajoute le ticket au projet s'il n'y est pas.
- Écritures distantes annoncées et soumises à l'accord de la personne ; un agent lancé par une plateforme s'arrête aux
  commits.
