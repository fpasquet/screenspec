# tickets

Skill pour agents IA (Claude Code, Cursor, Codex…) qui prend en charge les **tickets d'un projet, dans n'importe quel outil de suivi** : GitHub, GitLab, Jira, Linear, Trello, ou des fichiers Markdown dans le dépôt. Les conventions viennent de l'outil et du dépôt (modèles, types, champs obligatoires, étiquettes, statuts, liens entre tickets), jamais du skill : une équipe sans conventions garde des tickets simples.

## Ce que fait ce skill

| Mode | Ce qu'il fait |
|---|---|
| **Créer** | Cherche un doublon, choisit le modèle, rédige le ticket (critères d'acceptation compris), propose type, étiquettes et priorité, puis le crée après accord, avec son statut d'entrée et ses liens. |
| **Envoyer les specs** | Envoie le lot de tickets tiré des specs par le skill `ui-specs` (un ticket parent par fonctionnalité et un sous-ticket par écran, bloqué par les écrans qui y mènent, avec les captures) ou du cahier des charges par le skill `requirements-doc` (un parent par fonctionnalité et un ticket par écran, avec ses critères d'acceptation), sans doublon. La référence de chaque ticket créé est gardée dans les specs. Quand une spec change, il complète son ticket plutôt que d'en créer un autre. |
| **Prendre** | Vérifie que le ticket peut être pris, l'assigne, le passe en cours, crée la branche (ou un worktree) et fait de ses critères la liste de travail. |
| **Finir** | Vérifie chaque critère, lance les contrôles du dépôt, rédige la PR depuis le modèle en citant le ticket comme l'outil le relie, l'ouvre en brouillon après accord et passe le ticket en revue. |
| **Trier** | Propose type, étiquettes et priorité pour les tickets qui en manquent, signale doublons et blocages, et applique après validation. |

Chaque écriture dans l'outil (ticket, branche poussée, PR) est annoncée et attend l'accord de la personne. Le skill ne marque jamais une PR comme prête pour la revue et ne la fusionne jamais. Un agent lancé par une plateforme, sans personne au clavier, s'arrête aux commits : la plateforme publie.

Il passe par le connecteur de l'outil s'il est disponible, sinon par sa CLI connectée (`gh`, `glab`…), sinon par son API avec un jeton déjà configuré. Sans aucun accès, les tickets restent des fichiers Markdown, prêts à coller. Les conventions de l'équipe se notent une fois : dans la section « Tickets » de `CONTEXTE.md` pour un projet de specs, sinon dans `TICKETS.md` à la racine du dépôt.

## Installation

```bash
npx skills add fpasquet/specfirst --skill tickets
npx skills add fpasquet/specfirst --skill ui-specs tickets   # avec les tickets tirés des specs
```

Prérequis : Node 18+ et git ; l'accès à l'outil de suivi (connecteur, CLI ou jeton d'API). Pour GitHub, le script `github.mjs` utilise [GitHub CLI](https://cli.github.com) connecté (`gh auth login`), avec la portée `project` pour régler les champs d'un projet (`gh auth refresh -s project`).

## Exemples de demandes

- « Ouvre un ticket : le bouton d'export ne fait rien sur mobile. »
- « Crée les tickets Jira des écrans modifiés sur cette branche, avec les captures. »
- « Envoie les tickets de la fonctionnalité demandes dans Linear. »
- « Je prends le #42. » · « Je prends ENG-123. »
- « J'ai fini le #42, prépare la PR. »
- « Trie les cartes du tableau qui n'ont pas d'étiquette. »

## Contenu

```text
tickets/
├── SKILL.md                   méthode suivie par l'agent
├── README.md                  ce fichier
├── CHANGELOG.md               versions
├── references/
│   └── outils.md              outil par outil : accès, conventions, statuts, liens, pièces jointes, lien avec la PR
└── scripts/
    ├── lot.mjs                résumé d'un lot de tickets, inscription du ticket créé (--record)
    ├── ticket-lot.mjs         lecture et inscription d'un lot (partagé avec ui-specs et requirements-doc)
    └── github.mjs             GitHub seulement : type, champs du projet et de l'organisation, liens d'une issue
```

## Les scripts

`lot.mjs` lit le lot que `tickets.mjs` tire des specs (skill `ui-specs`) ou du cahier des charges (skill `requirements-doc`), et inscrit chaque ticket créé :

```bash
node scripts/lot.mjs specs/ui                                     # résumé : un ticket par ligne, envoyé ou à envoyer
node scripts/lot.mjs specs/requirements                           # même chose pour le lot du cahier des charges
node scripts/lot.mjs specs/ui --record demandes --ticket ENG-123  # inscrit le ticket dans feature.json → tickets
```

`github.mjs` règle ce que `gh issue edit` ne sait pas toujours régler, par les noms des champs et des options :

```bash
node scripts/github.mjs show 42
node scripts/github.mjs set 42 Status="In progress"
node scripts/github.mjs set 42 Type=Bug Priority=High --project mon-org/3
```

Aucun des deux n'a de dépendance. Les autres outils n'ont pas de script : leur connecteur ou leur CLI suffit, et `references/outils.md` dit quoi y régler.
