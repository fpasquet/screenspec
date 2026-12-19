# screenspec

> Skills d'agents pour concevoir une interface **avant de la développer** : directions d'identité, specs UI maquettées et prototype cliquable, puis audit une fois l'interface en ligne.

📖 **Documentation** : [screenspec.pages.dev](https://screenspec.pages.dev/), avec la méthode, chaque skill, la galerie (exemple Orbe) et le format des projets. Pour un agent : [`llms.txt`](https://screenspec.pages.dev/llms.txt).

Ces skills reprennent `specs-ui` (3.15.0) et `prototype-ui` (2.7.0) de [`fpasquet/skills`](https://github.com/fpasquet/skills), sous de nouveaux noms : le format des projets ne change pas, et un projet existant se reprend tel quel. La migration suit [`PLAN.md`](PLAN.md).

## 📦 Skills

| Skill | Rôle | État |
|---|---|---|
| [`ui-directions`](skills/ui-directions/README.md) | Trois propositions qui diffèrent par la disposition et le thème, à choisir ou combiner ; ou l'identité d'un site existant | 1.0.4 |
| [`ui-specs`](skills/ui-specs/README.md) | Specs maquettées en HTML + Tailwind : écrans desktop et mobile annotés, parcours, règles, points ouverts, publiées comme un site | 1.1.2 |
| [`ui-prototype`](skills/ui-prototype/README.md) | Prototype cliquable en HTML + Tailwind + Alpine.js, avec scénarios de test guidés et données simulées | 1.1.2 |
| [`ui-audit`](skills/ui-audit/README.md) | Audit UX et accessibilité d'une interface existante : contrôles automatiques en desktop et mobile, captures, grille de qualité, rapport priorisé | 0.1.1 |

Un _skill_ est un ensemble d'instructions réutilisables qui étend les capacités d'un agent : un dossier, un fichier `SKILL.md`, et au besoin des références, des gabarits et des scripts. Ces skills suivent la [spécification Agent Skills](https://agentskills.io) et s'installent avec le CLI [`skills`](https://github.com/vercel-labs/skills) vers la plupart des agents de code (Claude Code, Cursor, Codex, opencode…).

## ⚡ Installation

```bash
# Lister les skills disponibles sans rien installer
npx skills add fpasquet/screenspec --list

# Installer les skills de conception dans le dépôt qui contient les specs (l'application ou le dépôt de specs)
npx skills add fpasquet/screenspec --skill ui-directions ui-specs ui-prototype

# Globalement, pour tous vos projets
npx skills add fpasquet/screenspec --skill ui-directions ui-specs ui-prototype -g

# Auditer une interface existante (site, application, prototype)
npx skills add fpasquet/screenspec --skill ui-audit

# Mettre à jour les skills installés
npx skills update
```

Pour les versions épinglées (`skills-lock.json`), la réinstallation en CI et l'import dans le chat claude.ai, voir [Installation](https://screenspec.pages.dev/docs/demarrage/installation/) dans la documentation.

## 🔗 Avec les autres skills de `fpasquet/skills`

Le format des projets (`<projet>/ui/`, `<projet>/prototype/`) est un contrat stable : `requirements-doc` en tire le cahier des charges, et `design-system` copie les tokens des specs dans l'application.

```bash
npx skills add fpasquet/skills --skill requirements-doc design-system
```

## 🛠️ Développement

```bash
npm ci
npm run validate          # structure, frontmatter, versions, copies de shared/, syntaxe des scripts
npm run sync              # recopie shared/ dans les skills (npm run sync:check pour vérifier)
npm run lint:md
npm test                  # schémas et scripts des skills sur l'exemple examples/orbe
npm run example           # construit l'exemple pour la galerie (docs/public/galerie/)
cd docs && npm ci && npm run dev   # documentation en local (npm run build : site complet, avec la galerie)
npm run lint:commits      # messages des commits de la branche
```

[`schemas/`](schemas/) décrit le format des projets (`site.json`, `lot.json`, `prototype.json`, `.published.json`) et [`examples/orbe/`](examples/orbe/) en montre un, produit avec les trois skills. [`evals/declenchement.json`](evals/declenchement.json) associe des demandes au skill attendu, pour vérifier les descriptions à la main.

L'outillage demande Node 22.12 ou plus ; les scripts des skills, Node 18 ou plus.

La documentation est publiée sur Cloudflare Pages à chaque push sur `main` (`.github/workflows/docs.yml`). Elle demande deux secrets du dépôt, `CLOUDFLARE_API_TOKEN` (droit « Cloudflare Pages : Edit ») et `CLOUDFLARE_ACCOUNT_ID` ; le projet `screenspec` est créé au premier déploiement. Pour un domaine personnalisé, ou si Cloudflare a suffixé le nom du projet, renseigner la variable `DOCS_SITE_URL`.

Chaque changement passe par une branche et une PR fusionnée en squash. Les commits sont atomiques et suivent [Conventional Commits](https://www.conventionalcommits.org/) (`feat(ui-specs): …`) ; commitlint les contrôle à chaque commit et en CI, ainsi que le titre de la PR. Le détail, pour les personnes comme pour les agents, est dans [`AGENTS.md`](AGENTS.md).

## 📄 Licence

[MIT](LICENSE)
