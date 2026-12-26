#!/usr/bin/env node
/**
 * Scénarios Gherkin tirés des exemples des règles (« Étant donné …, quand …, alors … », sous-puces d'une règle dans
 * NNN-regles.mdx) : un fichier .feature par fonctionnalité, un scénario par exemple, étiqueté par l'identifiant de sa
 * règle (@RF-DEMA-01). trace.mjs compte un scénario comme un test de sa règle.
 *
 * Usage : node scenarios.mjs <projet>/ui [--feature demandes] [--screen e2,e3] [--out <dossier>] [--force]
 *
 *   (sans --out)  écrit les scénarios sur la sortie standard
 *   --feature     seulement ces fonctionnalités (séparées par des virgules)
 *   --screen      seulement les règles qui citent ces écrans (celles du ticket d'un écran)
 *   --out         écrit <dossier>/<fonctionnalité>.feature ; un fichier qui existe déjà est laissé tel quel (ses
 *                 scénarios ont pu être complétés) et signalé, sauf avec --force
 *
 * Mots-clés en français (# language: fr) ; en anglais si tous les exemples de la fonctionnalité commencent par
 * « Given ». Les étapes restent celles des specs : leurs définitions (step definitions) s'écrivent dans l'application,
 * avec l'outil de l'équipe (Cucumber, playwright-bdd, pytest-bdd…). Les règles retirées sont écartées ; les règles sans
 * exemple sont listées, leur test s'écrit à la main.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { exampleSteps, parseMdx, withRuleIds } from './mdx.mjs';

const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null;
if (!root || !existsSync(join(root, 'sources', 'site.json'))) {
  console.error('Usage: node scenarios.mjs <projet>/ui [--feature demandes] [--screen e2,e3] [--out <dir>] [--force]   (specs folder with sources/site.json)');
  process.exit(2);
}
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
const list = (flag) => valueOf(flag)?.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean) ?? null;
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const site = readJson(join(root, 'sources', 'site.json'));
const onlyFeatures = list('--feature');
const onlyScreens = list('--screen');
const out = valueOf('--out') ? resolve(valueOf('--out')) : null;

const unknown = (onlyFeatures ?? []).filter((f) => !(site.features ?? []).includes(f));
if (unknown.length) {
  console.error(`Unknown feature in --feature: ${unknown.join(', ')} (project: ${(site.features ?? []).join(', ') || 'no feature'}).`);
  process.exit(2);
}

const KEYWORDS = {
  fr: { language: '# language: fr', feature: 'Fonctionnalité', scenario: 'Scénario', given: 'Étant donné', when: 'Quand', then: 'Alors', and: 'Et', example: 'exemple' },
  en: { language: null, feature: 'Feature', scenario: 'Scenario', given: 'Given', when: 'When', then: 'Then', and: 'And', example: 'example' },
};
const plain = (md) => md.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim();
const keyPoint = (text) => plain(text.match(/\*\*(.+?)\*\*/)?.[1] ?? text.split(/[.:;]/)[0]).slice(0, 80);

let written = 0;
let scenarios = 0;
const withoutExamples = [];
const skipped = [];
for (const name of site.features ?? []) {
  if (onlyFeatures && !onlyFeatures.includes(name)) continue;
  const dir = join(root, 'sources', name);
  if (!existsSync(join(dir, 'feature.json'))) continue;
  const feature = readJson(join(dir, 'feature.json'));
  const file = readdirSync(dir).find((f) => /^\d+-regles.*\.mdx$/.test(f));
  if (!file) continue;
  const doc = parseMdx(readFileSync(join(dir, file), 'utf8'), `${name}/${file}`);
  const rules = withRuleIds(doc.rules, name).filter((r) => {
    if (/~~|\bRetirée?\b/.test(r.text)) return false;
    if (!onlyScreens) return true;
    const screens = [...r.text.matchAll(/\]\([^)\s]*#(e\d+)[a-z-]*\)/gi)].map((m) => m[1].toLowerCase());
    return screens.some((s) => onlyScreens.includes(s));
  });
  withoutExamples.push(...rules.filter((r) => !r.examples?.length).map((r) => r.ref));
  const examples = rules.flatMap((r) => (r.examples ?? []).map((text, i) => ({ rule: r, text, n: i + 1, count: r.examples.length })));
  if (!examples.length) continue;

  const k = KEYWORDS[examples.every((e) => /^Given\s/i.test(e.text)) ? 'en' : 'fr'];
  const lines = [...(k.language ? [k.language] : []), `${k.feature}: ${feature.label ?? name}`, ''];
  for (const e of examples) {
    const steps = exampleSteps(e.text) ?? [{ keyword: 'given', text: e.text }];
    lines.push(`  @${e.rule.ref}`, `  ${k.scenario}: ${keyPoint(e.rule.text)}${e.count > 1 ? ` (${k.example} ${e.n})` : ''}`);
    for (const step of steps) lines.push(`    ${k[step.keyword]} ${plain(step.text)}`);
    lines.push('');
    scenarios++;
  }
  const text = `${lines.join('\n').trimEnd()}\n`;
  if (!out) {
    process.stdout.write(`${written++ ? '\n' : ''}${text}`);
    continue;
  }
  const target = join(out, `${name}.feature`);
  if (existsSync(target) && !args.includes('--force')) {
    skipped.push(relative(process.cwd(), target));
    continue;
  }
  mkdirSync(out, { recursive: true });
  writeFileSync(target, text);
  written++;
  console.log(`Wrote ${relative(process.cwd(), target)}: ${examples.length} scenario(s).`);
}

const log = out ? console.log : console.error;
if (!scenarios && !skipped.length) log(`No rule example${onlyScreens ? ` for ${onlyScreens.map((s) => s.toUpperCase()).join(', ')}` : ''}: add "  - Étant donné …, quand …, alors …" under a rule in NNN-regles.mdx.`);
for (const path of skipped) log(`NOTE: ${path} exists, left as is (its scenarios may have been completed): --force to replace it.`);
if (withoutExamples.length) log(`NOTE: rules without an example, their tests are written by hand (${withoutExamples.length}): ${withoutExamples.join(', ')}`);
