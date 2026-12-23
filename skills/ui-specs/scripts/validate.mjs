#!/usr/bin/env node
/**
 * Validation par écran (validation.mjs) : liste ce qui est validé, à valider ou à revalider, et inscrit la validation
 * d'un écran dans le feature.json de sa fonctionnalité, avec son empreinte (texte et maquettes). Un écran modifié
 * ensuite redevient « À revalider » sur le site, sans rien d'autre à faire.
 *
 * Usage : node validate.mjs <projet>/ui                                    état de chaque écran
 *         node validate.mjs <projet>/ui <feature>/<écran>… --by "<nom>"    inscrit la validation des écrans
 *         node validate.mjs <projet>/ui <feature> --by "<nom>"             tous les écrans de la fonctionnalité
 *         node validate.mjs <projet>/ui --check                            code 1 s'il reste un écran à (re)valider
 *
 *   --by      qui valide (obligatoire pour inscrire) : la personne qui a relu l'écran, pas l'agent
 *   --date    date de la validation, AAAA-MM-JJ (défaut : aujourd'hui)
 *   --note    précision (facultatif) : « atelier du 20/12 », lien vers le commentaire de PR…
 *   --check   pour la CI : liste les écrans à valider ou à revalider, et échoue s'il y en a
 *
 * Ne valide que ce que la personne a validé : un écran relu en entier, ses états et ses maquettes. Inscrire la
 * validation dans le commit des specs qui la reçoivent, ou juste après.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { compileSite, featureFile } from './site.mjs';
import { validationOf } from './validation.mjs';

const USAGE = `Usage: node validate.mjs <projet>/ui [<feature>[/<screen>]…] [--by "<name>"] [--date YYYY-MM-DD] [--note "<text>"]
       node validate.mjs <projet>/ui --check`;
const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null;
const fail = (message, code = 1) => {
  console.error(message);
  process.exit(code);
};
if (!root || !existsSync(join(root, 'sources', 'site.json'))) fail(`${USAGE}\n(the folder must contain sources/site.json)`, 2);
const VALUED = ['--by', '--date', '--note'];
const valueOf = (flag) => {
  const i = args.indexOf(flag);
  if (i < 0) return undefined;
  const next = args[i + 1];
  if (next === undefined || next.startsWith('--')) fail(`${flag} needs a value.\n${USAGE}`, 2);
  return next.trim();
};
const unknown = args.slice(1).filter((a, i, all) => a.startsWith('--') && ![...VALUED, '--check'].includes(a) && !VALUED.includes(all[i - 1]));
if (unknown.length) fail(`Unknown option: ${unknown.join(', ')}.\n${USAGE}`, 2);
const targets = args.slice(1).filter((a, i, all) => !a.startsWith('--') && !VALUED.includes(all[i - 1]));
const by = valueOf('--by');
const date = valueOf('--date') ?? new Date().toISOString().slice(0, 10);
const note = valueOf('--note');
if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) fail(`--date: expected YYYY-MM-DD, got "${date}".`, 2);

let ctx;
try {
  ctx = compileSite(root);
} catch (e) {
  fail(e.message);
}
const show = (path) => relative(process.cwd(), path) || '.';
const all = ctx.features.flatMap((feature) => feature.pages.map((page) => ({ feature, page, v: validationOf(feature, page) })));

// ---------- Inscrire ----------
if (targets.length) {
  if (args.includes('--check')) fail(`--check only lists: run it without screens.\n${USAGE}`, 2);
  if (!by) fail(`Recording a validation needs --by "<name>": the person who reviewed the screen.\n${USAGE}`, 2);
  const chosen = [];
  for (const target of targets) {
    const [name, screen] = target.toLowerCase().split('/');
    const feature = ctx.features.find((f) => f.name === name);
    if (!feature) fail(`Unknown feature "${name}" (sources/site.json → features: ${ctx.features.map((f) => f.name).join(', ')}).`, 2);
    const pages = screen ? feature.pages.filter((p) => p.screen === screen) : feature.pages;
    if (!pages.length) fail(screen ? `No screen "${screen}" in ${name} (${feature.pages.map((p) => p.screen).join(', ') || 'no screen'}).` : `${name} has no screen to validate.`, 2);
    for (const page of pages) if (!chosen.some((c) => c.page === page)) chosen.push(all.find((x) => x.page === page));
  }
  // Une écriture par feature.json, clés dans l'ordre des écrans
  for (const feature of new Set(chosen.map((c) => c.feature))) {
    const dir = join(root, 'sources', feature.name);
    const file = join(dir, featureFile(dir));
    const data = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
    const validation = { ...(data.validation ?? {}) };
    for (const { page, v } of chosen.filter((c) => c.feature === feature)) validation[page.screen] = { by, date, fingerprint: v.fingerprint, ...(note ? { note } : {}) };
    const order = (id) => feature.pages.findIndex((p) => p.screen === id);
    data.validation = Object.fromEntries(Object.entries(validation).sort(([a], [b]) => (order(a) < 0 ? Infinity : order(a)) - (order(b) < 0 ? Infinity : order(b))));
    writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
    const done = chosen.filter((c) => c.feature === feature).map((c) => `${feature.name}/${c.page.screen}${c.v.code === 'changed' ? ' (again)' : ''}`);
    console.log(`Validated by ${by} on ${date}: ${done.join(', ')} → ${show(file)}. Commit it with the specs, then rebuild.`);
  }
  process.exit(0);
}

// ---------- Lister ----------
const width = Math.max(...all.map(({ feature, page }) => `${feature.name}/${page.screen}`.length), 0);
const english = (v) => (v.code === 'validated' ? `validated${v.by ? ` by ${v.by}` : ''}${v.date ? ` on ${v.date}` : ''}` : v.code === 'changed' ? `changed since validated${v.by ? ` by ${v.by}` : ''}${v.date ? ` on ${v.date}` : ''}: validate again` : 'not validated');
const shown = args.includes('--check') ? all.filter(({ v }) => v.code !== 'validated') : all;
for (const { feature, page, v } of shown) console.log(`${`${feature.name}/${page.screen}`.padEnd(width)}  ${english(v)} · ${page.title}`);
const count = (code) => all.filter(({ v }) => v.code === code).length;
console.log(`${count('validated')} of ${all.length} screen(s) validated${count('changed') ? `, ${count('changed')} to validate again` : ''}${count('pending') ? `, ${count('pending')} not validated` : ''}.`);
if (ctx.warnings.orphanValidations.length) console.log(`WARNING: validation of a screen that does not exist (renamed or removed?): ${ctx.warnings.orphanValidations.join(', ')}. Remove it from feature.json → validation.`);
if (args.includes('--check') && shown.length) process.exit(1);
