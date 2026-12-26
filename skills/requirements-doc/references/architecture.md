# Architecture, stack technique et infrastructure

Méthode pour les parties 6 (architecture), 7 (stack) et 8 (infrastructure). Les specs sont purement fonctionnelles : la technique se **déduit** de ce qu'elles demandent, se **propose** en options, puis se **décide** avec la personne. Rien ne s'écrit comme acquis sans sa validation.

Sommaire : 1. Lire les besoins dans les specs · 2. Les décisions à prendre · 3. Proposer et décider · 4. Rédiger l'architecture · 5. Rédiger la stack · 6. Rédiger l'infrastructure · 7. Diagrammes et syntaxe mermaid

## 1. Lire les besoins dans les specs

Partir de la **cible du produit**, en tête de `generated/inventaire.md` (site ou application web responsive, application mobile, application desktop), puis des règles fonctionnelles (**RF-…**) et des écrans. Chaque besoin technique cite la règle ou l'écran qui le justifie. Signaux fréquents :

| Ce que disent les specs | Besoin technique |
|---|---|
| Mise à jour en direct (« il y a 4 s », état qui change seul, notifications) | Temps réel : WebSocket ou SSE, bus d'événements |
| Événements reçus d'outils externes (webhooks, rattrapage périodique) | Point d'entrée signé, file de messages, tâches planifiées, idempotence |
| Traitements longs (agent qui travaille, clonage, tests) | Workers asynchrones, orchestration de tâches, reprise après erreur |
| Exécution isolée de code ou de commandes | Sandboxes : conteneurs ou micro-VM éphémères, quotas, réseau sortant filtré |
| Connexion avec un compte externe (GitHub, Slack, Jira) | OAuth, stockage chiffré des jetons, renouvellement, révocation |
| Secrets fournis par les utilisateurs | Coffre de secrets, chiffrement, jamais réaffichés, journal d'accès |
| Organisations, équipes, rôles | Multi-tenant, contrôle d'accès par rôle, isolement des données |
| Historique, traçabilité, configuration figée | Journal d'audit, versions immuables, empreintes |
| Recherche, filtres, palette de commandes | Index de recherche ou requêtes plein texte |
| Fichiers, pièces jointes, journaux volumineux | Stockage objet, rétention |
| Mobile « complet pour le suivi » | Front responsive (ou PWA), notifications push si demandées |
| Cible application mobile (iOS, Android) | Application native ou multiplateforme, publication sur les stores, notifications push, hors ligne et synchronisation, versions minimales des systèmes |
| Cible application desktop (macOS, Windows, Linux) | Application native ou web embarquée (Electron, Tauri), signature et distribution, mises à jour, accès aux fichiers locaux |
| Variantes iOS et Android d'un écran (« Maquettes » d'un état) | Composants propres à chaque système, à prévoir dans la stack et les tests |

