---
name: tickets
description: >-
  Crée, envoie, prend, termine et trie les tickets d'un projet dans n'importe quel outil de suivi
  (GitHub, GitLab, Jira, Linear, Trello, ou fichiers Markdown du dépôt), selon les conventions de
  l'outil et du dépôt : modèles, types, champs obligatoires, étiquettes, statuts, liens entre tickets.
  Envoie aussi les tickets tirés des specs ou du cahier des charges (captures et critères
  d'acceptation compris), sans doublon, et garde leur référence dans les specs pour les
  évolutions suivantes.
  Prendre : ticket assigné, passé en cours, branche, critères en liste de travail. Finir : critères
  vérifiés, contrôles du dépôt, PR en brouillon qui cite le ticket, ticket passé en revue. Trier :
  type, étiquettes et priorité proposés. Utiliser dès que la personne parle de créer, ouvrir, rédiger,
  envoyer, prendre, commencer, terminer, livrer ou trier un ticket, une issue, une carte, une story,
  un bug ou une faille de sécurité à signaler, une tâche technique ou du backlog, même sans dire
  « ticket ».
license: MIT
compatibility: >-
  Node 18+ et git pour les scripts. Accès à l'outil de suivi par son connecteur, sa CLI connectée
  (gh, glab…) ou son API avec un jeton déjà configuré ; sans accès, les tickets restent des fichiers
  Markdown.
metadata:
  author: fpasquet
  version: "2.5.0"
---

# Tickets

Ce skill prend en charge les gestes répétés autour des tickets, dans l'outil de suivi de l'équipe, quel qu'il soit : créer un ticket au bon format, envoyer ceux que donnent les specs, prendre un ticket, le livrer, trier ceux qui arrivent. **Les conventions viennent de l'outil et du dépôt, jamais du skill** : modèles, types, champs, étiquettes, statuts, noms de branche, contrôles et règles de PR se lisent dans l'outil et le dépôt, ou dans la mémoire du projet. Le skill n'impose rien que l'équipe n'ait pas déclaré.

Échanges, corps des tickets et descriptions de PR dans la langue de l'équipe (celle de ses modèles et de ses tickets) ; titres, branches et commits selon ses conventions.

## Économiser le contexte

1. **Lire seulement ce que le mode demande** (table ci-dessous) et, dans un fichier long, la section utile (`grep -n` des titres, puis `sed -n`) : jamais tout `CONTRIBUTING.md`, tous les modèles, ni toute la référence `outils.md` (la section de l'outil suffit).
2. **Un lot se lit par son résumé** (`lot.mjs`), jamais tous ses corps : le corps d'un ticket se lit au moment de l'envoyer.
3. **Un ticket se lit en quelques champs** (type, étiquettes, assignés, statut, liens), puis sa description et les seuls commentaires utiles.
4. **Chercher plutôt que lister** : la recherche de l'outil, sur quelques mots, tickets ouverts et fermés.
5. **Les conventions d'un outil se notent une fois** dans la mémoire, puis se relisent là.

| Mode | À lire |
|---|---|
| Créer | la mémoire, le modèle de ticket choisi (à défaut, la section du type dans `modeles.md`), les étiquettes avec leur description, la section de `CONTRIBUTING.md` sur les tickets |
| Envoyer des specs | le résumé du lot, la mémoire, puis le corps de chaque ticket au moment de l'envoyer |
| Prendre | le ticket, la section de `CONTRIBUTING.md` sur la prise d'un ticket, les règles de branche d'`AGENTS.md` ou `CLAUDE.md` |
| Finir | le ticket, le modèle de PR, les contrôles demandés avant une PR (`AGENTS.md`, `CONTRIBUTING.md`, cible `check` d'un Makefile, scripts du `package.json`) |
| Trier | les tickets ouverts (quelques champs), les étiquettes, les règles de priorité |

## L'outil, l'accès et la mémoire

1. **L'outil** est celui où l'équipe suit son travail : GitHub, GitLab, Jira, Linear, Trello, des fichiers Markdown dans le dépôt, ou un autre. Le lire dans la mémoire, sinon dans `CONTRIBUTING.md` ou le `README.md` ; à défaut, le demander une fois.
2. **L'accès**, dans cet ordre :
   - le connecteur de l'outil, s'il est disponible : ses outils disent eux-mêmes ce qu'ils acceptent ;
   - sa CLI, déjà connectée (`gh`, `glab`…) ;
   - son API, avec un jeton déjà configuré (variable d'environnement, gestionnaire de secrets).

   Ne jamais demander de coller un jeton dans la conversation. Sans aucun accès, les tickets restent des fichiers Markdown que la personne reporte elle-même.
3. **Les conventions**, lues avant la première écriture (`outils.md`, section de l'outil) :
   - types de ticket et champs obligatoires ;
   - modèles de ticket ;
   - étiquettes existantes, sans jamais en inventer : un manque se signale ;
   - statuts (entrée, en cours, en revue, terminé) et priorité ;
   - liens entre tickets (parent, « bloque ») ;
   - lien attendu entre un ticket et sa PR.
4. **La mémoire** : la section « Tickets » de `<projet>/ui/CONTEXTE.md` dans un projet de specs ; sinon `TICKETS.md` à la racine du dépôt, créé avec l'accord de la personne. Quelques lignes : l'outil, le projet ou le tableau, l'accès, et les conventions ci-dessus. La mettre à jour quand une convention change.

## Écritures dans l'outil

Créer ou modifier un ticket, pousser une branche ou ouvrir une PR, c'est écrire dans un outil partagé. **Annoncer chaque écriture et attendre l'accord de la personne**, sauf si elle l'a déjà donné pour cette tâche ou si les consignes du dépôt le permettent. Une PR s'ouvre en brouillon : le skill ne la marque jamais comme prête pour la revue et ne la fusionne jamais.

**Agent lancé par une plateforme, sans personne au clavier** (les consignes du dépôt ou la demande l'indiquent) : la plateforme publie et fait avancer le ticket. Ne rien pousser, n'ouvrir aucune PR, ne changer ni statut ni assigné : s'arrêter aux commits et au compte rendu.

Aucun secret dans un ticket : au plus les 4 derniers caractères d'un jeton ou d'une clé. Une faille de sécurité ne va jamais dans un ticket public (section « Faille de sécurité »).

## Créer un ticket

Une faille de sécurité ne suit pas ce mode : section « Faille de sécurité ».

1. **Comprendre la demande** : le constat ou le besoin, où il se voit, ce qui permettra de dire que c'est fait. Ce qui manque se demande en une seule fois ; ce qui se déduit (projet, version, partie du code) se cherche au lieu d'être demandé.
2. **Chercher un doublon**, dans les tickets **et les PR** (un besoin peut avoir été livré sans ticket), ouverts ou fermés. Une recherche ne ramène souvent ni le pluriel au singulier ni une langue à l'autre : varier les formulations (singulier et pluriel, synonymes), dans chaque langue de l'équipe, et ajouter les mots du code concerné (composant, route, fichier). **Dire à la personne ce qui a été cherché** et les tickets ou PR proches trouvés, même s'il n'y en a aucun. Un ticket proche se propose à la place, ou en lien.
3. **Choisir le modèle** de l'outil ou du dépôt (`outils.md`) : son nom et sa description disent quand le choisir. Ne lire que ce modèle. Sans modèle pour ce type, prendre la structure de repli de `modeles.md` (bug, tâche technique, fonctionnalité), et noter dans la mémoire que l'équipe n'en a pas.
4. **Rédiger au format du modèle**, section par section. Les **critères d'acceptation**, s'il y en a, se rédigent un par ligne (`- [ ] …`), vérifiables par quelqu'un qui n'a pas suivi la conversation.
5. **Classer** : le type et les étiquettes du modèle, puis les étiquettes dont la description correspond (domaine, partie touchée), et une priorité selon les règles de l'équipe.
6. **Préalable** : si le modèle ou `CONTRIBUTING.md` demandent un travail avant celui-ci (specs, documentation, décision) et le suivent dans un ticket à part, le rédiger aussi, avec ses propres critères ; ce qui relève du préalable sort des critères du ticket principal. Sans convention, le proposer sans l'imposer.
7. **Montrer le ticket**, et son préalable s'il y en a un (titre, type, étiquettes, priorité, corps), attendre l'accord, puis le créer avec l'accès disponible. Régler ensuite le statut d'entrée (le premier du flux, souvent « Backlog », sauf règle de l'équipe), la priorité et les liens : préalable lié comme l'équipe le fait (sous-ticket qui bloque, ou seulement ticket bloquant).

## Faille de sécurité

Une faille exploitable (autorisation contournée, injection, fuite de données, secret exposé…) ne s'écrit dans rien de lisible au-delà des personnes qui la traitent : ni ticket, ni PR, ni commit, ni nom de branche.

1. **La procédure de l'équipe** passe d'abord : `SECURITY.md`, la politique de sécurité de l'outil, ou la section de `CONTRIBUTING.md` sur la sécurité.
2. **Sans procédure**, le canal privé de l'outil (`outils.md`, « Faille de sécurité ») : signalement privé ou avis de sécurité sur GitHub, ticket confidentiel sur GitLab, niveau de sécurité sur Jira, équipe privée sur Linear. Le corps suit `modeles.md`, « Signalement de faille ». Montrer le signalement et attendre l'accord, comme pour toute écriture.
3. **Sans canal privé**, ou si le seul ticket possible serait lisible au-delà de ceux qui traitent la faille, ne rien créer : rédiger le signalement dans un fichier hors du dépôt, et dire à la personne de le transmettre aux responsables de la sécurité.
4. **Un secret exposé** se révoque d'abord : le retirer d'un ticket, d'un journal ou d'un commit ne suffit pas, l'historique et les notifications l'ont gardé. Ne jamais le recopier, même pour le citer.
5. **Le correctif**, dans un dépôt public, garde une branche, des commits et une PR au nom neutre jusqu'à la publication de la faille, ou se prépare dans l'espace privé que l'outil offre (fork privée d'un avis de sécurité GitHub). Un ticket public de suivi, s'il en faut un, a un titre neutre (« Renforcer la validation des pièces jointes ») et ne décrit pas la faille.

## Envoyer les tickets tirés des specs

Les specs d'un projet (skill `ui-specs`) donnent un **lot** de tickets : un corps en Markdown par ticket, avec les captures des écrans, les annotations et les règles en critères d'acceptation, et un index `tickets.json`. Le lot ne dépend d'aucun outil ; ce skill l'envoie.

Le lot découpe le travail en tickets courts, qui se lisent, se valident et se testent seuls : un **ticket parent** par fonctionnalité (objectif, écrans dans l'ordre, règles) et un **ticket par écran**, son sous-ticket (`parent`), qui dit comment atteindre l'écran pour le tester. Un ticket d'écran **dépend** (`depends`) des écrans qui y mènent : il est bloqué par eux. Une fonctionnalité d'un seul écran tient en un ticket.

Le cahier des charges (skill `requirements-doc`) donne un lot du même format, sans captures : un parent par fonctionnalité, avec ses règles et les exigences qui la concernent, et un ticket par écran, avec ses critères d'acceptation **CA** à cocher. Avec un cahier des charges validé, partir de son lot : ses critères font foi. Les deux lots inscrivent leurs tickets au même endroit (`feature.json` → `tickets`) : le second rappelle ce que le premier a créé (`existing`), et on complète le ticket, par exemple en y joignant les captures.

1. **Produire le lot** avec les scripts du skill `ui-specs`, installé à côté de celui-ci (`<ui-specs>` : son dossier ; s'il manque, proposer de l'installer) :

   ```bash
   node <ui-specs>/scripts/build.mjs <projet>/ui                       # les captures partent du site construit
   node <ui-specs>/scripts/tickets.mjs <projet>/ui                     # nouvelles specs : un parent et un ticket par écran
   node <ui-specs>/scripts/tickets.mjs <projet>/ui --changes [<ref>]   # évolution depuis la branche de base
   ```

   Pour une application à construire, dont les composants n'existent pas encore, ajouter `--components` : un ticket des composants partagés vient en tête du lot, et les tickets des écrans en dépendent. Les autres options (`--feature`, `--by feature`, `--url`) sont dans `<ui-specs>/references/tickets.md`. Sans navigateur, le lot sort sans captures : le dire à la personne.

   Depuis le cahier des charges : `node <requirements-doc>/scripts/tickets.mjs <projet>/requirements [--changes [<ref>]]`, lot dans `<projet>/requirements/publish/_tickets/`.
2. **Lire le résumé** : `node <skill>/scripts/lot.mjs <projet>/ui` (ou `<projet>/requirements`, ou le dossier du lot). Il dit, ticket par ticket, son parent (`parent:`), les tickets qui le bloquent (`after:`), les points ouverts bloquants qui le visent (`not ready:`) et ce qui reste à envoyer. Puis les **vagues** (`wave 1:`…) : la première n'attend aucun ticket du lot, chacune des suivantes attend celles d'avant ; les tickets d'une même vague se prennent en parallèle, par plusieurs personnes ou agents.
3. **Annoncer le lot** (titres, outil, projet ou tableau, parents et dépendances, vagues, tickets pas encore prêts) et attendre l'accord.
4. **Pour chaque ticket à envoyer**, dans l'ordre du lot, qui met un parent avant ses sous-tickets et un ticket après ceux qui le bloquent :
   1. **déjà créé** (`existing`) : un ticket de même portée (avec `screens`, celui d'un écran ; sans, celui de la fonctionnalité) se complète plutôt que d'en créer un autre (ci-dessous, « Specs qui évoluent ») ;
   2. **doublon** : sinon, chercher dans l'outil par le titre et le nom de la fonctionnalité ; un ticket proche se propose à la place ;
   3. **créer** le ticket avec le titre proposé, adapté aux conventions (préfixe, clé de projet), le corps de son fichier, et les étiquettes et champs de la cible ; convertir le Markdown seulement si l'outil ne l'accepte pas (`outils.md`) ;
   4. **relier** : sous-ticket de son `parent`, bloqué par chacun de ses `depends`, avec les références que le lot a notées pour eux (`sent`). Un ticket d'écran sans parent dans le lot, dont `existing` cite le ticket encore ouvert de la fonctionnalité, en devient le sous-ticket. Sans sous-ticket ni blocage dans l'outil, écrire en tête du corps « Parent : <référence> » et « Dépend de : <références> » (`outils.md`) ;
   5. **joindre les captures** (`attachments`) si l'outil le permet, en remplaçant le lien relatif `images/…` du corps par la référence que l'outil donne au fichier ; sinon, faire comme `outils.md` l'indique pour cet outil. Dire à la personne quelles images n'ont pas été jointes ;
   6. **inscrire** le ticket créé ou complété, pour que ses sous-tickets et ceux qu'il bloque le retrouvent :

      ```bash
      node <skill>/scripts/lot.mjs <projet>/ui --record <id> --ticket <référence> [--ticket-url <url>]
      ```

      La référence est celle que donne l'outil (`ACME-12`, `owner/app#42`, l'identifiant d'une carte). Elle va dans les specs (`feature.json` → `tickets`, ou `site.json` pour les tickets d'identité et des composants) : la commiter avec elles. Le lot la note aussi, si bien qu'un envoi interrompu reprend sans doublon.
   7. **pas encore prêt** (`blocking`) : le ticket reste au statut d'entrée, avec l'étiquette que l'équipe réserve aux tickets en attente d'une décision si elle en a une. Son corps rappelle déjà les points à trancher. En fin d'envoi, lister ces tickets avec leurs points et qui les tranche.
5. **Sans accès à l'outil**, le lot est le livrable : donner le chemin de son dossier, puis, dans l'ordre du lot, le titre, le fichier, le parent et les dépendances de chaque ticket. La personne colle le corps, joint les images et relie les tickets, puis donne la référence à inscrire.

**Specs qui évoluent** : une spec modifiée après la création de son ticket donne un lot `--changes`, qui ne décrit que ce qui change et rappelle le ticket existant (`existing`). Suivre la convention de l'équipe ; à défaut :

- ticket encore ouvert : ajouter le corps en commentaire, ou mettre à jour la description si l'équipe la tient à jour ; un point ouvert tranché depuis l'envoi se note en commentaire avec sa décision, et retire l'encadré « Point ouvert bloquant » ;
- ticket terminé : créer un nouveau ticket, lié au premier (« suite de »), puis l'inscrire.

## Prendre un ticket

1. **Lire le ticket** et vérifier qu'il peut être pris :
   - il a des critères d'acceptation ;
   - son statut est « prêt », si l'outil en a un ;
   - personne d'autre n'y est assigné ;
   - aucun point ouvert bloquant ne vise ses écrans : dans les specs quand on y a accès (elles font foi, et un point tranché en sort), lignes du tableau `sources/<feature>/NNN-ouverts.mdx` qui citent ses écrans sans « (non bloquant) » à la fin de leur réponse recommandée ; sinon d'après l'encadré « Point ouvert bloquant » de son corps. Ne pas trancher un tel point soi-même ;
   - aucun préalable n'est ouvert : ticket qui le bloque (le ticket des composants, pour un écran qui en dépend), ou PR de specs ou de documentation à fusionner d'abord si le dépôt l'exige.

   Pour choisir parmi les tickets d'un lot, partir de la première vague qui reste (`lot.mjs`) ; plusieurs personnes ou agents prennent chacun un ticket de cette vague.

   Sinon, nommer ce qui bloque et s'arrêter. Un sous-ticket ouvert qui ne bloque pas se signale seulement : il peut être une partie du travail.
2. **S'assigner et passer le ticket en cours** (accord de la personne).
3. **Créer la branche** depuis la branche par défaut à jour (`git fetch origin`). Son nom suit les règles du dépôt, sinon celles de l'outil (`outils.md` : Jira et Linear relient une branche qui porte la clé du ticket), sinon `<type>/<sujet-en-kebab-case>`, le type tiré du ticket (bug → `fix`, fonctionnalité → `feat`, tâche → `chore`, `refactor`, `docs`, `ci` selon sa nature). Si la personne travaille sur plusieurs tickets à la fois, ou si le dépôt le demande, créer un worktree à côté du dépôt : `git worktree add ../<dépôt>-<sujet> -b <branche> origin/<branche par défaut>`.
4. **Faire des critères la liste de travail** (outil de tâches de l'agent s'il existe), un critère par tâche.
5. **Lire ce que les étiquettes désignent** : la description d'une étiquette de domaine ou de partie du code indique souvent quel dossier de documentation ou de code lire ; s'en tenir à celui-là.
6. Un **bug** commence par un test ou une commande qui le reproduit et échoue.
7. Un **ticket tiré des specs** renvoie à ses écrans : les specs restent la référence. Un écart avec elles se tranche dans les specs, jamais dans la PR de code (skill `ui-specs`).

## Finir un ticket

1. **Critère par critère**, indiquer où il est rempli (fichier, test) ; un critère non rempli se signale, avec la raison.
2. **Lancer les contrôles du dépôt** : la commande qu'il désigne avant une PR (cible `check` d'un Makefile, script `check`, ou la liste de `CONTRIBUTING.md`), ou une version limitée aux changements pendant le travail si elle existe. Vérifier les messages de commit si le dépôt a commitlint (`npx commitlint --from origin/<branche par défaut> --to HEAD`). Dans un worktree sans `node_modules`, appeler les binaires du dépôt principal plutôt que de réinstaller.
3. **Relecture du dépôt** : si ses consignes déclarent un sous-agent de relecture pour la fin d'un travail, le lancer.
4. **Rédiger la PR** à partir du modèle du dépôt : chaque section remplie, cases cochées seulement pour ce qui a été fait, ticket cité comme l'outil le relie (`outils.md`) : de façon à le fermer s'il est entièrement traité, en simple référence sinon. Titre selon les conventions du dépôt.
5. **Avec l'accord de la personne** : pousser, ouvrir la PR en brouillon, puis passer le ticket en revue.

## Trier les tickets

1. **Repérer les tickets à trier** : ouverts sans type, sans étiquette de domaine, sans priorité ou sans statut, et les tickets bloqués dont le statut dit qu'on peut les prendre. Lister quelques champs seulement, puis lire les seuls candidats.
2. **Proposer un tableau** : référence, titre, type, étiquettes, priorité, et la raison en quelques mots. Signaler aussi :
   - les doublons probables ;
   - les tickets sans critères, et les bugs sans étapes pour reproduire ;
   - ceux qui attendent un préalable que l'équipe demande sans qu'il existe ;
   - ceux marqués comme prêts alors qu'un ticket ouvert les bloque ;
   - ceux marqués comme prêts alors qu'un point ouvert bloquant des specs vise leurs écrans ; et ceux dont l'encadré « Point ouvert bloquant » cite un point déjà tranché dans les specs.

   Un ticket qui décrit une faille ou contient un secret, lisible d'autres personnes que celles qui traitent la sécurité, se signale à part, sans recopier son contenu dans le tableau. La suite est celle de « Faille de sécurité » : rendre le ticket confidentiel si l'outil le permet, révoquer le secret.
3. **Appliquer après validation**, ticket par ticket. Un doublon se ferme comme tel (« not planned », « Duplicate »…), avec un lien vers l'autre ticket.

## Ressources

| Fichier | Rôle |
|---|---|
| `references/outils.md` | Outil par outil (GitHub, GitLab, Jira, Linear, Trello, fichiers Markdown, autre) : accès, conventions, statuts, liens, corps et pièces jointes, lien avec la PR, canal privé d'une faille |
| `references/modeles.md` | Structures de repli quand l'équipe n'a aucun modèle : bug, tâche technique, fonctionnalité, signalement privé d'une faille |
| `scripts/lot.mjs` | Résumé d'un lot de tickets ; `--record` inscrit le ticket créé dans les specs et le note envoyé dans le lot |
| `scripts/ticket-lot.mjs` | Lecture, résumé et inscription d'un lot, partagés avec `ui-specs` et `requirements-doc` |
| `scripts/github.mjs` | GitHub seulement : `show` (type, étiquettes, champs, parent, sous-tickets, blocages, statut dans le projet) et `set` (type, champs du projet et de l'organisation) |

`scripts/ticket-lot.mjs` porte en tête « Copie de shared/… » : ne pas le modifier ici.

## Ce que ce skill ne fait pas

- Il ne rédige ni les specs ni le cahier des charges : les tickets tirés des specs viennent du lot du skill `ui-specs`, ceux du cahier des charges du lot du skill `requirements-doc`.
- Il n'invente aucune convention : une étiquette, un statut ou un champ absents se signalent.
- Il ne marque jamais une PR comme prête pour la revue et ne la fusionne jamais.
