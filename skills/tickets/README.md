# tickets

Skill pour agents IA (Claude Code, Cursor, Codex…) qui prend en charge les **tickets d'un projet, dans n'importe quel outil de suivi** : GitHub, GitLab, Jira, Linear, Trello, ou des fichiers Markdown dans le dépôt. Les conventions viennent de l'outil et du dépôt (modèles, types, champs, étiquettes, statuts, liens), jamais du skill.

## Ce que fait ce skill

| Mode | Ce qu'il fait |
|---|---|
| **Créer** | Cherche un doublon, rédige le ticket au format du modèle de l'équipe, ou à défaut d'une structure de repli (bug, tâche technique, fonctionnalité), propose type, étiquettes et priorité, puis le crée après accord. |
| **Envoyer les specs** | Envoie le lot tiré des specs ([`ui-specs`](../ui-specs/README.md)) : un parent par fonctionnalité, un ticket par écran, avec dépendances et captures, et pour une application à construire un ticket des composants partagés en tête ; le résumé du lot les range en vagues. La référence de chaque ticket est gardée dans les specs ; une spec modifiée complète son ticket au lieu d'en créer un autre. |
| **Prendre** | Part de la première vague qui reste, vérifie que le ticket peut être pris (aucun point ouvert bloquant, aucun préalable ouvert, définition de prêt de l'équipe), l'assigne, le passe en cours et crée la branche. Lit les specs de ses écrans, ses décisions et les apprentissages de son domaine, pose ses questions avant le plan, puis attend l'accord pour coder. |
| **Finir** | Vérifie chaque critère et la définition de terminé, lance les contrôles, repère les tests affaiblis et les erreurs masquées (`verify.mjs`), et pour un ticket tiré des specs les tests de ses règles ; fait relire les specs face au code dans un contexte neuf, rédige la PR depuis le modèle du dépôt, l'ouvre en brouillon après accord, puis propose le statut des écrans. |
| **Rétro** | Après la revue d'une PR, cherche pourquoi chaque remarque n'a pas été vue avant, et propose un apprentissage, une règle, un contrôle ou une précision des specs, sans rien appliquer. |
| **Trier** | Propose type, étiquettes et priorité, signale doublons, blocages, et failles ou secrets dans un ticket lisible de tous, puis applique après validation. |

Chaque écriture dans l'outil attend l'accord de la personne ; le skill ne fusionne jamais une PR. Une faille de sécurité ne va jamais dans un ticket public : elle suit la procédure du dépôt, sinon le canal privé de l'outil (avis de sécurité GitHub, ticket confidentiel GitLab…). Il passe par le connecteur de l'outil, sinon sa CLI (`gh`, `glab`…), sinon son API avec un jeton déjà configuré ; sans accès, les tickets restent des fichiers Markdown. Les conventions de l'équipe se notent une fois, dans `CONTEXTE.md` ou `TICKETS.md`.

## Exemples de demandes

- « Ouvre un ticket : le bouton d'export ne fait rien sur mobile. »
- « Ouvre une tâche technique pour passer le projet à Node 22. »
- « Crée les tickets Jira des écrans modifiés sur cette branche, avec les captures. »
- « Je prends le #42. » · « J'ai fini le #42, prépare la PR. »
- « Fais la rétro de la PR #57 : qu'est-ce qu'on aurait pu voir avant la revue ? »
- « Trie les cartes du tableau qui n'ont pas d'étiquette. »

## Installation

```bash
npx skills add fpasquet/specfirst --skill tickets
npx skills add fpasquet/specfirst --skill ui-specs tickets   # avec les tickets tirés des specs
```

Il demande Node.js 18+, git et un accès à l'outil de suivi. Pour GitHub, `github.mjs` règle les champs d'un projet avec [GitHub CLI](https://cli.github.com) connecté, portée `project` comprise. Usage des scripts et exemples de lots : [Scripts](https://specfirst.pages.dev/docs/reference/scripts#tickets) et [Tickets](https://specfirst.pages.dev/docs/reference/tickets) ; des specs aux PR : [Travailler par tickets](https://specfirst.pages.dev/docs/equipe/travailler-par-tickets).
