#!/usr/bin/env node
/**
 * Registre des décisions d'architecture (ADR) : un fichier par décision dans <projet>/requirements/decisions/
 * (references/decisions.md). Le cahier des charges les reprend toutes en 6.7 : build.mjs écrit leur index.
 *
 * Usage : node decisions.mjs <projet>/requirements [--code apps,packages] [--strict] [--json]
 *         node decisions.mjs <projet>/requirements --new "File de messages et workers"
 *
 * Sans option : écrit l'index (sources/generated/decisions.md), signale les incohérences du registre (nom de fichier,
 * numéro en double, statut, date, remplacement, sections) et les décisions citées dans le code :
 *   - un identifiant ADR qui n'existe pas (faute de frappe, décision jamais écrite) ;
 *   - une décision remplacée ou abandonnée que le code cite encore ;
 *   - une décision encore proposée : une personne l'accepte avant que le code qui l'applique soit fusionné.
 * Code analysé : --code (chemins depuis le dossier courant, séparés par des virgules), sinon, quand les specs sont dans
 * l'application (specs/requirements à la racine de son dépôt), tout ce dépôt hors de specs/. Les fichiers ignorés par
 * git, node_modules, dist… et le Markdown (l'export du cahier des charges cite toutes les décisions) sont écartés.
 * Code de sortie 1 si le registre est incohérent ; avec --strict (CI), aussi pour une citation signalée.
 *
 * --new "Titre" : crée decisions/ADR-NNN-<sujet>.md (numéro suivant) depuis templates/decision.md, au statut
 * « proposée », daté du jour. La personne l'accepte ; le statut passe alors à « acceptée ».
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADR_ID, DECISIONS_DIR, nextId, readDecisions, registerProblems, subject, writeDecisionsIndex } from './adr.mjs';

const args = process.argv.slice(2);
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
const root = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null;
if (!root || !existsSync(join(root, 'sources'))) {
  console.error('Usage: node decisions.mjs <projet>/requirements [--code apps,packages] [--strict] [--json]\n       node decisions.mjs <projet>/requirements --new "Titre"   (the folder must contain sources/)');
  process.exit(2);
}
const posix = (path) => path.split(sep).join('/');
const shown = (path) => posix(relative(process.cwd(), path)) || '.';

// ---------- --new : nouvelle décision proposée ----------
if (args.includes('--new')) {
  const title = valueOf('--new')?.trim();
  if (!title || title.startsWith('--')) {
    console.error('Usage: node decisions.mjs <projet>/requirements --new "Titre de la décision"');
    process.exit(2);
  }
  const id = nextId(readDecisions(root));
  const file = join(root, DECISIONS_DIR, `${id}-${subject(title)}.md`);
  const today = new Date();
  const date = [today.getDate(), today.getMonth() + 1].map((n) => String(n).padStart(2, '0')).join('/') + `/${today.getFullYear()}`;
  const template = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'templates', 'decision.md'), 'utf8');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, template.replace('{{ID}}', id).replace('{{TITLE}}', title).replace('{{DATE}}', date));
  console.log(`Created ${shown(file)}: ${id}, proposed, dated ${date}. Fill in its sections, then ask the person to accept it (status « acceptée »).`);
  process.exit(0);
}

// ---------- Registre ----------
const { decisions, written } = writeDecisionsIndex(root);
const { problems, notes } = registerProblems(decisions);
const byId = new Map(decisions.filter((d) => d.id).map((d) => [d.id, d]));
const counts = [...new Set(decisions.map((d) => d.status ?? '?'))].map((s) => `${decisions.filter((d) => (d.status ?? '?') === s).length} ${s}`);

// ---------- Code analysé ----------
const repoOf = (dir) => {
  try {
    return execFileSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
};
const within = (path, parent) => path === parent || path.startsWith(parent + sep);
const project = dirname(root);
const repo = repoOf(root);
// Specs dans l'application : <dépôt>/specs/requirements ; tout le dépôt hors de specs/ est le code
const specsInApp = Boolean(repo) && project === join(repo, 'specs');
const codeRoots = valueOf('--code') ? valueOf('--code').split(',').map((p) => resolve(p.trim())) : specsInApp ? [repo] : [];

const SKIP = new Set(['node_modules', '.git', 'dist', 'build', 'out', 'coverage', '.next', '.turbo', '.cache', '.agents', '.claude', 'vendor']);
const EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts', '.vue', '.svelte', '.py', '.go', '.rb', '.php', '.java', '.kt', '.swift', '.dart', '.cs', '.rs', '.feature', '.sql', '.prisma', '.graphql', '.yml', '.yaml', '.tf', '.toml']);
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return SKIP.has(e.name) ? [] : walk(path);
    return [path];
  });
/** Fichiers d'un dossier : ceux que git suit ou ne cache pas, sinon tout le dossier hors des dossiers de build. */
function listFiles(dir) {
  let files;
  try {
    const listed = execFileSync('git', ['-C', dir, 'ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
    files = listed.split('\0').filter(Boolean).map((p) => join(dir, p));
  } catch {
    files = walk(dir);
  }
  return files.filter((file) => EXTENSIONS.has(extname(file)) && !within(file, project) && !file.split(sep).some((part) => SKIP.has(part)) && existsSync(file));
}

const citations = new Map(); // id → [fichier:ligne]
let scanned = 0;
for (const codeRoot of codeRoots) {
  if (!existsSync(codeRoot)) {
    notes.push(`code folder not found, skipped: ${shown(codeRoot)}`);
    continue;
  }
  for (const file of statSync(codeRoot).isDirectory() ? listFiles(codeRoot) : [codeRoot]) {
    scanned++;
    const text = readFileSync(file, 'utf8');
    if (!text.includes('ADR-')) continue;
    text.split('\n').forEach((line, i) => {
      for (const m of line.matchAll(ADR_ID)) citations.set(m[0], [...(citations.get(m[0]) ?? []), `${shown(file)}:${i + 1}`]);
    });
  }
}
const flagged = []; // { id, kind, where }
for (const [id, where] of citations) {
  const d = byId.get(id);
  if (!d) flagged.push({ id, kind: 'unknown', where, message: `${id} is cited but not in the register` });
  else if (d.status === 'remplacée') flagged.push({ id, kind: 'replaced', where, message: `${id} is replaced${d.replacedBy ? ` by ${d.replacedBy}` : ''}: the code still follows it` });
  else if (d.status === 'abandonnée') flagged.push({ id, kind: 'abandoned', where, message: `${id} is abandoned: the code still follows it` });
  else if (d.status === 'proposée') flagged.push({ id, kind: 'proposed', where, message: `${id} is still proposed: a person accepts it before the code that applies it merges` });
}

// ---------- Rapport ----------
if (args.includes('--json')) {
  console.log(JSON.stringify({ decisions: decisions.map(({ sections, ...d }) => d), problems, notes, scanned, citations: Object.fromEntries(citations), flagged }, null, 2));
} else {
  console.log(`Decisions in ${shown(join(root, DECISIONS_DIR))}: ${decisions.length}${counts.length ? ` (${counts.join(', ')})` : ''}${written ? ', index written' : ''}.`);
  if (codeRoots.length) console.log(`Code: ${scanned} file(s) scanned, ${citations.size} decision(s) cited${citations.size ? ` (${[...citations.keys()].sort().join(', ')})` : ''}.`);
  else console.log('Code: not scanned, the specs are not in the application (specs/requirements at the root of its repository). Pass --code with a clone of the application.');
  if (problems.length) {
    console.log(`\nRegister problems (${problems.length}):`);
    problems.forEach((p) => console.log(`  - ${p}`));
  }
  if (flagged.length) {
    console.log(`\nIn the code (${flagged.length}):`);
    for (const f of flagged) console.log(`  - ${f.message} (${f.where.slice(0, 3).join(', ')}${f.where.length > 3 ? ', …' : ''})`);
  }
  for (const note of notes) console.log(`NOTE: ${note}`);
  if (!problems.length && !flagged.length) console.log('No problem found.');
}
process.exit(problems.length || (args.includes('--strict') && flagged.length) ? 1 : 0);
