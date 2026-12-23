# Tickets : le lot tiré des specs

Les tickets d'une fonctionnalité se tirent des specs, pour n'importe quel outil de suivi (GitHub, GitLab, Jira, Linear, Trello, fichiers Markdown…). `tickets.mjs` écrit un **lot** neutre, que le skill `tickets` (du même dépôt) envoie dans l'outil de l'équipe en suivant ses conventions. Ce skill-ci ne contient aucun code propre à un outil.

## Sommaire

1. Produire le lot
2. Ce que contient le lot
3. Envoyer le lot
4. Inscrire le ticket créé
5. Specs qui évoluent

## 1. Produire le lot

```bash
node <skill>/scripts/build.mjs <projet>/ui                                  # les captures partent du site construit
node <skill>/scripts/tickets.mjs <projet>/ui                                # nouvelles specs : un ticket par fonctionnalité
node <skill>/scripts/tickets.mjs <projet>/ui --changes [<ref>]              # évolution depuis la branche de base
node <skill>/scripts/tickets.mjs <projet>/ui --feature demandes --by screen # une fonctionnalité, un ticket par écran
```

Le lot va dans `site/_tickets/` : ni commité ni publié (`stage.mjs` et `prepare-publish.mjs` le laissent de côté). `--out` le met ailleurs.

Les liens vers les écrans deviennent absolus avec l'adresse du site publié (`site.json` → `url`, ou `--url`). Sans adresse, seul leur texte reste. Sans navigateur, le lot sort sans captures et le script le signale : le dire à la personne.

## 2. Ce que contient le lot

- **`tickets.json`** : l'index du lot (schéma `tickets.schema.json`). Pour chaque ticket, il donne le titre proposé, le genre (`new`, `change`, `identity`), la fonctionnalité et les écrans, le fichier du corps, les pièces jointes, la page du site publié, les tickets déjà créés (`existing`) et l'endroit où inscrire le ticket créé (`record`). Lire cet index plutôt que les corps.
- **`<id>.md`** : le corps du ticket en Markdown standard (CommonMark et cases à cocher), sans HTML. Les annotations et les règles y deviennent des critères d'acceptation. Une évolution ne décrit que ce qui change : textes avant et après, maquettes avant et après (zones changées encadrées), critères à revoir.
- **`images/`** : une capture par cadre, citée dans le corps en lien relatif (`![E2 · desktop](images/e2-desktop.png)`).

Un changement de `tokens.css` donne un ticket `identite`, avec la table des tokens modifiés. Un changement de statut d'implémentation ne donne aucun ticket.

## 3. Envoyer le lot

Le skill `tickets` envoie le lot : outil et accès (connecteur, CLI ou API), conventions de la cible, doublons, pièces jointes, inscription. S'il n'est pas installé, le proposer (`npx skills add fpasquet/specfirst --skill tickets`).

Sans lui, le lot est le livrable : donner le chemin de son dossier, puis, pour chaque ticket, son titre et son fichier. La personne colle le corps dans l'outil et joint les images.

## 4. Inscrire le ticket créé

```bash
node <skill>/scripts/tickets.mjs <projet>/ui --record <id> --ticket <référence> [--ticket-url <url>]
```

Le skill `tickets` fait de même avec son `lot.mjs`. La référence est celle que l'outil donne : `ACME-12`, `owner/app#42`, l'identifiant d'une carte. Elle va dans `sources/<feature>/feature.json` → `tickets`, ou dans `sources/site.json` pour le ticket `identite`. Le commit courant et les écrans d'un ticket par écran l'accompagnent, et le lot la note envoyée (`sent`).

Commiter ce fichier avec les specs : dans l'application, dans la PR de specs (`developpements.md` §3). Le suivi des tickets ne change aucune page du site.

## 5. Specs qui évoluent

Une spec qui change après la création de son ticket donne un lot `--changes`, dont les tickets rappellent le ticket existant (`existing`) : on complète ce ticket plutôt que d'en créer un autre. Le skill `tickets` le fait selon la convention de l'équipe.
