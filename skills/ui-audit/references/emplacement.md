# Où vivent les specs

<!-- Copie de shared/references/emplacement.md : ne pas modifier ici, modifier la source puis lancer npm run sync. -->

Consignes communes aux skills de screenspec (`ui-directions`, `ui-specs`, `ui-prototype`) sur l'endroit où vivent les livrables. `design-system`, qui travaille dans le code de l'application, et `requirements-doc`, du dépôt `fpasquet/skills`, lisent le même format. Deux emplacements sont possibles, au choix de la personne, et les skills fonctionnent de la même façon dans l'un comme dans l'autre :

- **dans l'application** : un dossier `specs/` à la racine de son dépôt (monorepo). Les specs se relisent dans leur propre PR, avec une preview et la vue des seuls changements, et le code suit dans une PR à part (`developpements.md` §3 du skill `ui-specs`) ;
- **dans un dépôt de specs**, séparé du code : dédié à un projet, ou partagé entre plusieurs. L'application reçoit une copie des tokens et, s'il y a un cahier des charges, son export (§3).

Dans les deux cas, les livrables se lisent dans un **artifact** claude.ai, sur un **site statique** déployé par la CI, ou les deux : `publication.md`.

## 1. Choisir

| | Dans l'application (`specs/`) | Dépôt de specs |
|---|---|---|
| Revue | PR de specs dans le dépôt de l'application, preview et vue des changements ; PR de code empilée dessus | PR dans le dépôt de specs ; l'application reçoit ensuite l'export |
| Agents de code | lisent `specs/` directement, sans clone voisin | clone voisin, ou export (`docs/requirements/`) |
| Droits de lecture | ceux du code : quiconque lit le code lit aussi les specs et le cahier des charges | gérés à part : pour un client ou une autre équipe sans accès au code |
| Projet | une application | pas encore de code, ou plusieurs projets dans un dépôt partagé |

Recommandation : **dans l'application** pour un produit dont le code existe et dont l'équipe de développement relit les specs ; **un dépôt de specs** tant qu'il n'y a pas de code, quand le client relit le dépôt, ou pour regrouper plusieurs projets. Ne pas trancher à la place de la personne : poser la question avec une option recommandée, de préférence l'emplacement déjà connu s'il y en a un (dossier `specs/` de l'application, dépôt de specs nommé ou cloné à côté).

## 2. Structure

`<projet>` désigne, dans les consignes des skills, le dossier qui contient les livrables d'un projet : `specs` dans l'application, la racine d'un dépôt de specs dédié (`.`), ou son dossier dans un dépôt partagé (`orbe/`). La disposition est la même partout, et un dossier passe d'un emplacement à l'autre tel quel (documentation de screenspec, page « Changer d'emplacement »).

```text
orbe-app/                     specs dans l'application : <projet> vaut specs
├── apps/…, packages/…        le code
└── specs/
    ├── README.md             livrables, adresses de lecture, commandes
    ├── ui/                   propositions et specs (skills ui-directions et ui-specs) : sources, CONTEXTE.md, site/.published.json
    ├── prototype/            prototype (skill ui-prototype), facultatif
    ├── audit/                audit UX et accessibilité (skill ui-audit), facultatif
    ├── requirements/         cahier des charges (skill requirements-doc, dépôt fpasquet/skills), facultatif
    ├── reflexions/           analyses d'une question ouverte, avant de la maquetter, facultatif
    ├── dossiers/             un sujet précis, détaillé et lu dans le code (pages HTML), facultatif
    └── calculateurs/         pages interactives de calcul, facultatif

orbe-specs/                   dépôt de specs dédié : <projet> vaut .
├── README.md, ui/, prototype/, requirements/

specs/                        dépôt de specs partagé : <projet> vaut orbe, atlas…
├── README.md                 index : projets, adresses de lecture, dépôts des applications
├── orbe/                     ui/, prototype/, requirements/
└── atlas/…
```

- **Les scripts se lancent depuis la racine du dépôt**, avec le dossier du livrable : `node <skill>/scripts/build.mjs specs/ui` dans l'application, `build.mjs ui` dans un dépôt dédié, `build.mjs orbe/ui` dans un dépôt partagé. Les chemins entre livrables d'un même projet (`../ui`) ne changent pas.
- **Les skills** s'installent dans ce dépôt (portée projet, avec `skills-lock.json`) ou globalement (`-g`).

Le `.gitignore` exclut tout ce qui se reconstruit (avec le préfixe `specs/` dans l'application, `**/` dans un dépôt de specs) :

```gitignore
specs/ui/site/*
!specs/ui/site/.published.json
specs/prototype/site/*
!specs/prototype/site/.published.json
specs/prototype/node_modules/
specs/audit/site/
specs/requirements/requirements.html
specs/requirements/publish/
specs/requirements/changes.*
```

## 3. Specs dans un dépôt de specs

- **Clones côte à côte** (`~/www/orbe-specs` ou `~/www/specs`, et `~/www/orbe-app`) : les chemins relatifs en dépendent. C'est le cas de `requirements.json` → `export.to`, de `sources/site.json` → `assets` quand il pointe vers les images de l'application, et du chemin noté dans la mémoire du design system. Ailleurs, passer les chemins en option.
- **Claude Code sur le web** : une session peut ouvrir les deux dépôts. Les ouvrir ensemble quand le travail touche les deux (export, tokens, écart pendant les développements).
- **Depuis l'application**, un agent trouve les specs grâce à `docs/requirements/README.md` (dépôt, dossier, adresses de lecture) et par la mémoire du design system. L'`AGENTS.md` de l'application y renvoie en une ligne : « Specs, prototype et cahier des charges : dépôt de specs `<dépôt>`, dossier `<projet>` ; exigences exportées dans `docs/requirements/` (voir son README), à ne pas modifier ici. »
- **Images du produit** : `site.json` → `assets` peut pointer vers le clone de l'application (`../../orbe-app/apps/web/public/assets` depuis un dépôt dédié, un `../` de plus depuis un dépôt partagé), mais le build dépend alors de ce clone. Pour qu'un dépôt de specs se construise seul, copier les images citées dans `<projet>/ui/assets/`. Dans l'application, `site.json` → `assets` pointe directement vers le dossier public (`../../apps/web/public/assets`).
- **Revue** : les PR du dépôt de specs se relisent aussi avec la vue des changements et une preview (`publication.md`).

## 4. Partager

- Le client et l'équipe lisent les livrables dans un **artifact** ou sur le **site statique** (`publication.md`) ; le dépôt fait foi. Un artifact perdu se republie (`prepare-publish.mjs … --all`), un site se redéploie.
- **Version figée** : à chaque validation, poser un tag (`git tag v1.0`, `specs/v1.0` dans l'application, `orbe/v1.0` dans un dépôt partagé) et, pour un livrable contractuel, joindre la version autonome (`bundle.mjs`) et, s'il y en a un, `requirements.md` du cahier des charges. Le bouton de partage d'un artifact partage aussi une version précise.
- **Artifact hors de l'organisation claude.ai** (plans Team et Enterprise) : un lien public n'existe que si un Owner l'autorise ; ouvrir le lien dans une fenêtre privée avant de l'envoyer. Les relecteurs extérieurs ne voient pas les commentaires d'un artifact : leurs retours arrivent par écrit (mail, compte rendu), à coller dans la conversation.

## 5. Chat claude.ai

Dans le chat claude.ai, le projet voyage dans une archive (`claude-ai.md`) : `pack.mjs <projet> specs.zip` depuis la racine du dépôt, et `pack.mjs --extract` le restaure sous le même nom.
