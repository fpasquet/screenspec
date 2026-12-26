---
name: ui-audit
description: >-
  Audite l'UX et l'accessibilité d'une interface existante (site en ligne, application en local,
  maquettes des specs construites) : contrôles automatiques dans Chrome aux formats de sa cible :
  contraste WCAG AA, noms accessibles, clavier, cibles tactiles, débordements ; captures relues avec
  une grille de qualité, puis un rapport priorisé de constats illustrés, publiable comme page. Refait
  l'audit après corrections. Compare aussi chaque écran livré à sa maquette (recette de conformité),
  fait essayer une tâche à un agent qui ignore les specs (parcours à blanc), prépare et dépouille un
  test avec des utilisateurs. Utiliser dès que la personne demande un audit, une revue UX ou
  ergonomique, un avis sur une interface existante, un contrôle d'accessibilité ou de contrastes, ce
  qui ne va pas sur son site ou son application, une recette avant mise en ligne, si l'application
  est conforme aux maquettes, si un parcours se comprend sans aide, ou un test utilisateur, même sans
  prononcer le mot « audit ».
license: MIT
metadata:
  author: fpasquet
  version: "0.7.1"
---

# Audit d'interface : UX et accessibilité

Ce skill évalue une interface **qui existe déjà** et livre un rapport qu'une équipe peut reprendre tel quel : ce qui marche, ce qui gêne qui et où, dans quel ordre corriger. Il combine trois regards :

- **les contrôles automatiques** (`audit.mjs`), qui mesurent ce qui se mesure : contrastes, noms accessibles, parcours au clavier, cibles tactiles, débordements, aux formats de la cible (desktop et mobile pour un site) ;
- **la relecture des captures** avec une grille (`grille-audit.md`), pour ce qui se juge : point focal, hiérarchie, usage dominant, version mobile, états ;
- **des tests à la main** courts, quand c'est possible, pour ce qui ne se voit ni dans le code ni sur une capture.

Quand l'application suit des specs (skill `ui-specs`), il fait aussi la **recette de conformité** : chaque écran livré face à sa maquette, au même format (voir « Recette de conformité »). Avant un test avec des utilisateurs, le **parcours à blanc** fait essayer les tâches principales à un agent qui n'a pas lu les specs (voir « Parcours à blanc »). Le **test avec des utilisateurs** lui-même, le skill le prépare et en dépouille les notes (voir « Tests avec des utilisateurs »).

Il audite le produit de la personne ou de son organisation : site en production ou de recette, application lancée en local, maquettes des specs construites par `ui-specs`. Pour un site tiers, il se limite à quelques pages publiques, à titre d'inspiration.

Documents, libellés et échanges sont en français. Le code (scripts, options, noms de fichiers) est en anglais.

`<skill>` désigne le dossier de ce skill : les scripts se lancent avec `node <skill>/scripts/…` depuis la racine du dépôt. `<projet>` désigne le dossier des livrables du projet (`specs` dans une application, voir `references/emplacement.md`) ; l'audit va dans `<projet>/audit/`. Sans projet de specs, l'audit va dans un dossier `audit/` à la racine du dépôt de la personne, ou là où elle le demande.

## Économiser le contexte (à lire en premier)

Un audit produit beaucoup de matière : deux tailles par page pour un site, plusieurs écrans par capture, des centaines de mesures. Ne lire que ce qui sert au jugement.

