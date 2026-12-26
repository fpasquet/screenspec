/**
 * Registres de la gouvernance, partagés par learnings.mjs et audit.mjs : apprentissages (LRN), fichiers du dépôt,
 * dates des décisions (ADR) que tient le skill requirements-doc.
 *
 * Un fichier par apprentissage, docs/learnings/LRN-007-cle-de-cache.md (templates/learning.md) :
 *   # LRN-007 · Titre court
 *   - **Date** : 14/10/2026
 *   - **Domaine** : Paiement
 *   - **Répétée le** : 02/11/2026          (facultatif : la même erreur est revenue, une règle s'impose)
 *   - **Règle** : apps/api/AGENTS.md        (facultatif : le fichier de règles qui la cite)
 *   ## Contexte · ## Leçon · ## Où vérifier
 */
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';

export const LEARNINGS_DIR = 'docs/learnings';
export const LRN_ID = /(?<![\w-])LRN-\d{3}(?![\w-])/g;
const FILE = /^LRN-(\d{3})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const REQUIRED = ['Contexte', 'Leçon'];
const RECOMMENDED = ['Où vérifier'];
export const INDEX_START = '<!-- learnings:index -->';
export const INDEX_END = '<!-- /learnings:index -->';

export const posix = (path) => path.split(sep).join('/');
const field = (text, label) => text.match(new RegExp(`^[-*] +\\*\\*${label}\\*\\* *: *(.+?) *$`, 'mi'))?.[1] ?? null;

