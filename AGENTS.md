# AGENTS.md

Instructions pour les agents qui modifient ce dépôt. La documentation destinée aux humains est dans [`README.md`](README.md) et sur le site de documentation (`docs/`) : ne pas la dupliquer ici.

## Nature du dépôt

Skills d'agents qui produisent les documents d'un projet à partir de ses specs (identité, specs UI, cahier des charges, tickets, design system, audit, gouvernance), installés avec le CLI [`skills`](https://github.com/vercel-labs/skills) (`npx skills add`). Les skills suivent la [spécification Agent Skills](https://agentskills.io/specification) et ne dépendent d'aucun agent en particulier.

| Skill | Rôle |
|---|---|
| `ui-directions` | Trois propositions (disposition et thème), ou identité reprise d'un site existant ; produit `tokens.css` |
| `ui-specs` | Specs maquettées : écrans desktop et mobile annotés, parcours cliquables, règles, site de specs |
| `requirements-doc` | Cahier des charges technique à partir des specs : exigences non fonctionnelles, architecture et stack, infrastructure, risques, export vers l'application |
| `tickets` | Tickets dans tout outil de suivi, selon ses conventions : créer, envoyer le lot tiré des specs, prendre, finir, faire la rétro d'une PR, trier ; garde sa mémoire dans `CONTEXTE.md` ou `TICKETS.md` |
| `design-system` | Design system de l'application (tokens copiés des specs, classes sémantiques, shadcn/ui ou daisyUI, Storybook) ; travaille dans le code de l'application, avec ou sans specs |
| `ui-audit` | Audit UX et accessibilité d'une interface existante |
| `governance` | Gouvernance du dépôt de l'application : constitution `AGENTS.md`, règles des dossiers, prêt et terminé reliés aux specs, apprentissages (`docs/learnings/`), règle des deux erreurs, audit mensuel |

Les livrables d'un projet vivent dans `<projet>/` : le dossier `specs/` d'une application, ou un dépôt de specs. On y trouve `ui/` (directions et specs), `requirements/` et `audit/`. Ils se lisent dans un artifact claude.ai ou sur un site statique déployé par la CI : aucun des deux ne doit devenir obligatoire. `design-system`, lui, écrit dans le code de l'application (styles, composants, Storybook) et garde sa mémoire dans `DESIGN-SYSTEM.md` ; `governance` écrit à la racine de l'application (`AGENTS.md`, `docs/learnings/`, `docs/gouvernance.md`).

**Le format des projets est un contrat.** `design-system`, `requirements-doc` et `tickets` le lisent (`tokens.css`, `sources/site.json` → `daisyui`, sources MDX, lot de tickets de `ui-specs` et `feature.json` → `tickets`), et les projets déjà produits en dépendent. Ne jamais renommer ni changer le sens de :

- les chemins `<projet>/ui/`, `sources/site.json`, `sources/<feature>/feature.json`, `tokens.css`, `site/.published.json` (les noms du format 1, `site.json` → `lots` et `lot.json`, sont refusés avec un renvoi à ui-specs 4.x) ;
- l'attribut `data-rf` des règles (en MDX, l'identifiant entre accents graves en tête de la puce) et les statuts d'implémentation (`todo`, `doing`, `done`, `change`, `gap`) ;
- le format des sources MDX, défini par `shared/scripts/mdx.mjs`, que `ui-specs` et `requirements-doc` reçoivent en copie ;
- l'identifiant technique `<meta name="specs-ui-template">`, version du gabarit que lit `capture.mjs`.

Les schémas JSON de `schemas/` (format 2) décrivent ce contrat ; `examples/orbe/` le montre sur un projet complet. Une évolution du format passe par `schemas/` et une nouvelle version du format. Un script qui écrit `site.json`, `feature.json` ou `.published.json` doit produire un fichier valide : `tests/schemas.test.mjs` le vérifie.

## Invariants

1. **Emplacement** : `skills/<skill>/SKILL.md`, un seul niveau sous `skills/`. Un `SKILL.md` ailleurs n'est pas découvert par le CLI.
2. **Trois documents par skill** :
   - `SKILL.md` s'adresse à l'agent ;
   - `README.md` aux humains (ce que fait le skill, exemples, installation), sans liste des fichiers ni usage des scripts, que donnent le dépôt et la page Scripts de la documentation ; le site de documentation en tire la page du skill ;
   - `CHANGELOG.md` trace les versions.

   Ne pas dupliquer une règle entre `SKILL.md` et `README.md` : deux copies finissent toujours par diverger.
3. **`name` identique au nom du dossier**, 64 caractères au plus, `[a-z0-9-]` uniquement, ni tiret en début ou fin, ni `--`.
4. **Frontmatter en liste blanche** : `name`, `description`, `allowed-tools`, `license`, `compatibility`, `metadata`, et rien d'autre. Toute autre donnée va sous `metadata` (map de chaînes). `license: MIT` dans chaque skill.
5. **Version** : `metadata.version` (chaîne quotée, SemVer) est égale à la première entrée de `CHANGELOG.md` (`## X.Y.Z · date`). Toute modification d'un skill ajoute une entrée au CHANGELOG et monte la version dans le même commit.
6. **Langue** :
   - documentation, instructions, gabarits et textes produits en français, avec guillemets « » ;
   - code des scripts en anglais (identifiants, options, noms de fichiers générés), commentaires en français.
