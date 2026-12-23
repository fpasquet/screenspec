---
name: ui-specs
description: >-
  Crée et fait évoluer des spécifications UI maquettées en HTML + Tailwind CSS pour un site
  responsive, une application mobile (iOS, Android) ou desktop : écrans annotés, parcours, règles
  fonctionnelles, points ouverts et journal des itérations, publiés comme un petit site (artifact ou
  site statique), pour valider le fonctionnement et le rendu avant de développer. Part d'une identité
  choisie avec le skill ui-directions, d'une charte fournie ou d'un site existant. Utiliser dès que la
  personne parle de maquettes, wireframes, specs UI, spécifications fonctionnelles avec écrans, écrans
  ou parcours à maquetter, ou nouvelle fonctionnalité à spécifier sur un produit existant, même sans
  prononcer le mot « specs ». Aussi pendant les développements : statut des écrans, écarts avec
  l'implémentation, PR de specs relue par la vue de ses seuls changements, site statique avec preview
  par PR, lot de tickets tiré d'une spec nouvelle ou modifiée, captures comprises.
license: MIT
metadata:
  author: fpasquet
  version: "4.11.0"
---

# Specs UI maquettées en Tailwind

Ce skill produit un petit site de specs (une page par écran, publié comme un seul artifact multi-pages ou sur un site statique) qui sert de référence entre le métier et les développeurs : chaque écran y est maquetté en Tailwind (desktop et mobile pour un site responsive, téléphone pour une application mobile, fenêtre pour une application desktop), situé dans son parcours et annoté avec ses règles. On itère jusqu'à valider le fonctionnement et le rendu, puis les développements reprennent les mêmes tokens et les mêmes classes.

Documents, libellés, annotations et échanges sont en français. Le code (scripts, attributs, variables, identifiants techniques) est en anglais ; ses commentaires peuvent être en français.