1. **`<projet>/audit/AUDIT.md` est la mémoire de l'audit.** En reprise, le lire en premier et s'en contenter autant que possible. Le créer depuis `templates/audit.md` à l'étape 0, le mettre à jour à la fin de chaque étape, et le garder sous 120 lignes.
2. **Lire `checks.md`, pas `audit.json`.** Le résumé contient tout ce qui est bloquant ou à revoir. `audit.json` se consulte par morceaux, pour une page ou un contrôle (`keyboard.order`, `contrast.failing`).
3. **Une page par gabarit.** Cinq à dix pages représentatives suffisent : l'accueil, une liste, un détail, un formulaire, le parcours principal. Vingt fiches produit ne disent rien de plus qu'une.
4. **Lire les captures dans l'ordre utile** : le premier écran de chaque page à chaque format (desktop puis mobile pour un site), les écrans suivants (`-2`, `-3`) seulement si la grille l'exige. Noter dans `AUDIT.md` les pages déjà relues.
5. **Déléguer sobrement.** Un sous-agent peut lancer `audit.mjs` et rendre compte de `checks.md` ; le jugement sur les captures et l'écriture des constats restent au modèle principal.
6. **Republier seulement le rapport**, dans la même page ou le même artifact.

| Tâche | À lire |
|---|---|
| Relire les captures, écrire les constats | `grille-audit.md` |
| Juger la composition et la version mobile | `qualite-ui.md` §1 à §9 |
| Cohérence de l'identité (couleurs, polices, rayons) | `extract-identity.mjs` (rapport) |
| Nouveau projet, emplacement | `emplacement.md` |

## Fichiers produits

```text
<projet>/audit/
├── AUDIT.md        mémoire de l'audit
├── rapport.md      le livrable : synthèse, priorités, constats AUD-NN, points forts, non vérifié
├── checks.md       résumé des contrôles automatiques (réécrit à chaque passage)
├── audit.json      détail des contrôles, comparé au passage suivant
├── captures/       <page>-desktop.png, <page>-mobile.png (ou -tablet), puis -2, -3 en descendant
├── conformite/     recette de conformité : conformite.md, conformite.json, planches
├── parcours/       parcours à blanc : un dossier par essai (captures step-N.png, walk.json)
├── tests/<séance>/ test utilisateur : protocole.md, observations.csv, sus.csv, resultats.md, synthese.md
└── site/           page HTML du rapport (render.mjs), non versionnée
```

Versionner `AUDIT.md`, `rapport.md`, `checks.md`, `audit.json` et les captures citées dans le rapport. `site/` se reconstruit.

## Ressources du skill

| Fichier | Rôle |
|---|---|
| `scripts/audit.mjs` | Contrôles dans Chrome aux formats de la cible (`--platform`, `--sizes`) : desktop 1440 × 900, tablette 820 × 1180, mobile 390 × 844 ; document, noms accessibles, contraste, clavier, cibles tactiles, débordement, texte coupé ; captures ; comparaison avec le passage précédent ; `--strict` pour la CI |
| `scripts/conform.mjs` | Recette de conformité : chaque écran livré face à sa maquette, au même format ; planche côte à côte (maquette, application, différences), part de l'écran qui diffère, libellés absents de part et d'autre |
| `scripts/walk.mjs` | Parcours à blanc : rejoue des clics sur le parcours cliquable des specs ou une application de recette, montre l'écran atteint (capture, éléments numérotés), dit si un clic n'a rien changé ; journal des pas à part |
| `scripts/results.mjs` | Dépouillement d'un test utilisateur : réussite par tâche (« 3/5 »), temps et facilité médians, écrans où l'on bloque, score SUS ; participants sous pseudonyme |
| `scripts/render.mjs` | Page HTML du rapport, `checks.md` en annexe ; `--inline` pour un seul fichier, captures incluses |
| `scripts/extract-identity.mjs` | Couleurs, polices, rayons et navigation réellement employés par un site ou un dossier de code |
| `templates/rapport.md`, `templates/audit.md` | Rapport d'audit, mémoire de l'audit |
| `templates/protocole-test.md`, `observations.csv`, `sus.csv`, `synthese-test.md` | Test utilisateur : protocole (objectifs, tâches, accueil, questionnaire SUS), grille de notes, réponses SUS, synthèse |
| `references/tests-utilisateurs.md` | Test utilisateur : supports, objectifs, participants et consentement, tâches, animation, notes, SUS, synthèse, retour aux specs |
| `references/grille-audit.md` | Gravité, constats, grille : usage, composition, accessibilité WCAG 2.2 AA, mobile et cible du produit, états, tests à la main, contenu |

