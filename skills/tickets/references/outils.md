# Outils de suivi

Pour chaque outil : l'accès, où lire ses conventions, les statuts et les champs, les liens entre tickets, le corps et les pièces jointes, le lien entre un ticket et sa PR, et le canal privé d'une faille de sécurité (section « Faille de sécurité » de `SKILL.md`). Ne lire que la section de l'outil de l'équipe. Les noms de commandes et de champs changent d'une version à l'autre : en cas de doute, l'aide de la CLI (`--help`) ou les outils du connecteur font foi.

## Sommaire

1. GitHub
2. GitLab
3. Jira
4. Linear
5. Trello
6. Fichiers Markdown du dépôt
7. Autre outil

## 1. GitHub

- **Accès** : le connecteur GitHub, sinon `gh` connecté. Pour régler les champs d'un projet, il faut en plus la portée `project` (`gh auth refresh -s project`).
- **Conventions** :
  - les modèles d'issues dans `.github/ISSUE_TEMPLATE/` (formulaires YAML ou Markdown) ; le `name` et la `description` de chaque modèle disent quand le choisir, et il donne `title` (préfixe du titre), `type`, `labels` et ses champs `body`, dans l'ordre ;
  - les labels, avec leur description (`gh label list --json name,description --limit 200`) : la description dit à quoi sert un label (domaine, partie du code, dossier de documentation) ;
  - le projet GitHub (Projects) qui suit les tickets : lien dans `CONTRIBUTING.md` ou le `README.md`, sinon `gh project list --owner <propriétaire>`.
- **Chercher** les issues et les PR ensemble, ouvertes ou fermées : `gh search issues --include-prs --repo <propriétaire>/<dépôt> "<mots>" --limit 10`. La recherche ne ramène ni le pluriel au singulier ni une langue à l'autre.
- **Lire un ticket** : `node <skill>/scripts/github.mjs show <ticket>` (type, labels, assignés, champs, parent, sous-tickets, blocages, statut dans le projet), puis `gh issue view <n> --comments` pour le texte. Ne jamais utiliser `--json` sans liste de champs.
- **Rédiger au format d'un formulaire**, comme GitHub le rend :
  - pour chaque champ, `### <label>`, une ligne vide, puis la valeur ;
  - un champ facultatif vide vaut `_No response_` ;
  - une liste déroulante donne l'option choisie ;
  - des cases à cocher donnent `- [X] <label>` ou `- [ ] <label>` ;
  - les blocs `markdown` du modèle ne se recopient pas.
- **Créer** :

  ```bash
  gh issue create --title "<titre>" --body-file <fichier> --label "<a>,<b>" --type <Type>
  node <skill>/scripts/github.mjs set <n> Status=<statut d'entrée> Priority=<priorité> --project <propriétaire>/<numéro>
  ```

  Sans `--type` (gh ancien) : `github.mjs set <n> Type=<Type>`. Le projet se donne par `--project`, ou par `GITHUB_TICKETS_PROJECT` ; un ticket déjà dans un seul projet n'en a pas besoin. Les labels et les assignés se règlent avec `gh issue edit <n> --add-label … --add-assignee @me`.
- **Statuts et champs** : `Status` et les autres champs du projet, le type du ticket et les champs de ticket de l'organisation (`Priority`…) se règlent par `github.mjs set <ticket> <Champ>=<Valeur>`. Noms de champs et d'options comparés sans casse ; un nom inconnu fait lister les champs et options existants ; `Champ=` efface la valeur.
- **Liens** :
  - sous-ticket qui bloque : `gh issue create … --parent <n> --blocking <n>` ;
  - seulement bloquant : `--blocking <n>` ;
  - sur un ticket existant : `gh issue edit <n> --add-sub-issue <m> --add-blocked-by <m>` ;
  - tickets bloqués : `gh issue list --search "is:blocked" --state open`.

  Si `gh` est trop ancien pour ces options, lier les tickets dans l'interface web et le signaler.
