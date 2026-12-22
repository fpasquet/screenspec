# Tickets : des specs à l'outil de suivi

Les tickets d'une fonctionnalité se tirent des specs, pour n'importe quel outil de suivi (GitHub, GitLab, Jira, Linear, Trello, Azure DevOps…). `tickets.mjs` écrit un **lot** neutre ; l'agent l'envoie ensuite avec l'accès disponible. Le skill ne contient aucun code propre à un outil.

## Sommaire

1. Produire le lot
2. Choisir l'outil et l'accès
3. Envoyer un ticket
4. Pièces jointes
5. Inscrire le ticket créé
6. Specs qui évoluent

## 1. Produire le lot

```bash
node <skill>/scripts/build.mjs <projet>/ui                                  # les captures partent du site construit
node <skill>/scripts/tickets.mjs <projet>/ui                                # nouvelles specs : un ticket par fonctionnalité
node <skill>/scripts/tickets.mjs <projet>/ui --changes [<ref>]              # évolution depuis la branche de base
node <skill>/scripts/tickets.mjs <projet>/ui --feature demandes --by screen # une fonctionnalité, un ticket par écran
```

Le lot va dans `site/_tickets/` : ni commité ni publié (`stage.mjs` et `prepare-publish.mjs` le laissent de côté).

- **`tickets.json`** : l'index du lot (schéma `tickets.schema.json`). Pour chaque ticket, il donne le titre proposé, le genre (`new`, `change`, `identity`), la fonctionnalité et les écrans, le fichier du corps, les pièces jointes, la page du site publié et les tickets déjà créés (`existing`). Lire cet index plutôt que les corps.
- **`<id>.md`** : le corps du ticket en Markdown standard (CommonMark et cases à cocher), sans HTML. Les annotations et les règles y deviennent des critères d'acceptation. Une évolution ne décrit que ce qui change : textes avant et après, maquettes avant et après (zones changées encadrées), critères à revoir.
- **`images/`** : une capture par cadre, citée dans le corps en lien relatif (`![E2 · desktop](images/e2-desktop.png)`).

Les liens vers les écrans deviennent absolus avec l'adresse du site publié (`site.json` → `url`, ou `--url`). Sans adresse, seul leur texte reste. Sans navigateur, le lot sort sans captures et le script le signale : le dire à la personne.

Un changement de `tokens.css` donne un ticket `identite`, avec la table des tokens modifiés. Un changement de statut d'implémentation ne donne aucun ticket.

## 2. Choisir l'outil et l'accès

1. **L'outil** : celui où l'équipe suit son travail, noté dans `CONTEXTE.md` sous « Tickets » (outil, projet ou tableau, conventions). S'il n'y est pas, le demander une fois, puis le noter.
2. **L'accès**, dans cet ordre :
   - le connecteur de l'outil, s'il est disponible : ses outils disent eux-mêmes ce qu'ils acceptent ;
   - sa CLI, déjà connectée (`gh`, `glab`…) ;
   - son API, avec un jeton déjà configuré (variable d'environnement, gestionnaire de secrets).

   Ne jamais demander de coller un jeton dans la conversation.
3. **Sans aucun accès**, le lot est le livrable. Donner le chemin du dossier, puis, pour chaque ticket, son titre et son fichier. La personne colle le corps et joint les images.
4. **Les conventions de la cible**, lues avant le premier envoi puis notées dans `CONTEXTE.md` :
   - type de ticket ;
   - champs obligatoires ;
   - modèle de ticket (un modèle d'issue, par exemple) ;
   - étiquettes existantes, sans jamais en inventer : un manque se signale ;
   - statut d'entrée ;
   - lien attendu entre tickets (parent, sous-tâche, « bloque »).

   Un modèle à sections se remplit avec le corps du lot, dans ses sections.

## 3. Envoyer un ticket

Envoyer, c'est écrire dans un outil partagé : **annoncer le lot** (titres, outil, projet) et **attendre l'accord de la personne**, sauf si elle l'a déjà donné pour cette tâche.

Pour chaque ticket, dans l'ordre de `tickets.json` :

1. **Ticket existant** (`existing`) : compléter ce ticket plutôt que d'en créer un autre (§6).
2. **Doublon** : sinon, chercher dans l'outil par le titre et le nom de la fonctionnalité. Un ticket proche se propose à la place.
3. **Créer** le ticket avec :
   - le titre proposé, adapté aux conventions de l'outil (préfixe, clé de projet) ;
   - le corps du fichier `<id>.md` ;
   - les étiquettes et les champs de la cible.

   Si l'outil n'accepte pas le Markdown, convertir le corps au moment de l'envoi vers son format (Jira a le sien, par exemple), sans changer le texte. Beaucoup de connecteurs convertissent d'eux-mêmes.
4. **Joindre les captures** (§4), puis **inscrire** le ticket (§5).

## 4. Pièces jointes

Chaque capture citée par le corps (`attachments` de l'index) se joint au ticket quand l'outil le permet. C'est le cas de Jira, GitLab, Linear et Trello, par leur API ou leur connecteur. Le lien relatif `images/…` du corps est alors remplacé par la référence que l'outil donne au fichier.

Quand l'outil ne permet pas de joindre une image par son API, comme les issues GitHub, il y a trois solutions :

- remplacer l'image par le lien vers l'écran du site publié (`spec`, ou le lien « Voir l'écran dans les specs » du corps) ;
- citer l'image par son adresse, si elle est servie publiquement : un site derrière une authentification ne s'affiche pas dans le ticket ;
- laisser la personne glisser les fichiers dans le ticket : lui donner leur chemin, ticket par ticket.

Dire à la personne quelles images n'ont pas été jointes.

## 5. Inscrire le ticket créé

```bash
node <skill>/scripts/tickets.mjs <projet>/ui --record <id> --ticket <référence> [--ticket-url <url>]
```

La référence est celle que l'outil donne : `ACME-12`, `owner/app#42`, l'identifiant d'une carte. Elle va dans `sources/<feature>/feature.json` → `tickets`, ou dans `sources/site.json` pour le ticket `identite`. Le commit courant et les écrans d'un ticket par écran l'accompagnent.

Commiter ce fichier avec les specs : dans l'application, dans la PR de specs (`developpements.md` §3). Le suivi des tickets ne change aucune page du site.

## 6. Specs qui évoluent

Une spec qui change après la création de son ticket donne un lot `--changes`, dont les tickets rappellent le ticket existant (`existing`). Suivre la convention de l'équipe ; à défaut :

- **ticket encore ouvert** : ajouter le corps du lot en commentaire du ticket, ou mettre à jour sa description si l'équipe la tient à jour ;
- **ticket terminé** : créer un nouveau ticket, lié au premier (« suite de »).

Puis inscrire le nouveau ticket s'il y en a un (§5).
