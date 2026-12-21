#!/usr/bin/env node
/**
 * Réorganise les fonctionnalités d'un projet de specs : déplace des écrans d'une fonctionnalité à l'autre, en crée,
 * en fusionne. Sert aussi à reprendre un projet d'avant ui-specs 3.0.0 découpé en lots. Les identifiants des écrans et
 * de leurs états, les ancres et les identifiants des règles (data-rf, repris par le cahier des charges) ne changent pas.
 *
 * Usage : node regroup.mjs <projet>/ui --plan          écrit <projet>/ui/regroup.json (un groupe par fonctionnalité
 *                                                       actuelle), à éditer, et liste les règles de chacune avec leur
 *                                                       identifiant
 *         node regroup.mjs <projet>/ui --dry-run       dit ce que ferait le plan, sans rien écrire
 *         node regroup.mjs <projet>/ui                 applique le plan
 *
 * regroup.json : {
 *   "groups": [{ "name": "conversation",         dossier de la nouvelle fonctionnalité ([a-z0-9-]), dans l'ordre du site
 *                "label": "Conversation",        libellé affiché
 *                "screens": ["e1", "e2", "e7"],   écrans du groupe, dans l'ordre ; chaque écran dans un seul groupe
 *                "intro": "…" }],                (facultatif) introduction de la page du groupe
 *   "rules": {                                   (facultatif) où vont les règles d'une fonctionnalité actuelle :
 *     "connexion": "compte",                       toutes dans ce groupe (il devient son héritier) ;
 *     "points": { "saisons": ["POIN-01"] }         ou celles-ci dans ce groupe, les autres à l'héritier
 *   },
 *   "open": { "acces": "compte" }                (facultatif) tous les points ouverts d'une fonctionnalité dans ce
 *                                                 groupe, sans les répartir par écran (points communs à plusieurs groupes)
 * }
 *
 * Chaque fonctionnalité actuelle a un héritier : le groupe qui reçoit le plus de ses écrans (ou celui que désigne
 * "rules"). Il reçoit ses règles (hors celles que le plan envoie ailleurs), ses sections propres (écarts…), le texte
 * libre de ses points ouverts et ses points ouverts sans écran. Ailleurs :
 *   - écrans : leurs fichiers suivent l'écran, renumérotés dans l'ordre du groupe ;
 *   - règles : chaque <li> garde son identifiant d'origine dans data-rf="CONN-03" (lu par extract.mjs du skill
 *     requirements-doc de fpasquet/skills) ; les règles de plusieurs fonctionnalités se fusionnent dans la liste de
 *     la première ;
 *   - renvois « règle 4 », « règles 7 et 8 », « règles 9–13 » des fichiers d'une fonctionnalité : réécrits au rang de
 *     la règle dans son groupe, suivis de « de la fonctionnalité « Groupe » » si elle est partie ailleurs. Dans un
 *     projet d'avant la 3.0.0, un renvoi qui nomme un lot numéroté (« règle 14 du lot 1 ») est réécrit ; un autre
 *     renvoi qui nomme un lot, ou qui vise plusieurs groupes, est signalé. Le journal n'est pas réécrit ;
 *   - points ouverts : une entrée (ligne de tableau, élément de liste, bloc <div>) va au groupe des écrans qu'elle cite
 *     s'ils sont tous dans le même ; sinon, ou sans écran, à l'héritier de sa fonctionnalité. Les points d'une
 *     fonctionnalité répartis entre plusieurs groupes sont signalés : "open" les garde ensemble ;
 *   - journal : chaque groupe reprend les entrées de ses fonctionnalités d'origine, plus une entrée « Maintenance » ;
 *   - <template> propres aux fonctionnalités et style.css : repris des fonctionnalités d'origine. Une ancienne annexe
 *     d'identité (NNN-identite.html) n'est pas reprise : build.mjs génère identite.html depuis tokens.css ;
 *   - sources MDX (mdx.mjs) : un état garde sa source et ses maquettes. L'en-tête, les règles, les points ouverts et le
 *     journal sont lus tels que le build les rend, puis réécrits en MDX ; rien n'est écrit si l'un d'eux ne rentre
 *     plus dans le format. Une section libre (écarts…) reste en HTML. Un projet dont ces sources sont encore en HTML
 *     (d'avant ui-specs 4.0.0) se convertit d'abord avec to-mdx.mjs ;
 *   - feature.json : libellé, titre, polices, écrans et statuts (écran et états) ;
 *   - liens : « ancien.html#e12 » devient « #e12 », « ancien.html#ouverts » vise l'héritier ; dans sources/shared/
 *     et dans site.json (« ancien/index.html », « ancien/e3.html ») aussi.
 * Une fonctionnalité sans écran que le plan ne cite pas reste telle quelle. site.json reçoit le nouvel ordre
 * (features). Un projet d'avant la 3.0.0 est lu tel quel (site.json → lots, lot.json) et écrit au nouveau format ;
 * les libellés « Lot 2 · … » perdent leur numéro, et un texte qui parle encore de lots est signalé.
 * Faire d'abord un commit du projet : les dossiers des fonctionnalités d'origine sont remplacés.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, rmSync, renameSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { htmlToMdx, MdxError, mdxKind, parseMdx, renderMdx } from './mdx.mjs';

const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith('--') && resolve(args[0]);
if (!root || !existsSync(join(root, 'sources', 'site.json'))) {
  console.error('Usage: node regroup.mjs <projet>/ui [--plan | --dry-run]   (the folder must contain sources/site.json)');
  process.exit(2);
}
const sourcesDir = join(root, 'sources');
const planFile = join(root, 'regroup.json');
const read = (path) => readFileSync(path, 'utf8');
// En-tête, règles, points ouverts, journal : la source MDX est lue telle que le build la rend
function readSection(dir, file) {
  try {
    return renderMdx(parseMdx(read(join(dir, file)), `${basename(dir)}/${file}`));
  } catch (e) {
    if (!(e instanceof MdxError)) throw e;
    console.error(`${e.message} (fix the source, then regroup again)`);
    process.exit(1);
  }
}
// site.json : features, ou lots dans un projet d'avant ui-specs 3.0.0 (grouping, retiré, est supprimé)
const site = JSON.parse(read(join(sourcesDir, 'site.json')));
site.features = site.features ?? site.lots ?? [];
delete site.lots;
delete site.grouping;
const product = site.title ?? 'Produit';
const screenOf = (id) => id.match(/^e\d+/i)?.[0].toLowerCase() ?? null;
const prefixOf = (file) => parseInt(file, 10);
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// ---------- Outils HTML ----------
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
// Élément complet à partir de sa balise ouvrante, en comptant les éléments imbriqués du même nom
function outerElement(html, start) {
  const tag = html.slice(start).match(/^<(\w+)/)[1];
  if (VOID.has(tag.toLowerCase())) return html.slice(start, html.indexOf('>', start) + 1);
  const re = new RegExp(`<${tag}\\b|</${tag}>`, 'gi');
  re.lastIndex = start;
  let depth = 0;
  for (let m; (m = re.exec(html)); ) {
    depth += m[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return html.slice(start, m.index + m[0].length);
  }
  return html.slice(start);
}
// Enfants directs <tag> du premier élément <container> : [début du contenu, fin du contenu, enfants]
function childrenOf(html, container, tag) {
  const open = html.search(new RegExp(`<${container}\\b`, 'i'));
  if (open < 0) return null;
  const whole = outerElement(html, open);
  const innerStart = open + whole.indexOf('>') + 1;
  const innerEnd = open + whole.lastIndexOf('<');
  const items = [];
  const re = new RegExp(`<${tag}\\b`, 'gi');
  re.lastIndex = innerStart;
  for (let m; (m = re.exec(html)) && m.index < innerEnd; ) {
    const el = outerElement(html, m.index);
    items.push(el);
    re.lastIndex = m.index + el.length;
  }
  return { innerStart, innerEnd, items };
}
const replaceInner = (html, found, inner) => `${html.slice(0, found.innerStart)}${inner}${html.slice(found.innerEnd)}`;
// Remplace les enfants d'une liste par d'autres, avec les espaces de la liste d'origine (indentation, séparateur)
function innerWith(html, found, items) {
  const first = found.items.length ? html.indexOf(found.items[0], found.innerStart) : -1;
  const lead = first >= 0 ? html.slice(found.innerStart, first) : '\n    ';
  const lastEnd = found.items.length ? html.lastIndexOf(found.items.at(-1), found.innerEnd) + found.items.at(-1).length : found.innerStart;
  const trail = found.items.length ? html.slice(lastEnd, found.innerEnd) : '\n  ';
  const gap = found.items.length > 1 ? html.slice(first + found.items[0].length, html.indexOf(found.items[1], first + found.items[0].length)) : lead;
  return `${lead}${items.join(gap)}${trail}`;
}
const replaceItems = (html, found, items) => replaceInner(html, found, innerWith(html, found, items));
// Éléments enfants directs entre deux positions, sans le texte ni les commentaires
function elementsBetween(html, start, end) {
  const items = [];
  for (let i = start; i < end; ) {
    const lt = html.indexOf('<', i);
    if (lt < 0 || lt >= end) break;
    if (html.startsWith('<!--', lt)) {
      i = html.indexOf('-->', lt) + 3;
      continue;
    }
    if (html[lt + 1] === '/' || !/\w/.test(html[lt + 1])) {
      i = lt + 1;
      continue;
    }
    const el = outerElement(html, lt);
    items.push({ tag: el.match(/^<(\w+)/)[1].toLowerCase(), html: el });
    i = lt + el.length;
  }
  return items;
}

// Identifiants des règles, comme extract.mjs du skill requirements-doc (fpasquet/skills) : une règle marquée data-rf garde le sien ;
// les autres sont numérotées dans l'ordre avec le préfixe de la fonctionnalité, en sautant les numéros déjà pris
const LI = /<li\b([^>]*)>([\s\S]*?)<\/li>/gi;
function tagRules(html, featureName) {
  const prefix = featureName.toUpperCase().slice(0, 4);
  const items = [...html.matchAll(LI)];
  const taken = new Set(items.map((m) => m[1].match(/\bdata-rf="([^"]+)"/)?.[1]).filter(Boolean));
  let n = 0;
  const next = () => {
    let id;
    do id = `${prefix}-${String(++n).padStart(2, '0')}`;
    while (taken.has(id));
    return id;
  };
  return html.replace(LI, (li, attrs) => (/\bdata-rf=/.test(attrs) ? li : li.replace(/^<li\b/i, `<li data-rf="${next()}"`)));
}
const kindOf = (file) => {
  const rest = file.replace(/^\d+-/, '');
  if (/^e\d+/i.test(rest)) return 'screen';
  return ['header', 'regles', 'ouverts', 'journal', 'identite'].find((k) => rest.startsWith(k)) ?? 'other';
};

// ---------- Fonctionnalités actuelles ----------
// Description : feature.json, ou lot.json dans un projet d'avant ui-specs 3.0.0
const describedBy = (dir) => ['feature.json', 'lot.json'].map((f) => join(dir, f)).find(existsSync);
const oldFeatures = site.features
  .filter((name) => describedBy(join(sourcesDir, name)))
  .map((name) => {
    const dir = join(sourcesDir, name);
    const json = JSON.parse(read(describedBy(dir)));
    const files = readdirSync(dir).filter((f) => /^\d+-.*\.(?:html|mdx)$/.test(f)).sort((a, b) => prefixOf(a) - prefixOf(b));
    const screenFiles = files.filter((f) => /^\d+-e\d+/i.test(f));
    const screens = [...new Set([...Object.keys(json.screens ?? {}).map((s) => s.toLowerCase()), ...screenFiles.map((f) => screenOf(f.replace(/^\d+-/, '')))])];
    return { name, dir, json, files, screenFiles, screens, label: json.label ?? name };
  });
// Depuis ui-specs 4.0.0, états, en-tête, règles, points ouverts et journal s'écrivent en MDX : un projet encore en HTML
// se convertit d'abord, pages inchangées
const htmlSources = oldFeatures.flatMap((l) => l.files.filter((f) => f.endsWith('.html') && mdxKind(f.replace(/\.html$/, '.mdx'))).map((f) => `${l.name}/${f}`));
if (htmlSources.length) {
  console.error(`HTML sources no longer read since ui-specs 4.0.0: ${htmlSources.join(', ')}.\nConvert the project first (node <skill>/scripts/to-mdx.mjs ${args[0]}), then regroup.`);
  process.exit(1);
}
const featureByName = new Map(oldFeatures.map((l) => [l.name, l]));
const ownerOf = new Map(oldFeatures.flatMap((l) => l.screens.map((s) => [s, l])));
const fileOf = (feature, kind) => feature.files.find((f) => kindOf(f) === kind);

// Règles de chaque fonctionnalité, identifiées : le fichier marqué, sa liste et ses règles dans l'ordre (le rang d'une règle est
// le numéro qu'un renvoi « règle 4 » lui donne)
const rulesOf = new Map();
for (const feature of oldFeatures) {
  const file = fileOf(feature, 'regles');
  if (!file) continue;
  const html = tagRules(readSection(feature.dir, file), feature.name);
  const list = childrenOf(html, 'ol', 'li') ?? childrenOf(html, 'ul', 'li');
  if (!list) continue;
  rulesOf.set(feature, { html, list, items: list.items.map((li) => ({ id: li.match(/\bdata-rf="([^"]+)"/)?.[1], html: li })) });
}

// ---------- --plan : un groupe par fonctionnalité actuelle, à éditer ----------
if (args.includes('--plan')) {
  if (existsSync(planFile) && !args.includes('--force')) {
    console.error(`${planFile} already exists (use --force to overwrite).`);
    process.exit(1);
  }
  const plan = {
    // Libellé sans numéro de lot (« Lot 2 · Projets » d'un projet d'avant la 3.0.0 → « Projets »)
    groups: oldFeatures.map((l) => ({ name: l.name, label: l.label.replace(/^Lot\s+\d+\s*·\s*/i, ''), screens: l.screens })),
  };
  writeFileSync(planFile, JSON.stringify(plan, null, 2) + '\n');
  console.log(`Wrote ${planFile}: ${plan.groups.length} groups (one per current feature), ${ownerOf.size} screens.`);
  console.log('Edit the groups (name, label, screens), then run regroup.mjs --dry-run, then regroup.mjs.');
  if (rulesOf.size) {
    console.log('A feature split between groups gives its rules to its heir; to send some elsewhere: "rules": { "<feature>": { "<group>": ["<id>", …] } }.');
    for (const [feature, rules] of rulesOf) {
      console.log(`  ${feature.name}:`);
      rules.items.forEach((r, i) => console.log(`    ${r.id} (règle ${i + 1}) ${textOf(r.html).slice(0, 90)}`));
    }
  }
  process.exit(0);
}

