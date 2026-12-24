#!/usr/bin/env node
/**
 * Dit quels écrans des specs ont changé depuis que le prototype les a repris, sans lire les pages.
 *
 * Usage : node drift.mjs <projet>/prototype                 écrans modifiés dans les specs depuis la dernière reprise
 *         node drift.mjs <projet>/prototype --mark [e3,e5]  note les écrans comme repris (tous sans liste)
 *         node drift.mjs <projet>/prototype --strict        code de sortie 1 s'il y a un écart (CI)
 *
 * L'empreinte d'un écran couvre ses sources dans les specs (sources/<feature>/NNN-eN*.mdx et le dossier de leurs
 * maquettes, <id>/) ;
 * l'identité (tokens.css), les coquilles partagées et le brief (sources/brief.mdx : objectifs et périmètre, que les
 * scénarios servent) sont suivis à part. Les empreintes reprises sont
 * dans src/specs-sync.json, à versionner. Après un scaffold, ou après avoir reporté les changements des
 * specs dans une page (SKILL.md, « Suivre les specs »), lancer --mark sur les écrans concernés.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';

const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith('--') && resolve(args[0]);
if (!root || !existsSync(join(root, 'src', 'prototype.json'))) {
  console.error('Usage: node drift.mjs <projet>/prototype [--mark [e3,e5]] [--strict]');
  process.exit(2);
}
const config = JSON.parse(readFileSync(join(root, 'src', 'prototype.json'), 'utf8'));
const specsDir = config.specs ? resolve(root, config.specs) : resolve(root, '../ui');
if (!specsDir || !existsSync(join(specsDir, 'sources', 'site.json'))) {
  console.error('Specs not found: set "specs" in src/prototype.json.');
  process.exit(1);
}
const site = JSON.parse(readFileSync(join(specsDir, 'sources', 'site.json'), 'utf8'));
const sha = (parts) => createHash('sha1').update(parts.join('\0')).digest('hex').slice(0, 12);
const read = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : '');

// Empreintes actuelles des specs : une par écran, plus l'identité et le partagé
const current = {};
const sharedDir = join(specsDir, 'sources', 'shared');
current['tokens'] = sha([read(join(specsDir, 'tokens.css'))]);
current['shared'] = sha(existsSync(sharedDir) ? readdirSync(sharedDir).sort().map((f) => read(join(sharedDir, f))) : []);
current['brief'] = sha([read(join(specsDir, 'sources', 'brief.mdx'))]);
for (const feature of site.features ?? []) {
  const dir = join(specsDir, 'sources', feature);
  if (!existsSync(dir)) continue;
  const byScreen = new Map();
  for (const f of readdirSync(dir).filter((f) => /^\d+-e\d+.*\.mdx$/i.test(f)).sort()) {
    const screen = f.match(/^\d+-(e\d+)/i)[1].toLowerCase();
    byScreen.set(screen, [...(byScreen.get(screen) ?? []), read(join(dir, f))]);
  }
  // Maquettes (<id>/desktop.html, <id>/mobile.html, variantes) : une maquette modifiée seule compte aussi
  for (const d of readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && /^e\d+/i.test(e.name)).map((e) => e.name).sort()) {
    const screen = d.match(/^(e\d+)/i)[1].toLowerCase();
    byScreen.set(screen, [...(byScreen.get(screen) ?? []), ...readdirSync(join(dir, d)).sort().map((f) => read(join(dir, d, f)))]);
  }
  byScreen.set(`templates:${feature}`, [read(join(dir, 'templates.html'))]);
  for (const [key, parts] of byScreen) current[key] = sha(parts);
}

const statePath = join(root, 'src', 'specs-sync.json');
const synced = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : {};
if (args.includes('--mark')) {
  const list = args[args.indexOf('--mark') + 1];
  const keys = list && !list.startsWith('--') ? list.split(',').map((k) => k.trim().toLowerCase()) : Object.keys(current);
  for (const k of keys) {
    if (current[k]) synced[k] = current[k];
    else console.log(`WARNING: unknown screen or key: ${k}`);
  }
  // Les écrans retirés des specs sont oubliés : ils ne sont plus à suivre
  const gone = Object.keys(synced).filter((k) => !(k in current));
  for (const k of gone) delete synced[k];
  if (gone.length) console.log(`Forgot screens removed from the specs: ${gone.map((k) => k.toUpperCase()).join(', ')}.`);
  const sorted = Object.fromEntries(Object.keys(synced).sort().map((k) => [k, synced[k]]));
  writeFileSync(statePath, JSON.stringify(sorted, null, 2) + '\n');
  console.log(`Marked as synced with the specs: ${keys.join(', ')}.`);
  process.exit(0);
}
if (!existsSync(statePath)) {
  console.log('No src/specs-sync.json yet: run drift.mjs --mark once the prototype matches the specs.');
  process.exit(0);
}
const pages = new Set((config.pages ?? []).map((p) => p.screen));
const changed = Object.keys(current).filter((k) => synced[k] !== current[k]);
const removed = Object.keys(synced).filter((k) => !(k in current));
const describe = (k) => (k === 'tokens' ? 'identity (tokens.css)' : k === 'shared' ? 'shared shells and components' : k === 'brief' ? 'brief (check that the scenarios still serve its objectives and scope)' : k.startsWith('templates:') ? `templates of feature ${k.slice(10)}` : `${k.toUpperCase()}${pages.has(k) ? '' : ' (new screen, not in the prototype)'}`);
if (!changed.length && !removed.length) console.log('Prototype: in sync with the specs.');
else {
  if (changed.length) console.log(`Prototype: specs changed since the last sync (${changed.length}): ${changed.map(describe).join(', ')}`);
  if (removed.length) console.log(`Prototype: screens removed from the specs: ${removed.map((k) => k.toUpperCase()).join(', ')}`);
  console.log('Follow SKILL.md « Suivre les specs », then drift.mjs --mark <screens>.');
}
process.exit(args.includes('--strict') && (changed.length || removed.length) ? 1 : 0);
