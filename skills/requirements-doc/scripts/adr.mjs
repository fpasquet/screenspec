/**
 * Registre des décisions d'architecture (ADR) du cahier des charges : un fichier par décision dans
 * <projet>/requirements/decisions/, partagé par build.mjs (index inclus en 6.7), check.mjs (registre cohérent) et
 * decisions.mjs (nouvelle décision, citations dans le code).
 *
 * Un fichier par décision, decisions/ADR-003-file-de-messages.md (templates/decision.md) :
 *   # ADR-003 · File de messages et workers
 *   - **Statut** : proposée | acceptée | remplacée par ADR-007 | abandonnée
 *   - **Date** : 14/10/2026
 *   - **Justifiée par** : RF-DEMA-01, [E2](#e2), NF-04          (facultatif)
 *   - **Remplace** : ADR-001                                     (facultatif)
 *   ## Contexte · ## Décision · ## Options écartées · ## Conséquences
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { sourceFiles } from './assemble.mjs';

export const DECISIONS_DIR = 'decisions';
/** Index généré, chemin depuis sources/ : la partie 6.7 l'inclut (<!-- include: generated/decisions.md -->). */
export const INDEX = 'generated/decisions.md';
export const STATUSES = ['proposée', 'acceptée', 'remplacée', 'abandonnée'];
export const ADR_ID = /(?<![\w-])ADR-\d{3}(?![\w-])/g;
const FILE = /^ADR-(\d{3})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const SECTIONS = ['Contexte', 'Décision', 'Options écartées', 'Conséquences'];
const REQUIRED = ['Contexte', 'Décision', 'Conséquences'];

const field = (text, label) => text.match(new RegExp(`^[-*] +\\*\\*${label}\\*\\* *: *(.+?) *$`, 'mi'))?.[1] ?? null;
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Sujet d'un titre pour le nom de fichier : minuscules, sans accents, mots reliés par des tirets. */
export const subject = (title) =>
  title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .split('-')
    .slice(0, 6)
    .join('-') || 'decision';