- **Pièces jointes** : l'API ne permet pas de joindre une image à une issue. Trois solutions :
  - remplacer l'image par le lien vers l'écran du site de specs publié (`spec` dans le lot, ou le lien « Voir l'écran dans les specs » du corps) ;
  - citer l'image par son adresse, si elle est servie publiquement : un site derrière une authentification ne s'affiche pas dans le ticket ;
  - laisser la personne glisser les fichiers dans le ticket : lui donner leur chemin, ticket par ticket.
- **PR** : `gh pr create --draft`, corps tiré de `.github/pull_request_template.md`. `Fixes #<n>` ferme le ticket à la fusion ; `Refs #<n>` le cite seulement.
- **Fermer un doublon** : `gh issue close <n> --reason "not planned"`, avec un commentaire qui renvoie à l'autre ticket.
- **Faille de sécurité** : une issue est lisible de tous ceux qui voient le dépôt, historique des modifications compris ; jamais d'issue pour une faille. Le canal privé est l'avis de sécurité (onglet Security), si le dépôt l'a activé :
  - signalement privé d'une vulnérabilité : `gh api -X POST repos/<propriétaire>/<dépôt>/security-advisories/reports` ;
  - brouillon d'avis, pour un administrateur ou un responsable de la sécurité du dépôt : `gh api -X POST repos/<propriétaire>/<dépôt>/security-advisories`. Il offre une fork privée temporaire pour préparer le correctif.

  Les champs attendus sont ceux de la documentation de l'API REST ; si l'API refuse, laisser la personne passer par l'onglet Security.

## 2. GitLab

- **Accès** : le connecteur GitLab, sinon `glab` connecté, sinon l'API avec un jeton déjà configuré.
- **Conventions** : les modèles de tickets dans `.gitlab/issue_templates/*.md`, les labels avec leur description, les jalons, et les tableaux du projet ou du groupe.
- **Statuts** : les colonnes d'un tableau, souvent des labels à portée (`workflow::en cours`), exclusifs entre eux. Certaines instances ont aussi un champ de statut. L'état ouvert ou fermé reste celui du ticket.
- **Créer** : `glab issue create --title "<titre>" --description "$(cat <fichier>)" --label "<a>,<b>"`.
- **Liens** : tickets liés (« relates to ») ; « blocks » et « is blocked by » selon l'offre de l'instance. Un parent : tâche (« task ») ou élément enfant du ticket selon l'offre, sinon ticket lié et « Parent : #<n> » en tête du corps.
- **Pièces jointes** : oui, par le téléversement de fichiers dans le projet (API `uploads`). Il rend un lien Markdown, qui remplace le lien `images/…` du corps.
- **PR** (merge request) : `glab mr create --draft`. Avec `Closes #<n>` dans la description, le ticket se ferme à la fusion.
- **Faille de sécurité** : un ticket confidentiel (`glab issue create --confidential …`), lisible des seuls membres du projet qui ont un rôle suffisant, de son auteur et de ses assignés. Un ticket existant se rend confidentiel par `glab issue update <n> --confidential`.

## 3. Jira

- **Accès** : le connecteur Atlassian, sinon une CLI connectée, sinon l'API REST avec un jeton déjà configuré.
- **Conventions** :
  - le projet et sa clé (`ACME`) ;
  - les types de ticket (Story, Bug, Tâche, Sous-tâche, Epic…) et les champs obligatoires de chaque type : le connecteur ou les métadonnées de création les donnent ;
  - les composants, les étiquettes et l'epic ou le parent attendus.
- **Statuts** : un statut ne se règle pas directement. On applique une **transition** du workflow (« Commencer », « En revue »…), après avoir listé celles qui sont possibles pour le ticket.
- **Priorité** : le champ Priority du projet, avec les valeurs du schéma de priorités.
- **Liens** :
  - parent (epic, ou ticket d'une sous-tâche) ;
  - liens entre tickets : « bloque », « est bloqué par », « est lié à », « duplique ».
- **Corps** : la plupart des connecteurs acceptent le Markdown. Sinon, l'API v3 attend le format ADF et l'API v2 le balisage wiki : convertir au moment de l'envoi, sans changer le texte.
- **Pièces jointes** : oui (API des pièces jointes du ticket, avec l'en-tête `X-Atlassian-Token: no-check`). L'image se cite ensuite dans la description par le nom du fichier joint.
- **PR** : la clé du ticket (`ACME-12`) dans le nom de la branche, les commits ou le titre de la PR relie le code au ticket quand l'intégration de développement est active.
- **Faille de sécurité** : le niveau de sécurité du ticket (champ Security Level), si le projet a un schéma de sécurité : il réserve la lecture à un groupe. Sans schéma, le ticket est lisible de tous ceux qui voient le projet.

## 4. Linear

- **Accès** : le connecteur Linear, sinon l'API GraphQL avec un jeton déjà configuré.
- **Conventions** :
  - l'équipe et sa clé (`ENG`) ;
  - les statuts du flux de l'équipe (Backlog, Todo, In Progress, In Review, Done, Canceled, ou ses propres noms) ;
  - les étiquettes et leurs groupes, les modèles de ticket ;
  - les projets, les cycles et l'estimation si l'équipe s'en sert.
- **Priorité** : 0 aucune, 1 urgente, 2 haute, 3 moyenne, 4 basse.
- **Liens** : sous-tickets (parent), et relations « blocks », « related », « duplicate ».
- **Corps** : Markdown, tel quel.
- **Pièces jointes** : oui. Téléverser le fichier (le connecteur ou l'API donne son adresse), puis citer l'image dans la description par cette adresse.
- **PR** : une branche nommée d'après le ticket (Linear propose un nom qui porte son identifiant, `ENG-123`), ou l'identifiant dans le titre ou la description de la PR, relie la PR au ticket et fait avancer son statut. `Fixes ENG-123` le ferme à la fusion ; `Refs ENG-123` le cite seulement.
- **Faille de sécurité** : un ticket n'a pas de visibilité propre, seulement celle de son équipe. Seule une équipe privée, réservée à la sécurité, convient.

## 5. Trello

- **Accès** : le connecteur Trello s'il est disponible, sinon l'API REST avec une clé et un jeton déjà configurés.
- **Conventions** : le tableau, ses listes (les statuts), ses étiquettes (couleur et nom), ses champs personnalisés et ses cartes modèles.
- **Statuts** : déplacer la carte dans la liste voulue.
- **Corps** : la description de la carte, en Markdown. Les critères d'acceptation vont mieux dans une checklist « Critères d'acceptation », un critère par élément, que dans des cases de la description.
- **Liens** : pas de blocage natif. Joindre le lien de l'autre carte, ou le citer dans la description (« Dépend de : … »). Un parent : une checklist « Écrans » sur sa carte, un élément par carte enfant, avec son lien.
- **Pièces jointes** : oui (pièces jointes de la carte). La première capture peut servir de couverture.
- **PR** : par le power-up GitHub ou GitLab du tableau s'il est actif, sinon le lien de la PR en pièce jointe de la carte.
- **Faille de sécurité** : une carte est lisible de tous ceux qui voient le tableau, sans réglage par carte. Seul un tableau privé, réservé à la sécurité, convient.

## 6. Fichiers Markdown du dépôt

Des tickets tenus comme fichiers dans le dépôt (`backlog/`, `docs/tickets/`…), ou aucun outil.

- **Conventions** : un fichier existant sert de modèle : nom, en-tête (statut, étiquettes, assigné), sections.
- **Sans convention** : `<dossier>/<id>.md`, le titre en `#`, puis le corps du lot. Les images vont dans `<dossier>/images/<id>/`, avec les liens du corps réécrits en conséquence, pour que deux tickets n'écrasent pas leurs captures.
- **Référence** : le chemin du fichier. **Statut** : le champ de l'en-tête, ou le dossier si l'équipe range les tickets par statut. **Parent et dépendances** : les champs `parent` et `dépend de` de l'en-tête, avec les chemins des tickets.
- **PR** : citer le chemin du ticket dans la description, et mettre à jour son statut dans la même PR.
- **Faille de sécurité** : jamais dans le dépôt, même sur une branche : un commit poussé se partage et reste dans l'historique.

## 7. Autre outil

Azure DevOps, YouTrack, ClickUp, Asana, Notion… La même grille s'applique :

- l'accès ;
- les conventions : types, champs obligatoires, modèles, étiquettes ;
- les statuts et la priorité ;
- les liens ;
- le format du corps et les pièces jointes ;
- le lien avec la PR ;
- la visibilité d'un ticket (confidentiel, privé, réservé à un groupe), pour une faille de sécurité.

Les lire une fois par le connecteur ou la documentation de l'outil, puis les noter dans la mémoire.
