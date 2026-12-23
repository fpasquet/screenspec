#!/usr/bin/env node
/**
 * Lot de tickets tiré du cahier des charges, pour n'importe quel outil de suivi (GitHub, GitLab, Jira, Linear,
 * Trello…) : le script n'appelle aucun outil. Un ticket par fonctionnalité de la partie 3 : son chapitre du cahier des
 * charges (règles RF, écrans et leurs règles, statut d'implémentation), ses critères d'acceptation CA en cases à
 * cocher, et les exigences, décisions et risques qui citent ses règles ou ses critères. Les exigences non
 * fonctionnelles et les décisions techniques ne font pas de ticket : ce sont des conditions de « terminé ».
 *
 * Même format que le lot de ui-specs (tickets.json, schéma tickets.schema.json) : le skill tickets l'envoie, et le
 * ticket créé s'inscrit au même endroit, sources/<feature>/feature.json → tickets des specs. Un lot de l'un rappelle
 * donc les tickets créés depuis l'autre (existing) : on complète le ticket au lieu d'en créer un doublon.
 *
 * Usage : node tickets.mjs <projet>/requirements [--changes [<ref>]] [--feature <nom>,<nom>] [--out <dossier>]
 *                                                [--url <adresse du cahier des charges>] [--force]
 *         node tickets.mjs <projet>/requirements --record <id> --ticket <référence> [--ticket-url <url>] [--out <dossier>]
 *
 *   (par défaut)   un ticket par fonctionnalité
 *   --changes      évolution depuis <ref> (défaut : la branche par défaut, origin/HEAD), comparée comme une PR : un
 *                  ticket par fonctionnalité dont les règles, les critères ou le texte changent, avec seulement ce qui
 *                  change, les critères à vérifier et les exigences, décisions et risques liés aux changements ; une
 *                  fonctionnalité absente de <ref> a un ticket complet. Les exigences, décisions et risques modifiés
 *                  sont notés, sans ticket.
 *   --feature      limite aux fonctionnalités nommées
 *   --out          dossier du lot (défaut : <projet>/requirements/publish/_tickets, ni commité ni publié), réécrit en
 *                  entier ; refusé s'il contient autre chose qu'un lot, sauf --force
 *   --url          adresse du cahier des charges publié (défaut : requirements.json → url, puis artifacts.requirements) :
 *                  les renvois du ticket y mènent ; sans adresse, ils restent en texte. Les pages d'écran renvoient au
 *                  site des specs quand il a une adresse (site.json → url), comme dans le cahier des charges.
 *   --record       après l'envoi : inscrit le ticket créé pour <id> (identifiant dans le lot) dans
 *                  sources/<feature>/feature.json → tickets des specs, et le note envoyé dans le lot (sent)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { assembleSources, featureChapters, slug, sourceFiles } from './assemble.mjs';
import { compare, KINDS, parse, resolveBase, withSourcesAt } from './changes.mjs';
import { loadConfig, specsDirOf } from './config.mjs';
import { featureFile, readSpecs } from './specs.mjs';
import { recordTicket } from './ticket-lot.mjs';

const USAGE = `Usage: node tickets.mjs <projet>/requirements [--changes [<ref>]] [--feature <name>,<name>] [--out <dir>] [--url <requirements url>] [--force]
       node tickets.mjs <projet>/requirements --record <id> --ticket <reference> [--ticket-url <url>] [--out <dir>]`;
const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null;
if (!root || !existsSync(join(root, 'sources'))) {
  console.error(`${USAGE}\n(the folder must contain sources/)`);
  process.exit(2);
}
// Valeur facultative d'une option : l'argument suivant, s'il n'est pas lui-même une option
const optional = (flag) => {
  const i = args.indexOf(flag);
  if (i < 0) return undefined;
  const next = args[i + 1];
  return next && !next.startsWith('--') ? next : null;
};
const fail = (message, code = 1) => {
  console.error(message);
  process.exit(code);
};
const valueOf = (flag) => {
  const value = optional(flag);
  if (value === null) fail(`${flag} needs a value.\n${USAGE}`, 2);
  return value;
};
const show = (path) => relative(process.cwd(), path) || '.';
const posix = (path) => path.split(sep).join('/');
const out = resolve(valueOf('--out') ?? join(root, 'publish', '_tickets'));

// ---------- Inscrire un ticket envoyé ----------
const recordId = valueOf('--record');
if (recordId !== undefined) {
  const ticket = valueOf('--ticket') ?? fail(`--record needs --ticket <reference> (the id or key the tool gave).\n${USAGE}`, 2);
  if (!existsSync(join(out, 'tickets.json'))) fail(`No ticket lot in ${show(out)}: run tickets.mjs first.`);
  let file;
  try {
    file = recordTicket(out, recordId, { ref: ticket, url: valueOf('--ticket-url') });
  } catch (e) {
    fail(e.message);
  }
  console.log(`Recorded ${ticket} for "${recordId}" in ${show(file)} → tickets: commit it with the specs.`);
  process.exit(0);
}

// ---------- Projet ----------
// Le lot remplace le dossier en entier : jamais un dossier qui contient autre chose
if (existsSync(out) && readdirSync(out).length && !existsSync(join(out, 'tickets.json')) && !args.includes('--force')) {
  fail(`${show(out)} holds other files than a ticket lot (no tickets.json): choose another --out, or --force to rewrite it.`);
}
const config = loadConfig(root);
const specsDir = specsDirOf(root, config);
if (!existsSync(join(specsDir, 'sources', 'site.json'))) fail(`No specs project in ${show(specsDir)} (requirements.json → specs): the tickets are recorded in its features.`);
const specs = readSpecs(specsDir);
const sourcesDir = join(root, 'sources');
const chaptersOf = (dir, missing = []) => sourceFiles(dir).flatMap((f) => featureChapters(dir, readFileSync(join(dir, f), 'utf8'), missing) ?? []);
const missing = [];
const chapters = chaptersOf(sourcesDir, missing);
const wanted = valueOf('--feature')?.split(',').map((s) => s.trim()).filter(Boolean) ?? null;
const unknownFeatures = (wanted ?? []).filter((name) => !chapters.some((c) => c.feature === name));
if (unknownFeatures.length) fail(`Unknown feature in --feature: ${unknownFeatures.join(', ')} (requirements: ${chapters.map((c) => c.feature).join(', ')}).`, 2);
const selected = (name) => !wanted || wanted.includes(name);
const changesRef = optional('--changes');

// Adresses : cahier des charges publié (renvois), site des specs (pages d'écran)
const documentUrl = (valueOf('--url') ?? config.url ?? config.artifacts.requirements ?? '').trim().replace(/#.*$/, '');
const specsUrl = specs.site.url ? specs.site.url.replace(/\/?$/, '/') : '';
const linkTo = (anchor) => (documentUrl ? `${documentUrl}#${anchor}` : null);

// Version des sources : commit courant, et si le dossier a des modifications non commitées
const git = (...a) => {
  try {
    return execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
};
const top = git('rev-parse', '--show-toplevel');
const commit = top ? git('rev-parse', '--short', 'HEAD') : null;
const dirty = Boolean(commit && git('status', '--porcelain', '--', '.'));
const projectPath = posix(relative(top ? realpathSync(top) : dirname(dirname(realpathSync(root))), realpathSync(root))) || '.';
// Racine du lot : le dossier qui contient le cahier des charges et les specs, où s'inscrivent les tickets
const common = (a, b) => {
  const pa = realpathSync(a).split(sep);
  const pb = realpathSync(b).split(sep);
  let i = 0;
  while (i < pa.length && i < pb.length && pa[i] === pb[i]) i++;
  return pa.slice(0, i).join(sep) || sep;
};
const lotRoot = common(root, specsDir);

// ---------- Markdown ----------
const doc = parse(assembleSources(sourcesDir));
const technicalParts = sourceFiles(sourcesDir)
  .filter((f) => parseInt(f, 10) >= 50 && parseInt(f, 10) < 90)
  .map((f) => readFileSync(join(sourcesDir, f), 'utf8').match(/^## (.+)$/m)?.[1].trim())
  .filter(Boolean);
const version = commit ? `version \`${commit}\`${dirty ? ', avec des modifications non commitées' : ''}` : "hors d'un dépôt git";

// Texte d'une ligne : renvois internes vers le cahier des charges publié, sinon leur texte. Les pages d'écran ont déjà
// leur lien vers les specs quand le site a une adresse (extract.mjs)
const inline = (text) =>
  text
    .replace(/<a id="[^"]*"><\/a>/g, '')
    .replace(/\[([^\]]+)\]\(#([^)\s]+)\)/g, (all, label, anchor) => (linkTo(anchor) ? `[${label}](${linkTo(anchor)})` : label));
const RETIRED = /^\s*·?\s*Retirée?(?!\p{L})/u;

/** Chapitre de la fonctionnalité en corps de ticket : titres remontés, titre répété retiré, critères à cocher. */
function chapterBody(text) {
  const lines = [];
  let fence = false;
  let lastHeading = null;
  for (const line of text.replace(/<!--[\s\S]*?-->\n?/g, '').split('\n')) {
    if (/^\s*```/.test(line)) fence = !fence;
    if (fence || /^\s*```/.test(line)) {
      lines.push(line);
      continue;
    }
    const heading = line.match(/^(#{3,6}) +(.*)$/);
    if (heading) {
      const title = heading[2].replace(/<a id="[^"]*"><\/a>/g, '').trim();
      // Le titre du chapitre est celui du ticket ; l'extraction répète le titre de l'écran sous son en-tête
      if (heading[1].length === 3 || title === lastHeading) continue;
      lastHeading = title;
      lines.push(`${'#'.repeat(heading[1].length - 2)} ${inline(title)}`);
      continue;
    }
    const criterion = line.match(/^(\s*)- (\*\*CA-[A-Z0-9-]+\*\*)(.*)$/);
    lines.push(criterion && !RETIRED.test(criterion[3]) ? `${criterion[1]}- [ ] ${criterion[2]}${inline(criterion[3])}` : inline(line));
  }
  return lines;
}

const definitionText = (d) => inline(`**${d.id}** · ${d.lines.join(' ')}`);
const idsOf = (text) => new Set([...text.matchAll(/(?<![\w-])(?:RF|CA)-[A-Z0-9]+-\d{2,3}(?![\w-])/g)].map((m) => m[0]));
// Exigences, décisions et risques qui citent une règle ou un critère de la fonctionnalité
function relatedBlock(ids, heading = 'Exigences, décisions et risques liés') {
  const cites = (d) => [...ids].some((id) => new RegExp(`(?<![\\w-])${id}(?![\\w-])`).test(d.text));
  const related = [...doc.definitions.values()].filter((d) => /^(NF|DT|RQ)-/.test(d.id) && !d.retired && cites(d));
  const lines = [];
  if (related.length) lines.push(`## ${heading}`, '', ...related.map((d) => `- ${linkTo(d.id.toLowerCase()) ? `[${d.id}](${linkTo(d.id.toLowerCase())})` : `**${d.id}**`} · ${inline(d.lines.join(' ')).slice(0, 240)}`), '');
  if (technicalParts.length) lines.push(`**À respecter aussi** : ${technicalParts.map((h) => (linkTo(slug(h)) ? `[${h}](${linkTo(slug(h))})` : h)).join(', ')} (cahier des charges).`, '');
  return lines;
}

const headerLines = (chapter, feature) => {
  const criteria = existsSync(join(sourcesDir, 'features', `${chapter.feature}-criteres.md`)) ? `sources/features/${chapter.feature}-criteres.md` : 'sources';
  const link = linkTo(slug(chapter.heading));
  const lines = [`**Cahier des charges** : ${link ? `[${chapter.heading}](${link}) · ` : ''}source \`${projectPath}/${criteria}\`, ${version}.`, ''];
  if (feature && specsUrl) lines.push(`**Specs** : [${feature.label}](${specsUrl}${feature.name}/index.html)`, '');
  return lines;
};

// ---------- Tickets ----------
const tickets = [];
const notes = [];
const specsFeature = (name) => specs.groups.find((g) => g.name === name) ?? null;
const labelOf = (chapter) => specsFeature(chapter.feature)?.label ?? chapter.heading.replace(/^[\d.]+\s+/, '');
function addTicket({ chapter, title, kind, lines }) {
  const feature = specsFeature(chapter.feature);
  const file = featureFile(join(specsDir, 'sources', chapter.feature));
  const data = file ? JSON.parse(readFileSync(file, 'utf8')) : {};
  if (!file) notes.push(`« ${labelOf(chapter)} » (${chapter.feature}) is not a feature of the specs: its ticket cannot be recorded there.`);
  tickets.push({
    id: chapter.feature,
    title,
    kind,
    feature: chapter.feature,
    scope: 'feature',
    screens: Object.keys(feature?.screens ?? {}),
    file: `${chapter.feature}.md`,
    attachments: [],
    spec: feature && specsUrl ? `${specsUrl}${feature.name}/index.html` : null,
    existing: (data.tickets ?? []).map((t) => ({ ref: t.ref, ...(t.url ? { url: t.url } : {}) })),
    ...(file ? { record: { file: posix(relative(lotRoot, realpathSync(file))) } } : {}),
    body: `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`,
  });
}

function newTicket(chapter) {
  const lines = [...headerLines(chapter, specsFeature(chapter.feature)), ...chapterBody(chapter.text), '', ...relatedBlock(idsOf(chapter.text))];
  addTicket({ chapter, title: `${labelOf(chapter)} · règles et critères d'acceptation`, kind: 'new', lines });
}

// Évolution : ce qui change, identifiant par identifiant, puis le texte modifié et les critères à vérifier
const NOUNS = { RF: ['règle', true], CA: ['critère', false], NF: ['exigence', true], DT: ['décision', true], RQ: ['risque', false] };
const PARTICIPLES = { added: 'ajouté', modified: 'modifié', retired: 'retiré', restored: 'restauré', removed: 'supprimé' };
const counted = (prefix, kind, n) => {
  const [noun, feminine] = NOUNS[prefix] ?? ['identifiant', false];
  return `${n} ${noun}${n > 1 ? 's' : ''} ${PARTICIPLES[kind]}${feminine ? 'e' : ''}${n > 1 ? 's' : ''}`;
};
const display = (line) => inline(line.replace(/^(?:[-*+]|\d+[.)])\s+/, ''));
function changeTicket(chapter, { changes, texts }) {
  const label = labelOf(chapter);
  const lines = [
    `Évolution du cahier des charges pour « ${label} » depuis \`${target.ref}\` (\`${target.short}\`), comparée comme une PR : seul ce qui change est décrit.`,
    '',
    ...headerLines(chapter, specsFeature(chapter.feature)),
  ];
  if (changes.length) {
    lines.push('## Ce qui change', '');
    for (const c of changes) {
      const kind = KINDS[c.kind].label;
      if (c.kind === 'modified') lines.push(`- ${kind} · **${c.id}**`, `  - avant : ${inline(c.before.lines.join(' '))}`, `  - après : ${inline(c.after.lines.join(' '))}`);
      else if (c.kind === 'removed') lines.push(`- ${kind} · **${c.id}** : l'identifiant a disparu des sources (un identifiant se barre et se marque retiré, il ne se supprime pas).`);
      else lines.push(`- ${kind} · ${definitionText(c.after)}`);
    }
    lines.push('');
  }
  if (texts.length) {
    lines.push('## Texte modifié', '');
    for (const t of texts) {
      lines.push(`**${inline(t.section.group || t.section.part)}**`, '');
      if (t.removed.length === t.added.length) t.removed.forEach((r, i) => lines.push('- Modifié :', `  - avant : ${display(r)}`, `  - après : ${display(t.added[i])}`));
      else lines.push(...t.removed.map((r) => `- Retiré : ${display(r)}`), ...t.added.map((a) => `- Ajouté : ${display(a)}`));
      lines.push('');
    }
  }
  const toCheck = changes.filter((c) => c.id.startsWith('CA-') && ['added', 'modified', 'restored'].includes(c.kind));
  if (toCheck.length) lines.push("## Critères d'acceptation à vérifier", '', ...toCheck.map((c) => `- [ ] ${definitionText(c.after)}`), '');
  // Exigences liées aux changements seulement : celles qui citent une règle ou un critère changés, ou que ceux-ci citent,
  // ou qu'une ligne de texte modifiée cite
  const touched = [
    ...changes.flatMap((c) => [c.id, ...[c.before, c.after].filter(Boolean).map((d) => d.lines.join(' '))]),
    ...texts.flatMap((t) => [...t.removed, ...t.added]),
  ];
  lines.push(...relatedBlock(idsOf(touched.join('\n')), 'Exigences, décisions et risques liés aux changements'));
  const summary = [...new Set(changes.map((c) => `${c.id.split('-')[0]} ${c.kind}`))].map((key) => {
    const [prefix, kind] = key.split(' ');
    return counted(prefix, kind, changes.filter((c) => c.id.startsWith(`${prefix}-`) && c.kind === kind).length);
  });
  if (texts.length) summary.push('texte modifié');
  addTicket({ chapter, title: `${label} · évolution : ${summary.join(', ')}`, kind: 'change', lines });
}

let target = null;
if (changesRef === undefined) {
  for (const chapter of chapters.filter((c) => selected(c.feature))) newTicket(chapter);
} else {
  if (!top) fail(`--changes: ${show(root)} is not inside a git repository.`);
  try {
    const base = resolveBase(root, changesRef);
    target = { ref: base.name, short: base.short, sha: base.sha };
  } catch (e) {
    fail(`--changes: ${e.message}`);
  }
  const before = withSourcesAt(sourcesDir, target.sha, (dir, exists) => ({ exists, chapters: exists ? chaptersOf(dir) : [], doc: exists ? assembleSources(dir) : '' }));
  for (const chapter of chapters.filter((c) => selected(c.feature))) {
    const was = before.chapters.find((c) => c.feature === chapter.feature);
    if (!was) {
      newTicket(chapter);
      continue;
    }
    const diff = compare(was.text, chapter.text);
    if (diff.changes.length || diff.texts.length) changeTicket(chapter, diff);
  }
  for (const was of before.chapters.filter((c) => selected(c.feature) && !chapters.some((x) => x.feature === c.feature))) {
    notes.push(`« ${labelOf(was)} » (${was.feature}) is no longer in the requirements: close or adapt its tickets.`);
  }
  // Exigences, décisions et risques : pas de ticket, mais l'équipe doit le savoir
  const technical = compare(before.doc, assembleSources(sourcesDir)).changes.filter((c) => /^(NF|DT|RQ)-/.test(c.id));
  if (technical.length && !wanted) notes.push(`Requirements, decisions or risks changed, without ticket: ${technical.map((c) => `${c.id} (${c.kind})`).join(', ')}; see build.mjs --changes.`);
}
if (missing.length) notes.push(`Missing included files: ${[...new Set(missing)].join(', ')} (see build.mjs).`);

// ---------- Écriture du lot ----------
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const t of tickets) writeFileSync(join(out, t.file), t.body);
const index = {
  format: 1,
  project: specs.site.title ?? (config.title ?? 'Produit').split('·')[0].trim(),
  source: 'requirements-doc',
  root: posix(relative(realpathSync(out), lotRoot)) || '.',
  kind: target ? 'changes' : 'new',
  ...(target ? { base: { ref: target.ref, commit: target.short } } : {}),
  commit,
  ...(dirty ? { dirty: true } : {}),
  images: false,
  tickets: tickets.map(({ body, ...t }) => t),
  notes,
};
writeFileSync(join(out, 'tickets.json'), `${JSON.stringify(index, null, 2)}\n`);

// ---------- Compte rendu ----------
const what = target ? `changes since ${target.ref} (${target.short})` : 'new requirements';
console.log(`Tickets: ${show(join(out, 'tickets.json'))}, ${tickets.length} ticket(s) for the ${what}${tickets.length ? ':' : '.'}`);
for (const t of tickets) console.log(`  ${t.id} · ${t.title}`);
for (const t of tickets.filter((x) => x.existing.length)) console.log(`EXISTING: ${t.id} already has ${t.existing.map((e) => e.ref).join(', ')}: complete it (comment or linked ticket) instead of creating a duplicate.`);
for (const n of notes) console.log(`NOTE: ${n}`);
if (tickets.length) console.log(`Next: send the lot with the tickets skill, or by hand, then record each ticket: node tickets.mjs ${show(root)} --record <id> --ticket <reference> [--ticket-url <url>]`);