/** Décisions du registre, dans l'ordre de leur numéro (fichiers .md de decisions/, hors README.md). */
export function readDecisions(root) {
  const dir = join(root, DECISIONS_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith('.md') && file !== 'README.md')
    .sort()
    .map((file) => {
      const text = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, '');
      const heading = text.match(/^# +(ADR-\d{3}) +· +(.+?) *$/m);
      const statusText = field(text, 'Statut') ?? '';
      const status = STATUSES.find((s) => statusText.toLowerCase().startsWith(s)) ?? null;
      const sections = new Map();
      for (const part of text.split(/^(?=## )/m).slice(1)) {
        const name = part.match(/^## +(.+?) *$/m)[1];
        sections.set(name, part.replace(/^## .*\n?/, '').trim());
      }
      return {
        file,
        number: file.match(FILE)?.[1] ?? null,
        id: heading?.[1] ?? null,
        title: heading?.[2] ?? null,
        statusText,
        status,
        replacedBy: status === 'remplacée' ? (statusText.match(/ADR-\d{3}/)?.[0] ?? null) : null,
        date: field(text, 'Date'),
        justifiedBy: field(text, 'Justifiée par'),
        replaces: [...(field(text, 'Remplace') ?? '').matchAll(ADR_ID)].map((m) => m[0]),
        placeholders: (text.match(/\{\{[^}]*\}\}/g) ?? []).length,
        sections,
      };
    });
}

/** Statut affiché : « Acceptée », « Remplacée par ADR-007 ». */
const statusLabel = (d) => (d.status === 'remplacée' && d.replacedBy ? `Remplacée par ${d.replacedBy}` : capitalize(d.status ?? d.statusText ?? '?'));

/**
 * Corps d'une section, en suite de l'élément de liste de la décision : le libellé en gras devant le premier
 * paragraphe, les sous-titres en gras, chaque ligne décalée de deux espaces pour rester dans l'élément.
 */
function sectionBlock(name, body) {
  const lines = body.split('\n').map((line) => line.replace(/^#{3,6} +(.+)$/, '**$1**'));
  const startsBlock = /^(?:[-*+] |\d+[.)] |\||```|>)/.test(lines[0] ?? '');
  const block = !lines[0] || startsBlock ? [`**${name}.**`, '', ...lines] : [`**${name}.** ${lines[0]}`, ...lines.slice(1)];
  return block.map((line) => (line.trim() ? `  ${line}` : '')).join('\n');
}

/** Index des décisions, inclus dans la partie 6.7 : tableau, puis chaque décision en entier. */
export function decisionsIndex(decisions) {
  const head = '<!-- Généré par build.mjs depuis decisions/ (une décision par fichier) : ne pas modifier ici. -->\n\n';
  const valid = decisions.filter((d) => d.id && d.title);
  if (!valid.length) return `${head}Aucune décision d'architecture n'est encore enregistrée.\n`;
  const rows = valid.map((d) => `| [${d.id}](#${d.id.toLowerCase()}) | ${d.title} | ${statusLabel(d)} | ${d.date ?? ''} |`);
  const entries = valid.map((d) => {
    const meta = [`${statusLabel(d)}${d.date ? `, ${d.date}` : ''}`, d.replaces.length ? `remplace ${d.replaces.join(', ')}` : '', d.justifiedBy ? `justifiée par ${d.justifiedBy}` : ''].filter(Boolean);
    const names = [...SECTIONS.filter((name) => d.sections.has(name)), ...[...d.sections.keys()].filter((name) => !SECTIONS.includes(name))];
    const body = names.filter((name) => d.sections.get(name)).map((name) => sectionBlock(name, d.sections.get(name)));
    return [`- **${d.id} · ${d.title}** · ${meta.join(' · ')}`, ...body].join('\n\n');
  });
  return `${head}| Décision | Sujet | Statut | Date |\n|---|---|---|---|\n${rows.join('\n')}\n\n${entries.join('\n\n')}\n`;
}

/** Une source du cahier des charges inclut-elle l'index des décisions ? */
export function indexIncluded(root) {
  const sourcesDir = join(root, 'sources');
  return existsSync(sourcesDir) && sourceFiles(sourcesDir).some((f) => new RegExp(`include:\\s*${INDEX}`).test(readFileSync(join(sourcesDir, f), 'utf8')));
}

/**
 * Écrit l'index des décisions (sources/generated/decisions.md) s'il a changé, quand le registre existe ou qu'une
 * source l'inclut. Renvoie les décisions et ce qui a été fait.
 */
export function writeDecisionsIndex(root) {
  const decisions = readDecisions(root);
  if (!decisions.length && !indexIncluded(root)) return { decisions, written: false };
  const file = join(root, 'sources', INDEX);
  const text = decisionsIndex(decisions);
  const written = !existsSync(file) || readFileSync(file, 'utf8') !== text;
  if (written) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  return { decisions, written };
}

/**
 * Incohérences du registre : nom de fichier et titre, numéros en double, statut et date, remplacements, sections.
 * Renvoie { problems, notes } ; un numéro manquant n'est qu'une note.
 */
export function registerProblems(decisions) {
  const problems = [];
  const notes = [];
  const byId = new Map();
  for (const d of decisions) {
    const where = `decisions/${d.file}`;
    if (!d.number) problems.push(`${where}: the file name must be ADR-NNN-<subject>.md (three digits, lowercase subject)`);
    if (!d.id) {
      problems.push(`${where}: the first heading must be "# ADR-NNN · <title>"`);
      continue;
    }
    if (d.number && d.id !== `ADR-${d.number}`) problems.push(`${where}: its heading says ${d.id}, its file name ADR-${d.number}`);
    if (byId.has(d.id)) problems.push(`${d.id} is used twice: decisions/${byId.get(d.id).file} and ${where} (renumber the newer one)`);
    else byId.set(d.id, d);
  }
  for (const d of byId.values()) {
    if (!d.status) problems.push(`${d.id}: status "${d.statusText}" is not one of: proposée, acceptée, remplacée par ADR-…, abandonnée`);
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(d.date ?? '')) problems.push(`${d.id}: date "${d.date ?? ''}" is not written JJ/MM/AAAA`);
    if (d.status === 'remplacée') {
      const by = d.replacedBy && byId.get(d.replacedBy);
      if (!d.replacedBy) problems.push(`${d.id}: a replaced decision names its replacement ("remplacée par ADR-…")`);
      else if (d.replacedBy === d.id || !by) problems.push(`${d.id}: replaced by ${d.replacedBy}, which ${d.replacedBy === d.id ? 'is itself' : 'does not exist'}`);
      else if (by.status !== 'acceptée') problems.push(`${d.id}: replaced by ${d.replacedBy}, which is ${by.status ?? 'without status'}: accept it first, or keep ${d.id} accepted`);
    }
    for (const old of d.replaces) {
      const replaced = byId.get(old);
      if (!replaced) problems.push(`${d.id}: replaces ${old}, which does not exist`);
      else if (d.status === 'acceptée' && !(replaced.status === 'remplacée' && replaced.replacedBy === d.id))
        problems.push(`${d.id} is accepted and replaces ${old}: mark ${old} « remplacée par ${d.id} »`);
    }
    if (d.placeholders) problems.push(`${d.id}: ${d.placeholders} unfilled placeholder(s) {{…}}`);
    const missing = REQUIRED.filter((name) => !d.sections.get(name));
    if (missing.length) problems.push(`${d.id}: section(s) missing or empty: ${missing.join(', ')}`);
    if (!d.sections.get('Options écartées')) notes.push(`${d.id}: no "Options écartées" section: say what was considered, or that nothing else was`);
  }
  const numbers = [...byId.keys()].map((id) => Number(id.slice(4))).sort((a, b) => a - b);
  const gaps = numbers.length ? Array.from({ length: numbers.at(-1) }, (_, i) => i + 1).filter((n) => !numbers.includes(n)) : [];
  if (gaps.length) notes.push(`missing number(s): ${gaps.map((n) => `ADR-${String(n).padStart(3, '0')}`).join(', ')}; a decision is never deleted, it is marked « abandonnée »`);
  return { problems, notes };
}

/** Prochain numéro libre : ADR-004 après ADR-003. */
export const nextId = (decisions) => `ADR-${String(Math.max(0, ...decisions.map((d) => Number((d.id ?? `ADR-${d.number ?? 0}`).slice(4)) || 0)) + 1).padStart(3, '0')}`;
