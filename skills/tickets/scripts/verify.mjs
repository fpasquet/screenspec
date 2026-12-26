#!/usr/bin/env node
/**
 * Vérification de fin de ticket : ce que les changements de la branche affaiblissent ou cachent, avant la PR
 * (references/livraison.md §3). Se lance depuis le dépôt, sur la branche du ticket.
 *
 * Usage : node verify.mjs [--base origin/main] [--strict] [--json]
 *
 * Compare la branche (commits et fichiers modifiés ou nouveaux, pas encore commités) à son point de départ depuis
 * --base (par défaut la branche par défaut d'origin, sinon main). Signale, ligne par ligne :
 *   - skip       test désactivé ou marqué à faire (it.skip, xit, test.todo, @Disabled, pytest.mark.skip…) ;
 *   - only       test isolé qui fait sauter les autres (it.only, fdescribe…) ;
 *   - removed    test supprimé, dont le nom ne réapparaît pas ailleurs dans les changements ;
 *   - asserts    fichier de test qui perd plus d'assertions qu'il n'en gagne ;
 *   - suppressed erreur de type ou de lint masquée (@ts-ignore, @ts-expect-error, eslint-disable, noqa, type: ignore) ;
 *   - swallowed  erreur avalée (catch vide, .catch(() => {}), except: pass) ;
 *   - todo       TODO, FIXME, XXX ou HACK ajouté dans le code.
 * Les instantanés modifiés (__snapshots__, .snap) sont une note : à relire, pas une faute.
 * Chaque ligne signalée se justifie dans la PR ou se corrige. Code de sortie 1 avec --strict s'il en reste une.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const args = process.argv.slice(2);
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
const tryGit = (...a) => {
  try {
    return git(...a).trim();
  } catch {
    return null;
  }
};

const root = tryGit('rev-parse', '--show-toplevel');
if (!root) {
  console.error('Usage: node verify.mjs [--base origin/main] [--strict] [--json]   (run it inside the git repository of the ticket)');
  process.exit(2);
}
process.chdir(root);
const originHead = tryGit('symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD');
const base = valueOf('--base') ?? [originHead, 'origin/main', 'main', 'master'].find((ref) => ref && tryGit('rev-parse', '--verify', '--quiet', ref));
const start = base && tryGit('merge-base', base, 'HEAD');
if (!start) {
  console.error(`No starting point found${base ? ` from ${base}` : ''}: pass --base <branch>.`);
  process.exit(2);
}

// ---------- Lignes ajoutées et retirées ----------
const CODE = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts', '.vue', '.svelte', '.py', '.go', '.rb', '.php', '.java', '.kt', '.swift', '.dart', '.cs', '.rs', '.feature', '.scala', '.ex', '.exs']);
const TEST = /(^|\/)(__tests__|tests?|spec|specs|e2e|cypress|playwright)\/|\.(test|spec|e2e)\.[cm]?[jt]sx?$|_test\.(go|py|rb|exs)$|(^|\/)test_[^/]*\.py$|Tests?\.(java|kt|cs|swift)$|\.feature$/;
const SNAPSHOT = /(^|\/)__snapshots__\/|\.snap$/;
const isCode = (file) => CODE.has(extname(file));
const isTest = (file) => isCode(file) && TEST.test(file);

const files = new Map(); // fichier → { added: [{ line, text }], removed: [text] }
const entry = (file) => files.get(file) ?? files.set(file, { added: [], removed: [] }).get(file);
let file = null;
let next = 0;
for (const line of git('diff', '--no-color', '--no-ext-diff', '-U0', '--find-renames', start).split('\n')) {
  if (line.startsWith('diff --git')) file = null;
  else if (line.startsWith('+++ ')) file = line === '+++ /dev/null' ? null : line.slice(6);
  else if (line.startsWith('--- ')) {
    if (line !== '--- /dev/null' && !file) file = line.slice(6); // fichier supprimé : ses lignes retirées comptent
  } else if (line.startsWith('@@')) next = Number(line.match(/\+(\d+)/)[1]);
  else if (file && line.startsWith('+')) entry(file).added.push({ line: next++, text: line.slice(1) });
  else if (file && line.startsWith('-')) entry(file).removed.push(line.slice(1));
}
for (const added of git('ls-files', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean)) {
  if (!existsSync(join(root, added))) continue;
  readFileSync(join(root, added), 'utf8')
    .split('\n')
    .forEach((text, i) => entry(added).added.push({ line: i + 1, text }));
}

// ---------- Règles ----------
const RULES = [
  ['skip', /\b(?:it|test|describe|context|suite|scenario)\.(?:skip|todo)\b|\b(?:xit|xtest|xdescribe|xcontext)\s*\(|@(?:Disabled|Ignore)\b|pytest\.mark\.(?:skip|xfail)\b|\bt\.Skip(?:Now|f)?\(|@skip\b|\bskip\s*:\s*true\b/, 'test disabled or left to do'],
  ['only', /\b(?:it|test|describe|context|suite)\.only\b|\b(?:fit|fdescribe|fcontext)\s*\(|@focus\b/, 'test isolated: the others no longer run'],
  ['suppressed', /@ts-(?:ignore|expect-error|nocheck)\b|eslint-disable|biome-ignore|#\s*type:\s*ignore|#\s*noqa\b|#\s*pylint:\s*disable|@SuppressWarnings|\/\/\s*nolint\b|#\[allow\(/, 'type or lint error hidden'],
  ['swallowed', /catch\s*(?:\([^)]*\))?\s*\{\s*\}|\.catch\(\s*(?:\(\s*\w*\s*\)|\w+)\s*=>\s*(?:\{\s*\}|undefined|null)\s*\)|except(?:\s+[\w.(), ]+)?\s*:\s*pass\b|rescue\s*(?:=>\s*\w+)?\s*;\s*end\b|_\s*=\s*err\b/, 'error swallowed'],
  ['todo', /\b(?:TODO|FIXME|XXX|HACK)\b/, 'TODO left in the code'],
];
const TEST_NAME = /^\s*(?:it|test|scenario|specify)(?:\.\w+)?\s*\(\s*(['"`])(.+?)\1|^\s*def\s+(test_\w+)|^\s*func\s+(Test\w+)|^\s*(?:Scenario|Scénario)(?: Outline)?\s*:\s*(.+?)\s*$/;
const ASSERT = /\bexpect\s*\(|\bassert[\w.]*\s*\(|\bassert\s|\.should\b|\bt\.(?:Error|Fatal|Fail)|\bThen\b|\bAlors\b/g;

const findings = [];
const notes = [];
const addedNames = new Set();
for (const [path, { added }] of files) if (isTest(path)) for (const { text } of added) {
  const m = text.match(TEST_NAME);
  if (m) addedNames.add((m[2] ?? m[3] ?? m[4] ?? m[5]).trim());
}
for (const [path, { added, removed }] of files) {
  if (SNAPSHOT.test(path)) {
    notes.push(`${path}: snapshot changed, read the diff before accepting it`);
    continue;
  }
  if (!isCode(path)) continue;
  for (const { line, text } of added) {
    for (const [kind, pattern, label] of RULES) {
      if (kind === 'todo' && isTest(path) && /\btest\.todo\b/.test(text)) continue;
      if ((kind === 'skip' || kind === 'only') && !isTest(path)) continue;
      if (pattern.test(text)) findings.push({ kind, where: `${path}:${line}`, label, text: text.trim().slice(0, 120) });
    }
  }
  if (!isTest(path)) continue;
  for (const text of removed) {
    const m = text.match(TEST_NAME);
    const name = m && (m[2] ?? m[3] ?? m[4] ?? m[5]).trim();
    if (name && !addedNames.has(name)) findings.push({ kind: 'removed', where: path, label: 'test removed', text: name.slice(0, 120) });
  }
  const count = (lines) => lines.reduce((n, text) => n + (text.match(ASSERT)?.length ?? 0), 0);
  const lost = count(removed) - count(added.map((a) => a.text));
  if (lost > 0) findings.push({ kind: 'asserts', where: path, label: `${lost} assertion(s) fewer than before`, text: '' });
}

// ---------- Rapport ----------
const changed = [...files.keys()];
if (args.includes('--json')) {
  console.log(JSON.stringify({ base, start, files: changed.length, tests: changed.filter(isTest).length, findings, notes }, null, 2));
} else {
  console.log(`Changes since ${base} (${start.slice(0, 7)}): ${changed.length} file(s), ${changed.filter(isTest).length} test file(s).`);
  if (findings.length) {
    console.log(`\nTo fix or justify in the pull request (${findings.length}):`);
    for (const f of findings) console.log(`  - ${f.kind}: ${f.where}: ${f.label}${f.text ? ` · ${f.text}` : ''}`);
  } else console.log('No test weakened, no error hidden, no TODO added.');
  for (const note of notes) console.log(`NOTE: ${note}`);
}
process.exit(args.includes('--strict') && findings.length ? 1 : 0);