Noter aussi les **volumes** (nombre d'utilisateurs, de projets, de tâches par jour), les **contraintes** (souveraineté, RGPD, SSO) et les **compétences de l'équipe**. Ce qu'on ignore se demande (étape 3) au lieu d'être inventé.

## 2. Les décisions à prendre

Chaque décision structurante devient une décision d'architecture, un fichier **ADR-NNN** dans `decisions/` (`references/decisions.md`). Liste de contrôle, à adapter (ignorer ce qui ne concerne pas le produit) :

- **Application** : monolithe modulaire ou services, rendu (SPA, SSR), style d'API (REST, GraphQL, RPC), temps réel.
- **Données** : base principale, cache, recherche, stockage objet, migrations, multi-tenant (schéma partagé avec clé d'organisation, ou base par client).
- **Asynchrone** : file de messages, workers, planification, idempotence, reprise.
- **Exécution isolée** (si le produit en a) : technologie, durée de vie, quotas, réseau, nettoyage.
- **Identité** : authentification (OAuth fournisseur, SSO), sessions, autorisations, comptes de service.
- **Intégrations** : par service externe (mode, limites d'appels, erreurs, renouvellement).
- **Front** : framework, Tailwind CSS v4 et les tokens des specs (imposés : la parité avec les maquettes en dépend), composants, état côté client, tests. Pour une application native (SwiftUI, Jetpack Compose, Flutter…), les tokens viennent de `tokens.json` (format DTCG) de la référence design des specs (`site/design-system/`), convertis pour chaque plateforme (Style Dictionary…) ; les maquettes HTML décrivent les écrans, leurs classes ne se recopient pas.
- **Distribution** (application mobile ou desktop) : stores, signature, canaux de test, mises à jour (forcées ou non), versions minimales des systèmes.
- **Hébergement** : fournisseur, services managés ou auto-hébergés, régions.
- **Livraison** : dépôts (monorepo ou non), CI/CD, environnements, IaC.
- **Exploitation** : observabilité, sauvegardes, astreinte, coûts.

## 3. Proposer et décider

1. Demander d'abord les **contraintes** (AskUserQuestion, une seule série) : hébergement imposé ou souhaité, langages et frameworks maîtrisés par l'équipe, contraintes de sécurité et de conformité, volumes attendus, budget d'infrastructure. Toujours proposer une option « pas de contrainte ».
2. Pour chaque décision structurante, préparer **2 ou 3 options réalistes** compatibles avec ces contraintes, avec une recommandation. Les présenter par AskUserQuestion, **4 questions au plus par série** et 2 séries au plus. Les décisions secondaires (outillage, bibliothèques) se tranchent par défaut, avec une recommandation notée « à valider » dans `REQUIREMENTS.md`.
3. Chaque option tient en une ligne : ce que c'est, pour quoi elle est bonne, son coût principal. Recommander la plus simple qui couvre les besoins de la partie 1 : pas de microservices ni de Kubernetes sans besoin démontré.
4. Écrire chaque décision avant de rédiger : `decisions.mjs <projet>/requirements --new "File X et workers"` crée le fichier, rempli avec le contexte, la décision, les options écartées et leur raison, et les conséquences. Un choix de la personne est `acceptée` ; une recommandation qu'elle n'a pas tranchée reste `proposée` (`references/decisions.md` §3).

## 4. Rédiger l'architecture (partie 6)

- **Vue d'ensemble** : diagramme de contexte (acteurs, application, services externes) et un paragraphe.
- **Composants** : diagramme des conteneurs (front, API, workers, base, file, stockage, sandboxes…), puis une ligne par composant : rôle, technologie (renvoi à la stack), fonctionnalités qui l'utilisent.
- **Flux principaux** : 2 à 4 diagrammes de séquence choisis parmi les flux qui structurent l'architecture (réception d'un événement externe, lancement et suivi d'une tâche longue, connexion OAuth, réponse à une demande).
- **Modèle de données** : entités tirées des objets des specs (mêmes noms que l'interface), relations, cardinalités, règles d'intégrité qui viennent des RF ; `erDiagram` pour le cœur, une liste pour le reste.
- **Cycles de vie** : pour chaque objet dont les règles RF décrivent des statuts (demande, commande, tâche), un diagramme d'états : statuts, transitions permises, action ou écran qui déclenche chacune, règle qui l'autorise. Une transition que les specs ne disent pas est une question pour la personne, pas une invention.
- **Intégrations** : tableau par service (usage, mode, limites d'appels, erreurs, renouvellement des accès).
- **Sécurité applicative** : authentification, autorisations (matrice de la partie 2), isolement des organisations, secrets, audit.
- **Décisions** : la partie 6.7 inclut le registre (`generated/decisions.md`, écrit par `build.mjs` depuis `decisions/`) ; rien ne s'y rédige à la main. Les autres parties citent la décision qui fonde un choix (« file dans PostgreSQL, ADR-003 »).

## 5. Rédiger la stack (partie 7)

Un tableau par couche : **choix, version majeure, justification (liée à un besoin ou une contrainte), alternatives écartées**. Couches : front, back, API, base de données, cache, recherche, file et workers, temps réel, stockage, authentification, SDK d'intégration, tests (unitaires, intégration, bout en bout), qualité (lint, format, typage), organisation du code (monorepo, conventions). Puis un court paragraphe par couche quand un choix appelle des précisions (structure des dossiers, conventions de nommage, gestion des versions).

## 6. Rédiger l'infrastructure (partie 8)

Détailler, chaque fois avec le choix et la raison :

- **hébergement** : fournisseur, régions, services managés, contraintes de localisation des données ;
- **environnements** : dev, recette, préproduction, production ; données de chaque environnement (jeux de test, anonymisation) ; mode de déploiement ;
- **topologie, réseau et déploiement** : diagramme de déploiement, qui montre où tourne chaque composant, les entrées (CDN, répartiteur, WAF), les réseaux privés et les flux sortants autorisés (essentiel pour des exécutions isolées) ;
- **conteneurs et exécution** : images, orchestration, mise à l'échelle, quotas des tâches isolées ;
- **CI/CD** : diagramme du pipeline, puis ses étapes (lint, tests, build, analyse de sécurité, déploiement), stratégie de branches, revues, déploiement progressif, retour arrière ;
- **IaC, configuration et secrets** : outil, organisation, rotation des secrets ;
- **observabilité** : logs structurés, métriques, traces, tableaux de bord, alertes, SLO chiffrés (repris des NF) ;
- **sauvegardes et reprise** : fréquence, rétention, RPO et RTO, tests de restauration ;
- **sécurité** : IAM et moindre privilège, chiffrement au repos et en transit, analyses de dépendances et d'images, correctifs ;
- **mise à l'échelle et capacité** : ce qui grossit avec l'usage, limites connues ;
- **coûts** : fourchette mensuelle par poste (calcul, base, stockage, réseau, observabilité, services tiers) pour un volume donné, hypothèses écrites.

## 7. Diagrammes et syntaxe mermaid

En blocs ` ```mermaid `, rendus dans la page HTML, dans l'artifact et dans l'export (GitHub et GitLab affichent aussi mermaid). Chaque diagramme répond à une question ; ceux qui ne concernent pas le produit s'omettent :

| Diagramme | Type mermaid | Partie | Ce qu'il montre |
|---|---|---|---|
| Contexte | `flowchart` | 6.1 | Acteurs, application, services externes |
| Conteneurs | `flowchart` | 6.2 | Front, API, workers, base, file, stockage, et leurs échanges |
| Flux | `sequenceDiagram` | 6.3 | 2 à 4 flux qui structurent l'architecture |
| Données | `erDiagram` | 6.4 | Entités du cœur, relations, cardinalités |
| Cycle de vie | `stateDiagram-v2` | 6.4 | Statuts d'un objet et transitions permises, chacune avec sa règle ou son écran |
| Déploiement et réseau | `flowchart` | 8.3 | Où tourne chaque composant, entrées, réseaux privés, flux sortants autorisés |
| Pipeline | `flowchart LR` | 8.5 | Étapes de la CI/CD, environnements, validations, retour arrière |

Règles :

- libellés en français, noms des objets et des statuts identiques aux specs ;
- 15 nœuds au plus : au-delà, découper (un diagramme par flux, par environnement) ;
- chaque diagramme est suivi d'une phrase qui dit ce qu'il montre ;
- une transition d'un cycle de vie porte l'action qui la déclenche et cite sa règle ou son écran : `Resolue --> ATraiter : rouvrir (RF-DEMA-01)`.

Ce qui empêche le rendu, relevé sur mermaid 11 (`check.mjs` le signale, avec le titre de la section et la ligne du diagramme) :

- la première ligne nomme le type : `flowchart TD` (ou `LR`), `sequenceDiagram`, `erDiagram`, `stateDiagram-v2` ;
- `flowchart` : un libellé de nœud (`[…]`, `{…}`) ou de lien (`|…|`) qui contient des parenthèses, des crochets ou des guillemets s'écrit entre guillemets : `api["API (Node)"]`, `-->|"appel (HTTPS)"|`. Les accents, les deux-points et les apostrophes passent sans guillemets ;
- `stateDiagram-v2` : l'identifiant d'un état n'a ni espace ni tiret (« En cours » donnerait deux états) ; un statut de plusieurs mots se déclare à part, `state "En attente client" as EnAttente`. Une transition n'a qu'un deux-points, avant son libellé ;
- `erDiagram` : entités et attributs sans accent ni espace (`DEMANDE`, `PIECE_JOINTE`, `date cree_le`), ou entités entre guillemets ; un libellé de relation avec un espace ou un accent s'écrit entre guillemets : `DEMANDE ||--o{ MESSAGE : "a pour réponse"` ;
- `sequenceDiagram` : pas de point-virgule dans un message ou une note, il termine l'instruction.

Un cycle de vie, par exemple :

```mermaid
stateDiagram-v2
  state "À traiter" as ATraiter
  state "En cours" as EnCours
  state "Résolue" as Resolue
  [*] --> ATraiter : demande reçue
  ATraiter --> EnCours : prise en charge (E2)
  EnCours --> Resolue : « Résoudre » (E2)
  Resolue --> ATraiter : rouvrir (RF-DEMA-01)
```

Il montre les statuts d'une demande et ce qui fait passer de l'un à l'autre : seule une demande résolue se rouvre.
