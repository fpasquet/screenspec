#!/usr/bin/env node
/**
 * Range le cahier des charges sur les fonctionnalités des specs, après regroup.mjs du skill ui-specs (écrans déplacés,
 * fonctionnalité scindée ou fusionnée). Aucun identifiant ne change : les critères suivent leur écran, et les règles
 * gardent le leur (data-rf posé dans les specs, lu par extract.mjs).
 *
 * Usage : node regroup.mjs <projet>/requirements [--dry-run]
 *
 *   - features/<feature>-criteres.md : les critères de chaque ancien fichier, répartis par écran (blocs
 *     « ##### E13 · … ») dans le fichier de la fonctionnalité qui a l'écran, dans l'ordre de ses écrans. Un bloc sans
 *     écran va à la fonctionnalité qui reçoit le plus d'écrans de son ancien fichier. Une fonctionnalité sans critère
 *     reçoit le gabarit à rédiger. Les anciens fichiers sont supprimés ;
 *   - 30-specs.md : un chapitre par fonctionnalité, dans l'ordre des specs ; les chapitres sans extraction restent, à
 *     la fin ;
 *   - 00-titre.md : nombre de fonctionnalités (« 5 fonctionnalités ») ;
 * puis lance extract.mjs. Le nombre de critères est vérifié avant d'écrire : aucun ne doit se perdre.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { configPath, loadConfig, specsDirOf } from './config.mjs';
import { criteriaHead, criteriaTemplate, readSpecs } from './specs.mjs';

const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith('--') && resolve(args[0]);
if (!root || !configPath(root)) {
  console.error('Usage: node regroup.mjs <projet>/requirements [--dry-run]   (the folder must contain requirements.json)');
  process.exit(2);
}
const dryRun = args.includes('--dry-run');
const skillDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const sourcesDir = join(root, 'sources');
const featuresDir = join(sourcesDir, 'features');
const config = loadConfig(root);
const specs = readSpecs(specsDirOf(root, config));
const { groups } = specs;
if (!groups.length) {
  console.error('No feature found in the specs (sources/site.json → features).');
  process.exit(1);
}
const read = (path) => readFileSync(path, 'utf8');
const groupOf = new Map(groups.flatMap((g) => Object.keys(g.screens).map((s) => [s.toLowerCase(), g])));
const CA = /\*\*CA-[A-Z0-9-]+\*\*/g;
const countCa = (text) => (text.match(CA) ?? []).length;
const date = new Date().toLocaleDateString('fr-FR');

