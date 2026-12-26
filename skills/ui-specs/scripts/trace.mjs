#!/usr/bin/env node
/**
 * Traçabilité entre les specs et le code : quelles règles fonctionnelles (RF-DEMA-01, affichées par le site des specs
 * et reprises par les tickets) sont citées par les tests et par le code.
 *
 * Usage : node trace.mjs <projet>/ui [--code apps,packages] [--screen e2,e3] [--json] [--strict]
 *
 * Convention : un test cite la règle qu'il vérifie, dans son nom ou en commentaire
 * (« it('RF-DEMA-01 · rouvre une demande résolue', …) »). Un scénario Gherkin (fichier .feature, tiré des exemples de la
 * règle par scenarios.mjs) la cite par une étiquette (@RF-DEMA-01) ou dans son titre : il compte comme un test. Une
 * règle citée hors des tests compte comme « référencée » (implémentée, pas encore prouvée par un test).
 *
 * Code analysé : --code (chemins depuis le dossier courant, séparés par des virgules), sinon, quand les specs sont dans
 * l'application (specs/ui à la racine de son dépôt), tout ce dépôt. Depuis un dépôt de specs à part, passer --code
 * vers un clone de l'application (ou, dans la CI de l'application, lancer le script sur un clone du dépôt de specs avec
 * --code .). Le dossier du projet de specs, node_modules, dist, build… et les fichiers ignorés par git sont écartés.
 *
 * Signale :
 *   - par fonctionnalité : règles testées, seulement référencées, non couvertes (les règles retirées ne comptent pas) ;
 *   - les identifiants RF cités dans le code mais définis nulle part (faute de frappe, fonctionnalité renommée), ou
 *     retirés (règle marquée « Retirée ») ;
 *   - avec le statut d'implémentation (site.json → implementation), les règles livrées sans test : une règle qui cite
 *     des écrans ([E2](#e2)) est livrée quand ils le sont tous ; une règle qui n'en cite aucun, quand toute sa
 *     fonctionnalité l'est.
 * --screen : seulement les règles qui citent ces écrans (celles du ticket d'un écran), chacune avec sa couverture, où
 * elle est citée et, si elle a des exemples (« Étant donné … »), combien de tests la citent pour combien d'exemples. Une règle qui ne cite aucun écran se livre avec toute sa fonctionnalité (ticket parent).
 * --strict : code de sortie 1 s'il y a des identifiants inconnus ou retirés, ou des règles livrées sans test (CI) ; avec
 * --screen, aussi si une règle de ces écrans n'a pas de test.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { parseMdx, withRuleIds } from './mdx.mjs';

const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null;
if (!root || !existsSync(join(root, 'sources', 'site.json'))) {
  console.error('Usage: node trace.mjs <projet>/ui [--code apps,packages] [--screen e2,e3] [--json] [--strict]   (specs folder with sources/site.json)');
  process.exit(2);
}
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
// En JSON, les remarques vont sur la sortie d'erreur : la sortie standard reste un document JSON
const note = args.includes('--json') ? console.error : console.log;
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const within = (path, parent) => path === parent || path.startsWith(parent + sep);
// Racine du dépôt git qui contient un dossier
const repoOf = (dir) => {
  for (let d = dir; ; d = dirname(d)) {
    if (existsSync(join(d, '.git'))) return d;
    if (dirname(d) === d) return null;
  }
};

// ---------- Règles, écrans et statuts des specs ----------
const site = readJson(join(root, 'sources', 'site.json'));
const tracking = site.implementation === true;
const rules = new Map(); // RF-DEMA-01 → { feature, retired, screens, text, examples }
const screensOf = new Map(); // fonctionnalité → écrans
const statusOf = new Map(); // e1 → done…
for (const name of site.features ?? []) {
  const dir = join(root, 'sources', name);
  if (!existsSync(join(dir, 'feature.json'))) continue;
  const feature = readJson(join(dir, 'feature.json'));
  screensOf.set(name, Object.keys(feature.screens ?? {}));
  for (const screen of Object.keys(feature.screens ?? {})) {
    const raw = feature.status?.[screen] ?? 'todo';
    statusOf.set(screen, typeof raw === 'string' ? raw : raw.status);
  }
  const file = readdirSync(dir).find((f) => /^\d+-regles.*\.mdx$/.test(f));
  if (!file) continue;
  const doc = parseMdx(readFileSync(join(dir, file), 'utf8'), `${name}/${file}`);
  for (const rule of withRuleIds(doc.rules, name)) {
    const screens = [...new Set([...rule.text.matchAll(/\]\([^)\s]*#(e\d+)[a-z-]*\)/gi)].map((m) => m[1].toLowerCase()))];
    const text = rule.text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*/g, '');
    rules.set(rule.ref, { feature: name, retired: /~~|\bRetirée?\b/.test(rule.text), screens, text: text.slice(0, 120), examples: rule.examples?.length ?? 0 });
  }
}