Certains fichiers sont partagés avec d'autres skills de specfirst et portent en tête « Copie de shared/… » : ne pas les modifier ici.

## Étape 0 · Cadrer

1. **Reprise ?** Si `<projet>/audit/AUDIT.md` existe, le lire et reprendre à l'étape utile. Un nouvel audit après corrections est l'étape 5.
2. **Ce qu'il faut savoir** :
   - **l'interface** : URL, ou application à lancer en local (commande, port), ou dossier d'un site construit ;
   - **l'accès** : pages publiques, compte de test, ou cookie de session ;
   - **les utilisateurs et l'usage dominant** : qui vient faire quoi, sur quel appareil ;
   - **la cible du produit** : site ou application web (desktop et mobile), application mobile, application desktop. Elle fixe les formats audités (`--platform`) ; pour des specs, c'est celle de `sources/site.json` → `platform`. Une application native (iOS, Android, macOS, Windows) ne s'ouvre pas dans Chrome : l'auditer sur des captures prises par la personne (simulateur, téléphone, fenêtre), ou sur sa version web s'il y en a une (Electron, Tauri, React Native Web : adresse du serveur local) ;
   - **l'objectif** : refonte à préparer, recette avant mise en ligne, accessibilité, comparaison avant / après, conformité aux maquettes des specs (« Recette de conformité »), parcours compréhensible sans aide (« Parcours à blanc »), test utilisateur à préparer ou à dépouiller (« Tests avec des utilisateurs ») ;
   - **les pages** : une par gabarit, avec le parcours principal.
3. S'il manque des informations, les demander **toutes dans un seul message**, avec des options recommandées (outil de questions interactives s'il existe). Si la demande suffit, ne rien demander : choisir les pages, écrire les hypothèses dans `AUDIT.md` et avancer.

**Une page derrière une connexion** : la personne place son cookie de session dans la variable d'environnement `AUDIT_COOKIE` (« nom=valeur; nom2=valeur2 »), dans son terminal. Ne jamais le demander dans la conversation, ni l'écrire dans un fichier ou une commande. Sinon : un compte de test, une version de recette, ou les pages publiques seulement.

## Étape 1 · Contrôles automatiques

```bash
node <skill>/scripts/audit.mjs https://exemple.fr/ https://exemple.fr/compte https://exemple.fr/panier --out <projet>/audit
node <skill>/scripts/audit.mjs http://localhost:3000/ http://localhost:3000/commandes --out <projet>/audit   # application en local
node <skill>/scripts/audit.mjs <projet>/ui/site --out <projet>/audit                                         # maquettes des specs
node <skill>/scripts/audit.mjs <projet>/ui/site --out <projet>/audit --platform mobile                       # specs d'une application mobile
node <skill>/scripts/audit.mjs http://localhost:1420/ --out <projet>/audit --platform desktop                 # application desktop (Tauri)
```

`--platform` fixe les formats : `web` (desktop et mobile, par défaut), `mobile` (mobile), `desktop` (desktop). `--sizes tablet,mobile` les choisit un par un, tablette comprise. Le premier format porte les contrôles du document, des noms accessibles et du clavier.

Un site de specs n'est pas audité page par page : ses pages sont des documents de travail. `audit.mjs` y prend les maquettes, chaque état de chaque `parcours.html`, seul et à son format, et les nomme `<fonctionnalité>-<état>-<format>` (`demandes-e2-mobile`). La langue, le titre et le viewport sont ceux de la page du parcours, pas de l'écran : ils ne font pas de constat ; un `h1` absent de la maquette, si.

Lire `checks.md`. Pour chaque bloquant, vérifier sur la capture qu'il n'est pas un faux positif (texte masqué, élément hors écran) ; un faux positif se note dans `AUDIT.md` et ne devient pas un constat. Plusieurs alertes d'une même cause (une couleur de texte grise employée partout) font un seul constat.

