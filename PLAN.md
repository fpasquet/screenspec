# Plan de migration · `specs-ui` et `prototype-ui` vers `screenspec`

Ce plan déplace la conception d'interface de `fpasquet/skills` vers un dépôt dédié, avec une documentation Fumadocs. Il est écrit fichier par fichier, à partir de `specs-ui` 3.15.0 et `prototype-ui` 2.7.0.

## 1. Décisions

| Sujet | Décision |
|---|---|
| Dépôt | `fpasquet/screenspec` |
| Langue | Français, comme aujourd'hui : documentation, instructions, gabarits et textes produits en français, avec guillemets « » ; code en anglais, commentaires en français |
| Skills | `ui-directions`, `ui-specs`, `ui-prototype`, puis `ui-audit` (nouveau) |
| Restent dans `fpasquet/skills` | `requirements-doc`, `design-system`, `github-tickets` |
| Format des projets | **Inchangé** : `<projet>/ui/`, `<projet>/prototype/`, `sources/site.json`, `lot.json`, `tokens.css`, `data-rf`, statuts, `.published.json`. Les projets existants s'ouvrent sans migration, et `requirements-doc` et `design-system` continuent de les lire |
| Identifiants techniques | **Gardés tels quels** : `<meta name="specs-ui-template">`, `<meta name="specs-ui-site">`, clé `specs-ui:retours:<site>` du navigateur. Les renommer ferait perdre les retours déjà saisis par les personnes qui relisent |
| Versions | Chaque skill repart en `1.0.0`. Son CHANGELOG renvoie à l'historique de `fpasquet/skills` |
| Code partagé | `shared/` est la seule source. `scripts/sync-shared.mjs` le recopie dans chaque skill, et la CI refuse une copie qui diverge (`npx skills add` ne copie que le dossier d'un skill) |
| Documentation | Fumadocs (Next.js, export statique) dans `docs/`, publiée sur Cloudflare Pages (d'abord prévue sur GitHub Pages) ; en français seul (interface traduite, recherche statique) ; `llms.txt` |
| Licence | MIT (`fpasquet/skills` n'en a pas) |

## 2. Arborescence cible

```text
screenspec/
├── AGENTS.md                  # instructions pour les agents (CLAUDE.md : lien vers ce fichier)
├── README.md                  # présentation, installation, liens vers la documentation
├── LICENSE
├── package.json               # validation du dépôt seulement (docs/ a son propre package.json)
├── .github/workflows/         # ci.yml, docs.yml
├── scripts/                   # validate-skills.mjs, sync-shared.mjs, build-example.mjs
├── shared/                    # code et références communs, recopiés dans les skills
├── schemas/                   # JSON Schema du format des projets
├── skills/
│   ├── ui-directions/         # trois propositions, ou identité reprise d'un site existant
│   ├── ui-specs/              # écrans annotés, parcours, règles, site de specs
│   ├── ui-prototype/          # prototype cliquable, scénarios de test
│   └── ui-audit/              # audit UX et accessibilité d'une interface (phase 6)
├── examples/orbe/             # projet d'exemple : sources seules, construit en CI
├── tests/                     # node --test, sans dépendance
├── evals/                     # phrases de déclenchement et skill attendu
└── docs/                      # site Fumadocs
```

## 3. Racine du dépôt

| Fichier de `fpasquet/skills` | Destination | Action |
|---|---|---|
| `AGENTS.md` | `AGENTS.md` | Adapter : nature du dépôt (quatre skills, format partagé avec `fpasquet/skills`), invariants 1 à 8 repris, nouvel invariant « `shared/` est la seule source du code commun », `docs/` |
| `CLAUDE.md` (lien) | `CLAUDE.md` | Reprendre le lien symbolique |
| `README.md` | `README.md` | Réécrire : promesse, les quatre skills, installation, lien vers la documentation et la galerie. Plus de tableau de versions écrit à la main |
| `package.json`, `package-lock.json` | idem | Reprendre ; ajouter `sync`, `sync:check`, `test` (`node --test tests/`) |
| `.gitignore` | `.gitignore` | Reprendre ; ajouter `docs/.next/`, `docs/out/`, `docs/.source/`, `docs/content/docs/skills/` (pages générées) |
| `.markdownlint-cli2.jsonc` | idem | Reprendre ; ignorer `docs/` et `shared/templates/` |
| `.github/workflows/ci.yml` | idem | Reprendre ; ajouter `sync-shared.mjs --check`, `node --test`, construction de `examples/orbe` |
| `scripts/validate-skills.mjs` | idem | Reprendre ; contrôler `license` dans le frontmatter, et que chaque fichier de `shared/manifest.json` est présent et identique dans les skills qui le reçoivent |
| — | `LICENSE` | Nouveau |
| — | `scripts/sync-shared.mjs` | Nouveau : copie `shared/` selon `shared/manifest.json`, avec un en-tête « Copie de shared/…, ne pas modifier ici » (sauf JSON et gabarits, recopiés dans les projets) ; `--check` pour la CI |
| — | `scripts/build-example.mjs` | Nouveau : construit `examples/orbe` (specs, propositions, prototype) dans `docs/public/galerie/` |
| — | `.github/workflows/docs.yml` | Nouveau : exemple, puis Fumadocs, puis GitHub Pages |

## 4. `shared/`

| Fichier | Origine | Reçu par |
|---|---|---|
| `manifest.json` | nouveau | — (dit quel fichier va dans quel skill) |
| `scripts/capture.mjs` | `specs-ui/scripts/capture.mjs` | directions, specs, audit |
| `scripts/check-contrast.mjs` | `specs-ui/scripts/check-contrast.mjs` | directions, specs, audit |
| `scripts/extract-identity.mjs` | `specs-ui/scripts/extract-identity.mjs` | directions, audit |
| `scripts/daisyui.mjs` | `specs-ui/scripts/daisyui.mjs`, fusionné avec la copie de `prototype-ui`, qui a déjà divergé | specs, prototype |
| `scripts/bundle.mjs` | `specs-ui/scripts/bundle.mjs` | directions, specs, prototype |
| `scripts/pack.mjs` | `specs-ui/scripts/pack.mjs` | directions, specs, prototype |
| `scripts/prepare-publish.mjs` | `specs-ui/scripts/prepare-publish.mjs` | directions (document isolé), specs |
| `references/qualite-ui.md` | `specs-ui/references/qualite-ui.md` | directions, specs, audit |
| `references/tokens.md` | `specs-ui/references/tailwind.md` §1 et §2 | directions, specs |
| `references/claude-ai.md` | `specs-ui/references/claude-ai.md` | tous |
| `references/emplacement.md` | `specs-ui/references/depot-specs.md` §1, §2, §7, §9 | directions, specs, prototype |
| `references/publication.md` | `specs-ui/references/hebergement.md` §1, §2, §4, §6 | directions, specs, prototype |
| `templates/contexte.md` | `specs-ui/templates/contexte.md` | directions, specs |
| `templates/tokens.css` | `specs-ui/templates/tokens.css` | directions, specs |

Modifications au passage :

- `daisyui.mjs` : cache dans `~/.cache/screenspec/daisyui/`, en relisant l'ancien dossier s'il existe.
- `bundle.mjs` : le mode « page seule » ne nomme plus le cahier des charges, il vaut pour toute page.
- `pack.mjs` : exclure tout dossier `publish/`, et plus seulement `requirements/publish/`.
- `emplacement.md` et `publication.md` : « commun aux skills de screenspec » ; une ligne dit que d'autres outils (cahier des charges, design system) lisent le même format.

## 5. `skills/specs-ui/` (40 fichiers)

### Documents

| Fichier | Destination | Action |
|---|---|---|
| `SKILL.md` | `ui-specs/SKILL.md`, `ui-directions/SKILL.md` | Découper (détail ci-dessous) ; viser moins de 20 Ko chacun |
| `README.md` | `ui-specs/README.md`, `ui-directions/README.md` | Réécrire à partir des parties concernées ; la chaîne de travail va dans la documentation |
| `CHANGELOG.md` | — | Non repris. Chaque skill a un CHANGELOG neuf (« 1.0.0 · reprend specs-ui 3.15.0 de fpasquet/skills ») |

Découpage de `SKILL.md` :

| Section actuelle | Destination |
|---|---|
| Frontmatter | Deux descriptions aux déclencheurs distincts : identité et propositions → `ui-directions` ; écrans, parcours, règles → `ui-specs`. « Prototype d'interface » sort des déclencheurs de `ui-specs` |
| Économiser le contexte, règles 1 à 7 | `ui-specs` en entier ; `ui-directions` garde les règles 1, 3 et 5 |
| Répartir le travail entre modèles | Les deux. Rôles nommés « modèle principal », « rédacteur » et « exécution », avec les modèles Claude en exemple |
| Table « Tâche / À lire » | Partagée selon les références de chaque skill |
| Fichiers produits | `ui-specs`. Retirer `reflexions/`, `dossiers/`, `calculateurs/` ; `requirements/` devient « autres dossiers du projet, produits par d'autres outils » |
| Ressources du skill | Une table par skill |
| Où poser les questions | Les deux |
| Étape 0 · Cadrer, points 1 et 3 | `ui-directions` |
| Étape 0, point 2 (reprise) | Les deux, réduit à la reprise par `CONTEXTE.md`. Les reprises 1.x, `migrate-layout.mjs` et `recover.mjs` ne sont pas reprises |
| Étape 0, point 4 (besoin fonctionnel) | `ui-specs` |
| Étape 1A · Trois propositions | `ui-directions`. La disposition retenue est notée dans la décision et dans `CONTEXTE.md` ; `ui-specs` crée `shells.html` à son premier lot |
| Étape 1B · Site existant | Identité → `ui-directions` ; page « E0 · Existant » → `ui-specs` |
| Étape 2 · Inventaire | `ui-specs` ; « Changer de découpage » → `ui-specs/references/regroupement.md` |
| Étapes 3 et 4 | `ui-specs` ; le détail de la publication renvoie à `publication.md` |
| Étape 5 · Itérer | `ui-specs`. Réflexions, dossiers et calculateurs non repris (voir §10) ; « Retours de relecture » → `ui-specs/references/retours.md` |
| Option · Design System Claude Design | Non reprise |
| Étape 6 · Passer aux développements | `ui-specs`, réduite : copie de `tokens.css`, prototype, outils qui lisent le format |
| Étape 7 · Maintenir | `ui-specs/references/developpements.md` |
| Ce que ce skill ne fait pas | Les deux |

### Références

| Fichier | Destination | Action |
|---|---|---|
| `claude-ai.md` | `shared/references/claude-ai.md` | Partager |
| `depot-specs.md` | §1, §2, §7, §9 → `shared/references/emplacement.md` ; §3 à §6 → `ui-specs/references/developpements.md` ; §8 → documentation, page « Changer d'emplacement » | Découper |
| `hebergement.md` | §1, §2, §4, §6 → `shared/references/publication.md` ; §3 et §5 (Google Cloud, IAP, Cloud Build) → documentation, recette | Découper |
| `propositions.md` | `ui-directions/references/propositions.md` | Déplacer |
| `qualite-ui.md` | `shared/references/qualite-ui.md` | Partager |
| `redaction-specs.md` | `ui-specs/references/redaction-specs.md` ; §7 → `developpements.md` | Déplacer et découper |
| `site-existant.md` | Identité → `ui-directions/references/identite-existante.md` ; E0 et nouvelle fonctionnalité → `ui-specs/references/site-existant.md` | Découper |
| `tailwind.md` | §1 et §2 → `shared/references/tokens.md` ; §3 à §9 → `ui-specs/references/tailwind.md` | Découper |

### Scripts

| Fichier | Destination | Action |
|---|---|---|
| `build.mjs` | `ui-specs/scripts/` | Déplacer |
| `site.mjs` | `ui-specs/scripts/` | Déplacer |
| `views.mjs` | `ui-specs/scripts/` | Déplacer |
| `typography.mjs` | `ui-specs/scripts/` | Déplacer |
| `split.mjs` | `ui-specs/scripts/` | Garder `--new` seul ; retirer le découpage d'un document 1.x et l'import de `upgrade.mjs` |
| `regroup.mjs` | `ui-specs/scripts/` | Garder `data-rf` ; message final générique (« les outils qui lisent les specs se rangent ensuite ») |
| `stage.mjs` | `ui-specs/scripts/` | Rendre générique : `ui/` et `prototype/`, plus tout autre dossier construit du projet (`requirements/`, `dossiers/`, `calculateurs/`), pour que `requirements-doc` continue d'y être publié |
| `capture.mjs`, `check-contrast.mjs`, `extract-identity.mjs`, `daisyui.mjs`, `bundle.mjs`, `pack.mjs`, `prepare-publish.mjs` | `shared/scripts/` | Partager (§4) |
| `pr-scope.mjs` | — | Non repris ; la convention de PR de specs et de PR de code va dans la documentation, page « Specs dans l'application » |
| `migrate-layout.mjs`, `upgrade.mjs`, `recover.mjs` | — | Non repris : outils de reprise d'anciens projets, qui restent disponibles par une version épinglée de `fpasquet/skills` |
| `export-design-system.mjs`, `design-sync-package.mjs` | — | Non repris (export vers Claude Design) |

### Gabarits

| Fichier | Destination | Action |
|---|---|---|
| `specs.html` | `ui-specs/templates/` | Déplacer ; garder les identifiants techniques (§1) |
| `propositions.html` | `ui-directions/templates/` | Déplacer |
| `contexte.md`, `tokens.css` | `shared/templates/` | Partager ; `contexte.md` garde la ligne « Emplacement » et perd « Implémentation », qui passe dans `developpements.md` |
| `design-system.html`, `design-system-daisyui.html`, `design-sync/build.mjs`, `design-sync/conventions.md`, `design-sync/notes.md` | — | Non repris (Claude Design) |

## 6. `skills/prototype-ui/` (19 fichiers) → `skills/ui-prototype/`

| Fichier | Action |
|---|---|
| `SKILL.md` | Déplacer. `specs-ui` → `ui-specs` ; les renvois à `claude-ai.md`, `depot-specs.md` et `hebergement.md` du skill `specs-ui` deviennent les copies locales `claude-ai.md`, `emplacement.md` et `publication.md` ; retirer `migrate-layout.mjs` ; rôles des modèles comme `ui-specs` |
| `README.md` | Réécrire |
| `CHANGELOG.md` | Non repris ; neuf en 1.0.0 (« reprend prototype-ui 2.7.0 ») |
| `references/alpine.md`, `references/redacteur.md`, `references/scenarios.md` | Déplacer |
| `scripts/build.mjs`, `scripts/drift.mjs` | Déplacer ; retirer la recherche de `../specs-ui` (disposition 1.x) |
| `scripts/check.mjs`, `scripts/outline.mjs`, `scripts/prepare-publish.mjs` | Déplacer ; `prepare-publish.mjs` reste propre au prototype, qui publie aussi son socle (`data.js`, `proto.js`) |
| `scripts/scaffold.mjs` | Déplacer ; les commentaires générés citent `ui-specs` (rien ne les relit) |
| `scripts/daisyui.mjs` | Remplacé par la copie de `shared/` |
| `templates/assemble.js`, `check-hook.js`, `chrome.html`, `fiche.md`, `prototype.md`, `store.js` | Déplacer |

## 7. Nouveaux fichiers

| Fichier | Contenu |
|---|---|
| `skills/ui-directions/{SKILL,README,CHANGELOG}.md` | Issus du découpage (§5) |
| `skills/ui-specs/references/developpements.md` | Statut d'implémentation, écarts, PR de specs et vue des changements, ce que reçoit le code |
| `skills/ui-specs/references/retours.md` | Le bouton « Retours » et le traitement d'un export |
| `skills/ui-specs/references/regroupement.md` | Changer de découpage avec `regroup.mjs` |
| `skills/ui-audit/SKILL.md`, `README.md`, `CHANGELOG.md` | Audit d'une interface existante (URL ou dossier) : captures desktop et mobile, contrôles automatiques, grille de qualité ; rapport dans `<projet>/audit/`, mémoire `AUDIT.md` |
| `skills/ui-audit/references/grille-audit.md` | Grille de `qualite-ui.md` §9, élargie à l'accessibilité (WCAG AA), au mobile et aux états |
| `skills/ui-audit/scripts/audit.mjs` | Captures d'une URL ou d'un dossier, contraste, cibles tactiles, texte coupé, images sans texte alternatif ; s'appuie sur `capture.mjs` et `extract-identity.mjs` |
| `skills/ui-audit/templates/rapport.md`, `templates/audit.md` | Rapport d'audit, mémoire courte |
| `schemas/site.schema.json`, `lot.schema.json`, `prototype.schema.json`, `published.schema.json` | Le format des projets, version 1 ; c'est le contrat que lisent `requirements-doc` et `design-system` |
| `examples/orbe/ui/`, `examples/orbe/prototype/` | Projet d'exemple produit avec les skills (sources seules) : galerie et test de bout en bout |
| `tests/*.test.mjs` | `build.mjs`, `views.mjs --changes`, `regroup.mjs --dry-run`, `stage.mjs` et `ui-prototype/build.mjs` sur l'exemple ; validation des JSON par les schémas |
| `evals/declenchement.json` | Phrases et skill attendu, dont les cas proches (« maquette cliquable » → `ui-prototype`, « charte » → `ui-directions`) |

## 8. Documentation (`docs/`)

Création : `npx create-fumadocs-app@latest docs --template +next+fuma-docs-mdx`, puis :

- `output: 'export'` dans `next.config.mjs`, et le préfixe de chemin de la page de projet GitHub (`basePath`) ;
- recherche statique (`staticGET` de `createFromSource`, langue `french`) ;
- interface en français (`defineTranslations().extend(uiTranslations())`), sans routage par langue ;
- `npx @fumadocs/cli feature llms` : `/llms.txt`, `/llms-full.txt`, une page Markdown par page ;
- `docs/scripts/sync-skills.mjs` (avant le build) : une page par skill tirée de son `README.md` et de son frontmatter (version, description). Le README reste la seule source.

| Page (`docs/content/docs/`) | Source |
|---|---|
| `index.mdx` · La méthode | Nouveau : directions → specs → prototype, audit à part ; schéma |
| `demarrage/installation.mdx` | `README.md` actuel (démarrage rapide, portée, `skills-lock.json`, script d'installation, ZIP pour claude.ai) ; installation par `llms.txt` |
| `demarrage/premier-projet.mdx` | Nouveau : d'un brief à un premier lot publié |
| `skills/*.mdx` | Générées par `sync-skills.mjs` |
| `methode/memoire-projet.mdx` | `CONTEXTE.md`, `PROTOTYPE.md` : à quoi ils servent, ce qu'on y lit en premier |
| `methode/identifiants.mdx` | Écrans, états, règles (`data-rf`), numérotation stable |
| `galerie/index.mdx` | L'exemple Orbe construit en CI, intégré : propositions, specs, prototype, vue des changements |
| `reference/format-projet.mdx` | `schemas/` |
| `reference/scripts.mdx` | En-têtes des scripts (options) |
| `publication/artifact.mdx`, `publication/site-statique.mdx` | `publication.md` |
| `publication/recette-google-cloud-iap.mdx` | `hebergement.md` §3 et §5 |
| `equipe/specs-dans-l-application.mdx` | `depot-specs.md` §3 et `pr-scope.mjs` (exemple de contrôle en CI) |
| `equipe/changer-d-emplacement.mdx` | `depot-specs.md` §8 |
| `chaine/cahier-des-charges.mdx`, `chaine/design-system.mdx` | Comment `requirements-doc` et `design-system` de `fpasquet/skills` se branchent sur le format |

## 9. Transition dans `fpasquet/skills`

À faire une fois `screenspec` publié en 1.0.0, dans une seule PR :

| Fichier | Action |
|---|---|
| `skills/specs-ui/`, `skills/prototype-ui/` | Supprimer. Les projets qui épinglent un commit dans `skills-lock.json` gardent leurs versions |
| `skills/requirements-doc/SKILL.md`, `README.md`, `references/*.md` | `specs-ui` → `ui-specs` (dépôt `screenspec`), `prototype-ui` → `ui-prototype` ; renvois à `depot-specs.md`, `hebergement.md`, `claude-ai.md` → `emplacement.md`, `publication.md`, `claude-ai.md` de `ui-specs` ; `regroup.mjs` et `stage.mjs` de `ui-specs` ; retirer `migrate-layout.mjs`. Version majeure (3.0.0) |
| `skills/requirements-doc/` | Reçoit, à confirmer, les réflexions, dossiers et calculateurs (étape 5 de `specs-ui`) : ils servent l'architecture et le chiffrage |
| `skills/design-system/SKILL.md`, `README.md`, `references/*.md`, commentaires de `scripts/tokens.mjs`, `project.mjs`, `scaffold.mjs` | `specs-ui` → `ui-specs` ; `check-contrast.mjs` de `ui-specs`. Version mineure |
| `README.md` | Tableau des skills, chaîne de travail et démarrage rapide : renvoi à `screenspec` pour la conception d'interface |
| `AGENTS.md` | « Nature du dépôt » : `requirements-doc` et `design-system` lisent le format des projets de `screenspec` |
| `scripts/validate-skills.mjs`, `.github/workflows/ci.yml` | Rien : ils bouclent sur les skills découverts |

## 10. Ordre des PR

| Phase | Contenu | Terminé quand |
|---|---|---|
| 0 | Racine, CI, `validate-skills.mjs`, `sync-shared.mjs`, licence, `AGENTS.md` | `npm run validate` passe sur un dépôt sans skill |
| 1 | `shared/`, `ui-specs`, `ui-directions` (découpage de `specs-ui`) | Un projet existant (`specs/ui`) se construit à l'identique avec `ui-specs/scripts/build.mjs` ; `npx skills add . --list` trouve deux skills |
| 2 | `ui-prototype` | Un prototype existant se construit à l'identique ; `drift.mjs` le relie à ses specs |
| 3 | `schemas/`, `examples/orbe`, `tests/`, `evals/` | La CI construit l'exemple et passe les tests |
| 4 | Documentation Fumadocs, `docs.yml`, `llms.txt` | Le site est en ligne avec la galerie |
| 5 | Version 1.0.0 des trois skills, release GitHub | `npx skills add fpasquet/screenspec --list` trouve trois skills |
| 6 | Transition dans `fpasquet/skills` (§9) | `requirements-doc` et `design-system` fonctionnent avec `ui-specs` installé depuis `screenspec` |
| 7 | `ui-audit` | Audit de la galerie Orbe et d'un site réel |
| 8 | Sources MDX : texte des specs en MDX, maquettes dans des fichiers à part (essai sur E1 et E2, puis tout le format) | Orbe entièrement en MDX, site identique au build HTML sauf `data-source` ; `requirements-doc` lit les deux formats |

### Phase 1 : écarts avec ce plan

- **Versions** : les skills restent en `0.x` pendant la migration ; la phase 5 les passe en 1.0.0.
- **`pr-scope.mjs`** est gardé dans `ui-specs` : `publication.md` §3 (CI) et `developpements.md` §3 s'en servent pour refuser une PR qui mêle specs et code.
- **`stage.mjs`** garde `requirements/`, `dossiers/` et `calculateurs/` tels quels, sans les nommer dans les consignes.
- **Étapes** : `ui-specs` garde la numérotation 0 à 7 (l'étape 1 devient « Identité et disposition », qui renvoie à `ui-directions`), pour que les renvois existants restent justes ; `ui-directions` a les étapes 0, 1A, 1B, « Publier », 2 (figer la décision) et 3 (passer aux specs).
- **Répartition entre modèles** : détail dans `ui-specs/references/delegation.md` ; `ui-directions` n'en garde qu'une règle courte, ses propositions se conçoivent par le modèle principal.
- **`depot-specs.md` §4** (dépôt de specs) va dans `emplacement.md` §3. `depot-specs.md` §8 et `hebergement.md` §3 et §5 attendent la phase 4 dans `docs/content/docs/` (`.md`, à convertir en `.mdx`).
- **`contexte.md`** garde « Implémentation » : l'étape 7 de `ui-specs` s'en sert.
- **Gabarits partagés** (`templates/`) : copiés sans en-tête « Copie de shared/… », puisqu'ils sont recopiés dans les projets ; `--check` les compare toujours.
- **`capture.mjs`** ne contrôle la version d'une page que si le skill a le gabarit correspondant (`specs.html`, `propositions.html`).
- **Taille** : `ui-specs/SKILL.md` fait 26 Ko (objectif 20 Ko non atteint), `ui-directions/SKILL.md` 15 Ko.
- **À reprendre** : sur un site statique, `propositions.html` ne paraît qu'au premier build des specs (`build.mjs` le copie dans `site/`). `stage.mjs` pourrait le publier seul quand `ui/site/` n'existe pas encore (phase 2 ou 3).

### Phase 2 : écarts avec ce plan

- **Copies de `shared/` en plus** : `bundle.mjs` et `pack.mjs`, que `claude-ai.md` demande à chaque skill (version autonome, archive du projet), en plus de `daisyui.mjs`.
- **`prepare-publish.mjs`** du prototype : son message de fin donne le vrai chemin à passer à `--confirm` (il affichait « <<projet>/prototype> »).
- Vérifié sur un projet de test : un prototype issu de `prototype-ui` se construit à l'identique, aux commentaires près (nom du skill), et `drift.mjs` le relie à ses specs.

### Phase 3 : écarts avec ce plan

- **Schémas** : les clés inconnues sont tolérées (les projets existants en ont), sauf dans les étapes des scénarios, que le moteur du prototype lit telles quelles. Les `$id` pointent vers les fichiers de `main` sur GitHub, en attendant les URL du site de documentation.
- **Tests** : plus larges que prévu. `build.mjs --changes` (qui appelle `views.mjs`) dans un dépôt git temporaire, `--status`, `split.mjs --new`, `regroup.mjs --plan`, `--dry-run` puis application et reconstruction, `prepare-publish.mjs` (`--all`, `--confirm`, `--check`), `stage.mjs`, et côté prototype `build.mjs`, `drift.mjs`, `outline.mjs` et `check.mjs` dans Chrome (sauté sans Chrome ; la CI l'a). Ce que `split.mjs` et `scaffold.mjs` écrivent est validé par les schémas.
- **Exemple** : E2 reste statique dans le prototype (`data-proto-static`) et porte un écart dans `lot.json`, pour que la galerie montre la vue « À développer et écarts » et qu'un prototype en cours de câblage reste représentatif. `scripts/build-example.mjs` (`npm run example`) construit et assemble l'exemple ; la phase 4 l'appelle avant le build de la documentation.
- **Évaluations** : `evals/declenchement.json` se lance à la main, avec un agent ; `tests/evals.test.mjs` n'en contrôle que la forme (skills du dépôt, phrases uniques, cinq cas au moins par skill et sans skill).
- **CI** : job « Tests », ajouté aux contrôles requis du ruleset. Le contrôle du prototype charge Tailwind, Alpine et Lucide depuis un CDN : il demande le réseau.

### Phase 4 : écarts avec ce plan

- **Gabarit** `+next+fuma-docs-mdx+static` (export statique et recherche statique déjà réglés), sans les images Open Graph. `trailingSlash` : une page par dossier, sans quoi GitHub Pages répond 404 sur `/docs` à côté du dossier `docs/`.
- **Interface en français** par le pack `@fumadocs/language/fr` (`defineTranslations().extend(uiTranslations()).preset(fr())`), au lieu de traductions écrites à la main.
- **`docs/scripts/generate-pages.mjs`** au lieu de `sync-skills.mjs` : il génère aussi `reference/format-projet` (depuis `schemas/`) et `reference/scripts` (en-têtes des scripts, les copies de `shared/` une seule fois). `skills/` et `reference/` sont entièrement générés et ignorés par git.
- **Pages en plus** : `equipe/emplacement.mdx` (où vivent les specs), à laquelle renvoient les autres pages d'équipe. `chaine/` décrit `requirements-doc` et `design-system` depuis le format qu'ils lisent, sans dupliquer leur documentation.
- **Galerie** : propositions, accueil des specs, E1, vue « À développer et écarts » et accueil du prototype, intégrés en `iframe`. La vue des changements n'y est pas : elle demande une branche à comparer.
- **README** : l'installation détaillée (versions épinglées, CI, chat claude.ai) part dans la documentation ; le README garde les commandes et un lien.
- **Déploiement** : d'abord sur GitHub Pages, sous `/screenspec`. Il passe ensuite sur Cloudflare Pages (projet `screenspec`, à la racine de `screenspec.pages.dev`) : le job « Build docs » construit le site, « Deploy docs » le publie avec wrangler, dont la version est épinglée dans le workflow. Deux secrets, `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID` ; sans eux, le déploiement s'arrête sur un avertissement. Le projet Pages se crée au premier passage.

### Phase 5 : écarts avec ce plan

- **`stage.mjs`** publie `ui/propositions.html` seul tant que les specs ne sont pas construites : le point « À reprendre » de la phase 1 est réglé dans la version 1.0.0 (`ui-specs`, `ui-directions` et `publication.md`).
- **Release** : tag `v1.0.0` sur le commit de fusion et release GitHub, que la documentation d'installation cite pour épingler une version.
- **README** : l'accroche ne cite plus l'audit, qui attend la phase 7.

### Phase 7 : écarts avec ce plan

- **`audit.mjs`** ne s'appuie pas sur `capture.mjs`, qui capture les cadres des specs : il pilote Chrome par le protocole DevTools sur un tube (`--remote-debugging-pipe`), sans dépendance ni WebSocket. Cela permet l'émulation mobile, les mesures dans la page et le parcours à la touche Tab. `check-contrast.mjs` n'est pas repris : le contraste se mesure sur le rendu, toutes notations de couleur comprises.
- **En plus du plan** : `render.mjs` (page HTML du rapport, `--inline` pour un seul fichier), comparaison avec le passage précédent, cookie de session par `AUDIT_COOKIE`. `emplacement.md` cite `audit/`, d'où la version 1.0.2 des trois autres skills.
- **Exemple** : `examples/orbe/audit/`, audit du prototype avec quatre constats laissés ouverts, rendu dans la galerie par `build-example.mjs`.
- **Site réel** : audit de cinq pages de la documentation (Next.js et Fumadocs). Il a fait corriger trois faux positifs du script (éléments réservés aux lecteurs d'écran, focus entré dans un `iframe`, conteneurs `inert`) et relevé un vrai défaut : le rouge des blocs de code du thème `github-light`, à 4,05:1 sur leur fond. La documentation passe à `github-light-high-contrast`. Plus tôt, l'audit de l'exemple avait relevé quatre défauts dans les gabarits des skills, corrigés en 1.0.1 (#7).
- **À reprendre** : `stage.mjs` ne publie pas encore `<projet>/audit/site/` sur un site statique ; la galerie le rend à part.

### Phase 6 : écarts avec ce plan

- **Une PR** dans `fpasquet/skills` (#31), en trois commits : `requirements-doc` 3.0.0, `design-system` 1.3.0, puis la suppression de `specs-ui` et `prototype-ui` avec le README et `AGENTS.md`.
- **Renvois** : `depot-specs.md` se partage entre `emplacement.md` et `developpements.md` §3 (PR de specs et de code) ; `hebergement.md` devient `publication.md`.
- **Réflexions, dossiers et calculateurs** : dans `requirements-doc`, avec `references/dossiers.md` (point 1 du §11, tranché). `stage.mjs` de `ui-specs` les publie toujours.
- **`migrate-layout.mjs`** : le README de `fpasquet/skills` et l'installation de la documentation donnent le commit où `specs-ui` 3.15.0 s'installe encore. Les scripts de `requirements-doc` gardent leur lecture des anciens dossiers (`../specs-ui`, `cdc.json`), qui ne dépend d'aucun skill.
- **`design-system`** : une nouvelle copie des tokens nomme `ui-specs` dans son en-tête ; une copie existante reste à jour (`tokens.mjs` ne compare que la source et l'empreinte).
- **Vérifié** sur l'exemple Orbe : `requirements-doc` (`init`, `extract`, `build`, `check`) et `tokens.mjs` de `design-system` dans une application minimale, y compris sur une copie à l'ancien en-tête.

### Phase 8 : sources MDX

**But** : le MDX devient la seule source des specs, le HTML construit ne se commite pas (il sert à l'aperçu, au site déployé et à l'artifact). Le texte et les maquettes sont dans des fichiers séparés, pour qu'une PR de specs se relise ligne à ligne et que la vue `--changes` dise ce qui a changé.

**Essai (fait)** : un état d'écran peut s'écrire `NNN-<id>.mdx` avec ses maquettes dans `<id>/desktop.html` et `<id>/mobile.html`. E1 et E2 d'Orbe sont convertis.

- `shared/scripts/mdx.mjs` lit un sous-ensemble strict de MDX sans dépendance : frontmatter (`id`, `title`, `badge`, `from`, `next`), note, `<Frame src />`, liste « Annotations », remarques. Tout écart arrête le build avec le fichier et la ligne.
- Le build rend la même section qu'une source HTML : le site d'Orbe est identique octet pour octet, sauf `data-source`. Le premier état d'un lot garde l'espacement du gabarit (`mt-10`, puis `mt-16`). Passer un état de HTML à MDX ne fait rien apparaître dans `--changes`.
- `--changes` nomme la raison (« annotations 3, 4 · maquette mobile »). Les textes se comparent par champ : un texte retouché s'affiche avant et après, mots changés surlignés, même renuméroté.
- `scaffold.mjs` (`ui-prototype`) donne la même page ; `drift.mjs` compte les fichiers de maquette.
- `regroup.mjs` déplace les sources MDX et leurs dossiers.
- **Constat** : le diff Git d'une annotation tient en une ligne, et celui d'une maquette ne touche que son fichier. La vue `--changes` (site réduit aux états changés, avec leur version d'avant) dit enfin ce qui a changé, sans relire l'écran entier.

**Reste à faire** :

1. **Variantes** : plusieurs cadres par état (E5-A/B, `e4c-jira-desktop`) ; nommer les fichiers `<id>/<variante>-desktop.html` ou garder une source par variante.
2. ~~**Sections d'index** en MDX : en-tête (`000-header.html`), règles (`data-rf`), points ouverts, journal.~~ Fait en `ui-specs` 1.2.0 : `000-header.mdx` (surtitre, titre et pastilles dans le frontmatter, contexte, `## Parcours`), `NNN-regles.mdx` (une puce par règle, identifiant entre accents graves en tête), `NNN-ouverts.mdx` (tableau aux quatre colonnes de `redaction-specs.md`), `NNN-journal.mdx` (un titre `## Itération N · date` par entrée). L'annexe d'identité reste en HTML : elle montre les tokens, ce n'est pas du texte à relire. Orbe est converti : le site ne change que par `data-source`, le commentaire de l'en-tête et l'ancre `#regles` que reçoivent ses règles. `--changes` compare ces sections règle par règle, point par point, entrée par entrée. `regroup.mjs` les lit telles que le build les rend et les réécrit en MDX (`htmlToMdx`, qui vérifie que le MDX redonne le même HTML) ; ce qui sort du format reste en HTML, signalé. `htmlToMdx` servira aussi à la migration (point 4).
3. **Statut** dans le frontmatter (`status`, `note`) plutôt que dans `lot.json`, ou laissé dans `lot.json` : à trancher.
4. **Migration** : `to-mdx.mjs` convertit un lot (HTML → MDX + maquettes) et refuse d'écrire si le site reconstruit diffère, `data-source` mis à part. Une section qui ne rentre pas dans le format reste en HTML, et le script le signale.
5. ~~**`requirements-doc`** (`fpasquet/skills`) : `extract.mjs` lit les deux formats.~~ Fait en 3.1.0 (fpasquet/skills#32) : une source MDX est rendue par une copie de `mdx.mjs`, puis lue comme une source HTML. L'extraction d'Orbe est identique avec E2 dans l'un ou l'autre format. Le format reste défini ici : un changement de `mdx.mjs` se recopie dans `requirements-doc`.
6. **Revue** : placer côte à côte, dans `_changes/`, les captures avant et après d'un cadre modifié, la zone changée encadrée : « maquette mobile » dit quel cadre a changé, pas où.
7. **Rédaction** : `redaction-specs.md`, `SKILL.md` et les gabarits de `split.mjs --new` écrivent en MDX ; schéma JSON du frontmatter ; page de la documentation sur le format.
8. **Versions** : lire les deux formats est une version mineure ; écrire en MDX par défaut est une mineure aussi ; abandonner la lecture du HTML, la 2.0.0 de `ui-specs` et `ui-prototype`.

## 11. Points à trancher

1. ~~Les réflexions, dossiers et calculateurs : vers `requirements-doc`, ou abandon.~~ Vers `requirements-doc` 3.0.0 (phase 6).
2. `design-system` : rester dans `fpasquet/skills` (proposé), ou rejoindre `screenspec` plus tard.
3. Sources MDX (phase 8) : adopter le format pour tout le projet après l'essai sur E1 et E2, et où vit le statut d'un état.