// ---------- Plan ----------
if (!existsSync(planFile)) {
  console.error(`${planFile} not found: run regroup.mjs <projet>/ui --plan first, then edit it.`);
  process.exit(1);
}
const plan = JSON.parse(read(planFile));
const errors = [];
const warnings = [];
// Ancienne annexe d'identité : pas reprise, build.mjs génère identite.html depuis tokens.css
const annexFeatures = oldFeatures.filter((l) => fileOf(l, 'identite'));
if (annexFeatures.length) warnings.push(`identity annex of ${annexFeatures.map((l) => `"${l.name}"`).join(', ')} not carried over: build.mjs now generates identite.html from tokens.css`);
const groups = (plan.groups ?? []).map((g) => ({ ...g, screens: (g.screens ?? []).map((s) => s.toLowerCase()) }));
const seenNames = new Set();
for (const g of groups) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(g.name ?? '') || g.name === 'shared') errors.push(`invalid group name "${g.name}" ([a-z0-9-], not "shared")`);
  if (seenNames.has(g.name)) errors.push(`group "${g.name}" listed twice`);
  seenNames.add(g.name);
  if (!g.label) errors.push(`group "${g.name}" has no label`);
}
const groupOfScreen = new Map();
for (const g of groups) {
  for (const s of g.screens) {
    if (!ownerOf.has(s)) errors.push(`group "${g.name}": unknown screen ${s}`);
    else if (groupOfScreen.has(s)) errors.push(`screen ${s} is in "${groupOfScreen.get(s).name}" and "${g.name}"`);
    groupOfScreen.set(s, g);
  }
}
const unassigned = [...ownerOf.keys()].filter((s) => !groupOfScreen.has(s));
if (unassigned.length) errors.push(`screens in no group: ${unassigned.join(', ')}`);
const groupByName = new Map(groups.map((g) => [g.name, g]));
// "rules" → fonctionnalité → groupe (toute la fonctionnalité), ou → { groupe: [identifiants] } (ces règles-là)
const ruleTarget = new Map(); // `${fonctionnalité}/${id}` → groupe
const wholeRulesTarget = new Map(); // fonctionnalité → groupe
for (const [featureName, target] of Object.entries(plan.rules ?? {})) {
  const feature = featureByName.get(featureName);
  if (!feature) {
    errors.push(`rules: unknown feature "${featureName}"`);
    continue;
  }
  if (typeof target === 'string') {
    if (!groupByName.has(target)) errors.push(`rules: unknown group "${target}"`);
    else wholeRulesTarget.set(feature, groupByName.get(target));
    continue;
  }
  if (!target || typeof target !== 'object' || Array.isArray(target)) {
    errors.push(`rules: "${featureName}" must name a group, or map groups to rule identifiers`);
    continue;
  }
  const ids = new Set((rulesOf.get(feature)?.items ?? []).map((r) => r.id));
  for (const [groupName, list] of Object.entries(target)) {
    if (!groupByName.has(groupName)) errors.push(`rules: unknown group "${groupName}"`);
    if (!Array.isArray(list)) {
      errors.push(`rules: "${featureName}" → "${groupName}" must be a list of rule identifiers`);
      continue;
    }
    for (const id of list) {
      if (!ids.has(id)) errors.push(`rules: "${featureName}" has no rule ${id} (regroup.mjs --plan lists them)`);
      else if (ruleTarget.has(`${featureName}/${id}`)) errors.push(`rules: ${id} is sent to two groups`);
      else ruleTarget.set(`${featureName}/${id}`, groupByName.get(groupName));
    }
  }
}
// "open" → fonctionnalité → groupe qui reçoit tous ses points ouverts
const openTarget = new Map();
for (const [featureName, target] of Object.entries(plan.open ?? {})) {
  if (!featureByName.has(featureName)) errors.push(`open: unknown feature "${featureName}"`);
  else if (!groupByName.has(target)) errors.push(`open: unknown group "${target}"`);
  else openTarget.set(featureByName.get(featureName), groupByName.get(target));
}
if (errors.length) {
  console.error(`regroup.json is not valid:\n  - ${errors.join('\n  - ')}`);
  process.exit(1);
}