7. **Aucune dépendance pour les scripts des skills** : Node 18+ suffit. Les dépendances éventuelles (Tailwind, Alpine…) s'installent dans le projet de la personne, jamais dans ce dépôt. Le site de documentation a les siennes, dans `docs/package.json`.
8. **Économie de tokens** : chaque skill commence par sa section « Économiser… », garde une mémoire de projet courte (`CONTEXTE.md`, `REQUIREMENTS.md`, `AUDIT.md`, `DESIGN-SYSTEM.md`, `TICKETS.md`, `docs/gouvernance.md`), fournit des résumés avant lecture et publie de façon incrémentale. Tout ajout doit respecter ces règles.
9. **Code partagé** : `shared/` est la seule source du code, des références et des gabarits communs à plusieurs skills. `npx skills add` ne copie que le dossier d'un skill : `scripts/sync-shared.mjs` recopie chaque fichier de `shared/` dans les skills que désigne `shared/manifest.json`, au même chemin relatif. Ne jamais modifier une copie : modifier `shared/`, lancer `npm run sync`, puis monter la version de chaque skill qui la reçoit.

## Piège YAML

Le CLI parse le frontmatter en YAML et, en cas d'erreur, **ignore le skill sans aucun message**. Le cas le plus fréquent : un `:` suivi d'un espace dans un scalaire simple non quoté. Toujours écrire `description` en bloc plié (`>` ou `>-`).

## Espaces de travail

Les projets produits par les skills vivent hors de ce dépôt, **jamais dans ce dépôt**, sauf les exemples de `examples/`. Pour tester un skill, travailler dans un dossier à part. Le `.gitignore` exclut `*-workspace/` par sécurité.

`examples/orbe/` est un projet produit avec les skills, dont seules les sources sont versionnées (les `site/` construits sont ignorés) : `npm run example` le construit et l'assemble pour la galerie de la documentation, et les tests travaillent sur une copie. `examples/orbe-mobile/` est la même application en version mobile (`"platform": "mobile"`), assemblée dans `mobile/` de la galerie. Toute évolution d'un gabarit ou d'un script qui change les fichiers écrits dans un projet se reporte dans les deux exemples (reconstruire, et l'audit de l'exemple s'il en dépend).

Ne jamais supprimer ni déplacer un espace de travail existant sans accord : ses fichiers `.published.json` et les URL d'artifacts de sa mémoire de projet permettent de mettre à jour les artifacts déjà publiés.

## Documentation (`docs/`)

Site Fumadocs (Next.js) en export statique, déployé sur Cloudflare Pages par `.github/workflows/docs.yml` (projet `specfirst`, servi à la racine du domaine), en français (interface traduite, sans routage par langue). Il a ses propres dépendances, dans `docs/package.json` : `cd docs && npm ci`. Les API de Fumadocs changent vite : vérifier dans sa documentation (`https://fumadocs.dev/llms.txt`) avant d'en employer une.

