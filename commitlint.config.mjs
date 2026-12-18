// Conventional Commits : types et règles de @commitlint/config-conventional. La portée, facultative, nomme
// un skill (lu dans skills/, jamais codé ici) ou une partie commune du dépôt.
import { existsSync, readdirSync } from 'node:fs';

const skillsDir = new URL('./skills/', import.meta.url);
const skills = existsSync(skillsDir)
  ? readdirSync(skillsDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name)
  : [];

export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // shared : fichiers communs de shared/ ; deps : dépendances de l'outillage
    'scope-enum': [2, 'always', [...skills, 'shared', 'deps']],
  },
};