// Héritier d'une fonctionnalité actuelle : groupe désigné par "rules" pour toute la fonctionnalité, sinon celui qui
// reçoit le plus de ses écrans, sinon le groupe du même nom. Une fonctionnalité sans héritier (sans écran, absente du
// plan) reste telle quelle.
const heirOf = new Map();
const kept = [];
for (const feature of oldFeatures) {
  const counts = new Map();
  for (const s of feature.screens) counts.set(groupOfScreen.get(s), (counts.get(groupOfScreen.get(s)) ?? 0) + 1);
  const best = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const heir = wholeRulesTarget.get(feature) ?? best ?? groupByName.get(feature.name);
  if (heir) heirOf.set(feature.name, heir);
  else kept.push(feature);
}
const keptClash = kept.filter((l) => groupByName.has(l.name));
if (keptClash.length) errors.push(`features kept as is clash with a group name: ${keptClash.map((l) => l.name).join(', ')}`);
if (errors.length) {
  console.error(`regroup.json is not valid:\n  - ${errors.join('\n  - ')}`);
  process.exit(1);
}

// Groupe et nouveau rang de chaque règle : `${fonctionnalité}/${ancien rang}` → { group, rank, id }
const groupOfRule = (feature, id) => ruleTarget.get(`${feature.name}/${id}`) ?? heirOf.get(feature.name);
const rulesOfGroup = new Map(groups.map((g) => [g, []]));
const newRule = new Map();
for (const [feature, rules] of rulesOf) {
  if (!heirOf.has(feature.name)) continue;
  rules.items.forEach((r, i) => {
    const g = groupOfRule(feature, r.id);
    rulesOfGroup.get(g).push({ feature, ...r });
    newRule.set(`${feature.name}/${i + 1}`, { group: g, rank: rulesOfGroup.get(g).length, id: r.id });
  });
}