Sans Chrome, le script s'arrête : le signaler, et auditer à partir de captures fournies par la personne (étape 2), en laissant l'accessibilité mesurable dans « Non vérifié ». Dans un conteneur, `CHROME_ARGS=--no-sandbox`.

## Étape 2 · Relire les captures avec la grille

Suivre `references/grille-audit.md` : §3 usage, §4 composition, §6 mobile, §7 états, §9 contenu, et §5 pour ce que les contrôles ne voient pas. Pour chaque page, regarder le premier écran à chaque format de la cible (desktop puis mobile pour un site), et noter honnêtement. Une application mobile ou desktop se juge aussi sur les conventions de sa plateforme (§6). Les mesures de `checks.md` servent de preuves ; les captures, d'illustration.

Quand la cohérence visuelle est en cause :

```bash
node <skill>/scripts/extract-identity.mjs https://exemple.fr/   # ou le dossier du code front
```

Les points forts comptent autant que les défauts : ce qui marche doit survivre à une refonte.

## Étape 3 · Tests à la main

`grille-audit.md` §8 : clavier sur le parcours principal, zoom à 200 %, erreurs de formulaire. Les faire quand un navigateur pilotable est disponible, sinon proposer à la personne de les faire (cinq minutes), ou les reporter dans « Non vérifié ». Ne jamais présenter comme vérifié ce qui ne l'a pas été.

## Étape 4 · Écrire le rapport

Partir de `templates/rapport.md` et écrire `<projet>/audit/rapport.md` :

- **synthèse** : trois à cinq phrases pour qui ne lira que cette partie, et le décompte par gravité ;
- **priorités** : cinq au plus, bloquants d'abord, puis majeurs à faible effort (`grille-audit.md` §2) ;
- **constats** `AUD-NN` : titre vu de l'utilisateur, gravité, famille, critère, pages et tailles, effort, preuve (capture citée par son chemin `captures/…`), recommandation (§1) ;
- **points forts**, **non vérifié**, **méthode**.

Reporter les constats et leur statut dans le tableau de `AUDIT.md`.

## Étape 5 · Publier, puis refaire l'audit

```bash
node <skill>/scripts/render.mjs <projet>/audit             # site/index.html et les captures citées
node <skill>/scripts/render.mjs <projet>/audit --inline    # un seul fichier, captures incluses
```