// ---------- Code analysé ----------
const project = dirname(root);
const specsRepo = repoOf(root);
// Specs dans l'application : <dépôt>/specs/ui ; tout le dépôt est le code
const specsInApp = project.split(sep).pop() === 'specs' && specsRepo === dirname(project);
const codeRoots = valueOf('--code') ? valueOf('--code').split(',').map((p) => resolve(p.trim())) : specsInApp ? [specsRepo] : [];
if (!codeRoots.length) note('NOTE: no code traced: the specs are not in the application (specs/ui at the root of its repository). Pass --code with a clone of the application.');

const SKIP = new Set(['node_modules', '.git', 'dist', 'build', 'out', 'coverage', '.next', '.turbo', '.cache', '.agents', '.claude', 'vendor']);
const EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts', '.vue', '.svelte', '.py', '.go', '.rb', '.php', '.java', '.kt', '.swift', '.dart', '.cs', '.rs', '.feature', '.sql', '.prisma', '.graphql', '.yml', '.yaml']);
// Un scénario Gherkin (.feature) est un test, où qu'il soit
const isTest = (path) => /(?:^|[\\/])(?:__tests__|tests?|e2e|cypress|playwright)[\\/]|[.\-_](?:test|spec|e2e)\.[a-z]+$|\.feature$/i.test(path);
const listFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return SKIP.has(e.name) || within(path, project) ? [] : listFiles(path);
    return EXTENSIONS.has(extname(e.name)) ? [path] : [];
  });
// Fichiers ignorés par git (tests générés, sorties de build) : ils répètent les citations de leur source
const ignoredBy = new Map();
const gitIgnored = (file) => {
  const repo = repoOf(dirname(file));
  if (!repo) return false;
  if (!ignoredBy.has(repo)) {
    let listed = '';
    try {
      listed = execFileSync('git', ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory', '-z'], { cwd: repo, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
    } catch {}
    ignoredBy.set(repo, listed.split('\0').filter(Boolean).map((p) => resolve(repo, p).replace(/[\\/]$/, '')));
  }
  return ignoredBy.get(repo).some((p) => within(file, p));
};

const ID = /(?<![\w-])(RF-[A-Z0-9][A-Z0-9-]*-\d{2,3})(?![\w-])/g;
const citations = new Map(); // id → { tests: [fichier:ligne], code: [fichier:ligne] }
let scanned = 0;
for (const codeRoot of codeRoots) {
  if (!existsSync(codeRoot)) {
    note(`NOTE: code folder not found, skipped: ${relative(process.cwd(), codeRoot) || codeRoot}`);
    continue;
  }
  for (const file of statSync(codeRoot).isDirectory() ? listFiles(codeRoot) : [codeRoot]) {
    if (gitIgnored(file)) continue;
    scanned++;
    const text = readFileSync(file, 'utf8');
    if (!text.includes('RF-')) continue;
    text.split('\n').forEach((line, i) => {
      for (const m of line.matchAll(ID)) {
        const entry = citations.get(m[1]) ?? { tests: [], code: [] };
        entry[isTest(file) ? 'tests' : 'code'].push(`${relative(process.cwd(), file)}:${i + 1}`);
        citations.set(m[1], entry);
      }
    });
  }
}

// ---------- Rapport ----------
const where = (c) => [...c.tests, ...c.code].slice(0, 3);
// --screen : les règles qui citent ces écrans
const only = valueOf('--screen')?.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean) ?? null;
const known = new Set([...screensOf.values()].flat());
const unknownScreens = (only ?? []).filter((s) => !known.has(s));
if (unknownScreens.length) {
  console.error(`Unknown screen in --screen: ${unknownScreens.join(', ')} (project: ${[...known].join(', ') || 'no screen'}).`);
  process.exit(2);
}
const active = [...rules].filter(([, r]) => !r.retired && (!only || r.screens.some((s) => only.includes(s))));
const coverageOf = (id) => {
  const c = citations.get(id);
  return c?.tests.length ? 'tested' : c?.code.length ? 'referenced' : 'uncovered';
};
const selected = active.map(([id, r]) => ({ id, feature: r.feature, coverage: coverageOf(id), where: citations.has(id) ? where(citations.get(id)) : [], text: r.text, examples: r.examples, tests: citations.get(id)?.tests.length ?? 0 }));
const byFeature = new Map();
for (const [id, r] of active) {
  const counts = byFeature.get(r.feature) ?? { tested: 0, referenced: 0, uncovered: 0, total: 0 };
  counts[coverageOf(id)]++;
  counts.total++;
  byFeature.set(r.feature, counts);
}
const unknown = [...citations].filter(([id]) => !rules.has(id)).map(([id, c]) => ({ id, where: where(c) }));
const retiredCited = [...citations].filter(([id]) => rules.get(id)?.retired).map(([id, c]) => ({ id, where: where(c) }));
const delivered = (r) => {
  const screens = r.screens.length ? r.screens : screensOf.get(r.feature) ?? [];
  return screens.length > 0 && screens.every((s) => statusOf.get(s) === 'done');
};
const untestedDelivered = tracking ? active.filter(([id, r]) => delivered(r) && !citations.get(id)?.tests.length).map(([id, r]) => ({ id, feature: r.feature, text: r.text })) : [];

