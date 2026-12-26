#!/usr/bin/env node
/**
 * Où en est le projet, fonctionnalité par fonctionnalité, et la prochaine étape ; ou statut d'implémentation d'un écran
 * ou d'un état, écrit dans feature.json → status sans toucher aux sources.
 *
 * Usage : node status.mjs <projet>/ui [--code apps,packages] [--json]
 *         node status.mjs <projet>/ui --set <écran ou état>=<statut> [--set …] [--note "<texte>"]
 *
 *   (lecture)  par fonctionnalité : écrans avec leur statut (site.json → implementation) et sa note, points ouverts
 *              bloquants qui les visent, tickets inscrits (feature.json → tickets) et couverture des règles par les tests
 *              (trace.mjs, avec le même --code). Puis la prochaine étape, dans cet ordre : points ouverts bloquants à
 *              trancher dans les specs, tickets à créer, écarts à trancher, règles livrées sans test. Lecture seule.
 *   --code     code à tracer, comme trace.mjs (sinon tout le dépôt quand les specs sont dans l'application)
 *   --json     le même rapport en JSON
 *   --set      statut d'un écran (e2) ou d'un état (e4d) : todo, doing, done, change, gap ; <fonctionnalité>/<id> si
 *              l'identifiant est dans plusieurs fonctionnalités. Un écran passé en done perd les statuts de ses états ;
 *              gap, et change sur un écran, demandent une note (en quoi l'application diffère, quels états évoluent).
 *              Refusé tant que le statut d'implémentation n'est pas activé (site.json → implementation).
 *   --note     note du statut, avec un seul --set
 *
 * Le statut suit le code mais vit dans les specs : specs dans l'application, feature.json se commite dans la PR qui
 * livre l'écran (references/developpements.md §3) ; depuis un dépôt de specs, dans une PR qui cite la PR de code.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMdx } from './mdx.mjs';
import { STATUSES } from './site.mjs';
import { NON_BLOCKING, openRowsFor } from './ticket-lot.mjs';

const args = process.argv.slice(2);
const USAGE = 'Usage: node status.mjs <projet>/ui [--code apps,packages] [--json]\n       node status.mjs <projet>/ui --set <screen or state>=<status> [--set …] [--note "<text>"]';
const root = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null;
if (!root || !existsSync(join(root, 'sources', 'site.json'))) {
  console.error(`${USAGE}   (specs folder with sources/site.json)`);
  process.exit(2);
}
const valuesOf = (flag) => args.flatMap((a, i) => (a === flag ? [args[i + 1]] : []));
const valueOf = (flag) => valuesOf(flag)[0] ?? null;
const show = (path) => relative(process.cwd(), path) || '.';
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const fail = (message, code = 1) => {
  console.error(message);
  process.exit(code);
};

const siteFile = join(root, 'sources', 'site.json');
const site = readJson(siteFile);
const tracking = site.implementation === true;
const codeOf = (value) => (typeof value === 'string' ? value : value?.status);
const noteOf = (value) => (typeof value === 'object' && value ? value.note ?? '' : '');
const isScreen = (id) => /^e\d+$/.test(id);
const screenOf = (id) => id.match(/^e\d+/)[0];

// ---------- Fonctionnalités : écrans, états, statuts, points ouverts, tickets ----------
const features = (site.features ?? []).map((name) => {
  const dir = join(root, 'sources', name);
  const file = join(dir, 'feature.json');
  const data = existsSync(file) ? readJson(file) : {};
  const sources = existsSync(dir) ? readdirSync(dir).filter((f) => /^\d+-.*\.mdx$/.test(f)).sort() : [];
  const states = sources.map((f) => f.replace(/^\d+-|\.mdx$/g, '')).filter((id) => /^e\d+[a-z0-9-]*$/.test(id));
  const screens = [...new Set([...states.map(screenOf), ...Object.keys(data.screens ?? {})])];
  const ouverts = sources.find((f) => /^\d+-ouverts\.mdx$/.test(f));
  const rows = ouverts ? parseMdx(readFileSync(join(dir, ouverts), 'utf8'), `${name}/${ouverts}`).rows : [];
  return { name, label: data.label ?? name, file, data, states, screens, rows, ouverts: ouverts && `sources/${name}/${ouverts}` };
});

// ---------- Écrire un statut ----------
if (args.includes('--set')) {
  const sets = valuesOf('--set');
  if (sets.some((s) => !s || s.startsWith('--'))) fail(USAGE, 2);
  if (!tracking) fail(`Implementation tracking is off: set "implementation": true in ${show(siteFile)} first (references/developpements.md §1).`);
  const note = valueOf('--note');
  if (note !== null && sets.length > 1) fail('--note goes with a single --set.', 2);
  const changed = new Set();
  const lines = [];
  for (const item of sets) {
    const m = item.match(/^(?:([a-z0-9-]+)\/)?(e\d+[a-z0-9-]*)=([a-z]+)$/i);
    if (!m) fail(`--set ${item}: expected <screen or state>=<status> (e2=done, demandes/e4d=todo).`, 2);
    const [, wanted, rawId, status] = m;
    const id = rawId.toLowerCase();
    if (!STATUSES[status]) fail(`--set ${item}: unknown status "${status}" (${Object.keys(STATUSES).join(', ')}).`, 2);
    const found = features.filter((f) => (!wanted || f.name === wanted) && (f.screens.includes(id) || f.states.includes(id)));
    if (!found.length) fail(`--set ${item}: no screen or state "${id}"${wanted ? ` in ${wanted}` : ''} (screens: ${features.flatMap((f) => f.screens.map((s) => `${f.name}/${s}`)).join(', ') || 'none'}).`);
    if (found.length > 1) fail(`--set ${item}: "${id}" is in ${found.map((f) => f.name).join(' and ')}: write <feature>/${id}.`, 2);
    const [feature] = found;
    const statuses = feature.data.status ?? {};
    const before = statuses[id];
    const text = note ?? (codeOf(before) === status ? noteOf(before) : '');
    if (!text && (status === 'gap' || (status === 'change' && isScreen(id)))) {
      fail(`--set ${item}: "${status}" needs --note: ${status === 'gap' ? 'how the application differs from the specs' : 'which states change and what changes ("E5b : …"), then "Déjà livré : …" if needed'} (references/developpements.md §1).`, 2);
    }
    // « À développer » est le statut par défaut d'un écran : sans note, la clé disparaît ; un état garde le sien
    if (isScreen(id) && status === 'todo' && !text) delete statuses[id];
    else statuses[id] = text ? { status, note: text } : status;
    // Écran livré : les statuts de ses états n'ont plus lieu d'être
    const cleared = isScreen(id) && status === 'done' ? Object.keys(statuses).filter((k) => k !== id && screenOf(k) === id) : [];
    for (const k of cleared) delete statuses[k];
    if (Object.keys(statuses).length) feature.data.status = statuses;
    else delete feature.data.status;
    changed.add(feature);
    lines.push(`${feature.name} · ${id.toUpperCase()}: ${codeOf(before) ?? (isScreen(id) ? 'todo' : 'no status')} → ${status}${text ? ` (${text})` : ''}${cleared.length ? `; state statuses removed: ${cleared.join(', ')}` : ''}`);
    if (!isScreen(id)) {
      const screen = codeOf(statuses[screenOf(id)]) ?? 'todo';
      if (screen !== 'change') lines.push(`NOTE: ${screenOf(id).toUpperCase()} is "${screen}": a state status only counts in a screen that is "change" (--set ${screenOf(id)}=change --note "…").`);
    }
  }
  for (const feature of changed) writeFileSync(feature.file, `${JSON.stringify(feature.data, null, 2)}\n`);
  console.log(lines.join('\n'));
  console.log(`Commit ${[...changed].map((f) => show(f.file)).join(', ')} in the pull request that delivers the code, or, from a specs repository, in a pull request that cites it (references/developpements.md §3).`);
  process.exit(0);
}

// ---------- Couverture des règles (trace.mjs) ----------
const traceArgs = [join(dirname(fileURLToPath(import.meta.url)), 'trace.mjs'), root, '--json', ...(valueOf('--code') ? ['--code', valueOf('--code')] : [])];
const traced = spawnSync(process.execPath, traceArgs, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
let trace = null;
try {
  trace = JSON.parse(traced.stdout);
} catch {}
const coverage = trace?.code.length ? trace : null;

// ---------- Rapport ----------
const blockingOf = (rows, screens) => openRowsFor(rows, screens).filter((r) => !NON_BLOCKING.test(r[1] ?? ''));
const plain = (text) => text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*/g, '');
const next = [];
const report = features.map((f) => {
  const screens = f.screens.map((id) => {
    const value = f.data.status?.[id];
    const states = Object.keys(f.data.status ?? {}).filter((k) => k !== id && screenOf(k) === id).map((k) => ({ id: k, status: codeOf(f.data.status[k]), note: noteOf(f.data.status[k]) }));
    return {
      id,
      title: f.data.screens?.[id] ?? id.toUpperCase(),
      ...(tracking ? { status: codeOf(value) ?? 'todo', note: noteOf(value), states } : {}),
      blocking: blockingOf(f.rows, [id]).map((r) => ({ question: plain(r[0]), by: plain(r[2] ?? '') })),
    };
  });
  const blocking = blockingOf(f.rows, null).map((r) => ({ question: plain(r[0]), by: plain(r[2] ?? '') }));
  const tickets = f.data.tickets ?? [];
  // Un ticket sans écrans couvre toute la fonctionnalité
  const ticketed = new Set(tickets.some((t) => !t.screens?.length) ? f.screens : tickets.flatMap((t) => t.screens ?? []));
  const pending = screens.filter((s) => s.status !== 'done');
  const rules = coverage?.features[f.name] ?? null;

  // Prochaine étape
  const quote = (list) => list.map((b) => `« ${b.question} »${b.by && b.by !== '—' ? ` (${b.by})` : ''}`).join(', ');
  for (const s of pending.filter((x) => x.blocking.length)) {
    next.push({ kind: 'blocking', feature: f.name, screen: s.id, text: `${f.name} · ${s.id.toUpperCase()}: settle ${s.blocking.length} blocking open point(s) in the specs (${f.ouverts}) before it is taken: ${quote(s.blocking)}.` });
  }
  if (blocking.length && pending.length) next.push({ kind: 'blocking', feature: f.name, text: `${f.name}: settle ${blocking.length} blocking open point(s) of the feature in the specs (${f.ouverts}): ${quote(blocking)}.` });
  const unticketed = pending.filter((s) => !ticketed.has(s.id));
  if (unticketed.length) {
    next.push({ kind: 'tickets', feature: f.name, screens: unticketed.map((s) => s.id), text: `${f.name}: no ticket recorded for ${unticketed.map((s) => s.id.toUpperCase()).join(', ')}: node tickets.mjs ${show(root)} --feature ${f.name}, then send the lot with the tickets skill.` });
  }
  for (const s of screens.filter((x) => x.status === 'gap')) {
    next.push({ kind: 'gap', feature: f.name, screen: s.id, text: `${f.name} · ${s.id.toUpperCase()}: the application differs from the specs (${s.note}): fix the code, or align the specs on it (references/developpements.md §2).` });
  }
  return { name: f.name, label: f.label, screens, blocking, tickets: tickets.map((t) => t.ref), rules };
});
for (const r of coverage?.untestedDelivered ?? []) {
  next.push({ kind: 'untested', feature: r.feature, rule: r.id, text: `${r.feature}: ${r.id} is delivered without a test: add a test that cites it in its name (${r.text}).` });
}
// Dans l'ordre : ce qui bloque, puis les tickets, les écarts et les règles sans test
const ORDER = ['blocking', 'tickets', 'gap', 'untested'];
next.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));