`<skill>` désigne le dossier de ce skill : les scripts se lancent avec `node <skill>/scripts/…` depuis la racine du dépôt qui contient les specs. `<projet>` désigne le dossier des livrables du projet (`specs` dans l'application, voir `references/emplacement.md`) ; les specs sont dans `<projet>/ui/`.

**Dans le chat claude.ai** (pas d'outil Artifact multi-fichiers, bac à sable `/mnt/user-data/`) : lire d'abord `references/claude-ai.md`. Il remplace la reprise d'un projet, la publication et les contrôles en navigateur décrits ici ; tout le reste s'applique.

## Économiser le contexte (à lire en premier)

Un projet de specs grossit vite : une fonctionnalité d'une dizaine d'écrans en une seule page dépasse 300 Ko. C'est pourquoi les specs sont découpées en **pages par écran**, et pourquoi il ne faut jamais relire ce qui n'est pas utile. Règles :

1. **`<projet>/ui/CONTEXTE.md` est la mémoire du projet.** En reprise, le lire en premier et s'en contenter autant que possible. Il contient les décisions, l'identité, la disposition, les personas, les **faits du fil rouge en chaînes exactes** (identifiants, libellés, heures : à y ajouter dès qu'un écran en crée), l'inventaire avec les ancres, l'état des fonctionnalités et leurs URL, les conventions propres au projet, les points ouverts et la prochaine étape. Le créer depuis `templates/contexte.md` s'il n'existe pas encore (le skill `ui-directions` le crée d'habitude), et le **mettre à jour à la fin de chaque étape**. Il doit rester sous 200 lignes.
2. **Ne jamais lire les pages construites (`<projet>/ui/site/`).** Les specs vivent dans `<projet>/ui/sources/` : un fichier par état d'écran. Ne lire et modifier que les fichiers utiles (`sources/<feature>/070-e15d.mdx`, sa maquette `e15d/mobile.html`, `sources/shared/shells.html`), puis reconstruire (étape 3).
3. **Relire ses captures en commençant par le moins cher.** Lire d'abord les alertes de `capture.mjs`, puis la planche réduite (`--sheet`, environ 1 000 tokens pour plusieurs écrans), et n'ouvrir un cadre isolé qu'en cas de doute. Les captures de section (`--sections`) coûtent cher : à réserver aux mises en page de document.
4. **Limiter au travail en cours** : `--ids` pour ne capturer que les écrans modifiés, références du skill lues selon la table ci-dessous.
5. **Déléguer sobrement, au bon modèle** (voir « Répartir le travail entre modèles »). Un sous-agent reçoit le chemin de `CONTEXTE.md` et sa tâche, pas un résumé de tout le projet. Deux sous-agents en parallèle ne travaillent jamais sur les mêmes fichiers, et l'inventaire révisé (ID, titres, ancres) est écrit dans `CONTEXTE.md` avant de les lancer.
6. **Publier seulement ce qui a changé.** Tout le projet est un seul artifact multi-pages : `prepare-publish.mjs` liste les pages modifiées depuis la dernière publication, et seules celles-là sont envoyées. Regrouper les retouches avant de publier. Sur un site statique, la CI déploie : rien à envoyer.
7. **Relire une évolution par ses changements** : `build.mjs <projet>/ui --changes` écrit `site/_changes/summary.md`, la liste des états ajoutés, modifiés ou retirés depuis la branche de base. Le lire plutôt que les sources, pour une revue ou un compte rendu.
8. **Tenir les budgets** : `build.mjs` signale (`BUDGET`) un état, un écran ou une fonctionnalité trop longs pour se relire, se valider et se tester d'un coup, et dit comment les découper (`redaction-specs.md` §6). Proposer le découpage à la personne.
9. **Faire valider écran par écran** : quand la personne valide un écran, l'inscrire à son nom avec `validate.mjs` (`redaction-specs.md` §7). Un écran modifié ensuite redevient « À revalider » ; `validate.mjs <projet>/ui` dit ce qui reste à valider.

### Répartir le travail entre modèles

Le modèle principal conçoit et décide (cadrage, inventaire, **fiches d'écran**, relecture des planches, `CONTEXTE.md`, publication). Quand l'agent permet de choisir le modèle d'un sous-agent, la rédaction des écrans à partir des fiches va à un modèle intermédiaire, et l'exécution mécanique (scripts, extraction, corrections signalées) à un modèle rapide : rôles, fiche d'écran et règles dans `delegation.md`.

| Tâche | À lire |
|---|---|
| Déléguer à des sous-agents | `delegation.md` |
| Reprise, itération, retouche | `CONTEXTE.md`, puis les fichiers sources concernés ; `redaction-specs.md` §7 si besoin |
| Nouvelle fonctionnalité à spécifier | `CONTEXTE.md`, `tokens.md` §2, `tailwind.md` §3 à §6, `qualite-ui.md` §9, un écran existant comme modèle, `shells.html` |
| Application mobile ou desktop : formats, iOS et Android, coquilles, sujets propres | `plateformes.md` |
| Fonctionnalité à intégrer dans un site existant | `site-existant.md` |
| Inventaire, évolution transverse | `redaction-specs.md` §1 à §4 |
| Réorganiser les fonctionnalités, reprendre un projet découpé en lots | `regroupement.md` |
| Retours de relecture (commentaires de l'artifact ou de la PR, texte collé) | `retours.md` |
| Chat claude.ai | `claude-ai.md` |
| Nouveau projet, emplacement des specs | `emplacement.md` |
| Publication hors artifact, site statique, preview de PR, CI | `publication.md` |
| Passage aux développements, statuts, écarts, PR de specs et PR de code | `developpements.md` |
| Lot de tickets d'une spec nouvelle ou modifiée, que le skill `tickets` envoie | `tickets.md` |
| Référence design publiée dans claude.ai (type d'artifact « Design System »), sur demande | `claude-design-system.md` |

## Fichiers produits

Les skills de specfirst rangent les livrables d'un projet dans un seul dossier, `<projet>/` : `specs/` dans l'application, ou le dossier du projet dans un dépôt de specs (`references/emplacement.md`) :

```
<projet>/
├── ui/              ce skill : specs maquettées (et propositions du skill ui-directions)
├── prototype/       skill ui-prototype (facultatif)
└── …                livrables d'autres outils qui lisent les specs : cahier des charges (requirements/)…
```

```
<projet>/ui/
├── CONTEXTE.md                 mémoire du projet (à jour à chaque étape)
├── tokens.css                  identité : bloc @theme Tailwind, injecté dans chaque document
├── propositions.html           propositions d'interface et décision (skill ui-directions ; jamais supprimé, copié dans le site)
├── captures/                   captures du site existant (skill ui-directions, étape 1B)
├── assets/                     (facultatif) images du produit : logos, illustrations, photos de démonstration
├── sources/
│   ├── site.json               titre, introduction, adresses de lecture (artifact, url du site), cible (platform), liste ordonnée des fonctionnalités (features), dossier des images
│   ├── shared/shells.html      coquilles <template id="tpl-shell-…"> communes à toutes les fonctionnalités
│   └── <feature>/              feature.json, 000-header.mdx, NNN-<id>.mdx (un état d'écran par fichier) et ses maquettes
│                               <id>/desktop.html, tablet.html, mobile.html selon la cible, règles, points ouverts et journal
│                               en .mdx, templates.html
└── site/                       construit par build.mjs, ne pas modifier à la main :
                                index.html (accueil), <feature>/index.html (en-tête, règles, écrans, points ouverts,
                                journal), <feature>/eN.html (une page par écran, tous ses états), identite.html (tokens
                                et composants de base, générée depuis tokens.css), propositions.html,
                                design-system/ (référence design : README.md, tokens.json au format DTCG, une fiche
                                par composant, que tout agent lit sans connaître ces specs),
                                assets/ (les images citées par les pages) ; vues de revue, avec --changes et --status :
                                _changes/ (changements depuis la branche de base) et _status/ (à développer, écarts)
```

**Images du produit** : un logo, une illustration ou un insigne que l'interface affiche figure dans la maquette, référencé par `assets/<chemin>` (`tailwind.md` §7).

Les captures de vérification vont dans un dossier temporaire (le scratchpad de la session s'il existe), jamais dans le projet.

**Dans le dépôt**, versionner les sources et `site/.published.json` (s'il y a un artifact), qui indique ce qui est publié, mais **pas le site construit** : le build est déterministe et prend quelques secondes, et l'équipe lit les specs dans l'artifact ou sur le site statique. Le `.gitignore` est dans `emplacement.md` §2. Sur un clone neuf, lancer `build.mjs` avant `prepare-publish.mjs`. Les captures et les dossiers de publication restent hors du dépôt.

## Ressources du skill

Les références sont dans la table ci-dessus. Scripts et gabarits :

| Fichier | Rôle |
|---|---|
| `templates/specs.html` | Squelette d'un document de specs : habillage, script, deux écrans d'exemple |
| `templates/tokens.css`, `templates/contexte.md` | Fichier d'identité, mémoire du projet |
| `scripts/build.mjs` | Construit le site depuis les sources : pages, liens entre pages, page d'identité (`identite.html`, depuis `tokens.css`), tokens, coquilles, habillage, typographie, daisyUI s'il est déclaré ; liste les pages modifiées. Vues de revue : `--changes [<ref>]` (changements depuis la branche de base, avec leur version d'avant) et `--status [<statuts>]` (à développer, écarts) |
| `scripts/site.mjs`, `scripts/views.mjs`, `scripts/budgets.mjs`, `scripts/validation.mjs`, `scripts/frame-diff.mjs`, `scripts/design-reference.mjs`, `scripts/claude-design-system.mjs`, `scripts/typography.mjs`, `scripts/daisyui.mjs` | Modules de `build.mjs` : compilation du site, vues de revue, budgets des specs, validation par écran, zones changées d'une maquette, référence design et sa version pour claude.ai, typographie française, daisyUI |
| `scripts/split.mjs` | Crée une fonctionnalité (`--new <feature> --root <projet>/ui`) : la première découpe le template, les suivantes partent d'un squelette vide ; `--platform` inscrit la cible |
| `scripts/capture.mjs` | Contrôles d'un fichier ou de tout le site ; images : `--sheet`, `--frames`, `--thumbnails`, `--sections`, `--themes`, `--ids` |
| `scripts/check-contrast.mjs` | Contrôle WCAG AA des tokens, thème par thème |
| `scripts/prepare-publish.mjs` | Prépare la publication du site (page principale + pages modifiées) ou d'un document isolé ; `--check` indique si l'artifact est en retard sur le site local |
| `scripts/stage.mjs` | Assemble les livrables construits d'un projet en un site statique à déployer, avec le résumé `changes.md` pour la PR |
| `scripts/validate.mjs` | Validation par écran : liste ce qui est validé, à valider ou à revalider ; inscrit la validation d'un écran (`<feature>/<écran> --by "<nom>"`) avec l'empreinte de son texte et de ses maquettes ; `--check` échoue s'il reste un écran à valider, pour la CI |
| `scripts/tickets.mjs` | Lot de tickets tiré des specs, pour tout outil de suivi : corps en Markdown, captures, index `tickets.json` ; un parent par fonctionnalité et un ticket par écran, avec leurs dépendances ; `--changes [<ref>]` (seulement ce qui change), `--by feature`, `--record` (inscrit le ticket créé, sans le skill `tickets`) |
| `scripts/ticket-lot.mjs` | Lecture et inscription d'un lot de tickets, partagées avec le skill `tickets` |
| `scripts/pr-scope.mjs` | Specs dans l'application : indique si une branche touche les specs, le code ou les deux (`--strict` refuse le mélange, pour la CI) |
| `scripts/to-mdx.mjs` | Convertit en MDX les sources HTML d'un projet d'avant la 4.0.0 (`<projet>/ui [<fonctionnalité>,…] [--dry-run]`), sans rien écrire si le site reconstruit diffère |
| `scripts/regroup.mjs` | Réorganise les fonctionnalités (écrans déplacés, fonctionnalités créées ou fusionnées) sans changer aucun identifiant ; reprend aussi un projet découpé en lots |
| `scripts/bundle.mjs` | Version autonome en un seul fichier HTML, sans réseau |
| `scripts/pack.mjs` | Archive le dossier du projet en `.zip` et la restaure (`--extract`), pour reprendre un projet d'une conversation à l'autre |

Les templates contiennent un produit fictif (« Orbe », demandes clients) qui ne sert qu'à montrer le format : en remplacer tout le contenu. Certains fichiers sont partagés avec d'autres skills de specfirst et portent en tête « Copie de shared/… » : ne pas les modifier ici.

**Où poser les questions.** Une question ne doit jamais exister seulement dans la conversation. Les choix fermés passent par l'outil de questions interactives s'il existe (AskUserQuestion), avec une option recommandée. Tout ce qui attend une réponse est aussi reporté dans le document publié (« À valider » des propositions, « Points ouverts » des specs) et dans `CONTEXTE.md`. Le message indique ce qui est attendu.

## Étape 0 · Cadrer

1. **Où ?** Le projet vit dans `<projet>/` : `specs/` dans l'application, ou un dossier d'un dépôt de specs. Pour un nouveau projet, demander l'emplacement (dans l'application, dépôt de specs dédié ou partagé) et la publication (artifact, site statique, les deux) s'ils ne sont pas connus ; questions et options recommandées dans `emplacement.md` §1 et `publication.md` §1. Noter les réponses dans `CONTEXTE.md`. Un emplacement existant se garde ; ne proposer de le changer que si la personne le demande ou si le travail en souffre.
2. **Reprise ?** Si `<projet>/ui/` a des sources (`sources/site.json`), lire `CONTEXTE.md` et reprendre à l'étape utile.
3. **Identité** : `<projet>/ui/tokens.css` existe-t-il ? **Non, et elle est à définir ou à reprendre d'un site existant** → skill `ui-directions` d'abord (propositions, ou identité du site), puis revenir ici. **Fournie** (charte, design system, tokens) → écrire directement `tokens.css` depuis `templates/tokens.css`, puis passer à l'étape 2. Un produit sous daisyUI se déclare dans `sources/site.json` (`"daisyui": "<version>"`) : les maquettes emploient ses classes (`tailwind.md` §9).
4. **Cible** : site ou application web responsive (par défaut), application mobile (iOS, Android) ou application desktop (macOS, Windows, Linux) ? Elle fixe les formats de maquette, les coquilles et les sujets à couvrir (`plateformes.md`). La noter dans `CONTEXTE.md` ; `split.mjs --platform` l'inscrit dans `sources/site.json` à la première fonctionnalité.
5. **Besoin fonctionnel** : objectif, utilisateurs, règles, documents fournis. Un brief qui s'appuie sur une bibliothèque ou une documentation se lit avant de concevoir, puis se traduit en vocabulaire fonctionnel (`redaction-specs.md` §1). La bibliothèque n'apparaît jamais dans les specs.

S'il manque des informations, les demander **toutes dans un seul message**. Si le brief suffit, ne rien demander : écrire les hypothèses et produire. Sans nom de produit, en choisir un provisoire et le signaler.

## Étape 1 · Identité et disposition

L'identité et la disposition viennent du skill `ui-directions` (étapes 1A et 1B), d'une charte fournie, ou d'un produit existant :

- **Thème** : `<projet>/ui/tokens.css`, injecté dans chaque page par `build.mjs`. Une couleur, une police ou un rayon ne change que là. Un mode sombre ou un autre thème s'y déclare en bloc `.dark` ou `[data-theme="<nom>"]`, qui redéfinit des tokens sous les mêmes noms (`tokens.md` §3).
- **Disposition** : la décision de `propositions.html` (et `CONTEXTE.md` → « Disposition ») devient les coquilles `tpl-shell-desktop` et `tpl-shell-mobile` de `sources/shared/shells.html`, à la première fonctionnalité (étape 3) : partir des coquilles du template, puis les adapter à la disposition retenue. Une application mobile ou desktop n'a que les coquilles de ses formats, avec la barre d'état ou la barre de titre du système (`plateformes.md` §4).
- **Site existant** : la reproduction d'une page en **E0 · Existant**, à côté de sa capture, fournit les coquilles du vrai site (`site-existant.md` §1). Si l'emplacement de la fonctionnalité est incertain, proposer deux ou trois options d'intégration (`site-existant.md` §2).

## Étape 2 · Inventaire des écrans

Suivre `references/redaction-specs.md` §1. Avant toute maquette, présenter le tableau des écrans (ID, objectif, états), les parcours, les règles comprises, les hypothèses et deux ou trois questions au plus. L'écrire aussi dans le document publié et dans `CONTEXTE.md`, avec l'ancre de chaque écran. Attendre la validation. Les specs se découpent **par fonctionnalités** : un dossier `sources/<feature>/` et une page d'index par fonctionnalité ou espace du produit (« Conversation », « Atelier de prompts »), sans numéro ni ordre de livraison, avec une numérotation globale des écrans. Proposer le découpage au cadrage, le faire valider et le noter dans `CONTEXTE.md`. Commencer par la fonctionnalité qui fixe la coquille. Chaque écran est maquetté dans les formats de la cible (desktop et mobile pour un site responsive), sauf portée réduite acceptée par la personne ; les sujets propres à une application mobile ou desktop (permissions, hors ligne, menus, raccourcis…) sont dans `plateformes.md` §5.

**Réorganiser les fonctionnalités** en cours de route (écrans à déplacer, fonctionnalité à scinder ou à fusionner), ou reprendre un projet d'avant la 3.0.0 découpé en lots (converti en MDX d'abord) : après un commit du projet, `regroup.mjs`, en suivant `regroupement.md`. Les identifiants (écrans, états, ancres, règles) ne changent pas.

## Étape 3 · Écrire les specs (sources par écran)

**Créer une fonctionnalité** :

```bash
node <skill>/scripts/split.mjs --new <feature> --root <projet>/ui [--platform web|mobile|desktop]   # → sources/<feature>/, inscrite dans sources/site.json
```

La première fonctionnalité découpe le template du skill : ses coquilles d'exemple vont dans `sources/shared/shells.html`, à adapter à la disposition retenue (étape 1), et ses écrans d'exemple deviennent des sources MDX. `--platform` inscrit la cible dans `site.json` et ne garde que ses formats. Dans un projet qui a déjà ses coquilles, une fonctionnalité démarre d'un squelette vide (en-tête, règles, points ouverts, journal à remplir) : partir des écrans modèles cités dans `CONTEXTE.md`.
Puis, dans `sources/<feature>/` :

- renseigner `feature.json` : `label` (« Projets et dépôts »), `title`, `fonts`, `screens` (titre court de chaque écran : `{ "e4": "Assistant de création" }`) ;
- renseigner l'en-tête (`000-header.mdx`) : surtitre, titre, pastilles, contexte, parcours ; puis les règles (`010-regles.mdx`) ;
- écrire **un fichier par état d'écran** (`020-e4a.mdx`, `030-e4b.mdx`…) en remplaçant les écrans d'exemple, avec ses maquettes dans les formats de la cible (`e4a/desktop.html` et `e4a/mobile.html` pour un site responsive). Les états `eN…` d'un même écran forment une page ; les autres sections (règles, points ouverts, journal) vont sur l'index de la fonctionnalité.

Les sources s'écrivent en MDX : le texte dans le `.mdx`, chaque maquette dans son fichier HTML (élément racine `data-frame="e4a-desktop"`), cité par `<Frame src="e4a/desktop.html" />`. Le format est décrit dans l'en-tête de `scripts/mdx.mjs` ; `build.mjs` refuse tout écart, avec le fichier et la ligne. Les maquettes d'un nouvel état partent de celles d'un état existant. Trois formats, cités dans cet ordre : desktop, tablette (`<id>/tablet.html`) et mobile ; `build.mjs` refuse un format que la cible n'a pas. Un état peut avoir plusieurs cadres du même format (variante propre à une intégration, à iOS ou Android, taille minimale d'une fenêtre) : `<id>/<variante>-desktop.html`, cité avec sa légende (`label="Jira"`). Seule une section libre (écarts…) s'écrit en HTML : `NNN-<id>.html`, la section entière.

**Projet d'avant la 4.0.0**, aux sources HTML : `build.mjs` refuse ces sources et renvoie à `to-mdx.mjs <projet>/ui`, qui les convertit sans changer aucune page. Il n'écrit rien si le site reconstruit diffère, et dit quelles sections restent en HTML ; réécrire à la main celles que `build.mjs` refuse encore. Faire la conversion dans une PR à part : sa vue des changements, qui lit encore l'ancienne version en HTML, ne montre aucun état modifié.

Une page peut n'avoir aucun écran : une revue des points ouverts ou une liste de décisions à prendre, composée uniquement de sections (tableaux à commenter), avec `"summary"` dans `feature.json` pour sa carte sur l'accueil.

Les coquilles se modifient une seule fois dans `shells.html`, pour toutes les fonctionnalités ; les composants communs à plusieurs fonctionnalités (en-tête de projet…) vont dans `sources/shared/components.html`. Les fonds de calque et contenus réutilisés vont dans `templates.html`. Les liens s'écrivent simplement (`#e13b`, `sessions.html#e13b`, `propositions.html#retenu`) : le build les réécrit vers la bonne page.

**Construire** après chaque série de modifications :

```bash
node <skill>/scripts/build.mjs <projet>/ui
```

`build.mjs` produit `<projet>/ui/site/` : il injecte `tokens.css`, les coquilles utiles à chaque page, l'habillage et le script du template à jour, ajoute la navigation entre écrans, réécrit les liens et applique la typographie française. Il génère aussi `identite.html` depuis `tokens.css` (tokens, thèmes, contrastes des paires texte / fond) : les liens `#identite` des sources y mènent, et une ancienne annexe d'identité est ignorée et signalée. La même identité, avec les composants partagés de `sources/shared/`, donne la **référence design** `site/design-system/` : `README.md` (règles d'usage, tokens, thèmes, contrastes, composants), `tokens.json` au format DTCG 2025.10, un fichier DTCG par thème avec `tokens.resolver.json` pour les assembler, une fiche Markdown par composant et l'index `design-system.json`. Une paire sous le seuil WCAG, dans un thème, est signalée. Un agent ou un outil qui code un écran hors de ces specs part de ce `README.md` ; un token que DTCG ne sait pas dire (`calc()`, unité `em`…) en est écarté et listé. Sur demande, `--claude-design-system <dossier>` en fait aussi un système du type d'artifact « Design System » de claude.ai, à publier comme le dit `claude-design-system.md`. Un projet d'avant la 3.0.0 (`site.json` → `lots`, `lot.json`) se construit toujours une fois converti en MDX, avec une note qui dit quoi renommer. Les pages construites n'ont jamais besoin de mise à niveau. Il signale les liens non résolus et les budgets dépassés (`redaction-specs.md` §6), et liste les pages modifiées.

**Vues de revue**, ajoutées au site complet dans un sous-dossier (jamais publiées dans l'artifact, supprimées par un build sans option) :

```bash
node <skill>/scripts/build.mjs <projet>/ui --changes [<ref>]    # site/_changes/ : changements depuis la branche de base (défaut : origin/HEAD)
node <skill>/scripts/build.mjs <projet>/ui --status [gap,change] # site/_status/ : états à développer et écarts (défaut : gap,change,doing,todo)
```

- `--changes` compare au point de départ de la branche, comme une PR, en incluant les modifications qui ne sont pas encore dans un commit : états ajoutés, modifiés, déplacés ou retirés, avec leur version d'avant (détail dans `publication.md` §2). `site/_changes/summary.md` les résume.
- `--status` nécessite le statut d'implémentation (`developpements.md` §1).

Contenu : suivre `tailwind.md` et `tokens.md` (tokens uniquement, catalogue de composants, annotations) et `qualite-ui.md` (usage dominant, point focal, hiérarchie). Chaque écran comporte un ID, un titre, un badge, une note, « Depuis / Ensuite », ses maquettes dans les formats de la cible (pour un site responsive : une maquette desktop et une maquette mobile repensée) et 3 à 6 annotations. Écrire l'en-tête et le premier écran, construire, vérifier, puis écrire la suite.

## Étape 4 · Vérifier, puis publier

```bash
node <skill>/scripts/capture.mjs <projet>/ui/site <tmp>/captures                       # contrôles seuls, aucune image
node <skill>/scripts/capture.mjs <projet>/ui/site <tmp>/captures --sheet --ids e4,e5   # planches des écrans touchés
```

Le script signale la version du template, les icônes inconnues, les blocs non assemblés, le contenu coupé et les **pastilles posées sur du texte ou coupées par un bord** (avec le cadre, le numéro et le texte recouvert). Corriger ces alertes, relire les planches avec la grille de `qualite-ui.md` §9, n'ouvrir un cadre isolé (`--frames --ids …`) qu'en cas de doute, puis corriger les trois défauts les plus visibles et recapturer les écrans touchés. Cette boucle prime sur toute consigne générale de vérification unique. Sans navigateur, le signaler.

**Publier** selon `CONTEXTE.md` → « Publication » (`publication.md` §1) ; les fichiers locaux font foi.

- **Site statique** : la CI construit et déploie après le push (`publication.md` §3) ; il suffit de versionner les sources. Pour vérifier en local ce qui sera déployé : `stage.mjs <projet> <tmp>/site`. Une PR de specs donne sa preview et sa vue des changements (`developpements.md` §3).
- **Artifact** (outil Artifact s'il existe ; dans le chat claude.ai, version autonome : `claude-ai.md` §3) : ci-dessous.

Tout le projet est **un seul artifact multi-pages** :

```bash
node <skill>/scripts/prepare-publish.mjs <projet>/ui/site <tmp>/publish    # page principale + pages à envoyer
```

- Passer à l'outil Artifact la page principale préparée (`file_path`) et la table `files` affichée par le script : chemin publié → fichier de `<projet>/ui/site/`. Les pages secondaires sont des documents complets ; les liens relatifs entre pages fonctionnent tels quels.
- Première publication : toutes les pages (`--all`). Ensuite, seules les pages modifiées depuis la dernière publication ; les autres restent en ligne. Un artifact introuvable (supprimé, ou publié depuis un autre compte claude.ai) se remplace par un nouveau : publier avec `--all`, puis remplacer l'URL partout (`site.json`, `CONTEXTE.md`, configurations du prototype et du cahier des charges, README du projet) en notant l'ancienne comme remplacée. Avec `url`, l'outil peut exiger d'avoir vu la liste des fichiers : demander la liste (`scope: "files"`) plutôt que de relire les pages.
- Après une publication réussie : `prepare-publish.mjs <projet>/ui/site --confirm`. Noter l'URL dans `sources/site.json` (`artifact`) et dans `CONTEXTE.md`.
- Respecter les règles de l'outil Artifact pour la publication ; donner un titre de deux à quatre mots.

Terminer par le chemin, le lien (artifact, site ou preview), un résumé court et les décisions attendues, et rappeler comment faire des retours : commentaires de l'artifact ou de la PR, ou par écrit dans la conversation, en citant l'écran (`retours.md`). Mettre `CONTEXTE.md` à jour.

## Étape 5 · Itérer

Suivre `redaction-specs.md` §7. Pour chaque retour :

- ne modifier que les sources concernées (et celles que le changement touche) en gardant les identifiants stables, puis reconstruire ;
- incrémenter l'itération, ajouter une entrée au journal, mettre à jour les points ouverts ;
- vérifier, republier, mettre à jour `CONTEXTE.md`.

Selon le type de changement :

- **identité** : modifier `tokens.css`, puis reconstruire ;
- **coquille** : modifier `shells.html`, puis reconstruire (c'est une maintenance, pas une itération) ;
- **disposition d'un écran qui fait débat** : maquetter des variantes `E5-A` / `E5-B` côte à côte ;
- **évolution transverse** : analyse d'impact, décisions, inventaire révisé dans `CONTEXTE.md` et les propositions, puis production en commençant par la fonctionnalité qui la porte ;
- **question ouverte qui demande une analyse avant toute maquette** (coûts, faisabilité, plusieurs pistes) : la poser en point ouvert avec les pistes et une recommandation, et la trancher avant de maquetter.

**Retours de relecture** (commentaires de l'artifact ou de la PR, texte collé) : suivre `retours.md` : ne lire que les retours et les sources qu'ils désignent, une itération par série de retours, et répondre par un tableau `Retour | Suite donnée | Écran`.

## Étape 6 · Passer aux développements

Suivre `developpements.md` §6 : vérifier qu'aucun point ouvert ne bloque et que chaque écran est validé (`validate.mjs --check`), activer le statut d'implémentation (`developpements.md` §1), proposer l'inventaire des composants récurrents, et rappeler que `tokens.css` se copie tel quel dans l'application, après `@import "tailwindcss";` (`tokens.mjs` du skill `design-system` pose cette copie et la tient à jour, avec sa provenance). Sur demande, préparer les tickets avec `tickets.mjs` et les envoyer dans l'outil de l'équipe, quel qu'il soit (`tickets.md`).

Pour faire tester les parcours ou les montrer avant de développer, le skill `ui-prototype` transforme ces specs en prototype cliquable (mêmes écrans, données simulées, scénarios de test). Le skill `requirements-doc` en tire le cahier des charges de l'équipe.

## Étape 7 · Maintenir pendant les développements

Une fois les développements lancés, les specs restent **la référence** : elles décrivent ce que l'application fait, écran par écran, et suivent l'implémentation. Lire `developpements.md` :

- **statut par écran et par état** (`todo`, `doing`, `done`, `change`, `gap`) dans le `feature.json` de chaque fonctionnalité ; `build.mjs --status` montre ce qui reste à développer et les écarts (§1) ;
- **un écart** se tranche, puis se reporte dans les specs, jamais dans la PR de code ; le prototype, le cahier des charges s'il y en a un, la publication et, côté code, l'export et les tokens sont ensuite mis à jour (§2) ;
- **specs dans l'application** : une PR de specs, puis une PR de code empilée dessus, contrôlées par `pr-scope.mjs` (§3) ;
- **numérotation stable** : une règle garde son numéro (`data-rf`), un écran ou un état retiré garde son identifiant réservé (§2) ;
- **specs modifiées après la création des tickets** : `tickets.mjs --changes` ne décrit que ce qui change, et rappelle le ticket existant pour le compléter (`tickets.md` §5).

## Ce que ce skill ne fait pas

- Il ne code pas l'application : les maquettes sont statiques, et les specs restent la référence.
- Il n'envoie pas les tickets et ne les suit pas (prise, livraison) : il en prépare le lot, que le skill `tickets` envoie dans l'outil de l'équipe.
- Il ne copie pas l'identité d'un produit tiers : un site extérieur sert d'inspiration de structure, jamais de modèle visuel.
