# screenspec

> Skills d'agents pour concevoir une interface **avant de la développer** : directions d'identité, specs UI maquettées, prototype cliquable et audit UX.

**En construction.** Ce dépôt reprend `specs-ui` (3.15.0) et `prototype-ui` (2.7.0) de [`fpasquet/skills`](https://github.com/fpasquet/skills). La migration suit [`PLAN.md`](PLAN.md) ; d'ici la version 1.0.0, les skills s'installent toujours depuis `fpasquet/skills`.

## 📦 Skills

| Skill | Rôle | État |
|---|---|---|
| [`ui-directions`](skills/ui-directions/README.md) | Trois propositions qui diffèrent par la disposition et le thème, à choisir ou combiner ; ou l'identité d'un site existant | 0.1.0 (phase 1) |
| [`ui-specs`](skills/ui-specs/README.md) | Specs maquettées en HTML + Tailwind : écrans desktop et mobile annotés, parcours, règles, points ouverts, publiées comme un site | 0.1.0 (phase 1) |
| [`ui-prototype`](skills/ui-prototype/README.md) | Prototype cliquable en HTML + Tailwind + Alpine.js, avec scénarios de test guidés et données simulées | 0.1.0 (phase 2) |
| `ui-audit` | Audit UX et accessibilité d'une interface existante : captures, contrôles automatiques, grille de qualité | Phase 7 |

Un _skill_ est un ensemble d'instructions réutilisables qui étend les capacités d'un agent : un dossier, un fichier `SKILL.md`, et au besoin des références, des gabarits et des scripts. Ces skills suivent la [spécification Agent Skills](https://agentskills.io) et s'installent avec le CLI [`skills`](https://github.com/vercel-labs/skills) vers la plupart des agents de code (Claude Code, Cursor, Codex, opencode…).

## ⚡ Installation

Dès la version 1.0.0 :

```bash
# Lister les skills disponibles sans rien installer
npx skills add fpasquet/screenspec --list

# Installer les skills de conception dans le dépôt qui contient les specs (l'application ou le dépôt de specs)
npx skills add fpasquet/screenspec --skill ui-directions ui-specs ui-prototype

# Globalement, pour tous vos projets
npx skills add fpasquet/screenspec --skill ui-directions ui-specs ui-prototype -g

# Mettre à jour les skills installés
npx skills update
```

### Versions épinglées, CI

Une installation en portée projet écrit un `skills-lock.json` à la racine du projet. C'est lui qu'on commite, et non les copies (`.claude/skills/`, `.agents/` sont à ignorer dans git) : toute l'équipe et la CI réinstallent les mêmes versions. Pour figer une version, épingler un tag ou un commit dans la source ; le lock garde alors une `ref` par skill :

```bash
npx skills add fpasquet/screenspec#v1.0.0 --skill ui-directions ui-specs ui-prototype -a claude-code -y --copy
```

Pour réinstaller depuis le lock (clone neuf, CI), `npx skills experimental_install` ne remplit que `.agents/skills/`. Un agent qui lit son propre dossier, comme Claude Code (`.claude/skills/`), passe par un petit script du projet qui relance `add` pour chaque source épinglée :

```js
// scripts/install-skills.mjs : skills de skills-lock.json, aux versions épinglées, dans .claude/skills/
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { skills } = JSON.parse(readFileSync('skills-lock.json', 'utf8'));
const groups = new Map();
for (const [name, { source, ref }] of Object.entries(skills)) {
  if (!ref) throw new Error(`${name} : pas de ref dans skills-lock.json, épingler un commit`);
  const key = `${source}#${ref}`;
  groups.set(key, [...(groups.get(key) ?? []), name]);
}
for (const [source, names] of groups) {
  const args = ['-y', 'skills', 'add', source, '--skill', ...names, '-a', 'claude-code', '-y', '--copy'];
  execFileSync('npx', args, { stdio: 'inherit' });
}
```

Le lancer avant toute commande qui appelle un script de skill (par exemple en tête de `npm run specs:build`, ou dans la CI qui déploie le site des specs). Pour ne pas recloner à chaque appel, noter l'empreinte (`computedHash`) des skills installés et ne réinstaller que lorsqu'elle diffère du lock.

### Dans le chat claude.ai

Les skills s'utilisent aussi depuis le chat claude.ai, sans Claude Code. Chaque skill s'importe en ZIP : Paramètres → Personnaliser → Skills → Ajouter → Importer un Skill. L'exécution de code doit être activée (Paramètres → Capacités).

```bash
cd skills && for s in ui-directions ui-specs ui-prototype; do zip -rq "../$s.zip" "$s"; done
```

Dans le chat, le projet se garde dans une archive `specs.zip`, à télécharger en fin de conversation et à joindre à la suivante, et chaque livrable est un fichier HTML autonome (`claude-ai.md`, dans les références de chaque skill).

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
npm run lint:commits      # messages des commits de la branche
```

[`schemas/`](schemas/) décrit le format des projets (`site.json`, `lot.json`, `prototype.json`, `.published.json`) et [`examples/orbe/`](examples/orbe/) en montre un, produit avec les trois skills. [`evals/declenchement.json`](evals/declenchement.json) liste des demandes et le skill attendu, pour vérifier les descriptions à la main.

L'outillage demande Node 22.12 ou plus ; les scripts des skills, Node 18 ou plus.

Chaque changement passe par une branche et une PR fusionnée en squash. Les commits sont atomiques et suivent [Conventional Commits](https://www.conventionalcommits.org/) (`feat(ui-specs): …`), contrôlés par commitlint à chaque commit et en CI, comme le titre de la PR. Le détail, pour les personnes comme pour les agents, est dans [`AGENTS.md`](AGENTS.md).

## 📄 Licence

[MIT](LICENSE)
