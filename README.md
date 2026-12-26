# specfirst

> Skills d'agents qui produisent les documents d'un projet **à partir de ses specs** : directions d'identité, specs UI maquettées et cliquables, cahier des charges et tickets, puis le design system de l'application, l'audit une fois l'interface en ligne, et la gouvernance des agents qui développent. Les specs restent la source : chaque document en est tiré, et suit leurs changements pendant les développements.

Anciennement `screenspec` : l'ancienne adresse du dépôt redirige vers celle-ci.

📖 **Documentation** : [specfirst.pages.dev](https://specfirst.pages.dev/), avec la méthode, chaque skill, le travail par tickets, la galerie (exemple Orbe) et le format des projets. Pour un agent : [`llms.txt`](https://specfirst.pages.dev/llms.txt).

🎨 **Tailwind CSS v4** : `ui-directions`, `ui-specs` et `design-system` reposent sur Tailwind CSS v4. Les tokens sont un bloc `@theme`, et les maquettes sont écrites avec ses classes, sans rien installer : Tailwind est chargé depuis un CDN. L'application doit être en Tailwind CSS v4 pour reprendre ces tokens et ces classes tels quels ; `design-system` y migre au besoin des styles en Tailwind v3 ou en CSS modules. Seul `ui-audit` fonctionne sur n'importe quelle interface.

## 📦 Skills

| Skill | Rôle | État |
|---|---|---|
| [`ui-directions`](skills/ui-directions/README.md) | Brief du projet, puis trois propositions qui diffèrent par la disposition et le thème, à choisir ou combiner ; pour un site, une application mobile ou desktop ; ou l'identité d'un site existant | 2.1.5 |
| [`ui-specs`](skills/ui-specs/README.md) | Specs maquettées en HTML + Tailwind pour un site responsive, une application mobile ou desktop : brief du projet, écrans annotés, parcours cliquables pour les tests utilisateurs et les démos, règles, points ouverts, publiées comme un site dont l'accueil résume les changements à venir | 7.9.0 |
| [`requirements-doc`](skills/requirements-doc/README.md) | Cahier des charges technique de l'équipe de développement, à partir des specs, qui restent la référence fonctionnelle : exigences non fonctionnelles, architecture et stack validées, infrastructure, risques, registre des décisions d'architecture (ADR) cité par le code, export vers l'application | 9.0.1 |
| [`tickets`](skills/tickets/README.md) | Tickets dans n'importe quel outil de suivi (GitHub, GitLab, Jira, Linear, Trello, fichiers Markdown), selon ses conventions : créer, envoyer ceux que donnent les specs, prendre, finir, faire la rétro d'une PR, trier | 3.2.1 |
| [`design-system`](skills/design-system/README.md) | Design system de l'application React avec Tailwind CSS v4 : copie des tokens des specs, classes sémantiques, composants shadcn/ui ou daisyUI, Storybook | 2.0.4 |
| [`ui-audit`](skills/ui-audit/README.md) | Audit UX et accessibilité d'une interface existante : contrôles automatiques aux formats de la cible (site, application mobile ou desktop), captures, grille de qualité, rapport priorisé ; recette de conformité aux maquettes, parcours à blanc, tests utilisateurs | 0.7.1 |
| [`governance`](skills/governance/README.md) | Gouvernance d'un dépôt où des agents développent à partir des specs : constitution `AGENTS.md` et règles des dossiers, prêt et terminé reliés aux identifiants des specs, registre des apprentissages (LRN), règle des deux erreurs, audit mensuel | 0.1.1 |

Un _skill_ est un ensemble d'instructions réutilisables qui étend les capacités d'un agent : un dossier, un fichier `SKILL.md`, et au besoin des références, des gabarits et des scripts. Ces skills suivent la [spécification Agent Skills](https://agentskills.io) et s'installent avec le CLI [`skills`](https://github.com/vercel-labs/skills) vers la plupart des agents de code (Claude Code, Cursor, Codex, opencode…).

## ⚡ Installation

```bash
# Lister les skills disponibles sans rien installer
npx skills add fpasquet/specfirst --list

# Installer les skills de conception dans le dépôt qui contient les specs (l'application ou le dépôt de specs)
npx skills add fpasquet/specfirst --skill ui-directions ui-specs

# Globalement, pour tous vos projets
npx skills add fpasquet/specfirst --skill ui-directions ui-specs -g

# Le cahier des charges de l'équipe de développement, tiré des specs
npx skills add fpasquet/specfirst --skill requirements-doc

# Les tickets, dans l'outil de suivi de l'équipe (GitHub, GitLab, Jira, Linear, Trello…)
npx skills add fpasquet/specfirst --skill tickets

# Dans l'application : design system tiré des tokens des specs
npx skills add fpasquet/specfirst --skill design-system

# Auditer une interface existante (site, application, maquettes des specs)
npx skills add fpasquet/specfirst --skill ui-audit

# Dans l'application : constitution des agents, apprentissages, audit des règles
npx skills add fpasquet/specfirst --skill governance

# Mettre à jour les skills installés
npx skills update
```

Pour les versions épinglées (`skills-lock.json`), la réinstallation en CI et l'import dans le chat claude.ai, voir [Installation](https://specfirst.pages.dev/docs/demarrage/installation/) dans la documentation.

`ui-prototype` a été retiré : le parcours cliquable de `ui-specs` le remplace, sans troisième rendu des écrans à tenir à jour. Sa dernière version (4.0.0) s'installe encore à son commit, [958467e](https://github.com/fpasquet/specfirst/tree/958467e/skills/ui-prototype).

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

[`schemas/`](schemas/) décrit le format des projets (`site.json`, `feature.json`, `.published.json`, `tickets.json`…) et [`examples/orbe/`](examples/orbe/) en montre un : propositions, specs et audit, dont la documentation tire aussi les lots de tickets ; [`examples/orbe-mobile/`](examples/orbe-mobile/), la même application en version mobile. [`evals/declenchement.json`](evals/declenchement.json) associe des demandes au skill attendu, pour vérifier les descriptions à la main.

L'outillage demande Node 22.12 ou plus ; les scripts des skills, Node 18 ou plus.

Chaque changement passe par une branche et une PR fusionnée en squash. Les commits sont atomiques et suivent [Conventional Commits](https://www.conventionalcommits.org/) (`feat(ui-specs): …`) ; commitlint les contrôle à chaque commit et en CI, ainsi que le titre de la PR. Le détail, pour les personnes comme pour les agents, est dans [`AGENTS.md`](AGENTS.md).

## 📄 Licence

[MIT](LICENSE)
