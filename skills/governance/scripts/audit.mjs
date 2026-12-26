#!/usr/bin/env node
/**
 * Partie mécanique de l'audit de la gouvernance (references/audit.md) : constitution, fichiers de règles, registres.
 * La relecture (règles périmées ou contradictoires, apprentissages devenus faux) reste à faire : le rapport la rappelle.
 *
 * Usage : node audit.mjs [<dépôt>] [--learnings docs/learnings] [--stale-days 60] [--strict] [--json]
 *         node audit.mjs [<dépôt>] --record        (inscrit la date du jour dans « Dernier audit » de docs/gouvernance.md)
 *
 * Problèmes (code de sortie 1 avec --strict, pour la CI) :
 *   - aucune constitution (AGENTS.md, sinon CLAUDE.md, à la racine) ;
 *   - gabarit non rempli ({{…}}) ou lien relatif cassé dans un fichier de règles (AGENTS.md, CLAUDE.md, GEMINI.md) ;
 *   - registre des apprentissages incohérent, ou apprentissage cité mais absent du registre.
 * Signaux d'alarme (jamais bloquants) :
 *   - constitution de plus de 150 lignes, fichier de règles d'un dossier de plus de 100 lignes ;
 *   - pas de définition de prêt ou de terminé dans la constitution ;
 *   - CLAUDE.md à côté d'un AGENTS.md sans y renvoyer : deux consignes qui divergeront ;
 *   - apprentissage revenu une deuxième fois sans être devenu une règle ;
 *   - registre (apprentissages, décisions) sans nouvelle entrée depuis --stale-days jours (60 par défaut) ;
 *   - dernier audit (docs/gouvernance.md) il y a plus de 35 jours.
 * --today JJ/MM/AAAA remplace la date du jour (tests).
 */
