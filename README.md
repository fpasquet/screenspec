# screenspec

> Skills d'agents pour concevoir une interface **avant de la développer** : directions d'identité, specs UI maquettées, prototype cliquable et audit UX.

**En construction.** Ce dépôt reprend `specs-ui` (3.15.0) et `prototype-ui` (2.7.0) de [`fpasquet/skills`](https://github.com/fpasquet/skills). La migration suit [`PLAN.md`](PLAN.md) ; d'ici la version 1.0.0, les skills s'installent toujours depuis `fpasquet/skills`.

## 📦 Skills

| Skill | Rôle | État |
|---|---|---|
| `ui-directions` | Trois propositions qui diffèrent par la disposition et le thème, à choisir ou combiner ; ou l'identité d'un site existant | Phase 1 |
| `ui-specs` | Specs maquettées en HTML + Tailwind : écrans desktop et mobile annotés, parcours, règles, points ouverts, publiées comme un site | Phase 1 |
| `ui-prototype` | Prototype cliquable en HTML + Tailwind + Alpine.js, avec scénarios de test guidés et données simulées | Phase 2 |
| `ui-audit` | Audit UX et accessibilité d'une interface existante : captures, contrôles automatiques, grille de qualité | Phase 7 |

Un _skill_ est un ensemble d'instructions réutilisables qui étend les capacités d'un agent : un dossier, un fichier `SKILL.md`, et au besoin des références, des gabarits et des scripts. Ces skills suivent la [spécification Agent Skills](https://agentskills.io) et s'installent avec le CLI [`skills`](https://github.com/vercel-labs/skills) vers la plupart des agents de code (Claude Code, Cursor, Codex, opencode…).

## ⚡ Installation

Dès la version 1.0.0 :

```bash
# Lister les skills disponibles sans rien installer
npx skills add fpasquet/screenspec --list

# Installer les skills de conception
npx skills add fpasquet/screenspec --skill ui-directions ui-specs ui-prototype
```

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
```

Les règles pour les agents qui modifient ce dépôt sont dans [`AGENTS.md`](AGENTS.md).

## 📄 Licence

[MIT](LICENSE)