- **Pages écrites** : `docs/content/docs/**/*.mdx`, rangées par les `meta.json`. Titres et descriptions du frontmatter entre guillemets (un deux-points suivi d'une espace rend le YAML invalide) ; `<projet>` et tout autre chevron toujours en code, sinon MDX les lit comme du JSX.
- **Pages générées** par `docs/scripts/generate-pages.mjs`, avant `dev` et `build` : `skills/` (une page par skill, tirée de son `README.md` et de son frontmatter) et `reference/` (format des projets depuis `schemas/`, scripts depuis leurs en-têtes). Ces dossiers sont ignorés par git : modifier la source, jamais la page.
- **Galerie** : `npm run gallery` (lancé par `build`, avant les pages générées) construit `examples/orbe` avec les skills du dépôt dans `docs/public/galerie/`, lots de tickets compris (`scripts/example-tickets.mjs`, affichés par `<TicketPreview>` dans la galerie et la page générée `reference/tickets.mdx`). Le ticket d'évolution vient de `examples/orbe/evolution.patch`, appliqué à une copie : si une modification d'Orbe l'empêche de s'appliquer, le refaire comme son en-tête l'indique. La page `galerie.mdx` l'intègre avec `<GaleriePreview>` et `<GalerieLink>`, qui produisent des liens ordinaires préfixés, car ce sont des pages HTML autonomes, pas des routes Next.js.
- **Préfixe de chemin** : `DOCS_BASE_PATH`, vide en local comme sur Cloudflare Pages ; seul un hébergement sous un sous-chemin en a besoin. Next.js préfixe ses propres liens, mais pas ce que le navigateur charge lui-même (index de recherche, pages Markdown, galerie) : ceux-là passent par `basePath` de `lib/shared.ts`. `DOCS_SITE_URL` rend absolus les liens de `llms.txt` (en CI : la variable du dépôt, sinon `https://specfirst.pages.dev`).
- Vérifier une modification avec `npm run build` dans `docs/` : une page MDX invalide fait échouer le build.

## À ne pas faire

- Ne pas introduire de `.claude-plugin/`, `plugin.json` ou `marketplace.json` : ces formats lient le dépôt à un agent unique.
- Ne pas committer de `skills-lock.json`, `.claude/skills/` ni `.agents/skills/` : ce sont des artefacts des projets qui installent les skills.
- Ne rien ajouter au `package.json` de la racine qui ne serve pas à valider le dépôt.
- Ne pas créer de `CONTRIBUTING.md` : `README.md` et la documentation pour les humains, ce fichier pour les agents.
- Ne pas coder en dur un nom de skill dans `scripts/validate-skills.mjs`, `scripts/sync-shared.mjs` ni `commitlint.config.mjs` : le premier et le dernier lisent les skills de `skills/`, le deuxième lit `shared/manifest.json`.
- Ne pas réintroduire ce qui a été écarté : l'export vers Claude Design, les outils de migration des anciennes dispositions, l'hébergement Google Cloud (ni dans les skills ni dans la documentation).

## Validation

```bash
npm run validate          # structure, frontmatter, nommage, versions, copies de shared/, syntaxe des scripts
npm run sync:check        # copies de shared/ seules
npx skills add . --list   # découverte réelle par le CLI
npm ci && npm run lint:md # lint Markdown, version figée par le lockfile
npm run lint:commits      # messages des commits de la branche (Conventional Commits)
npm test                  # schémas, scripts des skills sur une copie de l'exemple, fichier des évaluations
npm run check             # validate, lint:md et test
cd docs && npm ci && npm run build   # site de documentation (pages générées, galerie, export statique)
```

Après toute modification d'une règle du validateur, la vérifier par un échec provoqué.

Les tests (`tests/*.test.mjs`, `node --test`, sans dépendance) lancent les scripts des skills sur une copie temporaire de `examples/orbe/`. Tout changement de comportement ou de message d'un script se reporte dans son test, dans le même commit. L'audit de l'exemple dans Chrome est ignoré si Chrome est absent (`CHROME_PATH` indique son chemin) ; la CI en dispose.

`evals/declenchement.json` associe des demandes au skill qui doit se déclencher (`null` : aucun). Il s'utilise à la main, avec un agent qui ne voit que les descriptions des skills, après toute modification d'une `description` : un cas qui change de skill est une régression. Un nouveau skill y entre avec au moins cinq cas, dont certains proches des skills voisins.

## Commits, branches et PR

- **[Conventional Commits](https://www.conventionalcommits.org/)**, en anglais : `type(portée): sujet`, sujet en minuscules, à l'impératif, sans point final. Types de `@commitlint/config-conventional` : `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `style`, `revert`.
- **Portée** : le skill concerné (`feat(ui-specs): …`, `fix(ui-audit): …`), `shared` pour `shared/`, `deps` pour les dépendances de l'outillage ; aucune portée pour un changement transverse (`ci: …`, `docs: …` pour le site de documentation). `commitlint.config.mjs` lit les skills dans `skills/` : une portée inconnue est refusée.
- **Commits atomiques** : un commit, un changement logique, qui passe `npm run check` à lui seul. Ne pas mêler un refactor et une fonctionnalité, ni deux skills sans lien. La modification d'un skill monte sa version et ajoute l'entrée du CHANGELOG dans le même commit (invariant 5).
- **Contrôles** : le hook `commit-msg` (husky, posé par `npm ci`) lance commitlint à chaque commit ; `npm run lint:commits` vérifie ceux de la branche ; la CI (workflow `Commits`) vérifie chaque commit de la PR et son titre.
- **Branches** : `<type>/<sujet-court>`, créées depuis `main` (`feat/clickable-flows`, `fix/capture-timeout`). Aucun commit direct sur `main`.
- **PR** : le titre suit Conventional Commits, car il devient le message du commit de squash sur `main` (suivi de « (#<numéro>) »), et les messages des commits de la PR en forment le corps. Fusion en squash uniquement ; GitHub supprime la branche après la fusion.
- **`main` est protégée** par le ruleset `.github/rulesets/main.json` (appliqué par un administrateur : `gh api -X POST repos/fpasquet/specfirst/rulesets --input .github/rulesets/main.json`, ou `PUT …/rulesets/<id>` pour le mettre à jour) : PR obligatoire, conversations résolues, contrôles requis à jour avec `main` (Structure, Découverte par le CLI, Lint Markdown, Tests, Conventional Commits), historique linéaire, ni force-push ni suppression. Un job renommé doit l'être aussi dans ce fichier, sinon la PR attend un contrôle qui n'arrive jamais.
- **Identité git** : `fpasquet <fab.pasquet@gmail.com>`, sans ligne `Co-Authored-By`.

`git push` et toute écriture distante nécessitent une confirmation explicite.