import { existsSync, lstatSync, readFileSync, readlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { citations, daysBetween, decisionRegisters, findLearningsDir, parseDate, posix, readLearnings, registerProblems, repeatedWithoutRule, repoFiles, repoRoot, showDate, today } from './registers.mjs';

const args = process.argv.slice(2);
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
const start = resolve(args[0] && !args[0].startsWith('--') ? args[0] : '.');
const root = repoRoot(start) ?? start;
const now = today(valueOf('--today'));
const staleDays = Number(valueOf('--stale-days') ?? 60);
const AUDIT_EVERY = 35;
const GUIDE = 'docs/gouvernance.md';
const LAST_AUDIT = /^(.*\*\*Dernier audit\*\* *: *)(.*?) *$/m;

// ---------- --record : audit fait ----------
if (args.includes('--record')) {
  const file = join(root, GUIDE);
  if (!existsSync(file)) {
    console.error(`${GUIDE} not found: copy templates/gouvernance.md there first.`);
    process.exit(2);
  }
  const text = readFileSync(file, 'utf8');
  const date = showDate(now);
  writeFileSync(file, LAST_AUDIT.test(text) ? text.replace(LAST_AUDIT, `$1${date}`) : `${text.trimEnd()}\n\n- **Dernier audit** : ${date}\n`);
  console.log(`Last audit recorded in ${GUIDE}: ${date}.`);
  process.exit(0);
}

const problems = [];
const alarms = [];
const notes = [];
const files = repoFiles(root);
const read = (file) => readFileSync(join(root, file), 'utf8');
const lines = (text) => text.replace(/\n+$/, '').split('\n').length;
const RULE_FILE = /(^|\/)(AGENTS|CLAUDE|GEMINI)\.md$/;

// ---------- Constitution ----------
const constitution = ['AGENTS.md', 'CLAUDE.md'].find((f) => existsSync(join(root, f)));
let summary = [];
if (!constitution) problems.push('no constitution: write AGENTS.md at the root of the repository (templates/AGENTS.md)');
else {
  const text = read(constitution);
  const n = lines(text);
  summary.push(`Constitution: ${constitution}, ${n} lines.`);
  if (n > 150) alarms.push(`${constitution} has ${n} lines (over 150): move the rules of one folder into that folder's AGENTS.md, and drop what a tool already enforces`);
  else if (n > 100) notes.push(`${constitution} has ${n} lines: keep it under 100`);
  if (!/^#{1,3} .*(Prêt|Ready)/im.test(text)) alarms.push(`${constitution} has no definition of ready (a "## Prêt" section): when a ticket can be taken`);
  if (!/^#{1,3} .*(Terminé|Done)/im.test(text)) alarms.push(`${constitution} has no definition of done (a "## Terminé" section): what is checked before review`);
}

// ---------- Fichiers de règles ----------
const ruleFiles = files.filter((f) => RULE_FILE.test(f));
const nested = ruleFiles.filter((f) => f.includes('/'));
if (nested.length) summary.push(`Folder rules: ${nested.map((f) => `${f} (${lines(read(f))} lines)`).join(', ')}.`);
for (const file of ruleFiles) {
  const path = join(root, file);
  const text = read(file);
  const link = lstatSync(path).isSymbolicLink();
  if (basename(file) === 'CLAUDE.md' && existsSync(join(dirname(path), 'AGENTS.md'))) {
    const pointsToAgents = (link && basename(readlinkSync(path)) === 'AGENTS.md') || /@AGENTS\.md|\]\(\.?\/?AGENTS\.md\)/.test(text);
    if (!pointsToAgents) alarms.push(`${file} sits next to AGENTS.md without pointing to it: two sets of instructions will drift apart (make it a symbolic link, or a single line "@AGENTS.md")`);
  }
  if (link) continue; // lien vers un autre fichier de règles, contrôlé lui-même
  const placeholders = (text.replace(/```[\s\S]*?```/g, '').match(/\{\{[^}]*\}\}/g) ?? []).length;
  if (placeholders) problems.push(`${file}: ${placeholders} template placeholder(s) {{…}} left, write them or remove the line`);
  for (const m of text.replace(/```[\s\S]*?```/g, '').matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = m[1].split('#')[0];
    if (!target || /^[a-z]+:/i.test(target)) continue;
    if (!existsSync(resolve(dirname(path), decodeURI(target)))) problems.push(`${file}: broken link to ${m[1]}`);
  }
  if (file.includes('/') && basename(file) === 'AGENTS.md' && lines(text) > 100) alarms.push(`${file} has ${lines(text)} lines (over 100): split the folder, or drop what a tool already enforces`);
}

// ---------- Apprentissages ----------
const learningsDir = findLearningsDir(root, files, valueOf('--learnings'));
const freshness = (label, last, where) => {
  if (!last) return;
  const days = daysBetween(last, now);
  if (days > staleDays) alarms.push(`${label} in ${where}: no new entry for ${days} days (last on ${showDate(last)}): are pitfalls and decisions still written down in the pull requests?`);
};
let learnings = [];
if (!learningsDir || !existsSync(learningsDir)) notes.push(`no learnings register yet (${valueOf('--learnings') ?? 'docs/learnings'}): the first one is created with learnings.mjs --new`);
else {
  const where = posix(relative(root, learningsDir));
  learnings = readLearnings(learningsDir);
  const register = registerProblems(learnings, { root, where });
  problems.push(...register.problems);
  notes.push(...register.notes);
  const cited = citations(root, files, learningsDir);
  for (const [id, at] of cited) if (!register.byId.has(id)) problems.push(`${id} is cited but not in ${where} (${at.slice(0, 3).join(', ')}${at.length > 3 ? ', …' : ''})`);
  for (const l of repeatedWithoutRule(learnings)) alarms.push(`${l.id} · ${l.title}: repeated on ${l.repeated}, not yet a rule (two-error rule)`);
  const dates = learnings.map((l) => parseDate(l.date)).filter(Boolean);
  const last = dates.length ? new Date(Math.max(...dates)) : null;
  summary.push(`Learnings: ${learnings.length} in ${where}${last ? `, last on ${showDate(last)}` : ''}, ${cited.size} cited in the repository.`);
  freshness('Learnings', last, where);
}

// ---------- Décisions ----------
const decisions = decisionRegisters(root, files);
for (const d of decisions) {
  summary.push(`Decisions: ${d.count} in ${d.dir} (checked by decisions.mjs, skill requirements-doc).`);
  freshness('Decisions', d.last, d.dir);
}

// ---------- Dernier audit ----------
if (existsSync(join(root, GUIDE))) {
  const last = parseDate(read(GUIDE).match(LAST_AUDIT)?.[2]);
  if (!last) notes.push(`${GUIDE}: no "Dernier audit" date yet (audit.mjs --record once the audit is done)`);
  else if (daysBetween(last, now) > AUDIT_EVERY) alarms.push(`last audit on ${showDate(last)}, ${daysBetween(last, now)} days ago: time for the monthly audit`);
} else notes.push(`no ${GUIDE}: the team guide (registers, two-error rule, audit) is in templates/gouvernance.md`);

// ---------- Rapport ----------
const toRead = [
  'rules that no longer match the code or the tools',
  'two rules that contradict each other',
  'rules a linter, a type check or the CI already enforce',
  'learnings now wrong or outdated (prune them; their number is never reused)',
];
if (args.includes('--json')) {
  console.log(JSON.stringify({ constitution: constitution ?? null, ruleFiles, learnings: learnings.length, decisions, problems, alarms, notes, toRead }, null, 2));
} else {
  summary.forEach((line) => console.log(line));
  if (problems.length) {
    console.log(`\nProblems (${problems.length}):`);
    problems.forEach((p) => console.log(`  - ${p}`));
  }
  if (alarms.length) {
    console.log(`\nWarning signs (${alarms.length}):`);
    alarms.forEach((a) => console.log(`  - ${a}`));
  }
  for (const note of notes) console.log(`NOTE: ${note}`);
  if (!problems.length && !alarms.length) console.log('No problem found.');
  console.log(`\nStill to read yourself: ${toRead.join('; ')}.`);
}
process.exit(args.includes('--strict') && problems.length ? 1 : 0);
