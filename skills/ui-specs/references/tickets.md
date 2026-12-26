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
node <skill>/scripts/tickets.mjs <projet>/ui                                 # nouvelles specs : un parent par fonctionnalité, un ticket par écran
node <skill>/scripts/tickets.mjs <projet>/ui --changes [<ref>]               # évolution depuis la branche de base
node <skill>/scripts/tickets.mjs <projet>/ui --feature demandes --by feature # une fonctionnalité, un seul ticket
node <skill>/scripts/tickets.mjs <projet>/ui --components                    # en plus, le ticket des composants partagés
```

Le lot va dans `site/_tickets/` : ni commité ni publié (`stage.mjs` et `prepare-publish.mjs` le laissent de côté). `--out` le met ailleurs.

Les liens vers les écrans deviennent absolus avec l'adresse du site publié (`site.json` → `url`, ou `--url`). Sans adresse, seul leur texte reste. Sans navigateur, le lot sort sans captures et le script le signale : le dire à la personne.

## 2. Ce que contient le lot

**Des tickets courts.** Un ticket doit se lire, se valider et se tester seul, en quelques minutes. Par défaut, le lot découpe donc chaque fonctionnalité :

- un **ticket parent** : l'objectif de la fonctionnalité, ses écrans dans l'ordre où les prendre, ses règles fonctionnelles avec leur identifiant (à vérifier sur l'ensemble, et que les tests citent : `RF-DEMA-01`), chacune suivie de ses exemples « Étant donné … » s'il y en a, et les points ouverts qui ne visent aucun écran ;
- un **ticket par écran**, sous-ticket du parent : l'objectif de l'écran (le premier paragraphe de sa note), comment l'atteindre pour le tester (« Pour tester : depuis E1, au clic sur une ligne »), ses captures, ses annotations en critères d'acceptation et ses points ouverts. Le reste de la note et la suite du parcours restent dans les specs, que le ticket cite par sa page et sa source.

Un ticket d'écran **dépend** (`depends`) des écrans de la même fonctionnalité qui y mènent (`from`, ou `next` d'un autre écran) et le précèdent dans la liste : E2, qu'on atteint depuis E1, se prend après E1. Une fonctionnalité d'un seul écran tient en un ticket, sans parent. `--by feature` garde un ticket par fonctionnalité.

**Le ticket des composants** (`--components`), pour une application à construire, dont les composants n'existent pas encore : les composants de la référence design (`site/design-system/`), ceux de base tirés des tokens (bouton, champ, pastille d'état) et les templates partagés de `sources/shared/` (coquilles), avec leurs variantes, emplacements, les écrans qui les emploient et une capture de chacun. Il vient en tête du lot, après le ticket `identite` s'il y en a un, et les tickets à prendre en dépendent : chaque écran emploie ces composants au lieu de les refaire. À l'évolution, il ne garde que les composants qui changent. Sans `--components`, rien ne change : une application dont les composants existent déjà n'en a pas besoin. Un composant récurrent des maquettes qui n'est pas un template partagé (carte, panneau) n'y figure pas : en faire un template de `sources/shared/` le fait entrer dans ce ticket.

**Les vagues** se tirent des dépendances : le résumé du lot (`lot.mjs` du skill `tickets`) range les tickets à prendre en vagues, la première sans dépendance dans le lot, chacune des suivantes après celles d'avant. Les tickets d'une même vague se prennent en parallèle, par plusieurs personnes ou agents.

**Un ticket n'est prêt à prendre que sans point ouvert bloquant.** Un point bloque les tickets des écrans qu'il cite, ou le ticket de la fonctionnalité (parent ou ticket seul) s'il n'en cite aucun, sauf si sa réponse recommandée finit par « (non bloquant) » (`redaction-specs.md`). Le ticket qu'il vise le rappelle en tête de son corps (« Point ouvert bloquant : à trancher dans les specs avant de prendre ce ticket »), et le lot le note (`blocking`, ligne `NOT READY` du script). Le ticket s'envoie quand même, mais ne passe pas au statut « prêt » avant que le point soit tranché : un agent qui le prendrait trancherait seul la question.

Une évolution suit le même découpage : un ticket par écran modifié, sous un parent quand la fonctionnalité en a plusieurs ou que ses règles, ses points ouverts ou son en-tête changent. Le parent résume ce qui change et porte les changements de la fonctionnalité. Le ticket `identite` (tokens modifiés) vient en premier, puis celui des composants avec `--components`, et les tickets d'écran en dépendent.

- **`tickets.json`** : l'index du lot (schéma `tickets.schema.json`). Pour chaque ticket, il donne le titre proposé, le genre (`new`, `change`, `identity`, `components`), la fonctionnalité et les écrans, le parent (`parent`) et les tickets dont il dépend (`depends`), les points ouverts bloquants qui le visent (`blocking`), le fichier du corps, les pièces jointes, la page du site publié, les tickets déjà créés (`existing`) et l'endroit où inscrire le ticket créé (`record`). Les tickets y sont dans l'ordre d'envoi : un parent avant ses tickets d'écran, un ticket après ceux dont il dépend. Lire cet index plutôt que les corps.
- **`<id>.md`** : le corps du ticket en Markdown standard (CommonMark et cases à cocher), sans HTML. Les annotations et les règles y deviennent des critères d'acceptation. Une évolution ne décrit que ce qui change : textes avant et après, maquettes avant et après (zones changées encadrées), critères à revoir.
- **`images/`** : une capture par cadre, citée dans le corps en lien relatif (`![E2 · desktop](images/e2-desktop.png)`).

Un changement de `tokens.css` donne un ticket `identite`, avec la table des tokens modifiés. Un changement de statut d'implémentation ne donne aucun ticket.

## 3. Envoyer le lot

Le skill `tickets` envoie le lot : outil et accès (connecteur, CLI ou API), conventions de la cible, doublons, pièces jointes, inscription. S'il n'est pas installé, le proposer (`npx skills add fpasquet/specfirst --skill tickets`).

Sans lui, le lot est le livrable : donner le chemin de son dossier, puis, pour chaque ticket dans l'ordre du lot, son titre, son fichier, son parent et ses dépendances. La personne colle le corps dans l'outil, joint les images et relie les tickets.

## 4. Inscrire le ticket créé

```bash
node <skill>/scripts/tickets.mjs <projet>/ui --record <id> --ticket <référence> [--ticket-url <url>]
```

Le skill `tickets` fait de même avec son `lot.mjs`. La référence est celle que l'outil donne : `ACME-12`, `owner/app#42`, l'identifiant d'une carte. Elle va dans `sources/<feature>/feature.json` → `tickets`, ou dans `sources/site.json` pour les tickets `identite` et `composants`, avec leur sujet (`topic`). Le commit courant et les écrans d'un ticket d'écran l'accompagnent, et le lot la note envoyée (`sent`). Le lot suivant rappelle à chaque ticket ceux de sa portée : au parent, ceux de la fonctionnalité ; à un ticket d'écran, ceux de cet écran.

Commiter ce fichier avec les specs : dans l'application, dans la PR en cours ou une PR à part (`developpements.md` §3). Le suivi des tickets ne change que l'accueil du site, qui donne le ticket de chaque écran à venir : aucune page d'écran ni d'index.

## 5. Specs qui évoluent

Une spec qui change après la création de son ticket donne un lot `--changes`, dont les tickets rappellent le ticket existant (`existing`) : on complète ce ticket plutôt que d'en créer un autre. Le skill `tickets` le fait selon la convention de l'équipe.

Un point ouvert tranché sort du tableau des points ouverts, et sa décision va dans la règle ou l'annotation qu'il touche. Le ticket déjà créé reçoit la décision en commentaire et perd son encadré « Point ouvert bloquant » : il peut alors passer au statut « prêt ».