- **Artifact** (outil Artifact s'il existe) : publier `site/` (page et captures), ou la version `--inline` quand un seul fichier est possible. Donner un titre de deux à quatre mots et noter l'URL dans `AUDIT.md` ; les versions suivantes mettent à jour le même artifact.
- **Dépôt** : `rapport.md` se lit tel quel sur GitHub ou dans une PR, captures comprises.
- **Chat claude.ai** : Chrome n'y est pas installé par défaut. La personne peut l'ajouter (domaine `storage.googleapis.com` autorisé, puis `npx @puppeteer/browsers install chrome-headless-shell@stable --path /tmp/chrome`, `CHROME_PATH` vers l'exécutable, `CHROME_ARGS=--no-sandbox`) ; sinon, auditer à partir de captures jointes. Publier la version `--inline`.

Terminer par le lien, les trois priorités et la suite proposée.

**Après corrections**, relancer `audit.mjs` avec le même `--out` : `checks.md` indique ce qui est corrigé et ce qui est nouveau depuis le passage précédent, sur les pages auditées les deux fois. Mettre à jour les statuts des constats (corrigé, accepté, à corriger) sans renuméroter, compléter le rapport, republier.

## Recette de conformité

Quand l'application suit des specs, chaque écran livré se compare à sa maquette, avant la relecture d'une PR ou une mise en ligne. Les maquettes viennent du site des specs construit (`build.mjs` du skill `ui-specs`) ; l'application tourne en local ou en recette.

```bash
node <skill>/scripts/conform.mjs <projet>/ui/site --app http://localhost:3000 e1=/demandes e2=/demandes/1042 --out <projet>/audit/conformite
node <skill>/scripts/conform.mjs <projet>/ui/site --map <projet>/audit/conformite.json --out <projet>/audit/conformite
```

1. **Les correspondances** : pour chaque écran livré, son état par défaut (`e2`) et l'adresse de l'application qui le montre ; un autre état (`e2b`) seulement si une adresse y mène directement. Les garder dans `<projet>/audit/conformite.json` (`{ "app": …, "states": { "e1": "/demandes" } }`) pour les passages suivants. Les formats sont ceux de la cible (`sources/site.json` → `platform`).
2. **Les données** : une application qui montre les données du fil rouge des specs (`CONTEXTE.md`) se compare bien mieux. Sinon, les données diffèrent forcément : seuls la disposition et les libellés se jugent.
3. **Lire `conformite.md`, puis chaque planche** (`captures/<fonctionnalité>-<état>-<format>.png`) : maquette, application et différences en couleur. La part qui diffère et les libellés absents orientent la lecture : ils ne tranchent pas. Un libellé de la maquette absent de l'application est un oubli ou un renommage ; un libellé en plus, un ajout à faire valider.
4. **Chaque écart confirmé** se corrige dans le code, ou s'inscrit dans les specs : statut `gap` et sa note (`status.mjs <projet>/ui --set e2=gap --note "…"`, skill `ui-specs`), à trancher ensuite. Un écran conforme peut passer en `done` de la même façon. Le statut se commite dans la PR qui livre l'écran, ou dans le dépôt de specs (skill `ui-specs`, `developpements.md` §3).

Les écarts entrent dans le rapport comme les autres constats (`AUD-NN`, famille « Conformité aux specs »), la planche en preuve.

## Parcours à blanc

Avant de montrer un parcours à de vrais utilisateurs, un agent qui n'a pas lu les specs essaie les tâches principales : il trouve les libellés ambigus, les détours et les impasses. C'est un essai à blanc, pas un test utilisateur : celui qui essaie reste un modèle, qui lit tout, ne se lasse pas et ne connaît pas le métier. Ses constats sont des pistes, à vérifier avec des utilisateurs.

1. **La cible** : le parcours cliquable des specs (`<projet>/ui/site/<fonctionnalité>/parcours.html`, skill `ui-specs`), ou l'application en local ou en recette avec un compte de test. Jamais la production : les clics y agissent pour de vrai.
2. **Les tâches** : 3 à 5, tirées des parcours des specs ou de l'usage dominant, dites comme un utilisateur les dirait, sans les mots de l'interface (« Retrouvez la demande de Camille Roux et répondez-lui », pas « Cliquez sur la ligne #4821 »). Pour chacune, l'auditeur garde pour lui le critère de réussite et l'écran où elle se termine.
3. **Un agent par tâche**, sans les specs ni ce critère : il ne reçoit que la tâche, le point de départ, et la consigne de dire à chaque pas ce qu'il cherche, ce qu'il s'attend à trouver derrière l'élément qu'il choisit, puis s'il a réussi ou renonce. Sans sous-agent, l'essai se fait dans un nouveau fil. L'agent emploie le navigateur dont il dispose (Claude in Chrome, navigateur intégré) ou `walk.mjs`, qui rejoue ses actions depuis le départ et montre l'écran atteint : la capture, les éléments numérotés, et si la dernière action n'a rien changé.

   ```bash
   node <skill>/scripts/walk.mjs <projet>/ui/site/demandes/parcours.html --out <projet>/audit/parcours/t1-a
   node <skill>/scripts/walk.mjs <projet>/ui/site/demandes/parcours.html --out <projet>/audit/parcours/t1-a --click 10 --at 500,680
   ```

   Dans une application, il s'arrête avant toute action irréversible (envoi, paiement, suppression) : l'atteindre termine la tâche.
4. **Deux ou trois essais par tâche** : un modèle ne se trompe pas toujours au même endroit, et une hésitation qui revient compte plus qu'une seule.
5. **Lire les essais** : la suite des pas (`walk.json` : action, adresse, cadre des specs atteint, effet) face au chemin attendu. Relever les détours, retours, clics sans effet et abandons, et ce que l'agent s'attendait à trouver. Dans les maquettes, seuls les liens `data-goto` et les vrais champs réagissent : un clic sans effet sur un élément dessiné, ou une impasse sur un état pas encore maquetté (`WARNING: data-goto …` au build), dit un manque des maquettes, pas un défaut de l'interface.

Les constats entrent dans le rapport (`AUD-NN`, famille « Parcours »), avec la tâche, le pas où l'essai s'égare et sa capture, et la mention « à vérifier avec des utilisateurs ». À eux seuls, ils ne justifient pas de refaire un écran.

## Tests avec des utilisateurs

Le skill prépare la séance et en dépouille les notes ; une personne de l'équipe la mène, avec de vrais utilisateurs. Méthode : `references/tests-utilisateurs.md`.

1. **Préparer**, dans `<projet>/audit/tests/<séance>/` (par exemple `2027-03-12-demandes`) : `protocole.md` d'après `templates/protocole-test.md` (objectifs tirés du brief, participants sous pseudonyme, 3 à 5 tâches avec leur critère de réussite), puis des copies de `templates/observations.csv` et `templates/sus.csv`. Un parcours à blanc avant la séance écarte ce qui gênerait tout le monde.
2. **La séance** se joue sur le parcours cliquable des specs, ou sur une application de recette avec des comptes de test, jamais en production. L'observateur note dans `observations.csv` et `sus.csv`. Rien qui identifie un participant n'entre dans le dépôt : ni nom, ni e-mail, ni enregistrement.
3. **Dépouiller** : `node <skill>/scripts/results.mjs <projet>/audit/tests/<séance>` écrit `resultats.md`, avec la réussite par tâche (« 3/5 »), les temps et la facilité médians, les écrans où l'on bloque et le score SUS.
4. **Synthétiser** dans `synthese.md` (`templates/synthese-test.md`) : réponses aux objectifs, constats `UT-NN` (gravité de la grille, tâches, écrans, participants, citation, recommandation), points forts, limites. Cinq participants donnent des tendances : « 3/5 », jamais un pourcentage.
5. **Revenir aux specs**, avec l'accord de la personne. Une décision à prendre devient un point ouvert de l'écran, une correction décidée une évolution des specs (skill `ui-specs`) ; l'une et l'autre citent `UT-NN`.

## Suite

- **Refonte d'écrans** : un constat qui demande de repenser un écran se spécifie avec le skill `ui-specs` (maquettes, états), en partant de la capture.
- **Identité à revoir** (contrastes systémiques, palette incohérente) : skill `ui-directions`, reprise de l'identité puis corrections dans `tokens.css`.
- **Specs auditées** : les corrections vont dans les sources des maquettes ; reconstruire, puis relancer l'audit.
- **CI** : `audit.mjs <site> --no-screenshots --strict` échoue s'il reste un bloquant.

## Ce que ce skill ne fait pas

- Il ne certifie pas la conformité (RGAA, WCAG) : il faut pour cela un test au lecteur d'écran et l'examen de tous les critères. Il le précise quand la demande s'en approche.
- Il ne mesure ni la performance ni le référencement : Lighthouse et les outils du navigateur le font mieux.
- Il ne mène pas un test avec des utilisateurs, et le parcours à blanc n'en tient pas lieu : il le prépare et en dépouille les notes, mais la séance se fait avec de vraies personnes, sur le parcours cliquable des specs ou une recette.
- Il ne corrige pas le code de lui-même : il recommande, et la correction se fait dans le code ou dans les specs, à la demande de la personne.