if (args.includes('--json')) {
  const code = codeRoots.filter((r) => existsSync(r)).map((r) => relative(process.cwd(), r) || '.');
  console.log(JSON.stringify({ scanned, code, features: Object.fromEntries(byFeature), ...(only ? { screens: only, rules: selected } : {}), unknown, retiredCited, untestedDelivered }, null, 2));
} else {
  const pct = (n, total) => (total ? `${Math.round((100 * n) / total)} %` : '–');
  const retired = [...rules.values()].filter((r) => r.retired && (!only || r.screens.some((s) => only.includes(s)))).length;
  console.log(`Traced ${active.length} rule(s)${only ? ` of ${only.map((s) => s.toUpperCase()).join(', ')}` : ''}${retired ? ` (${retired} retired, not counted)` : ''} against ${scanned} code file(s) in ${codeRoots.map((r) => relative(process.cwd(), r) || '.').join(', ') || 'no folder'}.`);
  if (byFeature.size) console.log(`\n${'Feature'.padEnd(16)} tested  referenced  uncovered  total  tested %`);
  for (const [feature, n] of byFeature) console.log(`${feature.padEnd(16)} ${String(n.tested).padStart(6)}  ${String(n.referenced).padStart(10)}  ${String(n.uncovered).padStart(9)}  ${String(n.total).padStart(5)}  ${pct(n.tested, n.total).padStart(8)}`);
  if (only) {
    for (const r of selected) console.log(`  ${r.id} · ${r.coverage} · ${r.where.length ? r.where.join(', ') : r.text}${r.examples ? ` · ${r.tests} test citation(s) for ${r.examples} example(s)` : ''}`);
    if (!selected.length) console.log(`  No rule cites ${only.map((s) => s.toUpperCase()).join(', ')}: a rule that cites no screen is delivered with its whole feature (parent ticket).`);
  }
  if (unknown.length) console.log(`\nWARNING: rule identifiers cited in the code but defined nowhere (${unknown.length}): ${unknown.map((u) => `${u.id} (${u.where.join(', ')})`).join('; ')}`);
  if (retiredCited.length) console.log(`\nWARNING: retired rules still cited in the code (${retiredCited.length}): ${retiredCited.map((u) => `${u.id} (${u.where.join(', ')})`).join('; ')}`);
  if (untestedDelivered.length) console.log(`\nWARNING: rules delivered without a test (${untestedDelivered.length}): ${untestedDelivered.map((u) => `${u.id} (${u.text})`).join('; ')}`);
}
const untestedSelected = only ? selected.filter((r) => r.coverage !== 'tested') : [];
if (untestedSelected.length && !args.includes('--json')) console.log(`\nWARNING: rules of ${only.map((s) => s.toUpperCase()).join(', ')} without a test (${untestedSelected.length}): ${untestedSelected.map((r) => r.id).join(', ')}`);
process.exit(args.includes('--strict') && (unknown.length || retiredCited.length || untestedDelivered.length || untestedSelected.length) ? 1 : 0);
