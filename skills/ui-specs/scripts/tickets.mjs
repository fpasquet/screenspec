#!/usr/bin/env node
/**
 * Lot de tickets tiré des specs, pour n'importe quel outil de suivi (GitHub, GitLab, Jira, Linear, Trello…) : le
 * script n'appelle aucun outil. Il écrit, par ticket, son corps en Markdown (prêt à coller ou à envoyer) et ses
 * captures, puis tickets.json, l'index du lot : titre, fonctionnalité, écrans, pièces jointes, ticket déjà créé.
 * L'envoi se fait ensuite avec l'accès disponible (references/tickets.md), et --record inscrit le ticket créé.
 *
 * Usage : node tickets.mjs <projet>/ui [--changes [<ref>]] [--feature <nom>,<nom>] [--by feature|screen]
 *                                      [--out <dossier>] [--url <adresse du site>] [--no-images] [--force]
 *         node tickets.mjs <projet>/ui --record <id> --ticket <référence> [--ticket-url <url>] [--out <dossier>]
 *
 *   (par défaut)   nouvelles specs : un ticket par fonctionnalité, avec ses états d'écran (note, parcours, captures,
 *                  annotations en critères d'acceptation), ses règles et ses points ouverts
 *   --changes      évolution depuis <ref> (défaut : la branche par défaut, origin/HEAD), comparée comme une PR : un
 *                  ticket par fonctionnalité touchée, avec seulement ce qui change (textes et maquettes avant et
 *                  après, zones changées encadrées) ; un ticket « identite » si tokens.css change. Une
 *                  fonctionnalité absente de <ref> a un ticket complet, comme une nouvelle spec.
 *   --feature      limite aux fonctionnalités nommées
 *   --by screen    un ticket par écran (eN et ses états) plutôt que par fonctionnalité ; les règles et les points
 *                  ouverts y sont rappelés, et leurs changements vont dans un ticket de la fonctionnalité
 *   --out          dossier du lot (défaut : <projet>/ui/site/_tickets, ni commité ni publié), réécrit en entier ;
 *                  refusé s'il contient autre chose qu'un lot, sauf --force
 *   --url          adresse du site publié (défaut : sources/site.json → url) : chaque écran cité y renvoie
 *   --no-images    sans captures (sinon, Chrome ou Chromium, comme capture.mjs)
 *   --record       après l'envoi : inscrit le ticket créé pour <id> (identifiant dans le lot) dans
 *                  sources/<feature>/feature.json → tickets (site.json pour le ticket « identite »). Les lots
 *                  suivants le rappellent (existing) : on complète ce ticket plutôt que d'en créer un doublon.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { diffFrame, framesOf } from './frame-diff.mjs';
import { frameName, mdxTextDiff, parseMdx } from './mdx.mjs';
import { compileSite, featureFile, parseTokens } from './site.mjs';
import { applyTypography } from './typography.mjs';
import { diffSites, extractTree, resolveBase } from './views.mjs';

const USAGE = `Usage: node tickets.mjs <projet>/ui [--changes [<ref>]] [--feature <name>,<name>] [--by feature|screen] [--out <dir>] [--url <site url>] [--no-images] [--force]
       node tickets.mjs <projet>/ui --record <id> --ticket <reference> [--ticket-url <url>] [--out <dir>]`;
const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null;
if (!root || !existsSync(join(root, 'sources', 'site.json'))) {
  console.error(`${USAGE}\n(the folder must contain sources/site.json)`);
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
const out = resolve(valueOf('--out') ?? join(root, 'site', '_tickets'));
const readJson = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null);

// ---------- Inscrire un ticket envoyé ----------
const recordId = valueOf('--record');
if (recordId !== undefined) {
  const ticket = valueOf('--ticket') ?? fail(`--record needs --ticket <reference> (the id or key the tool gave).\n${USAGE}`, 2);
  const ticketUrl = valueOf('--ticket-url');
  const index = readJson(join(out, 'tickets.json')) ?? fail(`No ticket lot in ${show(out)}: run tickets.mjs first.`);
  const entry = index.tickets.find((t) => t.id === recordId) ?? fail(`No ticket "${recordId}" in ${show(join(out, 'tickets.json'))} (lot: ${index.tickets.map((t) => t.id).join(', ') || 'empty'}).`);
  const dir = entry.feature ? join(root, 'sources', entry.feature) : null;
  const file = dir ? join(dir, featureFile(dir)) : join(root, 'sources', 'site.json');
  const data = readJson(file) ?? {};
  const item = { ref: ticket, ...(ticketUrl ? { url: ticketUrl } : {}), ...(entry.scope === 'screen' ? { screens: entry.screens } : {}), ...(index.commit ? { commit: index.commit } : {}) };
  data.tickets = [...(data.tickets ?? []).filter((t) => t.ref !== ticket), item];
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`Recorded ${ticket} for "${recordId}" in ${show(file)} → tickets: commit it with the specs.`);
  process.exit(0);
}

// ---------- Projet ----------
// Le lot remplace le dossier en entier : jamais un dossier qui contient autre chose
if (existsSync(out) && readdirSync(out).length && !existsSync(join(out, 'tickets.json')) && !args.includes('--force')) {
  fail(`${show(out)} holds other files than a ticket lot (no tickets.json): choose another --out, or --force to rewrite it.`);
}
let ctx;
try {
  ctx = compileSite(root);
} catch (e) {
  fail(e.message);
}
const by = valueOf('--by') ?? 'feature';
if (!['feature', 'screen'].includes(by)) fail(`--by: feature or screen, not "${by}".`, 2);
const wanted = valueOf('--feature')?.split(',').map((s) => s.trim()).filter(Boolean) ?? null;
const unknownFeatures = (wanted ?? []).filter((name) => !ctx.features.some((f) => f.name === name));
if (unknownFeatures.length) fail(`Unknown feature in --feature: ${unknownFeatures.join(', ')} (project: ${ctx.features.map((f) => f.name).join(', ')}).`, 2);
const selected = (name) => !wanted || wanted.includes(name);
const changesRef = optional('--changes');
const images = !args.includes('--no-images');
const siteUrl = (valueOf('--url') ?? ctx.site.url ?? '').replace(/\/*$/, (s) => (s || '/')).replace(/^\/$/, '');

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
// Chemin des sources : depuis la racine du dépôt, ou depuis le dossier qui contient le projet hors d'un dépôt git
const projectPath = relative(top ? realpathSync(top) : dirname(dirname(realpathSync(root))), realpathSync(root)).split(sep).join('/') || '.';
const sourcesOf = (name) => `${projectPath}/sources/${name}`;

// ---------- Markdown ----------
// Page du site de chaque ancre d'écran ou d'état ; les sections d'index (#regles…) visent la fonctionnalité citante
const anchors = new Map();
for (const f of ctx.features) for (const p of f.pages) for (const id of [p.screen, ...p.sections.map((s) => s.id)]) if (!anchors.has(id)) anchors.set(id, p.path);
const pageOf = (href, feature) => {
  if (/^https?:\/\//.test(href)) return href;
  const [, file, id] = href.match(/^([\w.-]+\.html)?(?:#([\w-]+))?$/) ?? [];
  if (id === 'identite' || file === 'identite.html') return 'identite.html';
  if (id && feature && ['regles', 'ouverts', 'journal', 'header'].includes(id)) return `${feature.name}/index.html#${id}`;
  if (id && anchors.has(id)) return `${anchors.get(id)}#${id}`;
  return null;
};
const urlOf = (path) => (path && siteUrl ? (/^https?:\/\//.test(path) ? path : `${siteUrl}${path}`) : null);
// Markdown en ligne des sources (gras, code, liens) : un lien interne devient absolu avec --url, son texte seul sinon
const md = (text, feature) => text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (all, label, href) => {
  const target = urlOf(pageOf(href, feature));
  return target ? `[${label}](${target})` : label;
});
const cell = (text) => text.replace(/\|/g, '\\|').replace(/\n/g, ' ');
const OPEN_COLUMNS = ['Question', 'Recommandé', 'À trancher par', 'Écrans'];
const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

// Sources MDX d'une fonctionnalité : en-tête, règles, points ouverts, états
function docsOf(dir, name) {
  const docs = { states: new Map(), header: null, regles: null, ouverts: null };
  if (!existsSync(dir)) return docs;
  for (const f of readdirSync(dir).filter((x) => /^\d+-.*\.mdx$/.test(x)).sort()) {
    const doc = parseMdx(readFileSync(join(dir, f), 'utf8'), `${name}/${f}`);
    if (doc.kind === 'state') docs.states.set(doc.data.id, doc);
    else docs[doc.kind] = doc;
  }
  return docs;
}
const docs = new Map(ctx.features.map((f) => [f.name, docsOf(join(root, 'sources', f.name), f.name)]));

// Légende d'un cadre : « desktop », « desktop (jira) », « tablette »
const frameLabel = (id, name) => frameName(name.slice(id.length + 1));

// Captures demandées : côté (after : version courante, before : version d'avant), page du site d'où vient l'état,
// cadres et image de chacun dans le lot
const shots = [];
function frameImages({ side, site, feature, pagePath, id, frames, suffix = '' }) {
  if (!images || !frames.length) return [];
  const list = frames.map((f) => ({ name: f.name, html: f.html, file: `images/${f.name}${suffix}.png`, alt: `${id.toUpperCase()} · ${frameLabel(id, f.name)}${suffix ? ` · ${suffix === '-before' ? 'avant' : 'après'}` : ''}` }));
  shots.push({ side, site, feature, pagePath, id, frames: list });
  return list;
}
const imageLines = (list) => list.flatMap((img) => [`![${img.alt}](${img.file})`, '']);

const specLine = (feature) => {
  const version = commit ? `version \`${commit}\`${dirty ? ', avec des modifications non commitées' : ''}` : 'hors d\'un dépôt git';
  const page = urlOf(feature.indexPath);
  return `**Specs** : ${page ? `[${feature.label ?? feature.name}](${page}) · ` : ''}source \`${sourcesOf(feature.name)}\`, ${version}.`;
};

// État d'écran complet : note, parcours, captures, annotations en critères d'acceptation, remarques
function stateBlock(feature, page, doc) {
  const { id, title, badge, from, next } = doc.data;
  const lines = [`## ${id.toUpperCase()} · ${title}${badge ? ` (${badge.toLowerCase()})` : ''}`, ''];
  for (const p of doc.intro) lines.push(md(p, feature), '');
  const flow = [from && `Depuis : ${md(from, feature)}`, next && `Ensuite : ${md(next, feature)}`].filter(Boolean);
  if (flow.length) lines.push(flow.join(' · '), '');
  const spec = urlOf(`${page.path}#${id}`);
  if (spec) lines.push(`[Voir l'écran dans les specs](${spec})`, '');
  const section = page.sections.find((s) => s.id === id);
  lines.push(...imageLines(frameImages({ side: 'after', site: ctx, feature, pagePath: page.path, id, frames: [...framesOf(section?.html ?? '')].map(([name, f]) => ({ name, html: f.html })) })));
  if (doc.annotations.length) lines.push('**Critères d\'acceptation**', '', ...doc.annotations.map((a) => `- [ ] ${a.n}. ${md(a.text, feature)}`), '');
  for (const p of doc.notes) lines.push(md(p, feature), '');
  return lines;
}
const rulesBlock = (feature, doc, { reminder = false } = {}) =>
  doc?.rules.length ? [`## ${doc.data.title}${reminder ? ' (rappel)' : ''}`, '', ...doc.rules.map((r) => `- ${reminder ? '' : '[ ] '}${r.id ? `\`${r.id}\` ` : ''}${md(r.text, feature)}`), ''] : [];
const openBlock = (feature, doc, rows = doc?.rows ?? []) =>
  rows.length ? [`## ${doc.data.title}`, '', `| ${OPEN_COLUMNS.join(' | ')} |`, `|${OPEN_COLUMNS.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map((c) => cell(md(c, feature))).join(' | ')} |`), ''] : [];
const headerBlock = (feature, doc) => {
  if (!doc) return [];
  const lines = [];
  for (const p of doc.intro) lines.push(md(p, feature), '');
  if (doc.journeys.length) lines.push('## Parcours', '', ...doc.journeys.map((j) => `- **${j.label}** : ${j.steps.map((s) => (s.href ? md(`[${s.text}](${s.href})`, feature) : s.text)).join(' → ')}`), '');
  return lines;
};
// Points ouverts d'un écran : ceux dont la colonne Écrans cite l'un de ses états
const openRowsOf = (doc, ids) => (doc?.rows ?? []).filter((r) => ids.some((id) => new RegExp(`#${id}\\b`, 'i').test(r.at(-1) ?? '')));

// ---------- Tickets ----------
const tickets = [];
const existingOf = (list, screens) => (list ?? []).filter((t) => !t.screens || !screens || t.screens.some((s) => screens.includes(s))).map((t) => ({ ref: t.ref, ...(t.url ? { url: t.url } : {}) }));
function addTicket({ id, title, kind, feature, scope, screens = [], lines }) {
  const body = `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
  const attachments = [...body.matchAll(/!\[[^\]]*\]\((images\/[^)]+)\)/g)].map((m) => m[1]);
  tickets.push({
    id, title, kind, feature: feature?.name ?? null, scope, screens, file: `${id}.md`, attachments,
    spec: feature ? urlOf(scope === 'screen' && screens.length ? feature.pages.find((p) => p.screen === screens[0])?.path : feature.indexPath) : urlOf('identite.html'),
    existing: existingOf(feature ? feature.tickets : ctx.site.tickets, scope === 'screen' ? screens : null), body,
  });
}

function newTickets(feature) {
  const d = docs.get(feature.name);
  const label = feature.label ?? feature.name;
  const statesOf = (page) => page.states.map((s) => d.states.get(s.id)).filter(Boolean);
  if (by === 'feature') {
    const lines = [specLine(feature), '', ...headerBlock(feature, d.header)];
    for (const page of feature.pages) for (const doc of statesOf(page)) lines.push(...stateBlock(feature, page, doc));
    lines.push(...rulesBlock(feature, d.regles), ...openBlock(feature, d.ouverts));
    addTicket({ id: feature.name, title: `${label} · ${d.header?.data.title ?? feature.title ?? label}`, kind: 'new', feature, scope: 'feature', screens: feature.pages.map((p) => p.screen), lines });
    return;
  }
  for (const page of feature.pages) {
    const states = statesOf(page);
    const lines = [specLine(feature), ''];
    for (const doc of states) lines.push(...stateBlock(feature, page, doc));
    lines.push(...rulesBlock(feature, d.regles, { reminder: true }), ...openBlock(feature, d.ouverts, openRowsOf(d.ouverts, states.map((s) => s.data.id))));
    addTicket({ id: `${feature.name}-${page.screen}`, title: `${label} · ${page.screen.toUpperCase()} ${page.title}`, kind: 'new', feature, scope: 'screen', screens: [page.screen], lines });
  }
}

// Textes changés d'une source, avant et après ; critères à revoir (annotations ou règles ajoutées ou modifiées)
// clean : retire le préfixe inutile dans sa section (« Règle : » parmi les règles)
function textChanges(feature, before, after, clean = (t) => t) {
  if (!before || !after) return { lines: [], touched: [] };
  const d = mdxTextDiff(before, after);
  const text = (t) => md(clean(t), feature);
  const lines = [
    ...d.changed.flatMap((c) => [`- Modifié :`, `  - avant : ${text(c.before)}`, `  - après : ${text(c.after)}`]),
    ...d.added.map((t) => `- Ajouté : ${text(t)}`),
    ...d.removed.map((t) => `- Retiré : ${text(t)}`),
  ];
  return { lines: lines.length ? ['**Textes**', '', ...lines, ''] : [], touched: [...d.changed.map((c) => c.after), ...d.added].map(clean) };
}
const PREFIXES = {
  regles: (t) => t.replace(/^Règle(?: ([\w-]+))? : /, (m, id) => (id ? `\`${id}\` ` : '')),
  ouverts: (t) => t.replace(/^Point ouvert : /, ''),
};
// Une section n'a pas de genre connu : pas de participe à accorder
const SECTION_KINDS = { added: 'nouvelle section', modified: 'changements', removed: 'section retirée' };
const KIND_LABELS = { added: 'ajouté', modified: 'modifié', moved: 'déplacé', removed: 'retiré' };
const titleOf = (c) => (c.head ?? c.base).title.replace(new RegExp(`^${c.id}\\s*·\\s*`, 'i'), '');

function changedStateBlock(feature, c) {
  if (c.kind === 'added') {
    const page = feature.pages.find((p) => p.sections.some((s) => s.id === c.id));
    const doc = docs.get(feature.name).states.get(c.id);
    if (page && doc) return stateBlock(feature, page, doc).map((l, i) => (i === 0 ? l.replace(/( \([^)]*\))?$/, ' (ajouté)') : l));
  }
  const lines = [`## ${c.id.toUpperCase()} · ${titleOf(c)} (${KIND_LABELS[c.kind]})`, ''];
  if (c.kind === 'removed') return [...lines, 'Cet état n\'existe plus dans les specs : le retirer de l\'application.', ''];
  lines.push(`Ce qui change : ${c.reasons.join(', ')}.`, '');
  const spec = urlOf(`${c.head.page.path}#${c.id}`);
  if (spec) lines.push(`[Voir l'écran dans les specs](${spec})`, '');
  const text = textChanges(feature, c.base.parts, c.head.parts);
  lines.push(...text.lines);
  // Maquettes modifiées : version d'avant et version courante, zones changées encadrées (frame-diff.mjs)
  const before = framesOf(c.base.section.html);
  const after = framesOf(c.head.section.html);
  const changed = [];
  for (const [name, a] of after) {
    const b = before.get(name);
    if (!b) continue;
    const d = diffFrame(b.html, a.html);
    if (d.removed || d.added) changed.push({ name, before: d.before, after: d.after });
  }
  for (const f of changed) {
    const shotsBefore = frameImages({ side: 'before', site: base, feature: c.base.feature, pagePath: c.base.page.path, id: c.id, frames: [{ name: f.name, html: f.before }], suffix: '-before' });
    const shotsAfter = frameImages({ side: 'after', site: ctx, feature, pagePath: c.head.page.path, id: c.id, frames: [{ name: f.name, html: f.after }], suffix: '-after' });
    lines.push(`**Maquette ${frameLabel(c.id, f.name)}** : ${images ? 'avant, puis après, zones changées encadrées' : 'modifiée'}.`, '', ...imageLines([...shotsBefore, ...shotsAfter]));
  }
  // Composant partagé modifié sans maquette retouchée : la version courante suffit à voir le changement
  const added = [...after].filter(([name]) => !before.has(name) || (!changed.length && c.reasons.some((r) => r.startsWith('composant partagé'))));
  if (added.length) lines.push(...imageLines(frameImages({ side: 'after', site: ctx, feature, pagePath: c.head.page.path, id: c.id, frames: added.map(([name, f]) => ({ name, html: f.html })) })));
  const annotations = text.touched.filter((t) => /^\d+\. /.test(t));
  if (annotations.length) lines.push('**Critères d\'acceptation à revoir**', '', ...annotations.map((t) => `- [ ] ${md(t, feature)}`), '');
  return lines;
}

function changedSectionBlock(feature, s) {
  const item = s.head ?? s.base;
  const lines = [`## ${item.title} (${SECTION_KINDS[s.kind]})`, ''];
  const kind = s.key.split('#')[1];
  const d = docs.get(feature.name);
  if (s.kind === 'added') return kind === 'regles' ? rulesBlock(feature, d.regles) : kind === 'ouverts' ? openBlock(feature, d.ouverts) : [...lines, ...headerBlock(feature, d.header)];
  if (s.kind === 'removed') return [...lines, 'Section retirée des specs.', ''];
  const text = textChanges(feature, s.base.parts, s.head.parts, PREFIXES[kind]);
  lines.push(...(text.lines.length ? text.lines : ['Mise en forme modifiée, sans changement de texte.', '']));
  const rules = kind === 'regles' ? text.touched.filter((t) => !t.startsWith('Titre : ')) : [];
  if (rules.length) lines.push('**Critères d\'acceptation à revoir**', '', ...rules.map((t) => `- [ ] ${md(t, feature)}`), '');
  return lines;
}

const summaryLine = (c) => `- ${KIND_LABELS[c.kind][0].toUpperCase()}${KIND_LABELS[c.kind].slice(1)} · ${c.id.toUpperCase()} · ${titleOf(c)}${c.reasons.length && c.kind !== 'removed' ? ` : ${c.reasons.join(', ')}` : ''}`;
function changeTicket({ feature, id, title, scope, screens, states, sections, target }) {
  const lines = [
    `Évolution des specs de « ${feature.label ?? feature.name} » depuis \`${target.ref}\` (\`${target.short}\`), comparée comme une PR : seul ce qui change est décrit.`,
    '',
    specLine(feature),
    '',
    '## Ce qui change',
    '',
    ...states.map(summaryLine),
    ...sections.map((s) => `- ${(s.head ?? s.base).title} : ${SECTION_KINDS[s.kind]}`),
    '',
  ];
  for (const c of states) lines.push(...changedStateBlock(feature, c));
  for (const s of sections) lines.push(...changedSectionBlock(feature, s));
  addTicket({ id, title, kind: 'change', feature, scope, screens, lines });
}
const changeTitle = (label, states, sections) => {
  const parts = [
    ...['added', 'modified', 'moved', 'removed'].flatMap((k) => {
      const ids = states.filter((c) => c.kind === k).map((c) => c.id.toUpperCase());
      return ids.length ? [`${ids.join(', ')} ${KIND_LABELS[k]}${ids.length > 1 ? 's' : ''}`] : [];
    }),
    ...sections.map((s) => lowerFirst((s.head ?? s.base).title)),
  ];
  return `${label} · évolution : ${parts.join(', ')}`;
};

// ---------- Nouvelles specs ou évolution ----------
let base = null;
let target = null;
const notes = [];
let tmp = null;
if (changesRef === undefined) {
  for (const feature of ctx.features.filter((f) => selected(f.name))) newTickets(feature);
} else {
  tmp = mkdtempSync(join(tmpdir(), 'ui-specs-tickets-'));
  try {
    target = resolveBase(root, changesRef ?? undefined);
    if (extractTree(root, target.sha, tmp)) base = compileSite(tmp, { assetsDir: ctx.assetsDir, legacyHtml: true });
  } catch (e) {
    rmSync(tmp, { recursive: true, force: true });
    fail(e.message);
  }
  const diff = diffSites(ctx, base);
  // Un statut d'implémentation qui change n'est pas un changement des specs
  const states = diff.states.filter((c) => c.reasons.some((r) => !r.startsWith('statut :')) || !c.reasons.length);
  const sections = diff.sections.filter((s) => /#(regles|ouverts|header)$/.test(s.key));
  const nameOf = (c) => (c.head ?? c.base).feature.name;
  for (const feature of ctx.features.filter((f) => selected(f.name))) {
    const label = feature.label ?? feature.name;
    // Fonctionnalité absente de la référence : un ticket complet, comme une nouvelle spec
    if (!base?.features.some((f) => f.name === feature.name)) {
      newTickets(feature);
      continue;
    }
    const own = states.filter((c) => nameOf(c) === feature.name);
    const ownSections = sections.filter((s) => s.key.startsWith(`${feature.name}/`));
    if (by === 'feature') {
      if (own.length || ownSections.length) changeTicket({ feature, id: feature.name, title: changeTitle(label, own, ownSections), scope: 'feature', screens: [...new Set(own.map((c) => c.id.match(/^e\d+/)[0]))], states: own, sections: ownSections, target });
      continue;
    }
    const screens = [...new Set(own.map((c) => c.id.match(/^e\d+/)[0]))].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
    for (const screen of screens) {
      const list = own.filter((c) => c.id.match(/^e\d+/)[0] === screen);
      changeTicket({ feature, id: `${feature.name}-${screen}`, title: changeTitle(`${label} · ${screen.toUpperCase()}`, list, []), scope: 'screen', screens: [screen], states: list, sections: [], target });
    }
    if (ownSections.length) changeTicket({ feature, id: feature.name, title: changeTitle(label, [], ownSections), scope: 'feature', screens: [], states: [], sections: ownSections, target });
  }
  // Features retirées : leurs états sont retirés, sans fonctionnalité courante où les ranger
  for (const name of [...new Set(states.filter((c) => c.kind === 'removed' && !ctx.features.some((f) => f.name === nameOf(c))).map(nameOf))]) notes.push(`Fonctionnalité retirée : ${name} (aucun ticket : la retirer de l'application).`);
  // Identité : tokens ajoutés, modifiés ou retirés, à recopier dans l'application
  if (base && !wanted) {
    // Tokens du bloc @theme, puis ceux que chaque thème redéfinit (« --color-ink (sombre) »)
    const tokensOf = (c) =>
      new Map([
        ...parseTokens(c.theme).flatMap((g) => g.tokens.map((t) => [t.name, t.value])),
        ...c.reference.themes.flatMap((th) => th.tokens.map((t) => [`${t.name} (${th.label.toLowerCase()})`, t.value])),
      ]);
    const now = tokensOf(ctx);
    const then = tokensOf(base);
    const rows = [...new Set([...then.keys(), ...now.keys()])].filter((name) => now.get(name) !== then.get(name)).map((name) => `| \`${name}\` | ${then.has(name) ? `\`${cell(then.get(name))}\`` : '—'} | ${now.has(name) ? `\`${cell(now.get(name))}\`` : '—'} |`);
    if (rows.length) {
      const lines = [
        `L'identité des specs (\`tokens.css\`) change depuis \`${target.ref}\` (\`${target.short}\`) : tous les écrans qui emploient ces tokens changent d'apparence.`,
        '',
        `**Specs** : ${urlOf('identite.html') ? `[Identité visuelle](${urlOf('identite.html')}) · ` : ''}source \`${projectPath}/tokens.css\`${commit ? `, version \`${commit}\`` : ''}.`,
        '',
        '| Token | Avant | Après |',
        '|---|---|---|',
        ...rows,
        '',
        '**Critères d\'acceptation**',
        '',
        '- [ ] Les tokens de l\'application reprennent ceux des specs (copie de `tokens.css`, `tokens.mjs` du skill `design-system`).',
        '- [ ] Les écrans qui emploient ces tokens sont vérifiés.',
      ];
      addTicket({ id: 'identite', title: `Identité · ${rows.length} token${rows.length > 1 ? 's' : ''} modifié${rows.length > 1 ? 's' : ''}`, kind: 'identity', feature: null, scope: 'project', lines });
      tickets.unshift(tickets.pop()); // le ticket d'identité vient en premier
    }
    notes.push(...diff.notes.filter((n) => !n.startsWith('Identité modifiée')));
  }
}

// ---------- Captures ----------
// Chaque état capturé a sa page, rendue comme celles du site (gabarit, coquilles, typographie, images) ; capture.mjs
// isole chaque cadre (?frame=), dans un dossier par côté pour qu'un cadre et sa version d'avant ne se mélangent pas
const captured = new Set();
let browserNote = null;
let work = null;
if (shots.length) {
  const siteDir = join(root, 'site');
  if (!existsSync(join(siteDir, 'index.html'))) browserNote = `NOT CAPTURED: ${show(siteDir)} is not built (the images of the pages would be missing). Run build.mjs, then tickets.mjs again.`;
  else {
    work = mkdtempSync(join(siteDir, '.tickets-'));
    const workName = relative(siteDir, work);
    for (const side of ['after', 'before']) {
      const list = shots.filter((s) => s.side === side);
      if (!list.length) continue;
      const pagesDir = join(work, side);
      const shotsDir = join(work, `${side}-shots`);
      mkdirSync(pagesDir, { recursive: true });
      for (const [i, s] of list.entries()) {
        const name = `${String(i).padStart(3, '0')}-${s.id}.html`;
        const body = `<section id="${s.id}">\n${s.frames.map((f) => f.html).join('\n')}\n</section>`;
        const html = s.site.renderPage({ title: `${s.id.toUpperCase()} · ${side}`, fonts: s.feature.fonts, featureStyle: s.feature.style, templates: s.site.usedTemplates(body, s.feature.allTemplates), body });
        writeFileSync(join(pagesDir, name), applyTypography(s.site.rewriteAssets(html, `${workName}/${side}/${name}`)).html);
      }
      const capture = spawnSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'capture.mjs'), pagesDir, shotsDir, '--frames'], { encoding: 'utf8' });
      browserNote ??= `${capture.stdout ?? ''}${capture.stderr ?? ''}`.split('\n').find((l) => /No Chrome|did not start/.test(l)) ?? null;
      for (const s of list) for (const f of s.frames) if (existsSync(join(shotsDir, `frame-${f.name}.png`))) captured.add(f.file);
    }
  }
}
try {
  writeLot(work);
} finally {
  if (work) rmSync(work, { recursive: true, force: true });
  if (tmp) rmSync(tmp, { recursive: true, force: true });
}

// ---------- Écriture du lot ----------
function writeLot(work) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  // Une image qui n'a pas pu être capturée sort du corps et des pièces jointes
  const missing = (file) => !captured.has(file);
  for (const t of tickets) {
    t.body = t.body.replace(/!\[[^\]]*\]\((images\/[^)]+)\)\n\n?/g, (all, file) => (missing(file) ? '' : all));
    t.attachments = t.attachments.filter((file) => !missing(file));
    writeFileSync(join(out, t.file), t.body);
  }
  // Image de chaque cadre capturé, sous le nom que lui donne le corps du ticket
  if (captured.size) mkdirSync(join(out, 'images'), { recursive: true });
  for (const s of shots) for (const f of s.frames) if (captured.has(f.file)) copyFileSync(join(work, `${s.side}-shots`, `frame-${f.name}.png`), join(out, f.file));
  const index = {
    format: 1,
    project: ctx.site.title,
    kind: target ? 'changes' : 'new',
    ...(target ? { base: { ref: target.ref, commit: target.short } } : {}),
    commit,
    ...(dirty ? { dirty: true } : {}),
    images: captured.size > 0,
    tickets: tickets.map(({ body, ...t }) => t),
    notes,
  };
  writeFileSync(join(out, 'tickets.json'), `${JSON.stringify(index, null, 2)}\n`);
}

// ---------- Compte rendu ----------
const what = target ? `changes since ${target.ref} (${target.short}${base ? '' : ', project not there yet'})` : 'new specs';
console.log(`Tickets: ${show(join(out, 'tickets.json'))}, ${tickets.length} ticket(s) for the ${what}${tickets.length ? ':' : '.'}`);
for (const t of tickets) console.log(`  ${t.id} · ${t.title}${t.attachments.length ? ` · ${t.attachments.length} image(s)` : ''}`);
for (const t of tickets.filter((x) => x.existing.length)) console.log(`EXISTING: ${t.id} already has ${t.existing.map((e) => e.ref).join(', ')}: complete it (comment or linked ticket) instead of creating a duplicate.`);
for (const n of notes) console.log(`NOTE: ${n}`);
if (images && shots.length && captured.size < shots.reduce((k, s) => k + s.frames.length, 0)) console.log(browserNote ?? 'WARNING: some frames could not be captured; their images are left out of the tickets.');
if (tickets.length) console.log(`Next: send each ticket with the access at hand (references/tickets.md), then record it: node tickets.mjs ${show(root)} --record <id> --ticket <reference> [--ticket-url <url>]`);