// ---------- Critères : blocs par écran ----------
// Anciens fichiers : chemin depuis sources/ (features/x-criteres.md)
const oldFiles = existsSync(featuresDir) ? readdirSync(featuresDir).filter((f) => f.endsWith('-criteres.md')).sort().map((f) => `features/${f}`) : [];
const blocks = new Map(groups.map((g) => [g, []])); // fonctionnalité → [{ screen, text, from }]
const warnings = [];
let before = 0;
for (const file of oldFiles) {
  const text = read(join(sourcesDir, file));
  before += countCa(text);
  if (!countCa(text)) continue; // gabarit pas encore rédigé : régénéré pour son groupe
  const parts = text.split(/^(?=##### )/m);
  const preamble = parts.shift().replace(/^<!--[\s\S]*?-->\s*/, '').replace(/^#### Critères d'acceptation\s*/m, '').trim();
  const screenOfBlock = (block) => (block.match(/^##### (?:<a id="[^"]*"><\/a>)?E(\d+)[a-z]?\b/) ?? block.match(/\]\(#e(\d+)[a-z-]*\)/i))?.[1];
  const found = parts.map((block) => ({ screen: screenOfBlock(block) ? `e${screenOfBlock(block)}` : null, text: block.trim() }));
  // Héritier de l'ancien fichier : la fonctionnalité qui reçoit le plus de ses écrans
  const counts = new Map();
  for (const b of found) if (groupOf.has(b.screen)) counts.set(groupOf.get(b.screen), (counts.get(groupOf.get(b.screen)) ?? 0) + 1);
  const heir = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? groups.find((g) => file.endsWith(`/${g.name}-criteres.md`)) ?? groups[0];
  if (preamble) {
    blocks.get(heir).push({ screen: null, text: preamble, from: file });
    warnings.push(`${file}: text before the first screen moved to ${heir.name}-criteres.md, check it`);
  }
  for (const b of found) {
    const target = groupOf.get(b.screen) ?? heir;
    if (!groupOf.has(b.screen)) warnings.push(`${file}: block « ${b.text.split('\n')[0].slice(0, 60)} » has no known screen, moved to ${heir.name}-criteres.md`);
    blocks.get(target).push({ ...b, from: file });
  }
}

const outputs = new Map(); // chemin depuis sources/ → contenu
for (const g of groups) {
  const order = Object.keys(g.screens).map((s) => s.toLowerCase());
  const rank = (b) => (b.screen && order.includes(b.screen) ? order.indexOf(b.screen) : order.length);
  const list = blocks.get(g).map((b, i) => ({ ...b, i })).sort((a, b) => rank(a) - rank(b) || a.i - b.i);
  outputs.set(`features/${g.name}-criteres.md`, list.length ? `${criteriaHead(g, ` Regroupés le ${date} : identifiants inchangés.`)}${list.map((b) => b.text).join('\n\n')}\n` : criteriaTemplate(g));
}
const after = [...outputs.values()].reduce((n, text) => n + countCa(text), 0);
if (after !== before) {
  console.error(`Acceptance criteria count changed (${before} → ${after}): nothing written. Check the criteria files (one "##### E… · …" heading per screen).`);
  process.exit(1);
}

// ---------- 30-specs.md : un chapitre par fonctionnalité ----------
const specsFile = join(sourcesDir, '30-specs.md');
let specsPart = null;
if (existsSync(specsFile)) {
  const [intro, ...chapters] = read(specsFile).split(/^(?=### )/m);
  const others = chapters.filter((c) => !/<!--\s*include:\s*generated\/feature-/.test(c));
  const generated = groups.map((g) => `### 3.x ${g.label}\n\n<!-- include: generated/feature-${g.name}.md -->\n\n<!-- include: features/${g.name}-criteres.md -->\n`);
  let n = 0;
  specsPart =
    intro.trimEnd() +
    '\n\n' +
    [...generated, ...others].map((c) => c.replace(/^### 3\.(?:x|\d+) /, () => `### 3.${++n} `).trimEnd() + '\n').join('\n');
}

// ---------- 00-titre.md ----------
const titleFile = join(sourcesDir, '00-titre.md');
const title = existsSync(titleFile) ? read(titleFile) : null;
const newTitle = title?.replace(/(specs du [^:|\n]*:\s*)\d+\s+fonctionnalités?/, `$1${groups.length} ${groups.length > 1 ? 'fonctionnalités' : 'fonctionnalité'}`);

// ---------- Rapport ou écriture ----------
const removed = oldFiles.filter((f) => !outputs.has(f));
console.log(`Regroup the requirements on ${groups.length} feature(s) of the specs (${before} acceptance criteria, unchanged):`);
for (const g of groups) {
  const path = `features/${g.name}-criteres.md`;
  console.log(`  ${path}: ${countCa(outputs.get(path))} criteria${blocks.get(g).length ? ` from ${[...new Set(blocks.get(g).map((b) => b.from))].join(', ')}` : ' (template to write)'}`);
}
if (removed.length) console.log(`  removed: ${removed.join(', ')}`);
warnings.forEach((w) => console.log(`WARNING: ${w}`));
if (dryRun) {
  console.log('Dry run: nothing written.');
  process.exit(0);
}
mkdirSync(featuresDir, { recursive: true });
for (const [file, text] of outputs) writeFileSync(join(sourcesDir, file), text);
for (const file of removed) rmSync(join(sourcesDir, file));
if (specsPart !== null) writeFileSync(specsFile, specsPart);
if (newTitle && newTitle !== title) writeFileSync(titleFile, newTitle);
execFileSync(process.execPath, [join(skillDir, 'scripts', 'extract.mjs'), root], { stdio: 'inherit' });
console.log('Next: update REQUIREMENTS.md, then build.mjs and check.mjs; export.mjs renames the exported files of the features.');
