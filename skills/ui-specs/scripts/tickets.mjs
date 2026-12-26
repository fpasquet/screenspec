#!/usr/bin/env node
/**
 * Lot de tickets tiré des specs, pour n'importe quel outil de suivi (GitHub, GitLab, Jira, Linear, Trello…) : le
 * script n'appelle aucun outil. Il écrit, par ticket, son corps en Markdown (prêt à coller ou à envoyer) et ses
 * captures, puis tickets.json, l'index du lot : titre, fonctionnalité, écrans, pièces jointes, ticket déjà créé, et
 * où inscrire le ticket créé. Le skill tickets l'envoie ensuite (references/tickets.md) ; --record, ici ou dans son
 * lot.mjs, inscrit le ticket créé.
 *
 * Usage : node tickets.mjs <projet>/ui [--changes [<ref>]] [--feature <nom>,<nom>] [--by feature|screen] [--components]
 *                                      [--out <dossier>] [--url <adresse du site>] [--no-images] [--force]
 *         node tickets.mjs <projet>/ui --record <id> --ticket <référence> [--ticket-url <url>] [--out <dossier>]
 *
 *   (par défaut)   nouvelles specs : un ticket parent par fonctionnalité (objectif, écrans, règles, points ouverts
 *                  sans écran) et un ticket par écran, court, qui se lit, se valide et se teste seul : objectif, accès
 *                  pour le tester, captures, annotations en critères d'acceptation, points ouverts de l'écran. Une
 *                  fonctionnalité d'un seul écran tient en un ticket. Un ticket d'écran dépend (depends) des écrans de
 *                  la fonctionnalité qui y mènent et le précèdent. Un ticket visé par un point ouvert bloquant (sans
 *                  « (non bloquant) » à la fin de sa réponse recommandée) le dit en tête de son corps et dans le lot
 *                  (blocking) : il n'est pas prêt à prendre tant que le point n'est pas tranché dans les specs.
 *   --changes      évolution depuis <ref> (défaut : la branche par défaut, origin/HEAD), comparée comme une PR :
 *                  seulement ce qui change (textes et maquettes avant et après, zones changées encadrées), un ticket
 *                  par écran modifié, sous un parent quand la fonctionnalité en a plusieurs ou que ses règles
 *                  changent ; un ticket « identite » si tokens.css change, dont les autres dépendent. Une
 *                  fonctionnalité absente de <ref> a des tickets complets, comme une nouvelle spec.
 *   --feature      limite aux fonctionnalités nommées
 *   --by feature   un seul ticket par fonctionnalité, sans parent ni ticket d'écran
 *   --components   en plus, un ticket « composants » en tête du lot (après celui de l'identité) : les composants de
 *                  la référence design, ceux de base tirés des tokens et les templates partagés (sources/shared/),
 *                  avec leurs variantes, emplacements, écrans qui les emploient et captures ; à l'évolution, seulement
 *                  ceux qui changent. Les tickets à prendre en dépendent. Pour une application à construire, dont les
 *                  composants n'existent pas encore.
 *   --out          dossier du lot (défaut : <projet>/ui/site/_tickets, ni commité ni publié), réécrit en entier ;
 *                  refusé s'il contient autre chose qu'un lot, sauf --force
 *   --url          adresse du site publié (défaut : sources/site.json → url) : chaque écran cité y renvoie
 *   --no-images    sans captures (sinon, Chrome ou Chromium, comme capture.mjs)
 *   --record       après l'envoi : inscrit le ticket créé pour <id> (identifiant dans le lot) dans
 *                  sources/<feature>/feature.json → tickets (site.json, avec son sujet, pour les tickets « identite »
 *                  et « composants »). Les lots
 *                  suivants le rappellent (existing) : on complète ce ticket plutôt que d'en créer un doublon. Le lot
 *                  le note envoyé (sent).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { diffFrame, framesOf } from './frame-diff.mjs';
import { blockingLines, blockingRows, openRowsFor, recordTicket } from './ticket-lot.mjs';
import { frameName, mdxTextDiff, parseMdx, withRuleIds } from './mdx.mjs';
import { compileSite, parseTokens } from './site.mjs';
import { applyTypography } from './typography.mjs';
import { diffSites, extractTree, resolveBase } from './views.mjs';

const USAGE = `Usage: node tickets.mjs <projet>/ui [--changes [<ref>]] [--feature <name>,<name>] [--by feature|screen] [--components] [--out <dir>] [--url <site url>] [--no-images] [--force]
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

// ---------- Inscrire un ticket envoyé ----------
const recordId = valueOf('--record');
if (recordId !== undefined) {
  const ticket = valueOf('--ticket') ?? fail(`--record needs --ticket <reference> (the id or key the tool gave).\n${USAGE}`, 2);
  const ticketUrl = valueOf('--ticket-url');
  if (!existsSync(join(out, 'tickets.json'))) fail(`No ticket lot in ${show(out)}: run tickets.mjs first.`);
  let file;
  try {
    file = recordTicket(out, recordId, { ref: ticket, url: ticketUrl });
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
let ctx;
try {
  ctx = compileSite(root);
} catch (e) {
  fail(e.message);
}
const by = valueOf('--by') ?? 'screen';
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
    const doc = Object.assign(parseMdx(readFileSync(join(dir, f), 'utf8'), `${name}/${f}`), { file: f });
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
  const list = frames.map((f) => ({ name: f.name, html: f.html, file: `images/${f.name}${suffix}.png`, alt: f.alt ?? `${id.toUpperCase()} · ${frameLabel(id, f.name)}${suffix ? ` · ${suffix === '-before' ? 'avant' : 'après'}` : ''}` }));
  shots.push({ side, site, feature, pagePath, id, frames: list });
  return list;
}
const imageLines = (list) => list.flatMap((img) => [`![${img.alt}](${img.file})`, '']);

const version = () => (commit ? `version \`${commit}\`${dirty ? ', avec des modifications non commitées' : ''}` : 'hors d\'un dépôt git');
const specLine = (feature) => {
  const page = urlOf(feature.indexPath);
  return `**Specs** : ${page ? `[${feature.label ?? feature.name}](${page}) · ` : ''}source \`${sourcesOf(feature.name)}\`, ${version()}.`;
};
// Ticket d'un écran : la page de l'écran, et la source MDX de chacun de ses états
const screenSpecLine = (feature, page, states) => {
  const label = `${page.screen.toUpperCase()} · ${page.title}`;
  const url = urlOf(`${page.path}#${states[0]?.data.id ?? page.screen}`);
  const files = states.length ? states.map((d) => `\`${sourcesOf(feature.name)}/${d.file}\``).join(', ') : `\`${sourcesOf(feature.name)}\``;
  return `**Specs** : ${url ? `[${label}](${url})` : label} · source ${files}, ${version()}.`;
};
// Accès à l'écran pour le tester : d'où l'on vient (from)
const testLines = (feature, doc) => (doc?.data.from ? [`**Pour tester** : depuis ${md(lowerFirst(doc.data.from.trim().replace(/\.$/, '')), feature)}.`, ''] : []);

// État d'écran, allégé : objectif (premier paragraphe), accès pour le tester, captures, annotations en critères
// d'acceptation, remarques. Le reste (paragraphes suivants, suite du parcours) reste dans les specs, que le ticket cite.
// heading : titre de l'état (null dans le ticket d'un écran à un seul état) ; link : lien vers l'écran dans les specs
function stateBlock(feature, page, doc, { heading = '##', link = true } = {}) {
  const { id, title } = doc.data;
  const lines = heading ? [`${heading} ${id.toUpperCase()} · ${title}`, ''] : [];
  if (doc.intro[0]) lines.push(md(doc.intro[0], feature), '');
  lines.push(...testLines(feature, doc));
  const spec = link && urlOf(`${page.path}#${id}`);
  if (spec) lines.push(`[Voir l'écran dans les specs](${spec})`, '');
  const section = page.sections.find((s) => s.id === id);
  lines.push(...imageLines(frameImages({ side: 'after', site: ctx, feature, pagePath: page.path, id, frames: [...framesOf(section?.html ?? '')].map(([name, f]) => ({ name, html: f.html })) })));
  if (doc.annotations.length) lines.push(heading ? '**Critères d\'acceptation**' : '## Critères d\'acceptation', '', ...doc.annotations.map((a) => `- [ ] ${a.n}. ${md(a.text, feature)}`), '');
  for (const p of doc.notes) lines.push(md(p, feature), '');
  return lines;
}
const rulesBlock = (feature, doc) =>
  doc?.rules.length ? [`## ${doc.data.title}`, '', ...withRuleIds(doc.rules, feature.name).flatMap((r) => [`- [ ] \`${r.ref}\` ${md(r.text, feature)}`, ...(r.examples ?? []).map((e) => `  - *Exemple* · ${md(e, feature)}`)]), ''] : [];
const openBlock = (feature, doc, rows = doc?.rows ?? []) =>
  rows.length ? [`## ${doc.data.title}`, '', `| ${OPEN_COLUMNS.join(' | ')} |`, `|${OPEN_COLUMNS.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map((c) => cell(md(c, feature))).join(' | ')} |`), ''] : [];
// Objectif de la fonctionnalité : le premier paragraphe de son en-tête
const objectiveOf = (feature, doc) => (doc?.intro[0] ? [md(doc.intro[0], feature), ''] : []);
const headerBlock = (feature, doc) => objectiveOf(feature, doc);
// Points ouverts d'un écran : ceux dont la colonne Écrans le cite (ou l'un de ses états) ; screens null : ceux qui n'en
// citent aucun
const openRowsOf = (doc, screens) => openRowsFor(doc?.rows, screens);

// Dépendances entre écrans d'une fonctionnalité : un écran dépend de ceux d'où l'on y vient (from) et de ceux qui y
// mènent (next), s'ils le précèdent dans la liste. L'ordre des écrans garantit qu'aucune dépendance ne boucle
const LINKED = /\]\((?:[\w.-]+\.html)?#(e\d+)[\w-]*\)/g;
function screenDeps(feature, screens) {
  const d = docs.get(feature.name);
  const order = new Map(screens.map((s, i) => [s, i]));
  const deps = new Map(screens.map((s) => [s, new Set()]));
  for (const page of feature.pages) {
    for (const { id } of page.states) {
      const doc = d.states.get(id);
      for (const [, from] of (doc?.data.from ?? '').matchAll(LINKED)) deps.get(page.screen)?.add(from);
      for (const [, next] of (doc?.data.next ?? '').matchAll(LINKED)) deps.get(next)?.add(page.screen);
    }
  }
  return new Map([...deps].map(([s, set]) => [s, [...set].filter((x) => order.get(x) < order.get(s)).sort((a, b) => order.get(a) - order.get(b))]));
}
// Liste des tickets d'écran dans le parent, dans l'ordre où les prendre
const screensBlock = (intro, items) => ['## Écrans', '', intro, '', ...items.map(({ screen, title, after }) => `- ${screen.toUpperCase()} · ${title}${after.length ? ` (après ${after.map((x) => x.toUpperCase()).join(', ')})` : ''}`), ''];

// ---------- Tickets ----------
const tickets = [];
// Tickets déjà créés : pour un parent, ceux de la fonctionnalité ; pour un ticket d'écran sous un parent, ceux de ses
// écrans ; pour un ticket seul, ceux de ses écrans et ceux de la fonctionnalité
const existingOf = (list, screens, role) =>
  (list ?? [])
    .filter((t) => (role === 'parent' ? !t.screens : role === 'child' ? t.screens?.some((s) => screens.includes(s)) : !t.screens || !screens || t.screens.some((s) => screens.includes(s))))
    .map((t) => ({ ref: t.ref, ...(t.url ? { url: t.url } : {}), ...(t.screens ? { screens: t.screens } : {}) }));
// role : parent (ticket d'une fonctionnalité qui a des tickets d'écran), child (ticket d'écran sous ce parent), ou rien ;
// topic : sujet d'un ticket de tout le projet (identity, components), inscrit avec lui dans site.json
function addTicket({ id, title, kind, feature, scope, screens = [], lines, role = null, parent = null, depends = [], topic = null }) {
  // Points ouverts bloquants qui le visent, dans les sources actuelles : encadré en tête du corps, et blocking dans le lot
  const blocking = feature ? blockingRows(docs.get(feature.name)?.ouverts?.rows, { scope, role, screens }) : [];
  const body = `${[...blockingLines(blocking, (text) => md(text, feature)), ...lines].join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
  const attachments = [...body.matchAll(/!\[[^\]]*\]\((images\/[^)]+)\)/g)].map((m) => m[1]);
  tickets.push({
    id, title, kind, feature: feature?.name ?? null, scope, screens, file: `${id}.md`, attachments,
    spec: feature ? urlOf(scope === 'screen' && screens.length ? feature.pages.find((p) => p.screen === screens[0])?.path : feature.indexPath) : urlOf('identite.html'),
    // Un ticket de tout le projet inscrit avant que les sujets existent est celui de l'identité
    existing: feature ? existingOf(feature.tickets, scope === 'screen' ? screens : null, role) : existingOf((ctx.site.tickets ?? []).filter((t) => (t.topic ?? 'identity') === topic), null, role),
    record: { file: feature ? `sources/${feature.name}/feature.json` : 'sources/site.json', ...(scope === 'screen' ? { item: { screens } } : topic ? { item: { topic } } : {}) },
    ...(parent ? { parent } : {}),
    ...(depends.length ? { depends } : {}),
    ...(blocking.length ? { blocking: blocking.map((r) => md(r[0], feature)) } : {}),
    role,
    body,
  });
}

function newTickets(feature) {
  const d = docs.get(feature.name);
  const label = feature.label ?? feature.name;
  const title = `${label} · ${d.header?.data.title ?? feature.title ?? label}`;
  const statesOf = (page) => page.states.map((s) => d.states.get(s.id)).filter(Boolean);
  const screens = feature.pages.map((p) => p.screen);
  // Un seul ticket : --by feature, ou une fonctionnalité d'un seul écran
  if (by === 'feature' || feature.pages.length === 1) {
    const lines = [specLine(feature), '', ...objectiveOf(feature, d.header)];
    for (const page of feature.pages) for (const doc of statesOf(page)) lines.push(...stateBlock(feature, page, doc));
    lines.push(...rulesBlock(feature, d.regles), ...openBlock(feature, d.ouverts));
    addTicket({ id: feature.name, title, kind: 'new', feature, scope: 'feature', screens, lines });
    return;
  }
  // Parent : objectif, écrans dans l'ordre où les prendre, règles de la fonctionnalité, points ouverts sans écran
  const deps = screenDeps(feature, screens);
  const items = feature.pages.map((p) => ({ screen: p.screen, title: p.title, after: deps.get(p.screen) }));
  const lines = [specLine(feature), '', ...objectiveOf(feature, d.header), ...screensBlock('Un ticket par écran, à prendre dans cet ordre :', items), ...rulesBlock(feature, d.regles), ...openBlock(feature, d.ouverts, openRowsOf(d.ouverts, null))];
  addTicket({ id: feature.name, title, kind: 'new', feature, scope: 'feature', screens, lines, role: 'parent' });
  for (const page of feature.pages) {
    const states = statesOf(page);
    const lines = [screenSpecLine(feature, page, states), ''];
    for (const doc of states) lines.push(...stateBlock(feature, page, doc, { heading: states.length > 1 ? '##' : null, link: false }));
    lines.push(...openBlock(feature, d.ouverts, openRowsOf(d.ouverts, [page.screen])));
    const depends = deps.get(page.screen).map((s) => `${feature.name}-${s}`);
    addTicket({ id: `${feature.name}-${page.screen}`, title: `${label} · ${page.screen.toUpperCase()} ${page.title}`, kind: 'new', feature, scope: 'screen', screens: [page.screen], lines, role: 'child', parent: feature.name, depends });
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
  lines.push(`Ce qui change : ${c.reasons.join(', ')}.`, '', ...testLines(feature, docs.get(feature.name).states.get(c.id)));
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
// Ticket d'évolution. Un parent résume les écrans modifiés (chacun a son ticket) et porte les changements de la
// fonctionnalité (règles, points ouverts, en-tête) ; items : ses tickets d'écran
function changeTicket({ feature, id, title, scope, screens, states, sections, target, role = null, parent = null, depends = [], items = [] }) {
  const page = scope === 'screen' ? feature.pages.find((p) => p.screen === screens[0]) : null;
  const lines = [
    `Évolution des specs de « ${feature.label ?? feature.name} »${page ? `, écran ${page.screen.toUpperCase()},` : ''} depuis \`${target.ref}\` (\`${target.short}\`), comparée comme une PR : seul ce qui change est décrit.`,
    '',
    page ? screenSpecLine(feature, page, page.states.map((x) => docs.get(feature.name).states.get(x.id)).filter(Boolean)) : specLine(feature),
    '',
    '## Ce qui change',
    '',
    ...states.map(summaryLine),
    ...sections.map((s) => `- ${(s.head ?? s.base).title} : ${SECTION_KINDS[s.kind]}`),
    '',
  ];
  if (role === 'parent') lines.push(...screensBlock('Un ticket par écran modifié, à prendre dans cet ordre :', items));
  else for (const c of states) lines.push(...changedStateBlock(feature, c));
  for (const s of sections) lines.push(...changedSectionBlock(feature, s));
  addTicket({ id, title, kind: 'change', feature, scope, screens, lines, role, parent, depends });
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
    if (extractTree(root, target.sha, tmp)) base = compileSite(tmp, { assetsDir: ctx.assetsDir });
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
    const screenOf = (c) => c.id.match(/^e\d+/)[0];
    const screens = [...new Set(own.map(screenOf))].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
    if (!screens.length && !ownSections.length) continue;
    // Un seul ticket : --by feature, une fonctionnalité d'un seul écran, ou rien d'autre que ses changements à elle
    if (by === 'feature' || feature.pages.length === 1 || !screens.length) {
      changeTicket({ feature, id: feature.name, title: changeTitle(label, own, ownSections), scope: 'feature', screens, states: own, sections: ownSections, target });
      continue;
    }
    const screenTicket = (screen, extra) =>
      changeTicket({ feature, id: `${feature.name}-${screen}`, title: changeTitle(`${label} · ${screen.toUpperCase()}`, own.filter((c) => screenOf(c) === screen), []), scope: 'screen', screens: [screen], states: own.filter((c) => screenOf(c) === screen), sections: [], target, ...extra });
    // Un seul écran modifié et rien d'autre : son ticket, sans parent
    if (screens.length === 1 && !ownSections.length) {
      screenTicket(screens[0]);
      continue;
    }
    const deps = screenDeps(feature, screens);
    const items = screens.map((screen) => ({ screen, title: feature.pages.find((p) => p.screen === screen)?.title ?? titleOf(own.find((c) => screenOf(c) === screen)), after: deps.get(screen) }));
    changeTicket({ feature, id: feature.name, title: changeTitle(label, own, ownSections), scope: 'feature', screens, states: own, sections: ownSections, target, role: 'parent', items });
    for (const screen of screens) screenTicket(screen, { role: 'child', parent: feature.name, depends: deps.get(screen).map((s) => `${feature.name}-${s}`) });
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
      addTicket({ id: 'identite', title: `Identité · ${rows.length} token${rows.length > 1 ? 's' : ''} modifié${rows.length > 1 ? 's' : ''}`, kind: 'identity', feature: null, scope: 'project', lines, topic: 'identity' });
      tickets.unshift(tickets.pop()); // le ticket d'identité vient en premier, et les écrans en dépendent
      for (const t of tickets.slice(1)) if (t.role !== 'parent') t.depends = ['identite', ...(t.depends ?? [])];
    }
    notes.push(...diff.notes.filter((n) => !n.startsWith('Identité modifiée')));
  }
}

// ---------- Composants partagés (--components) ----------
// Composants de la référence design : ceux de base tirés des tokens, et les templates partagés (sources/shared/).
// Nouvelles specs : tous ; évolution : ceux qui changent depuis <ref>. Le ticket vient en tête du lot, après celui de
// l'identité dont il dépend, et les tickets à prendre en dépendent.
if (args.includes('--components')) componentsTicket();

function componentsTicket() {
  const key = (c) => JSON.stringify([c.name, c.summary, c.variants, c.html, c.slots, c.zones, c.navs]);
  const then = target && base ? new Map(base.reference.components.map((c) => [c.id, c])) : null;
  const list = ctx.reference.components.filter((c) => !then?.has(c.id) || key(then.get(c.id)) !== key(c));
  const removed = then ? [...then.values()].filter((c) => !ctx.reference.components.some((x) => x.id === c.id)) : [];
  if (!list.length && !removed.length) {
    notes.push(`Composants partagés inchangés depuis ${target.ref} : pas de ticket « composants ».`);
    return;
  }
  const code = (s) => `\`${s}\``;
  const enumerate = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} et ${items.at(-1)}` : items.join(''));
  const change = (c) => (then ? (then.has(c.id) ? ', modifié' : ', ajouté') : '');
  const sentence = (text) => (text ? `${text[0].toUpperCase()}${text.slice(1)}${/[.!?…]$/.test(text) ? '' : '.'}` : '');
  // Variantes d'un composant de base, quand il en a plusieurs
  const variants = (c) => (c.variants.length > 1 ? enumerate(c.variants.map((v) => v.label)) : null);
  const reference = (c) => {
    const path = `design-system/components/${c.id}.md`;
    return urlOf(path) ? `[${code(`components/${c.id}.md`)}](${urlOf(path)})` : code(`components/${c.id}.md`);
  };
  // Écrans qui emploient un template (data-use), par fonctionnalité
  const usedBy = (id) =>
    ctx.features
      .map((f) => [f, f.pages.filter((p) => p.sections.some((x) => x.html.includes(`data-use="${id}"`)))])
      .filter(([, pages]) => pages.length)
      .map(([f, pages]) => `${f.label ?? f.name} (${pages.map((p) => (urlOf(p.path) ? `[${p.screen.toUpperCase()}](${urlOf(p.path)})` : p.screen.toUpperCase())).join(', ')})`);
  const parts = (c) => [
    ...(c.slots.length ? [`emplacements ${c.slots.map(code).join(', ')}`] : []),
    ...(c.zones.length ? [`zones ${c.zones.map(code).join(', ')}`] : []),
    ...(c.navs.length ? [`navigation ${c.navs.map(code).join(', ')}`] : []),
  ];
  const baseList = list.filter((c) => c.kind === 'base');
  const templates = list.filter((c) => c.kind === 'template');
  const sources = [...new Set([...list, ...removed].map((c) => c.source))];
  const readme = urlOf('design-system/README.md');
  const lines = [
    then
      ? `Composants partagés des specs qui changent depuis ${code(target.ref)} (${code(target.short)}) : à reprendre dans l'application avant les écrans, dont les tickets dépendent de celui-ci.`
      : 'Composants partagés des specs, à construire avant les écrans : les tickets des écrans dépendent de celui-ci.',
    '',
    `**Specs** : ${urlOf('identite.html') ? `[Identité visuelle](${urlOf('identite.html')}) · ` : ''}sources ${sources.map((f) => code(`${projectPath}/${f}`)).join(', ')}, ${version()}.`,
    '',
    `**Référence design** : ${readme ? `[${code('design-system/README.md')}](${readme})` : code(`${projectPath}/site/design-system/README.md`)} (règles d'usage, tokens, puis un fichier par composant avec ses classes)${readme ? '' : ', écrite par `build.mjs`'}.`,
    '',
  ];
  const shell = { fonts: ctx.features[0]?.fonts, style: '', allTemplates: ctx.sharedTemplates };
  const criteria = [];
  if (baseList.length) {
    lines.push('## Composants de base', '', 'Tirés des tokens de `tokens.css` : boutons, champs et pastilles de tous les écrans.', '');
    for (const c of baseList) {
      lines.push(`- **${c.name}** (${code(c.id)}${change(c)}) : ${lowerFirst(sentence(c.summary))}${variants(c) ? ` Variantes : ${variants(c)}.` : ''}`);
      criteria.push(`- [ ] ${c.name} conforme à la référence design (${reference(c)})${variants(c) ? ` : variantes ${variants(c)}` : ''}.`);
    }
    lines.push('');
    // Une capture : chaque composant de base et ses variantes, sur une ligne
    const rows = baseList.map((c) => `    <div><p class="mb-2 text-xs text-muted">${c.name}</p><div class="flex flex-wrap items-center gap-3">${c.variants.map((v) => v.html).join('')}</div></div>`);
    const frame = `<div data-frame="composants-base" class="h-[${48 + 84 * baseList.length}px] w-[720px] overflow-hidden bg-canvas p-6 font-sans text-sm text-ink">\n  <div class="flex flex-col gap-6">\n${rows.join('\n')}\n  </div>\n</div>`;
    lines.push(...imageLines(frameImages({ side: 'after', site: ctx, feature: shell, id: 'composants', frames: [{ name: 'composants-base', html: frame, alt: 'Composants de base' }] })));
  }
  if (templates.length) {
    lines.push('## Templates partagés', '', 'Parties communes des écrans (`sources/shared/`), que chaque maquette emploie par `data-use` : à construire une fois, en composants de l\'application.', '');
    for (const c of templates) {
      const used = usedBy(c.id);
      lines.push(
        `### ${c.name} (${code(c.id)}${change(c)})`,
        '',
        `${c.summary ? `${sentence(c.summary)} ` : ''}Source ${code(`${projectPath}/${c.source}`)}${parts(c).length ? ` : ${parts(c).join(' ; ')}` : ''}.${used.length ? ` Employé par ${enumerate(used)}.` : ''}`,
        '',
      );
      const [w, h] = /mobile$/.test(c.id) ? [390, 844] : /tablet$/.test(c.id) ? [820, 1180] : [1280, 820];
      const frame = `<div data-frame="composants-${c.id}" class="relative h-[${h}px] w-[${w}px] overflow-hidden bg-canvas font-sans text-sm text-ink" data-use="${c.id}"></div>`;
      lines.push(...imageLines(frameImages({ side: 'after', site: ctx, feature: shell, id: 'composants', frames: [{ name: `composants-${c.id}`, html: frame, alt: c.name }] })));
      criteria.push(`- [ ] ${c.name} conforme au template ${code(`tpl-${c.id}`)} (${reference(c)}), en un composant de l'application que ses écrans emploient.`);
    }
  }
  if (removed.length) {
    lines.push('## Composants retirés', '', ...removed.map((c) => `- **${c.name}** (${code(c.id)}) : retiré des specs.`), '');
    criteria.push(...removed.map((c) => `- [ ] ${c.name} retiré de l'application, s'il n'y sert plus.`));
  }
  lines.push('**Critères d\'acceptation**', '', ...criteria, '- [ ] Les composants n\'emploient que les tokens de l\'identité (`tokens.css`), sans valeur en dur.');
  const n = list.length + removed.length;
  const title = then ? `Composants · ${n} composant${n > 1 ? 's qui changent' : ' qui change'}` : `Composants · ${n} composant${n > 1 ? 's' : ''} partagé${n > 1 ? 's' : ''}`;
  const identity = tickets.some((t) => t.id === 'identite');
  addTicket({ id: 'composants', title, kind: 'components', feature: null, scope: 'project', lines, depends: identity ? ['identite'] : [], topic: 'components' });
  // En tête du lot, après le ticket d'identité ; les tickets à prendre attendent les composants (et par eux l'identité)
  tickets.splice(identity ? 1 : 0, 0, tickets.pop());
  for (const t of tickets) if (t.role !== 'parent' && !['identite', 'composants'].includes(t.id)) t.depends = ['composants', ...(t.depends ?? []).filter((d) => d !== 'identite')];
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
    root: relative(out, root).split(sep).join('/') || '.',
    kind: target ? 'changes' : 'new',
    ...(target ? { base: { ref: target.ref, commit: target.short } } : {}),
    commit,
    ...(dirty ? { dirty: true } : {}),
    images: captured.size > 0,
    tickets: tickets.map(({ body, role, ...t }) => t),
    notes,
  };
  writeFileSync(join(out, 'tickets.json'), `${JSON.stringify(index, null, 2)}\n`);
}

// ---------- Compte rendu ----------
const what = target ? `changes since ${target.ref} (${target.short}${base ? '' : ', project not there yet'})` : 'new specs';
console.log(`Tickets: ${show(join(out, 'tickets.json'))}, ${tickets.length} ticket(s) for the ${what}${tickets.length ? ':' : '.'}`);
for (const t of tickets) console.log(`  ${t.id} · ${t.title}${t.attachments.length ? ` · ${t.attachments.length} image(s)` : ''}${t.parent ? ` · under ${t.parent}` : ''}${t.depends ? ` · after ${t.depends.join(', ')}` : ''}`);
for (const t of tickets.filter((x) => x.existing.length)) console.log(`EXISTING: ${t.id} already has ${t.existing.map((e) => e.ref).join(', ')}: complete it (comment or linked ticket) instead of creating a duplicate.`);
for (const t of tickets.filter((x) => x.blocking)) {
  const file = docs.get(t.feature)?.ouverts?.file;
  console.log(`NOT READY: ${t.id} has ${t.blocking.length} blocking open point(s): settle them in the specs (${sourcesOf(t.feature)}/${file}) before it is taken; until then keep it out of "ready". A point that does not block ends its recommended answer with "(non bloquant)".`);
}
for (const n of notes) console.log(`NOTE: ${n}`);
if (images && shots.length && captured.size < shots.reduce((k, s) => k + s.frames.length, 0)) console.log(browserNote ?? 'WARNING: some frames could not be captured; their images are left out of the tickets.');
if (tickets.length) console.log(`Next: send the lot with the tickets skill, or by hand (references/tickets.md): parents first, then each ticket after the ones it depends on. Record each ticket: node tickets.mjs ${show(root)} --record <id> --ticket <reference> [--ticket-url <url>]`);