// ---------- Réécritures ----------
// Liens des sources vers une page d'une fonctionnalité d'origine
const oldNames = new Set(oldFeatures.map((l) => l.name));
const targetOf = (featureName) => heirOf.get(featureName)?.name ?? featureName;
function rewriteLinks(html) {
  return html.replace(/href="([\w-]+)\.html(#[\w-]+)?"/g, (link, file, anchor) => {
    if (!oldNames.has(file)) return link;
    const screen = anchor && screenOf(anchor.slice(1));
    if (screen && groupOfScreen.has(screen)) return `href="${anchor}"`; // ancres d'écran : uniques dans tout le site
    return `href="${targetOf(file)}.html${anchor ?? ''}"`;
  });
}
// Liens écrits sous leur forme construite (site.json → intro) : « ancien/index.html », « ancien/e3.html »
function rewriteBuiltLinks(text) {
  return text.replace(/\b([\w-]+)\/(index|e\d+)\.html/g, (link, dir, page) => {
    if (!oldNames.has(dir)) return link;
    if (page === 'index') return `${targetOf(dir)}/index.html`;
    return `${groupOfScreen.get(page)?.name ?? targetOf(dir)}/${page}.html`;
  });
}

// Renvois aux règles par leur rang : « règle 4 », « règles 7 et 8 », « règles 9–13 », « règles 2, 5 et 6 ». Un renvoi
// qui nomme un lot (« règle 14 du lot 1 », « règle 14, lot Accès », projet d'avant la 3.0.0) vise un autre lot : il
// est signalé, pas réécrit.
// Les nombres se lisent d'un bloc (capture dans une anticipation, puis référence) : « règles 7 et 8 du lot » ne doit
// pas se réduire à « règles 7 » pour échapper au refus d'un renvoi qualifié.
const RULE_REF = /\b(r[èe]gles?)(\s+)(?=(\d+(?:\s*(?:,|et|à|–|—|-)\s*\d+)*))\3(?!\s*(?:,\s*lot\b|du lot\b|des lots\b|de la fonctionnalité\b|de\s+(?:«|[A-ZÀ-Ý])))/g;
const QUALIFIED_REF = /\br[èe]gles?\s+\d+(?:\s*(?:,|et|à|–|-)\s*\d+)*(?:,\s*lot\b|\s+du lot\b|\s+des lots\b)[^.;)<]{0,40}/gi;
// Renvoi qui nomme son lot (projet d'avant la 3.0.0), réécrit quand le lot se retrouve : « règle 16 du lot 1 » (lot
// numéroté, retrouvé par son libellé « Lot 1 · … ») ou « règle 4 du lot » (la fonctionnalité du fichier).
// « du lot Accès » ou « du lot « Accès » » restent signalés.
const LOT_REF = /\b(r[èe]gles?)(\s+)(\d+(?:\s*(?:,|et|à|–|—|-)\s*\d+)*)\s+du lot(?:\s+(\d+)\b|(?![ \t]+(?:«|[A-ZÀ-Ý])))/g;
const lotByNumber = new Map(oldFeatures.flatMap((l) => {
  const number = l.label.match(/^Lot\s+(\d+)\b/i)?.[1];
  return number ? [[number, l]] : [];
}));
const refsRewritten = new Map(); // groupe → nombre
function ranksOf(expression) {
  const parts = expression.split(/\s*(,|et|à|–|—|-)\s*/);
  const ranks = [];
  let range = null;
  for (let i = 0; i < parts.length; i += 2) {
    const n = Number(parts[i]);
    const sep = parts[i - 1];
    if (sep && /^(à|–|—|-)$/.test(sep)) {
      range = sep;
      for (let k = ranks.at(-1) + 1; k <= n; k++) ranks.push(k);
    } else ranks.push(n);
  }
  return { ranks, range };
}
function listOf(numbers, range) {
  const consecutive = numbers.length > 2 && numbers.every((n, i) => i === 0 || n === numbers[i - 1] + 1);
  if (range && consecutive) return `${numbers[0]}${range === '-' ? '–' : range}${numbers.at(-1)}`;
  return numbers.length === 1 ? `${numbers[0]}` : `${numbers.slice(0, -1).join(', ')} et ${numbers.at(-1)}`;
}
// Renvoi aux règles de rangs `expression` de la fonctionnalité `feature`, lu depuis le groupe g (null : sources
// partagées) : le texte réécrit, null si un rang est inconnu, ou les groupes visés s'ils sont plusieurs
function translateRuleRef(word, space, expression, feature, g) {
  const { ranks, range } = ranksOf(expression);
  const targets = ranks.map((r) => newRule.get(`${feature.name}/${r}`));
  if (targets.some((t) => !t)) return null;
  const targetGroups = [...new Set(targets.map((t) => t.group))];
  if (targetGroups.length > 1) return { groups: targetGroups };
  const numbers = targets.map((t) => t.rank);
  const elsewhere = targetGroups[0] !== g;
  const capital = word[0] === 'R' ? 'R' : 'r';
  const text = `${capital}${numbers.length > 1 ? 'ègles' : 'ègle'}${space}${listOf(numbers, range)}${elsewhere ? ` de la fonctionnalité « ${targetGroups[0].label} »` : ''}`;
  return { text, same: !elsewhere && numbers.join() === ranks.join() };
}
const manyGroups = (where, ref, groups) => `${where}: « ${textOf(ref)} » cites rules now in ${groups.map((t) => `"${t.name}"`).join(' and ')}, rewrite it by hand`;
// Renvois qui nomment leur lot (LOT_REF), après ceux qui ne le nomment pas : un renvoi réécrit n'est pas relu
function rewriteLotRefs(html, feature, g, where) {
  html = html.replace(LOT_REF, (ref, word, space, expression, number) => {
    const target = number ? lotByNumber.get(number) : feature;
    const t = target && rulesOf.has(target) && heirOf.has(target.name) ? translateRuleRef(word, space, expression, target, g) : null;
    if (!t || t.groups) return ref; // signalé ci-dessous
    refsRewritten.set(g, (refsRewritten.get(g) ?? 0) + 1);
    return t.text;
  });
  for (const m of html.matchAll(QUALIFIED_REF)) warnings.push(`${where}: « ${textOf(m[0])} » cites a rule of a lot, rewrite it by hand`);
  return html;
}
function rewriteRuleRefs(html, feature, g, where) {
  if (rulesOf.has(feature)) {
    html = html.replace(RULE_REF, (ref, word, space, expression) => {
      const t = translateRuleRef(word, space, expression, feature, g);
      if (!t) return ref; // rang inconnu : ce n'est sans doute pas un renvoi
      if (t.groups) {
        warnings.push(manyGroups(where, ref, t.groups));
        return ref;
      }
      if (t.same) return ref;
      refsRewritten.set(g, (refsRewritten.get(g) ?? 0) + 1);
      return t.text;
    });
  }
  return rewriteLotRefs(html, feature, g, where);
}
// Contenu venu d'une fonctionnalité d'origine, placé dans le groupe g
const fromFeature = (feature, html, g, where) => rewriteRuleRefs(rewriteLinks(html), feature, g, where);
// Source MDX : liens Markdown « [E3](ancien.html#e3b) » réécrits comme les href, puis les renvois aux règles
const rewriteMdLinks = (text) => text.replace(/\]\(([\w-]+\.html(?:#[\w-]+)?)\)/g, (link, target) => `](${rewriteLinks(`href="${target}"`).slice(6, -1)})`);
const fromFeatureMdx = (feature, text, g, where) => rewriteRuleRefs(rewriteMdLinks(text), feature, g, where);

const date = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const MONTHS = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'];
const entryDate = (li) => {
  const m = li.match(/(\d{1,2})\s+(janv|févr|mars|avr|mai|juin|juil|août|sept|oct|nov|déc)[a-zé]*\.?\s+(\d{4})/i);
  return m ? Number(m[3]) * 10000 + (MONTHS.indexOf(m[2].toLowerCase()) + 1) * 100 + Number(m[1]) : null;
};
// Un <template> emporte tous les commentaires qui le précèdent sans rien entre eux (un en-tête de fichier peut en
// aligner plusieurs : n'en garder qu'un perdait les autres)
const extractTemplates = (html) => [...html.matchAll(/(?:<!--(?:(?!-->)[\s\S])*-->\s*)*<template id="([^"]+)">[\s\S]*?<\/template>/g)].map((m) => ({ id: m[1], html: m[0] }));
const link = (id) => `<a href="#${id}" class="text-doc-accent hover:underline">${id.toUpperCase()}</a>`;
// Un texte qui parle encore de lots (projet d'avant la 3.0.0) est à reprendre
// (« ce lot », « au lot 1 », « Le lot a onze règles », « (lot 5) »)
const LOT_WORDING = /\b(?:ce|du|des|un|au|aux|le|les|plusieurs|chaque|autres?) lots?\b|\blots?\s+\d+\b/i;

// Points ouverts d'une fonctionnalité : le titre, le texte libre (<p>), les entrées (blocs) et les tableaux ou listes d'entrées
function openPointsOf(feature) {
  const file = fileOf(feature, 'ouverts');
  if (!file) return null;
  const html = readSection(feature.dir, file);
  const open = html.search(/<section\b/i);
  if (open < 0) return null;
  const section = outerElement(html, open);
  const innerStart = section.indexOf('>') + 1;
  const innerEnd = section.lastIndexOf('<');
  const parts = elementsBetween(section, innerStart, innerEnd).map((el) => {
    if (/^h\d$/.test(el.tag)) return { kind: 'title', html: el.html };
    if (el.tag === 'p') return { kind: 'prose', html: el.html };
    const body = childrenOf(el.html, 'tbody', 'tr') ?? (/^[ou]l$/.test(el.tag) ? childrenOf(el.html, el.tag, 'li') : null);
    if (body) return { kind: 'list', html: el.html, body, head: textOf(el.html.match(/<thead\b[\s\S]*?<\/thead>/i)?.[0] ?? el.tag) };
    return { kind: 'entry', html: el.html };
  });
  return { opening: section.slice(0, innerStart), closing: section.slice(innerEnd), parts };
}
const openPoints = new Map(oldFeatures.map((l) => [l, openPointsOf(l)]));
// Groupe d'une entrée : celui que désigne "open", sinon celui des écrans qu'elle cite s'ils sont tous dans le même,
// sinon l'héritier de sa fonctionnalité
const openHeirOf = (feature) => openTarget.get(feature) ?? heirOf.get(feature.name);
function groupOfEntry(html, feature) {
  if (openTarget.has(feature)) return openTarget.get(feature);
  const cited = new Set([...html.matchAll(/href="[^"]*#(e\d+)[a-z-]*"/gi)].map((m) => groupOfScreen.get(m[1].toLowerCase())).filter(Boolean));
  return cited.size === 1 ? [...cited][0] : heirOf.get(feature.name);
}
// Points d'une fonctionnalité répartis entre plusieurs groupes : à garder ensemble s'ils sont communs à plusieurs groupes
for (const [feature, op] of openPoints) {
  if (!op || openTarget.has(feature) || !heirOf.has(feature.name)) continue;
  const targets = new Set(op.parts.flatMap((part) => {
    if (part.kind === 'prose') return [heirOf.get(feature.name)];
    if (part.kind === 'entry') return [groupOfEntry(part.html, feature)];
    if (part.kind === 'list') return part.body.items.map((item) => groupOfEntry(item, feature));
    return [];
  }));
  if (targets.size > 1) warnings.push(`open points of "${feature.name}" are split between ${[...targets].map((t) => `"${t.name}"`).join(', ')}, by the screens they cite; to keep them together: "open": { "${feature.name}": "${heirOf.get(feature.name).name}" }`);
}

// ---------- Construction des groupes ----------
const output = new Map(); // groupe → Map(fichier → contenu)
const report = [];
for (const g of groups) {
  const files = new Map();
  const heirFeatures = oldFeatures.filter((l) => heirOf.get(l.name) === g);
  const origins = oldFeatures.filter((l) => heirFeatures.includes(l) || l.screens.some((s) => groupOfScreen.get(s) === g));

  // En-tête : celui de l'héritier (introduction, parcours), avec le libellé du groupe et une pastille « Regroupement »
  const fromText = origins
    .map((l) => {
      const moved = g.screens.filter((s) => ownerOf.get(s) === l);
      return moved.length ? `${moved.map(link).join(', ')} (repris de « ${l.label} »)` : null;
    })
    .filter(Boolean)
    .join(', ');
  const eyebrow = `${product} · ${g.label}`;
  const chip = `<span class="rounded-full border border-doc-line bg-doc-card px-2.5 py-0.5">Regroupement · ${date}</span>`;
  const headerFeature = heirFeatures.find((l) => fileOf(l, 'header'));
  let header;
  if (headerFeature) {
    header = readSection(headerFeature.dir, fileOf(headerFeature, 'header'))
      .replace(/(<p\b[^>]*\buppercase\b[^>]*>)[\s\S]*?(<\/p>)/, `$1${eyebrow}$2`)
      .replace(/(<h1\b[^>]*>)[\s\S]*?(<\/h1>)/, `$1${g.label}$2`)
      .replace(/(<div\b[^>]*\bflex-wrap gap-2\b[^>]*>)/, `$1${chip}`);
    if (g.intro) header = header.replace(/(<p\b[^>]*\bmt-4\b[^>]*>)[\s\S]*?(<\/p>)/, `$1${g.intro}$2`);
    const skipped = origins.filter((l) => l !== headerFeature && fileOf(l, 'header'));
    if (skipped.length) warnings.push(`${g.name}: header of "${headerFeature.name}" kept; the header of ${skipped.map((l) => `"${l.name}"`).join(', ')} (introduction, journeys) is not merged`);
    const gone = headerFeature.screens.filter((s) => groupOfScreen.get(s) !== g);
    if (gone.length && !g.intro) warnings.push(`${g.name}: header of "${headerFeature.name}" kept, but ${gone.map((s) => s.toUpperCase()).join(', ')} went to other groups: rewrite its introduction and journeys`);
    header = fromFeature(headerFeature, header, g, `${g.name}/000-header.html`);
  } else {
    const intro = g.intro ?? (g.screens.length ? `Écrans ${g.screens.map((s) => s.toUpperCase()).join(', ')}.` : '');
    if (!g.intro && g.screens.length) warnings.push(`${g.name}: no header to take over, write its introduction and journeys ("intro" in the plan, or its 000-header source)`);
    // Pastille de l'identité (lien « #identite », vers identite.html), reprise de l'en-tête d'une fonctionnalité d'origine
    const identityChip = origins.map((l) => fileOf(l, 'header') && readSection(l.dir, fileOf(l, 'header'))).filter(Boolean).map((h) => h.match(/<span\b[^>]*>(?:(?!<\/span>)[\s\S])*?href="#identite"[\s\S]*?<\/span>/)?.[0]).find(Boolean);
    header = `<header>
  <p class="font-mono text-xs font-medium tracking-wider text-doc-accent uppercase">${eyebrow}</p>
  <h1 class="mt-1 text-3xl font-semibold tracking-tight text-balance">${g.label}</h1>
  <div class="mt-3 flex flex-wrap gap-2 text-sm text-doc-muted">${chip}${identityChip ? `\n    ${identityChip}\n  ` : ''}</div>
  ${intro ? `<p class="mt-4 max-w-[75ch] text-doc-muted">${intro}</p>\n` : ''}</header>
`;
  }
  if (LOT_WORDING.test(textOf(header))) warnings.push(`${g.name}: its header still speaks of a lot (« ce lot »…), reword it`);
  files.set('000-header.html', rewriteLinks(header));

  // Règles : la section de la fonctionnalité qui en donne le plus (l'héritier d'abord), sa liste remplie des règles du groupe, chaque
  // règle marquée de son identifiant
  const groupRules = rulesOfGroup.get(g);
  if (groupRules.length) {
    const contributors = [...new Set(groupRules.map((r) => r.feature))];
    const wrapperFeature = contributors.find((l) => heirFeatures.includes(l)) ?? contributors[0];
    const wrapper = rulesOf.get(wrapperFeature);
    const items = groupRules.map((r) => fromFeature(r.feature, r.html, g, `${g.name}/010-regles.html (${r.id})`));
    // Le texte autour de la liste est réécrit à part : les règles, déjà réécrites, ne doivent pas l'être deux fois
    const marker = '\u0000rules\u0000';
    const around = fromFeature(wrapperFeature, replaceInner(wrapper.html, wrapper.list, marker), g, `${g.name}/010-regles.html`);
    files.set('010-regles.html', around.replace(marker, () => innerWith(wrapper.html, wrapper.list, items)));
    for (const l of contributors.filter((l) => l !== wrapperFeature)) {
      const { html: other, list } = rulesOf.get(l);
      const rest = textOf(other.slice(0, list.innerStart).replace(/<h\d\b[\s\S]*?<\/h\d>/i, '') + other.slice(list.innerEnd)).replace(/\s+/g, '');
      if (rest) warnings.push(`${g.name}: the rules section of "${l.name}" has text outside its list, not taken over`);
    }
  }

  // Sections propres aux fonctionnalités d'origine (écarts…) : avant ou après les écrans, comme dans l'origine
  const others = heirFeatures.flatMap((l) => l.files.filter((f) => kindOf(f) === 'other').map((f) => ({ feature: l, file: f, before: !l.screenFiles.length || prefixOf(f) < prefixOf(l.screenFiles[0]) })));
  others.filter((o) => o.before).forEach((o, i) => {
    const name = `${String(11 + i).padStart(3, '0')}-${o.file.replace(/^\d+-/, '')}`;
    files.set(name, fromFeature(o.feature, read(join(o.feature.dir, o.file)), g, `${g.name}/${name}`));
  });

  // Un en-tête peut se fermer dans le fichier des règles (après les parcours) : fermer ce qui reste ouvert à la fin de
  // la dernière section avant les écrans, retirer une fermeture en trop venue des règles d'une autre fonctionnalité
  const pre = [...files.keys()].sort();
  const count = (re) => pre.reduce((n, f) => n + (files.get(f).replace(/<!--[\s\S]*?-->/g, '').match(re) ?? []).length, 0);
  const balance = count(/<header[\s>]/g) - count(/<\/header>/g);
  if (balance > 0) files.set(pre.at(-1), `${files.get(pre.at(-1)).trimEnd()}\n${'</header>\n'.repeat(balance)}`);
  if (balance < 0 && files.has('010-regles.html')) {
    let html = files.get('010-regles.html');
    for (let i = 0; i < -balance && html.includes('</header>'); i++) html = html.slice(0, html.lastIndexOf('</header>')) + html.slice(html.lastIndexOf('</header>') + 9);
    files.set('010-regles.html', html);
  }

  // Écrans, dans l'ordre du groupe, chaque écran avec ses fichiers dans leur ordre
  const screenFiles = g.screens.flatMap((s) => ownerOf.get(s).screenFiles.filter((f) => screenOf(f.replace(/^\d+-/, '')) === s).map((f) => ({ feature: ownerOf.get(s), file: f })));
  const step = Math.max(1, Math.min(10, Math.floor(850 / Math.max(1, screenFiles.length))));
  screenFiles.forEach((sf, i) => {
    const name = `${String(20 + i * step).padStart(3, '0')}-${sf.file.replace(/^\d+-/, '')}`;
    const html = fromFeatureMdx(sf.feature, read(join(sf.feature.dir, sf.file)), g, `${g.name}/${name}`);
    if (LOT_WORDING.test(textOf(html))) warnings.push(`${g.name}/${name}: its text still speaks of a lot (« lot 5 »…), reword it`);
    files.set(name, html);
    // Ses maquettes (<id>/desktop.html, <id>/mobile.html, variantes) suivent l'état, liens réécrits
    const id = sf.file.replace(/^\d+-|\.mdx$/g, '');
    if (existsSync(join(sf.feature.dir, id))) {
      for (const f of readdirSync(join(sf.feature.dir, id)).sort()) files.set(`${id}/${f}`, fromFeature(sf.feature, read(join(sf.feature.dir, id, f)), g, `${g.name}/${id}/${f}`));
    }
  });
  others.filter((o) => !o.before).forEach((o, i) => {
    const name = `${String(880 + i).padStart(3, '0')}-${o.file.replace(/^\d+-/, '')}`;
    files.set(name, fromFeature(o.feature, read(join(o.feature.dir, o.file)), g, `${g.name}/${name}`));
  });

  // Points ouverts : le texte libre des fonctionnalités dont le groupe hérite, et les entrées qui lui reviennent (blocs, lignes de
  // tableau, éléments de liste), dans l'ordre des fonctionnalités ; un tableau par en-tête de colonnes
  const where = `${g.name}/900-ouverts.html`;
  let title = null;
  let frame = null;
  const prose = new Map(); // texte → html, sans doublon
  const entries = [];
  const lists = new Map(); // en-tête → { html, body, items }
  for (const feature of oldFeatures) {
    const op = openPoints.get(feature);
    if (!op) continue;
    const heir = openHeirOf(feature) === g;
    let gave = false;
    for (const part of op.parts) {
      if (part.kind === 'title') {
        if (heir) title = part.html;
        continue;
      }
      if (part.kind === 'prose' && heir) {
        prose.set(textOf(part.html), fromFeature(feature, part.html, g, where));
        gave = true;
      } else if (part.kind === 'entry' && groupOfEntry(part.html, feature) === g) {
        entries.push(fromFeature(feature, part.html, g, where));
        gave = true;
      } else if (part.kind === 'list') {
        const mine = part.body.items.filter((item) => groupOfEntry(item, feature) === g).map((item) => fromFeature(feature, item, g, where));
        if (!mine.length) continue;
        if (!lists.has(part.head)) lists.set(part.head, { html: part.html, body: part.body, items: [] });
        lists.get(part.head).items.push(...mine);
        gave = true;
      }
    }
    if (gave && (heir || !frame)) {
      frame = heir ? op : (frame ?? op);
      title ??= op.parts.find((p) => p.kind === 'title')?.html ?? null;
    }
  }
  const openCount = entries.length + [...lists.values()].reduce((n, l) => n + l.items.length, 0);
  if (frame && (prose.size || openCount)) {
    const blocks = [
      title ?? '<h2 class="text-xl font-semibold">Points ouverts</h2>',
      ...prose.values(),
      ...entries,
      ...[...lists.values()].map((l) => rewriteLinks(replaceItems(l.html, l.body, l.items))),
    ];
    files.set('900-ouverts.html', `${frame.opening}\n  ${blocks.join('\n  ')}\n${frame.closing}\n`);
    if ([...prose.keys()].some((t) => LOT_WORDING.test(t))) warnings.push(`${where}: its text still speaks of a lot (« ce lot »…), reword it`);
  }

  // Journal : entrées des fonctionnalités d'origine, plus une entrée « Maintenance » qui dit d'où viennent les écrans. Les renvois
  // aux règles n'y sont pas réécrits : une entrée dit ce qui était vrai à sa date.
  const journals = origins.map((l) => fileOf(l, 'journal') && readSection(l.dir, fileOf(l, 'journal'))).filter(Boolean);
  const entry = `<li class="rounded-xl border border-doc-line bg-doc-card px-4 py-3"><b class="font-semibold">Maintenance</b> <span class="text-doc-muted">· ${date}</span><p class="mt-1 text-doc-muted">Écrans regroupés par fonctionnalité${fromText ? ` : ${fromText}` : ''}. Identifiants des écrans, des états et des règles inchangés.</p></li>`;
  const journalLists = journals.map((html) => ({ html, list: childrenOf(html, 'ol', 'li') })).filter((j) => j.list);
  if (journalLists.length) {
    // Même ordre que le journal de la première fonctionnalité : la nouvelle entrée en tête, ou à la fin s'il va du plus ancien au plus récent
    const all0 = journalLists.flatMap((j) => j.list.items);
    const dates = journalLists[0].list.items.map(entryDate).filter((d) => d !== null);
    const ascending = dates.length > 1 && dates[0] < dates[dates.length - 1];
    const all = ascending ? [...all0, entry] : [entry, ...all0];
    files.set('910-journal.html', rewriteLinks(replaceItems(journalLists[0].html, journalLists[0].list, all)));
  } else {
    files.set('910-journal.html', `<section id="journal" class="mt-16 scroll-mt-16">\n  <h2 class="text-xl font-semibold">Journal des itérations</h2>\n  <ol class="mt-3 flex flex-col gap-3 text-[15px]">\n    ${entry}\n  </ol>\n</section>\n`);
  }

  // <template> propres aux fonctionnalités d'origine, sans doublon
  const templates = new Map();
  for (const l of origins) {
    if (!existsSync(join(l.dir, 'templates.html'))) continue;
    for (const t of extractTemplates(read(join(l.dir, 'templates.html')))) {
      if (templates.has(t.id) && templates.get(t.id).html !== t.html) warnings.push(`${g.name}: <template id="${t.id}"> differs between features, kept the one of "${templates.get(t.id).feature}"`);
      if (!templates.has(t.id)) templates.set(t.id, { ...t, feature: l.name });
    }
  }
  if (templates.size) {
    files.set('templates.html', rewriteLinks([...templates.values()].map((t) => t.html).join('\n\n') + '\n'));
    const comments = [...templates.values()].map((t) => t.html.match(/^<!--([\s\S]*?)-->/)?.[1] ?? '').join(' ');
    if (/\blots?\b/.test(comments)) warnings.push(`${g.name}/templates.html: a comment still speaks of a lot, reword it`);
  }
  const styles = [...new Set(origins.filter((l) => existsSync(join(l.dir, 'style.css'))).map((l) => read(join(l.dir, 'style.css')).trim()))];
  if (styles.length) files.set('style.css', styles.join('\n\n') + '\n');

  // feature.json
  const status = {};
  for (const s of g.screens) {
    const owner = ownerOf.get(s);
    for (const [key, value] of Object.entries(owner.json.status ?? {})) if (screenOf(key) === s) status[key] = value;
  }
  const featureJson = {
    label: g.label,
    title: `${product} · ${g.label}`,
    fonts: origins.find((l) => l.json.fonts)?.json.fonts ?? '',
    screens: Object.fromEntries(g.screens.map((s) => [s, ownerOf.get(s).json.screens?.[s] ?? s.toUpperCase()])),
    ...(Object.keys(status).length ? { status } : {}),
  };
  files.set('feature.json', JSON.stringify(featureJson, null, 2) + '\n');
  output.set(g, files);
  const ruleFeatures = [...new Set(groupRules.map((r) => r.feature.name))];
  report.push(`${g.name} (${g.label}): ${g.screens.length} screens${g.screens.length ? ` ${g.screens.map((s) => s.toUpperCase()).join(', ')}` : ''}; from ${origins.map((l) => l.name).join(', ') || '—'}; ${groupRules.length} rules${ruleFeatures.length ? ` of ${ruleFeatures.join(', ')}` : ''}; ${openCount} open points; ${others.length} other sections${refsRewritten.get(g) ? `; ${refsRewritten.get(g)} rule references rewritten` : ''}`);
}

// Aucune règle ni aucun point ouvert ne doit se perdre
const rulesBefore = [...rulesOf].filter(([l]) => heirOf.has(l.name)).reduce((n, [, r]) => n + r.items.length, 0);
const rulesAfter = [...rulesOfGroup.values()].reduce((n, r) => n + r.length, 0);
const countOpen = (html) => {
  const section = html.slice(html.search(/<section\b/i));
  return elementsBetween(section, section.indexOf('>') + 1, section.lastIndexOf('<')).reduce((n, el) => {
    if (/^h\d$|^p$/.test(el.tag)) return n;
    const body = childrenOf(el.html, 'tbody', 'tr') ?? (/^[ou]l$/.test(el.tag) ? childrenOf(el.html, el.tag, 'li') : null);
    return n + (body ? body.items.length : 1);
  }, 0);
};
const openBefore = oldFeatures.filter((l) => heirOf.has(l.name) && fileOf(l, 'ouverts')).reduce((n, l) => n + countOpen(readSection(l.dir, fileOf(l, 'ouverts'))), 0);
const openAfter = [...output.values()].reduce((n, files) => n + (files.has('900-ouverts.html') ? countOpen(files.get('900-ouverts.html')) : 0), 0);
if (rulesBefore !== rulesAfter || openBefore !== openAfter) {
  console.error(`Nothing written: ${rulesBefore} rules and ${openBefore} open points before, ${rulesAfter} and ${openAfter} after.`);
  process.exit(1);
}

// En-tête et sections d'index réécrits en MDX : le build ne lit plus ces sources en HTML
const unfit = [];
for (const [g, files] of output) {
  for (const file of ['000-header.html', '010-regles.html', '900-ouverts.html', '910-journal.html']) {
    if (!files.has(file)) continue;
    const name = file.replace(/\.html$/, '.mdx');
    const mdx = htmlToMdx(files.get(file), `${g.name}/${name}`);
    if (!mdx) {
      unfit.push(`${g.name}/${name}`);
      continue;
    }
    files.delete(file);
    files.set(name, mdx);
  }
}
if (unfit.length) {
  console.error(`Nothing written: ${unfit.join(', ')} would no longer fit the MDX format (header of mdx.mjs). Adjust the plan or the sources, then regroup again.`);
  process.exit(1);
}

// ---------- Rapport ou application ----------
const newSite = { ...site, features: [...groups.map((g) => g.name), ...kept.map((l) => l.name)] };
for (const key of ['intro', 'heading']) {
  if (typeof newSite[key] === 'string') newSite[key] = rewriteBuiltLinks(newSite[key]);
  else if (Array.isArray(newSite[key])) newSite[key] = newSite[key].map(rewriteBuiltLinks);
}
// Sources partagées : liens réécrits, renvois qui nomment un lot numéroté réécrits (les autres signalés)
const sharedDir = join(sourcesDir, 'shared');
const sharedFiles = existsSync(sharedDir) ? readdirSync(sharedDir).filter((f) => f.endsWith('.html')) : [];
const sharedOutput = new Map(sharedFiles.map((f) => [f, rewriteLotRefs(rewriteLinks(read(join(sharedDir, f))), null, null, `shared/${f}`)]));

console.log(`Regroup ${oldFeatures.length} features into ${groups.length} groups: ${rulesAfter} rules, ${openAfter} open points, none lost.\n  ${report.join('\n  ')}`);
if (kept.length) console.log(`Kept as is (no screen, not in the plan): ${kept.map((l) => l.name).join(', ')}`);
warnings.forEach((w) => console.log(`WARNING: ${w}`));
if (args.includes('--dry-run')) {
  console.log('Dry run: nothing written.');
  process.exit(0);
}

// Écrit les groupes à côté, puis remplace les anciens dossiers : un échec en cours de route ne laisse rien à moitié
const staging = join(sourcesDir, '.regroup');
rmSync(staging, { recursive: true, force: true });
for (const [g, files] of output) {
  mkdirSync(join(staging, g.name), { recursive: true });
  for (const [file, content] of files) {
    mkdirSync(dirname(join(staging, g.name, file)), { recursive: true });
    writeFileSync(join(staging, g.name, file), content);
  }
}
for (const feature of oldFeatures) if (!kept.includes(feature)) rmSync(feature.dir, { recursive: true, force: true });
// Fonctionnalité gardée telle quelle avec un lot.json d'avant la 3.0.0 : renommé feature.json
for (const feature of kept) if (existsSync(join(feature.dir, 'lot.json')) && !existsSync(join(feature.dir, 'feature.json'))) renameSync(join(feature.dir, 'lot.json'), join(feature.dir, 'feature.json'));
for (const g of groups) renameSync(join(staging, g.name), join(sourcesDir, g.name));
rmSync(staging, { recursive: true, force: true });
for (const [f, rewritten] of sharedOutput) if (rewritten !== read(join(sharedDir, f))) writeFileSync(join(sharedDir, f), rewritten);
writeFileSync(join(sourcesDir, 'site.json'), JSON.stringify(newSite, null, 2) + '\n');
console.log(`Done. Next: node build.mjs ${args[0]} (it reports links left to fix), check with capture.mjs, update CONTEXTE.md (features table, screen inventory), then delete regroup.json.`);
console.log('Then update what reads these specs. A prototype: drift.mjs of ui-prototype, then --mark once checked. A requirements document: regroup.mjs of requirements-doc.');
