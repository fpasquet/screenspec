#!/usr/bin/env node
/**
 * Range le cahier des charges sur les fonctionnalités des specs, après regroup.mjs du skill ui-specs (écrans déplacés,
 * fonctionnalité scindée ou fusionnée). Aucun identifiant ne change : les règles gardent le leur (data-rf posé dans les
 * specs, lu par extract.mjs).
 *
 * Usage : node regroup.mjs <projet>/requirements [--dry-run]
 *
 *   - 30-specs.md : un chapitre par fonctionnalité, dans l'ordre des specs ; les chapitres sans extraction restent, à
 *     la fin ;
 *   - 00-titre.md : nombre de fonctionnalités (« 5 fonctionnalités ») ;
 * puis lance extract.mjs.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { configPath, loadConfig, specsDirOf } from './config.mjs';
import { readSpecs } from './specs.mjs';

const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith('--') && resolve(args[0]);
if (!root || !configPath(root)) {
  console.error('Usage: node regroup.mjs <projet>/requirements [--dry-run]   (the folder must contain requirements.json)');
  process.exit(2);
}
const dryRun = args.includes('--dry-run');
const skillDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const sourcesDir = join(root, 'sources');
const config = loadConfig(root);
const { groups } = readSpecs(specsDirOf(root, config));
if (!groups.length) {
  console.error('No feature found in the specs (sources/site.json → features).');
  process.exit(1);
}
const read = (path) => readFileSync(path, 'utf8');

// ---------- 30-specs.md : un chapitre par fonctionnalité ----------
const specsFile = join(sourcesDir, '30-specs.md');
let specsPart = null;
if (existsSync(specsFile)) {
  const [intro, ...chapters] = read(specsFile).split(/^(?=### )/m);
  const others = chapters.filter((c) => !/<!--\s*include:\s*generated\/feature-/.test(c));
  const generated = groups.map((g) => `### 3.x ${g.label}\n\n<!-- include: generated/feature-${g.name}.md -->\n`);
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
console.log(`Regroup the requirements on ${groups.length} feature(s) of the specs: ${groups.map((g) => g.name).join(', ')}`);
if (specsPart === null) console.log('WARNING: no sources/30-specs.md, run init.mjs first');
if (dryRun) {
  console.log('Dry run: nothing written.');
  process.exit(0);
}
if (specsPart !== null) writeFileSync(specsFile, specsPart);
if (newTitle && newTitle !== title) writeFileSync(titleFile, newTitle);
execFileSync(process.execPath, [join(skillDir, 'scripts', 'extract.mjs'), root], { stdio: 'inherit' });
console.log('Next: update REQUIREMENTS.md, then build.mjs and check.mjs; export.mjs renames the exported files of the features.');