if (args.includes('--json')) {
  console.log(JSON.stringify({ project: site.title ?? null, tracking, traced: coverage ? coverage.code : null, features: report, next }, null, 2));
  process.exit(0);
}

const count = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
const total = report.reduce((n, f) => n + (f.rules?.total ?? 0), 0);
const tested = report.reduce((n, f) => n + (f.rules?.tested ?? 0), 0);
console.log(`${site.title ?? show(root)} · ${count(report.length, 'feature')} · implementation tracking ${tracking ? 'on' : 'off'} · ${coverage ? `${tested}/${total} rule(s) tested` : 'rules not traced'}`);
for (const f of report) {
  const done = f.screens.filter((s) => s.status === 'done').length;
  const facts = [
    tracking ? `${done}/${f.screens.length} screen(s) done` : count(f.screens.length, 'screen'),
    f.rules ? `rules ${f.rules.tested}/${f.rules.total} tested` : null,
    f.tickets.length ? `tickets ${f.tickets.join(', ')}` : 'no ticket recorded',
  ].filter(Boolean);
  console.log(`\n${f.label} (${f.name}) · ${facts.join(' · ')}`);
  for (const s of f.screens) {
    const status = tracking ? ` · ${s.status}${s.note ? `: ${s.note}` : ''}${s.states.length ? ` (${s.states.map((x) => `${x.id} ${x.status}`).join(', ')})` : ''}` : '';
    console.log(`  ${s.id.toUpperCase()} ${s.title}${status}${s.blocking.length ? ` · ${count(s.blocking.length, 'blocking open point')}` : ''}`);
  }
  if (f.blocking.length) console.log(`  ${count(f.blocking.length, 'blocking open point')} for the whole feature`);
}
if (!tracking) console.log('\nNOTE: implementation tracking is off (sources/site.json → implementation): screens have no status. Turn it on when development starts (references/developpements.md §1).');
if (!trace) console.log(`NOTE: rules not traced, trace.mjs failed: ${(traced.stderr || traced.stdout || '').trim().split('\n')[0]}`);
else if (!coverage) console.log('NOTE: no code traced: the specs are not in the application. Pass --code with a clone of the application.');
console.log(next.length ? `\nNext:\n${next.map((n) => `  - ${n.text}`).join('\n')}` : '\nNext: nothing pending, every screen is delivered and its rules are tested.');