// ---------- Dates JJ/MM/AAAA ----------
export const DATE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
export const formatDate = (d) => [d.getDate(), d.getMonth() + 1].map((n) => String(n).padStart(2, '0')).join('/') + `/${d.getFullYear()}`;
/** Date JJ/MM/AAAA en jour UTC, ou null. */
export function parseDate(text) {
  const m = (text ?? '').trim().match(DATE);
  if (!m) return null;
  const date = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  return date.getUTCDate() === +m[1] && date.getUTCMonth() === +m[2] - 1 ? date : null;
}
/** Date JJ/MM/AAAA d'un jour UTC. */
export const showDate = (d) => formatDate(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
export const daysBetween = (from, to) => Math.round((to - from) / 86400000);
/** Aujourd'hui en jour UTC, ou la date JJ/MM/AAAA donnée (tests). */
export const today = (given) => parseDate(given) ?? parseDate(formatDate(new Date()));

/** Sujet d'un titre pour le nom de fichier : minuscules, sans accents, au plus six mots reliés par des tirets. */
export const subject = (title) =>
  title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .split('-')
    .slice(0, 6)
    .join('-') || 'apprentissage';

// ---------- Fichiers du dépôt ----------
export const SKIP = new Set(['node_modules', '.git', 'dist', 'build', 'out', 'coverage', '.next', '.turbo', '.cache', '.agents', '.claude', 'vendor']);
const TEXT = new Set(['.md', '.mdx', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts', '.vue', '.svelte', '.py', '.go', '.rb', '.php', '.java', '.kt', '.swift', '.dart', '.cs', '.rs', '.feature', '.sql', '.prisma', '.graphql', '.yml', '.yaml', '.tf', '.toml', '.json', '.sh']);

export function repoRoot(dir) {
  try {
    return execFileSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}
const walk = (root, dir = root) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return SKIP.has(e.name) ? [] : walk(root, path);
    return [posix(relative(root, path))];
  });
/** Fichiers du dépôt, chemins relatifs : ceux que git suit ou ne cache pas, sinon tout hors des dossiers de build. */
export function repoFiles(root) {
  let files;
  try {
    const listed = execFileSync('git', ['-C', root, 'ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
    files = listed.split('\0').filter(Boolean);
  } catch {
    files = walk(root);
  }
  return files.filter((file) => !file.split('/').some((part) => SKIP.has(part)) && existsSync(join(root, file)));
}
export const isText = (file) => TEXT.has(extname(file)) || /(^|\/)(AGENTS|CLAUDE|GEMINI)\.md$/.test(file);

// ---------- Apprentissages ----------
/** Apprentissages du registre, dans l'ordre de leur numéro (fichiers .md du dossier, hors README.md). */
export function readLearnings(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith('.md') && file !== 'README.md')
    .sort()
    .map((file) => {
      const text = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, '');
      const heading = text.match(/^# +(LRN-\d{3}) +· +(.+?) *$/m);
      const sections = new Map();
      for (const part of text.split(/^(?=## )/m).slice(1)) sections.set(part.match(/^## +(.+?) *$/m)[1], part.replace(/^## .*\n?/, '').trim());
      return {
        file,
        number: file.match(FILE)?.[1] ?? null,
        id: heading?.[1] ?? null,
        title: heading?.[2] ?? null,
        date: field(text, 'Date'),
        domain: field(text, 'Domaine'),
        repeated: field(text, 'Répétée le'),
        rule: field(text, 'Règle')?.replace(/^`|`$/g, '') ?? null,
        placeholders: (text.match(/\{\{[^}]*\}\}/g) ?? []).length,
        sections,
      };
    });
}

/** Numéro suivant : le plus haut plus un ; un numéro n'est jamais réattribué. */
export const nextId = (learnings) => `LRN-${String(Math.max(0, ...learnings.map((l) => +(l.number ?? l.id?.slice(4) ?? 0))) + 1).padStart(3, '0')}`;

/**
 * Incohérences du registre : nom et titre, numéros en double, date, sections, gabarit, règle introuvable ou qui ne
 * cite pas l'apprentissage. `root` (racine du dépôt) sert à vérifier le fichier de la règle.
 */
export function registerProblems(learnings, { root, where = LEARNINGS_DIR } = {}) {
  const problems = [];
  const notes = [];
  const byId = new Map();
  for (const l of learnings) {
    const path = `${where}/${l.file}`;
    if (!l.number) problems.push(`${path}: the file name must be LRN-NNN-<subject>.md (three digits, lowercase subject)`);
    if (!l.id) {
      problems.push(`${path}: the first heading must be "# LRN-NNN · <title>"`);
      continue;
    }
    if (l.number && l.id !== `LRN-${l.number}`) problems.push(`${path}: its heading says ${l.id}, its file name LRN-${l.number}`);
    if (byId.has(l.id)) problems.push(`${l.id} is used twice: ${where}/${byId.get(l.id).file} and ${path} (renumber the newer one)`);
    else byId.set(l.id, l);
  }
  for (const l of byId.values()) {
    if (!parseDate(l.date)) problems.push(`${l.id}: date "${l.date ?? ''}" is not written JJ/MM/AAAA`);
    if (l.repeated && !parseDate(l.repeated)) problems.push(`${l.id}: "Répétée le" "${l.repeated}" is not written JJ/MM/AAAA`);
    if (!l.domain) notes.push(`${l.id}: no domain (- **Domaine** : …), the index groups nothing for it`);
    const missing = REQUIRED.filter((name) => !l.sections.get(name));
    if (missing.length) problems.push(`${l.id}: missing or empty section(s): ${missing.join(', ')}`);
    const advised = RECOMMENDED.filter((name) => !l.sections.get(name));
    if (advised.length) notes.push(`${l.id}: no "${advised.join('", "')}" section, where to check it in the code`);
    if (l.placeholders) problems.push(`${l.id}: ${l.placeholders} template placeholder(s) {{…}} left, write them or remove them`);
    if (l.rule && root) {
      const ruleFile = join(root, l.rule.split('#')[0].trim().split(' ')[0]);
      if (!existsSync(ruleFile)) problems.push(`${l.id}: its rule file "${l.rule}" does not exist`);
      else if (!readFileSync(ruleFile, 'utf8').match(new RegExp(`(?<![\\w-])${l.id}(?![\\w-])`))) problems.push(`${l.id}: its rule file "${l.rule}" does not cite ${l.id}: name it next to the rule`);
    }
  }
  const numbers = [...byId.keys()].map((id) => +id.slice(4)).sort((a, b) => a - b);
  const gaps = numbers.length ? Array.from({ length: numbers.at(-1) }, (_, i) => i + 1).filter((n) => !numbers.includes(n)) : [];
  if (gaps.length) notes.push(`numbers not in the register: ${gaps.map((n) => `LRN-${String(n).padStart(3, '0')}`).join(', ')} (pruned or never written; never reuse them)`);
  return { problems, notes, byId };
}

/** Apprentissages revenus une deuxième fois sans être devenus une règle. */
export const repeatedWithoutRule = (learnings) => learnings.filter((l) => l.id && l.repeated && !l.rule);

/** Index du registre : tableau des apprentissages, la règle quand il en est devenu une. */
export function learningsIndex(learnings) {
  const valid = learnings.filter((l) => l.id && l.title);
  const head = `${INDEX_START}\n<!-- Généré par learnings.mjs depuis les fichiers de ce dossier : ne pas modifier entre ces marques. -->\n\n`;
  if (!valid.length) return `${head}Aucun apprentissage n'est encore enregistré.\n\n${INDEX_END}`;
  const rule = (l) => (l.rule ? `\`${l.rule}\`` : l.repeated ? `**à écrire** (répétée le ${l.repeated})` : '');
  const rows = valid.map((l) => `| [${l.id}](${l.file}) | ${l.title.replace(/\|/g, '\\|')} | ${l.domain ?? ''} | ${l.date ?? ''} | ${rule(l)} |`);
  return `${head}| N° | Apprentissage | Domaine | Date | Règle |\n|---|---|---|---|---|\n${rows.join('\n')}\n\n${INDEX_END}`;
}

const README = `# Apprentissages (LRN)

Un fichier par apprentissage : piège découvert, bug résolu, erreur d'un agent ou méthode à reprendre. Chacun dit la situation, ce qu'il faut en retenir et où le vérifier dans le code. Il s'écrit dans la PR qui le découvre ; un numéro ne sert qu'une fois. Une erreur qui revient une deuxième fois devient une règle, dans le fichier de règles du dossier concerné, qui cite l'apprentissage.

Lire l'index avant de reprendre un sujet : les apprentissages de son domaine.

`;

/** Écrit l'index dans README.md (entre ses marques, ou crée le fichier) s'il a changé. */
export function writeLearningsIndex(dir, learnings) {
  const file = join(dir, 'README.md');
  const index = learningsIndex(learnings);
  const current = existsSync(file) ? readFileSync(file, 'utf8') : null;
  let next;
  if (current === null) next = `${README}${index}\n`;
  else if (current.includes(INDEX_START) && current.includes(INDEX_END)) next = current.slice(0, current.indexOf(INDEX_START)) + index + current.slice(current.indexOf(INDEX_END) + INDEX_END.length);
  else next = `${current.trimEnd()}\n\n## Index\n\n${index}\n`;
  if (next === current) return false;
  writeFileSync(file, next);
  return true;
}

/**
 * Citations d'apprentissages dans le dépôt (code, Markdown, fichiers de règles), hors du registre lui-même.
 * Renvoie Map id → [fichier:ligne].
 */
export function citations(root, files, registerDir) {
  const register = posix(relative(root, registerDir));
  const found = new Map();
  for (const file of files) {
    if (!isText(file) || file === register || file.startsWith(`${register}/`) || lstatSync(join(root, file)).isSymbolicLink()) continue;
    const text = readFileSync(join(root, file), 'utf8');
    if (!text.includes('LRN-')) continue;
    text.split('\n').forEach((line, i) => {
      for (const m of line.matchAll(LRN_ID)) found.set(m[0], [...(found.get(m[0]) ?? []), `${file}:${i + 1}`]);
    });
  }
  return found;
}

/** Dossier du registre : celui donné, sinon docs/learnings, sinon le premier dossier qui contient des LRN-NNN-*.md. */
export function findLearningsDir(root, files, given) {
  if (given) return join(root, given);
  if (existsSync(join(root, LEARNINGS_DIR))) return join(root, LEARNINGS_DIR);
  const hit = files.find((f) => /(^|\/)LRN-\d{3}-[^/]*\.md$/.test(f));
  return hit ? join(root, hit.split('/').slice(0, -1).join('/')) : null;
}

// ---------- Décisions (registre de requirements-doc) ----------
/** Dossiers decisions/ qui contiennent des ADR-NNN-*.md, avec leur nombre et la date la plus récente. */
export function decisionRegisters(root, files) {
  const byDir = new Map();
  for (const f of files.filter((f) => /(^|\/)decisions\/ADR-\d{3}-[^/]*\.md$/.test(f))) {
    const dir = f.split('/').slice(0, -1).join('/');
    const date = parseDate(field(readFileSync(join(root, f), 'utf8'), 'Date'));
    const entry = byDir.get(dir) ?? { dir, count: 0, last: null };
    entry.count++;
    if (date && (!entry.last || date > entry.last)) entry.last = date;
    byDir.set(dir, entry);
  }
  return [...byDir.values()];
}
