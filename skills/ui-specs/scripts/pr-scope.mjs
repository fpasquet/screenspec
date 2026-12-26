#!/usr/bin/env node
/**
 * Portée d'une branche quand les specs vivent dans le dépôt de l'application (dossier specs/) : touche-t-elle les
 * specs, le code ou les deux ? Une évolution porte ses specs et son code dans la même PR (references/developpements.md
 * §3) : la CI s'en sert pour déployer la preview des specs dès qu'une PR les touche. Une équipe qui sépare specs et
 * code ajoute --strict, qui refuse une PR mélangée.
 *
 * Usage : node pr-scope.mjs <projet> [--base <ref>] [--strict] [--allow <chemin>,<chemin>]
 *
 *   <projet>   dossier des specs dans le dépôt (specs, ou le dossier du projet)
 *   --base     branche de destination de la PR (défaut : la branche par défaut, origin/HEAD) ; la comparaison part du
 *              point de départ de la branche (merge-base), comme le diff d'une PR, et porte sur les commits
 *   --strict   code de sortie 1 si la branche mélange specs et code (équipe qui les sépare)
 *   --allow    chemins neutres, comptés ni specs ni code (ex. --allow skills-lock.json,.gitignore)
 *
 * Affiche les fichiers par portée, puis « Scope: specs | code | mixed | none ». Dans GitHub Actions, écrit aussi
 * scope=<portée> et specs=true|false (la branche touche les specs) dans $GITHUB_OUTPUT.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { resolveBase } from './views.mjs';

const args = process.argv.slice(2);
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
const dir = args[0] && !args[0].startsWith('--') && resolve(args[0]);
if (!dir || !existsSync(dir)) {
  console.error('Usage: node pr-scope.mjs <projet> [--base <ref>] [--strict] [--allow <path>,<path>]');
  process.exit(2);
}
let base;
try {
  base = resolveBase(dir, valueOf('--base') ?? undefined);
} catch (e) {
  console.error(e.message);
  process.exit(2);
}
const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
const top = git('rev-parse', '--show-toplevel');
const prefix = relative(top, dir).split(sep).join('/');
if (!prefix) {
  console.error(`${args[0]} is the root of the repository: this script is for specs in a folder of the application repository.`);
  process.exit(2);
}
const allowed = (valueOf('--allow') ?? '').split(',').map((p) => p.trim().replace(/\/$/, '')).filter(Boolean);
const files = git('diff', '--name-only', '--no-renames', base.sha, 'HEAD').split('\n').filter(Boolean);
const inside = (path, folder) => path === folder || path.startsWith(`${folder}/`);
const specs = files.filter((f) => inside(f, prefix));
const neutral = files.filter((f) => !inside(f, prefix) && allowed.some((a) => inside(f, a)));
const code = files.filter((f) => !specs.includes(f) && !neutral.includes(f));
const scope = specs.length && code.length ? 'mixed' : specs.length ? 'specs' : code.length ? 'code' : 'none';

const list = (paths) => paths.slice(0, 10).join(', ') + (paths.length > 10 ? `, … (${paths.length - 10} more)` : '');
console.log(`Compared with ${base.ref} (${base.short}).`);
if (specs.length) console.log(`Specs (${prefix}/): ${specs.length} file(s)`);
if (code.length) console.log(`Code: ${code.length} file(s): ${list(code)}`);
if (neutral.length) console.log(`Neutral: ${list(neutral)}`);
const strict = args.includes('--strict');
if (scope === 'mixed' && strict) console.log(`This branch mixes specs and code, and --strict keeps them apart: specs go in their own pull request (only ${prefix}/), and the code in a pull request based on the specs branch.`);
console.log(`Scope: ${scope}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `scope=${scope}\nspecs=${specs.length > 0}\n`);
process.exit(scope === 'mixed' && strict ? 1 : 0);
