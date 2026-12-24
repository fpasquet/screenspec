#!/usr/bin/env node
/**
 * Lot de tickets tiré du cahier des charges, pour n'importe quel outil de suivi (GitHub, GitLab, Jira, Linear,
 * Trello…) : le script n'appelle aucun outil. Pour chaque fonctionnalité de la partie 3, un ticket parent (règles RF,
 * écrans dans l'ordre où les prendre, critères d'acceptation qui ne visent pas un seul écran, exigences, décisions et
 * risques qui les citent) et un ticket court par écran, qui se lit, se valide et se teste seul : statut
 * d'implémentation, objectif, accès pour le tester, critères d'acceptation qui citent l'écran (E2) en cases à cocher,
 * règles de l'écran. Un ticket d'écran dépend (depends) des écrans qui y mènent et le précèdent. Une fonctionnalité d'un
 * seul écran tient en un ticket. Les exigences non fonctionnelles et les décisions techniques ne font pas de ticket :
 * ce sont des conditions de « terminé ». Un ticket visé par un point ouvert bloquant des specs (sans « (non bloquant) » à
 * la fin de sa réponse recommandée) le dit en tête de son corps et dans le lot (blocking) : il n'est pas prêt à prendre
 * tant que le point n'est pas tranché dans les specs.
 *
 * Même format que le lot de ui-specs (tickets.json, schéma tickets.schema.json) : le skill tickets l'envoie, et le
 * ticket créé s'inscrit au même endroit, sources/<feature>/feature.json → tickets des specs. Un lot de l'un rappelle
 * donc les tickets créés depuis l'autre (existing) : on complète le ticket au lieu d'en créer un doublon.
 *
 * Usage : node tickets.mjs <projet>/requirements [--changes [<ref>]] [--feature <nom>,<nom>] [--by feature]
 *                                                [--out <dossier>] [--url <adresse du cahier des charges>] [--force]
 *         node tickets.mjs <projet>/requirements --record <id> --ticket <référence> [--ticket-url <url>] [--out <dossier>]
 *
 *   (par défaut)   un parent par fonctionnalité et un ticket par écran
 *   --changes      évolution depuis <ref> (défaut : la branche par défaut, origin/HEAD), comparée comme une PR :
 *                  seulement ce qui change, les critères à vérifier et les exigences, décisions et risques liés aux
 *                  changements ; un ticket par écran dont les critères ou le texte changent, sous un parent quand la
 *                  fonctionnalité en a plusieurs ou que ses règles changent. Une fonctionnalité absente de <ref> a des
 *                  tickets complets. Les exigences, décisions et risques modifiés sont notés, sans ticket.
 *   --feature      limite aux fonctionnalités nommées
 *   --by feature   un seul ticket par fonctionnalité, sans parent ni ticket d'écran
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
import { parseMdx } from './mdx.mjs';
import { featureFile, readSpecs } from './specs.mjs';
import { blockingLines, blockingRows, recordTicket } from './ticket-lot.mjs';

const USAGE = `Usage: node tickets.mjs <projet>/requirements [--changes [<ref>]] [--feature <name>,<name>] [--by feature] [--out <dir>] [--url <requirements url>] [--force]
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
const by = valueOf('--by') ?? 'screen';
if (!['feature', 'screen'].includes(by)) fail(`--by: feature or screen, not "${by}".\n${USAGE}`, 2);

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
function relatedBlock(ids, heading = 'Exigences, décisions et risques liés', { also = true } = {}) {
  const cites = (d) => [...ids].some((id) => new RegExp(`(?<![\\w-])${id}(?![\\w-])`).test(d.text));
  const related = [...doc.definitions.values()].filter((d) => /^(NF|DT|RQ)-/.test(d.id) && !d.retired && cites(d));
  const lines = [];
  if (related.length) lines.push(`## ${heading}`, '', ...related.map((d) => `- ${linkTo(d.id.toLowerCase()) ? `[${d.id}](${linkTo(d.id.toLowerCase())})` : `**${d.id}**`} · ${inline(d.lines.join(' ')).slice(0, 240)}`), '');
  if (also && technicalParts.length) lines.push(`**À respecter aussi** : ${technicalParts.map((h) => (linkTo(slug(h)) ? `[${h}](${linkTo(slug(h))})` : h)).join(', ')} (cahier des charges).`, '');
  return lines;
}

const criteriaSource = (chapter) => (existsSync(join(sourcesDir, 'features', `${chapter.feature}-criteres.md`)) ? `sources/features/${chapter.feature}-criteres.md` : 'sources');
const headerLines = (chapter, feature) => {
  const link = linkTo(slug(chapter.heading));
  const lines = [`**Cahier des charges** : ${link ? `[${chapter.heading}](${link}) · ` : ''}source \`${projectPath}/${criteriaSource(chapter)}\`, ${version}.`, ''];
  if (feature && specsUrl) lines.push(`**Specs** : [${feature.label}](${specsUrl}${feature.name}/index.html)`, '');
  return lines;
};
// Ticket d'un écran : sa section du cahier des charges, puis sa page des specs et son statut d'implémentation
const screenHeaderLines = (chapter, screen) => {
  const label = `${screen.screen.toUpperCase()} · ${screen.title}`;
  const link = linkTo(screen.anchor);
  return [`**Cahier des charges** : ${link ? `[${label}](${link})` : label} · source \`${projectPath}/${criteriaSource(chapter)}\`, ${version}.`, '', ...(screen.status ? [inline(screen.status), ''] : [])];
};

// ---------- Découpage d'un chapitre : la fonctionnalité et ses écrans ----------
const SCREEN = /^#### (?:<a id="([^"]*)"><\/a>)?E(\d+) · (.+)$/;
const CRITERION = /^- \*\*(CA-[A-Z0-9-]+)\*\*/;
// Écrans cités par un texte : E2, « E1 et E3 » (pas CA-…-E2)
const screensCited = (text) => [...new Set([...text.matchAll(/(?<![\w-])E(\d+)[a-z]*(?![\w-])/g)].map((m) => `e${m[1]}`))];
// Lien vers un écran du chapitre : (#e2), (#e2b)
const LINKED = /\]\(#(e\d+)[\w-]*\)/g;
const lowerFirst = (text) => text.charAt(0).toLowerCase() + text.slice(1);

/** Section d'écran du chapitre (#### E1 · …) : ancre, statut, et pour chaque état son objectif, d'où l'on vient, où l'on va, ses règles, ses remarques. */
function parseScreen(heading, body) {
  const [, anchor, n, title] = heading.match(SCREEN);
  const screen = { screen: `e${n}`, title: title.trim(), anchor, status: null, states: [] };
  let state = null;
  let rules = false;
  for (const block of body.join('\n').replace(/<!--[\s\S]*?-->/g, '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)) {
    const h5 = block.match(/^##### (?:<a id="([^"]*)"><\/a>)?(.+)$/);
    if (h5) {
      state = { id: h5[1], title: h5[2].trim(), intro: null, from: null, next: null, rules: [], notes: [], body: false };
      screen.states.push(state);
      screen.anchor ??= h5[1];
      continue;
    }
    if (!state) {
      screen.status ??= block;
      continue;
    }
    const flow = [...block.matchAll(/^- \*\*(Depuis|Ensuite)\*\* (.+)$/gm)];
    if (flow.length) {
      for (const [, kind, text] of flow) state[kind === 'Depuis' ? 'from' : 'next'] = text.trim();
      state.body = true;
    } else if (/^Règles de l'écran :$/.test(block)) {
      rules = state.body = true;
    } else if (rules && /^\d+\. /.test(block)) {
      state.rules.push(...block.split(/\n(?=\d+\. )/).map((r) => r.replace(/^\d+\.\s+/, '').replace(/\s*\n\s*/g, ' ')));
      rules = false;
    } else if (/^Maquettes : /.test(block)) {
      state.body = true;
    } else if (!state.body && !state.intro) {
      state.intro = block; // objectif : le premier paragraphe ; les suivants restent dans le cahier des charges
    } else if (state.body) {
      state.notes.push(block);
    }
  }
  return screen;
}

/** Chapitre découpé : lignes de la fonctionnalité (sans ses écrans ni les critères d'un seul écran), écrans, critères de chaque écran. */
function splitChapter(text) {
  const sections = [{ heading: null, lines: [] }];
  let fence = false;
  for (const line of text.split('\n')) {
    if (/^\s*```/.test(line)) fence = !fence;
    if (!fence && /^#### /.test(line)) sections.push({ heading: line, lines: [] });
    else sections.at(-1).lines.push(line);
  }
  const screens = sections.filter((x) => SCREEN.test(x.heading ?? '')).map((x) => parseScreen(x.heading, x.lines));
  const known = new Set(screens.map((x) => x.screen));
  const criteria = new Map(screens.map((x) => [x.screen, []]));
  const feature = [];
  for (const section of sections.filter((x) => !SCREEN.test(x.heading ?? ''))) {
    let kept = [];
    let group = null; // écran d'un sous-titre « ##### E13 · … » qui regroupe des critères
    for (let i = 0; i < section.lines.length; i++) {
      const line = section.lines[i];
      const heading = line.match(/^#{5,6} +(.*)$/);
      if (heading) group = screensCited(heading[1].replace(/<a id="[^"]*"><\/a>/g, '').split(' · ')[0])[0] ?? null;
      const id = line.match(CRITERION)?.[1];
      if (!id) {
        kept.push(line);
        continue;
      }
      // Un critère et ses lignes de suite ; sans écran cité, celui de son sous-titre
      const item = [line];
      while (i + 1 < section.lines.length && /^\s+\S/.test(section.lines[i + 1])) item.push(section.lines[++i]);
      const cited = screensCited(item.join(' ').replace(id, ''));
      const screen = cited.length === 1 ? cited[0] : !cited.length ? group : null;
      if (screen && known.has(screen) && !RETIRED.test(line.replace(CRITERION, ''))) criteria.get(screen).push(...item);
      else kept.push(...item);
    }
    // Sous-titres vidés de leurs critères, puis section vidée : retirés
    const empty = (from) => {
      for (let j = from; j < kept.length; j++) {
        if (/^#{4,6} /.test(kept[j])) return true;
        if (kept[j].trim() && !/^<!--.*-->$/.test(kept[j].trim())) return false;
      }
      return true;
    };
    kept = kept.filter((l, j) => !/^#{5,6} /.test(l) || !empty(j + 1));
    if (section.heading && empty(0)) continue;
    feature.push(...(section.heading ? [section.heading] : []), ...kept);
  }
  return { feature, screens, criteria };
}

// Dépendances entre écrans : un écran dépend de ceux d'où l'on y vient et de ceux qui y mènent, s'ils le précèdent
function screenDeps(screens, order = screens.map((x) => x.screen)) {
  const rank = new Map(order.map((s, i) => [s, i]));
  const deps = new Map(order.map((s) => [s, new Set()]));
  for (const screen of screens) {
    for (const state of screen.states) {
      for (const [, from] of (state.from ?? '').matchAll(LINKED)) deps.get(screen.screen)?.add(from);
      for (const [, next] of (state.next ?? '').matchAll(LINKED)) deps.get(next)?.add(screen.screen);
    }
  }
  return new Map([...deps].map(([s, set]) => [s, [...set].filter((x) => rank.has(x) && rank.get(x) < rank.get(s)).sort((a, b) => rank.get(a) - rank.get(b))]));
}
const screensBlock = (intro, items) => ['## Écrans', '', intro, '', ...items.map(({ screen, title, after }) => `- ${screen.toUpperCase()} · ${title}${after.length ? ` (après ${after.map((x) => x.toUpperCase()).join(', ')})` : ''}`), ''];
const testLines = (state) => (state?.from ? [`**Pour tester** : depuis ${inline(lowerFirst(state.from.replace(/\.$/, '')))}.`, ''] : []);

// Corps d'un écran : objectif, accès pour le tester, remarques ; ses critères à cocher, puis ses règles. Sans critère
// qui le cite, ses règles servent de critères
function screenLines(chapter, screen, criteria) {
  const lines = [];
  const several = screen.states.length > 1;
  for (const state of screen.states) {
    if (several) lines.push(`## ${inline(state.title)}`, '');
    if (state.intro) lines.push(inline(state.intro), '');
    lines.push(...testLines(state));
    for (const note of state.notes) lines.push(inline(note), '');
  }
  const rules = screen.states.flatMap((state) => state.rules.map((r, i) => ({ state, n: i + 1, text: inline(r) })));
  const ruleLine = (r, box) => `${box ? '- [ ] ' : ''}${several ? `${r.state.title.split(' · ')[0]} · ` : ''}${r.n}. ${r.text}`;
  if (criteria.length) {
    lines.push("## Critères d'acceptation", '', ...chapterBody(criteria.join('\n')), '');
    if (rules.length) lines.push("## Règles de l'écran", '', ...rules.map((r) => ruleLine(r, false)), '');
  } else if (rules.length) {
    lines.push("## Critères d'acceptation", '', `Aucun critère du cahier des charges ne cite ${screen.screen.toUpperCase()} : ses règles servent de critères.`, '', ...rules.map((r) => ruleLine(r, true)), '');
    notes.push(`« ${labelOf(chapter)} » ${screen.screen.toUpperCase()}: no acceptance criterion cites it (${screen.screen.toUpperCase()}), its screen rules serve as criteria.`);
  }
  return lines;
}

// ---------- Tickets ----------
const tickets = [];
const notes = [];
const specsFeature = (name) => specs.groups.find((g) => g.name === name) ?? null;
const labelOf = (chapter) => specsFeature(chapter.feature)?.label ?? chapter.heading.replace(/^[\d.]+\s+/, '');
// Tickets déjà créés : pour un parent, ceux de la fonctionnalité ; pour un ticket d'écran sous un parent, ceux de ses
// écrans ; pour un ticket seul, ceux de ses écrans et ceux de la fonctionnalité
const existingOf = (list, screens, role) =>
  (list ?? [])
    .filter((t) => (role === 'parent' ? !t.screens : role === 'child' ? t.screens?.some((s) => screens.includes(s)) : !t.screens || !screens || t.screens.some((s) => screens.includes(s))))
    .map((t) => ({ ref: t.ref, ...(t.url ? { url: t.url } : {}), ...(t.screens ? { screens: t.screens } : {}) }));
// Points ouverts d'une fonctionnalité des specs (sources/<feature>/NNN-ouverts.mdx) : fichier et lignes du tableau
const openPoints = new Map();
function openOf(name) {
  if (!openPoints.has(name)) {
    const dir = join(specsDir, 'sources', name);
    const file = existsSync(dir) ? readdirSync(dir).find((f) => /^\d+-ouverts\.mdx$/.test(f)) : null;
    openPoints.set(name, file ? { file: join(dir, file), rows: parseMdx(readFileSync(join(dir, file), 'utf8'), `${name}/${file}`).rows } : { file: null, rows: [] });
  }
  return openPoints.get(name);
}
const plain = (text) => text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

function addTicket({ chapter, title, kind, lines, screen = null, role = null, parent = null, depends = [] }) {
  const feature = specsFeature(chapter.feature);
  const file = featureFile(join(specsDir, 'sources', chapter.feature));
  const data = file ? JSON.parse(readFileSync(file, 'utf8')) : {};
  if (!file && !screen) notes.push(`« ${labelOf(chapter)} » (${chapter.feature}) is not a feature of the specs: its tickets cannot be recorded there.`);
  const id = screen ? `${chapter.feature}-${screen}` : chapter.feature;
  const screens = screen ? [screen] : Object.keys(feature?.screens ?? {});
  // Points ouverts bloquants qui le visent, dans les specs : encadré en tête du corps, et blocking dans le lot
  const blocking = blockingRows(openOf(chapter.feature).rows, { scope: screen ? 'screen' : 'feature', role, screens });
  tickets.push({
    id,
    title,
    kind,
    feature: chapter.feature,
    scope: screen ? 'screen' : 'feature',
    screens,
    file: `${id}.md`,
    attachments: [],
    spec: feature && specsUrl ? `${specsUrl}${feature.name}/${screen ? `${screen}.html` : 'index.html'}` : null,
    existing: existingOf(data.tickets, screen ? [screen] : null, role),
    ...(file ? { record: { file: posix(relative(lotRoot, realpathSync(file))), ...(screen ? { item: { screens: [screen] } } : {}) } } : {}),
    ...(parent ? { parent } : {}),
    ...(depends.length ? { depends } : {}),
    ...(blocking.length ? { blocking: blocking.map((r) => plain(r[0])) } : {}),
    body: `${[...blockingLines(blocking, plain), ...lines].join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`,
  });
}

function newTickets(chapter) {
  const label = labelOf(chapter);
  const title = `${label} · règles et critères d'acceptation`;
  const { feature, screens, criteria } = splitChapter(chapter.text);
  // Un seul ticket : --by feature, ou une fonctionnalité d'au plus un écran
  if (by === 'feature' || screens.length < 2) {
    const lines = [...headerLines(chapter, specsFeature(chapter.feature)), ...chapterBody(chapter.text), '', ...relatedBlock(idsOf(chapter.text))];
    addTicket({ chapter, title, kind: 'new', lines });
    return;
  }
  // Parent : règles de la fonctionnalité, écrans dans l'ordre où les prendre, critères qui ne visent pas un seul écran
  const deps = screenDeps(screens);
  const items = screens.map((x) => ({ screen: x.screen, title: x.title, after: deps.get(x.screen) }));
  const [intro, rest] = [feature.slice(0, feature.findIndex((l) => /^#### /.test(l))), feature.slice(feature.findIndex((l) => /^#### /.test(l)))];
  const parentText = feature.join('\n');
  addTicket({
    chapter,
    title,
    kind: 'new',
    role: 'parent',
    lines: [...headerLines(chapter, specsFeature(chapter.feature)), ...chapterBody(intro.join('\n')), '', ...screensBlock('Un ticket par écran, à prendre dans cet ordre :', items), ...chapterBody(rest.join('\n')), '', ...relatedBlock(idsOf(parentText))],
  });
  for (const screen of screens) {
    const own = criteria.get(screen.screen);
    const lines = [...screenHeaderLines(chapter, screen), ...screenLines(chapter, screen, own), ...relatedBlock(idsOf(own.join('\n')), undefined, { also: false })];
    const depends = deps.get(screen.screen).map((s) => `${chapter.feature}-${s}`);
    addTicket({ chapter, title: `${label} · ${screen.screen.toUpperCase()} ${screen.title}`, kind: 'new', lines, screen: screen.screen, role: 'child', parent: chapter.feature, depends });
  }
}

// Évolution : ce qui change, identifiant par identifiant, puis le texte modifié et les critères à vérifier
const NOUNS = { RF: ['règle', true], CA: ['critère', false], NF: ['exigence', true], DT: ['décision', true], RQ: ['risque', false] };
const PARTICIPLES = { added: 'ajouté', modified: 'modifié', retired: 'retiré', restored: 'restauré', removed: 'supprimé' };
const counted = (prefix, kind, n) => {
  const [noun, feminine] = NOUNS[prefix] ?? ['identifiant', false];
  return `${n} ${noun}${n > 1 ? 's' : ''} ${PARTICIPLES[kind]}${feminine ? 'e' : ''}${n > 1 ? 's' : ''}`;
};
const summaryOf = (changes, texts) => {
  const summary = [...new Set(changes.map((c) => `${c.id.split('-')[0]} ${c.kind}`))].map((key) => {
    const [prefix, kind] = key.split(' ');
    return counted(prefix, kind, changes.filter((c) => c.id.startsWith(`${prefix}-`) && c.kind === kind).length);
  });
  if (texts.length) summary.push('texte modifié');
  return summary.join(', ');
};
const display = (line) => inline(line.replace(/^(?:[-*+]|\d+[.)])\s+/, ''));
// Ticket d'évolution : d'une fonctionnalité (parent ou seul) ou d'un écran (screen). items : ses tickets d'écran
function changeTicket(chapter, { changes, texts }, { screen = null, role = null, parent = null, depends = [], items = [], title } = {}) {
  const label = labelOf(chapter);
  const lines = [
    `Évolution du cahier des charges pour « ${label} »${screen ? `, écran ${screen.screen.toUpperCase()},` : ''} depuis \`${target.ref}\` (\`${target.short}\`), comparée comme une PR : seul ce qui change est décrit.`,
    '',
    ...(screen ? [...screenHeaderLines(chapter, screen), ...testLines(screen.states[0])] : headerLines(chapter, specsFeature(chapter.feature))),
  ];
  if (changes.length) {
    lines.push('## Ce qui change', '');
    for (const c of changes) {
      const kind = KINDS[c.kind].label;
      if (c.kind === 'modified') lines.push(`- ${kind} · **${c.id}**`, `  - avant : ${inline(c.before.lines.join(' '))}`, `  - après : ${inline(c.after.lines.join(' '))}`);
      else if (c.kind === 'removed') lines.push(`- ${kind} · **${c.id}** : l'identifiant a disparu des sources (un identifiant se barre et se marque retiré, il ne se supprime pas).`);
      else if (c.id.startsWith('CA-') && c.kind !== 'retired') lines.push(`- ${kind} · **${c.id}** : à vérifier ci-dessous.`);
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
  if (role === 'parent') lines.push(...screensBlock('Un ticket par écran modifié, à prendre dans cet ordre :', items));
  const toCheck = changes.filter((c) => c.id.startsWith('CA-') && ['added', 'modified', 'restored'].includes(c.kind));
  if (toCheck.length) lines.push("## Critères d'acceptation à vérifier", '', ...toCheck.map((c) => `- [ ] ${definitionText(c.after)}`), '');
  // Exigences liées aux changements seulement : celles qui citent une règle ou un critère changés, ou que ceux-ci citent,
  // ou qu'une ligne de texte modifiée cite
  const touched = [
    ...changes.flatMap((c) => [c.id, ...[c.before, c.after].filter(Boolean).map((d) => d.lines.join(' '))]),
    ...texts.flatMap((t) => [...t.removed, ...t.added]),
  ];
  lines.push(...relatedBlock(idsOf(touched.join('\n')), 'Exigences, décisions et risques liés aux changements', { also: !screen }));
  addTicket({ chapter, title: title ?? `${screen ? `${label} · ${screen.screen.toUpperCase()}` : label} · évolution : ${summaryOf(changes, texts)}`, kind: 'change', lines, screen: screen?.screen, role, parent, depends });
}

// Changements d'une fonctionnalité répartis : un critère qui cite un seul écran, le texte d'une section d'écran vont à
// cet écran ; le reste (règles, critères généraux, autre texte) à la fonctionnalité
function changeTickets(chapter, diff) {
  const { screens } = splitChapter(chapter.text);
  const known = new Map(screens.map((x) => [x.screen, x]));
  // Écran d'une section : son titre (« E2 · … ») ou le sous-titre d'un groupe de critères
  const screenOfGroup = (group) => (group ?? '').match(/(?:^|›\s*)E(\d+)[a-z]*(?:-[\w-]+)? · /)?.[1];
  const screenOfChange = (c) => {
    if (!c.id.startsWith('CA-')) return null;
    const d = c.after ?? c.before;
    const cited = screensCited(d.lines.join(' ').replace(c.id, ''));
    const group = screenOfGroup(d.section?.group);
    const screen = cited.length === 1 ? cited[0] : !cited.length && group ? `e${group}` : null;
    return screen && known.has(screen) ? screen : null;
  };
  const screenOfText = (t) => {
    const n = screenOfGroup(t.section.group);
    return n && known.has(`e${n}`) ? `e${n}` : null;
  };
  const own = { changes: diff.changes.filter((c) => !screenOfChange(c)), texts: diff.texts.filter((t) => !screenOfText(t)) };
  const changed = screens
    .map((x) => x.screen)
    .filter((s) => diff.changes.some((c) => screenOfChange(c) === s) || diff.texts.some((t) => screenOfText(t) === s));
  const ofScreen = (s) => ({ changes: diff.changes.filter((c) => screenOfChange(c) === s), texts: diff.texts.filter((t) => screenOfText(t) === s) });
  // Un seul ticket : --by feature, une fonctionnalité d'au plus un écran, ou aucun écran touché
  if (by === 'feature' || screens.length < 2 || !changed.length) return changeTicket(chapter, diff);
  // Un seul écran touché et rien d'autre : son ticket, sans parent
  if (changed.length === 1 && !own.changes.length && !own.texts.length) return changeTicket(chapter, ofScreen(changed[0]), { screen: known.get(changed[0]) });
  const deps = screenDeps(screens, changed);
  const items = changed.map((s) => ({ screen: s, title: known.get(s).title, after: deps.get(s) }));
  changeTicket(chapter, own, { role: 'parent', items, title: `${labelOf(chapter)} · évolution : ${summaryOf(diff.changes, diff.texts)}` });
  for (const s of changed) changeTicket(chapter, ofScreen(s), { screen: known.get(s), role: 'child', parent: chapter.feature, depends: deps.get(s).map((x) => `${chapter.feature}-${x}`) });
}

let target = null;
if (changesRef === undefined) {
  for (const chapter of chapters.filter((c) => selected(c.feature))) newTickets(chapter);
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
      newTickets(chapter);
      continue;
    }
    const diff = compare(was.text, chapter.text);
    if (diff.changes.length || diff.texts.length) changeTickets(chapter, diff);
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
for (const t of tickets) console.log(`  ${t.id} · ${t.title}${t.parent ? ` · under ${t.parent}` : ''}${t.depends ? ` · after ${t.depends.join(', ')}` : ''}`);
for (const t of tickets.filter((x) => x.existing.length)) console.log(`EXISTING: ${t.id} already has ${t.existing.map((e) => e.ref).join(', ')}: complete it (comment or linked ticket) instead of creating a duplicate.`);
for (const t of tickets.filter((x) => x.blocking)) {
  console.log(`NOT READY: ${t.id} has ${t.blocking.length} blocking open point(s): settle them in the specs (${show(openOf(t.feature).file)}) before it is taken; until then keep it out of "ready". A point that does not block ends its recommended answer with "(non bloquant)".`);
}
for (const n of notes) console.log(`NOTE: ${n}`);
if (tickets.length) console.log(`Next: send the lot with the tickets skill, or by hand: parents first, then each ticket after the ones it depends on. Record each ticket: node tickets.mjs ${show(root)} --record <id> --ticket <reference> [--ticket-url <url>]`);
