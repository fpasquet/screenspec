#!/usr/bin/env node
/**
 * Passe les sources HTML d'un projet de specs en MDX (format : en-tête de mdx.mjs). Un état d'écran devient
 * NNN-<id>.mdx, avec ses maquettes dans <id>/desktop.html et <id>/mobile.html ; l'en-tête et les sections d'index
 * (règles, points ouverts, journal) deviennent leur .mdx. Une section qui ne rentre pas dans le format reste en HTML,
 * et le script dit pourquoi.
 *
 * Rien n'est écrit si le site reconstruit diffère : la conversion ne change aucune page. Comptent pour rien les
 * attributs data-source, les commentaires hors des maquettes, les blancs entre balises et l'ancre #regles qu'une
 * section de règles sans id reçoit. Le site se vérifie sur une copie du projet, dans un dossier temporaire.
 *
 * Usage : node to-mdx.mjs <projet>/ui [<fonctionnalité>,…] [--dry-run]
 *   <fonctionnalité>  fonctionnalités à convertir, séparées par des virgules (par défaut : toutes celles de site.json)
 *   --dry-run         dit ce qui serait converti, sans rien écrire
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { htmlStateToMdx, htmlToMdx, mdxKind } from './mdx.mjs';
import { compileSite, readSite } from './site.mjs';

const args = process.argv.slice(2);
const positional = args.filter((a) => !a.startsWith('--'));
const dryRun = args.includes('--dry-run');
const root = positional[0] && resolve(positional[0]);
if (!root || !existsSync(join(root, 'sources', 'site.json'))) {
  console.error('Usage: node to-mdx.mjs <projet>/ui [<feature>,…] [--dry-run]   (the folder must contain sources/site.json)');
  process.exit(2);
}
const { site } = readSite(root);
const features = positional[1] ? positional[1].split(',').map((f) => f.trim()) : site.features;
const unknown = features.filter((f) => !site.features.includes(f));
if (unknown.length) {
  console.error(`Unknown feature(s): ${unknown.join(', ')} (site.json → features: ${site.features.join(', ')}).`);
  process.exit(2);
}
const read = (path) => readFileSync(path, 'utf8');

// ---------- Plan : ce que devient chaque source HTML ----------
const writes = new Map(); // chemin relatif à sources/ → contenu
const removes = [];
const converted = [];
const kept = [];
for (const name of features) {
  const dir = join(root, 'sources', name);
  for (const file of readdirSync(dir).filter((f) => /^\d+-.*\.html$/.test(f)).sort()) {
    const where = `${name}/${file}`;
    const html = read(join(dir, file));
    // Ancienne annexe d'identité : le build l'ignore, identite.html la remplace
    if (/^\d+-identite\.html$/.test(file)) {
      kept.push(`${where}: old identity appendix, ignored by the build (delete it)`);
      continue;
    }
    const prefix = file.match(/^\d+/)[0];
    const id = html.match(/<section\b[^>]*\bid="(e\d+[a-z0-9-]*)"/)?.[1];
    const target = mdxKind(`${name}/${file.replace(/\.html$/, '.mdx')}`) === 'state' && id ? `${prefix}-${id}.mdx` : file.replace(/\.html$/, '.mdx');
    const kind = mdxKind(`${name}/${target}`);
    if (!kind) {
      kept.push(`${where}: no MDX format for this section (only screen states, the header and the rules, open points and journal)`);
      continue;
    }
    if (existsSync(join(dir, target)) || writes.has(`${name}/${target}`)) {
      kept.push(`${where}: ${name}/${target} exists already`);
      continue;
    }
    if (kind === 'state') {
      if (existsSync(join(dir, id))) {
        kept.push(`${where}: the folder of its mockups, ${name}/${id}/, exists already`);
        continue;
      }
      const result = htmlStateToMdx(html, `${name}/${target}`);
      if (!result) {
        kept.push(`${where}: outside the format (one desktop and one mobile mockup at most, note, journey, numbered annotations; markup as in the template)`);
        continue;
      }
      writes.set(`${name}/${target}`, result.mdx);
      for (const frame of result.frames) writes.set(`${name}/${frame.src}`, `${frame.html}\n`);
    } else {
      const mdx = htmlToMdx(html, `${name}/${target}`);
      if (!mdx) {
        kept.push(`${where}: outside the format (free text or other markup than the template's)`);
        continue;
      }
      writes.set(`${name}/${target}`, mdx);
    }
    removes.push(where);
    converted.push(`${where} → ${name}/${target}`);
  }
}

const report = () => {
  if (converted.length) console.log(`${dryRun ? 'Would convert' : 'Converted'} (${converted.length}):\n${converted.map((c) => `  ${c}`).join('\n')}`);
  if (kept.length) console.log(`Kept in HTML (${kept.length}):\n${kept.map((k) => `  ${k}`).join('\n')}`);
};
if (!converted.length) {
  console.log('Nothing to convert.');
  report();
  process.exit(0);
}

// ---------- Vérification : le site reconstruit ne change pas ----------
const apply = (sources) => {
  for (const [path, content] of writes) {
    mkdirSync(dirname(join(sources, path)), { recursive: true });
    writeFileSync(join(sources, path), content);
  }
  for (const path of removes) rmSync(join(sources, path));
};
const before = compileSite(root);
const copy = mkdtempSync(join(tmpdir(), 'to-mdx-'));
let after;
try {
  cpSync(root, copy, { recursive: true, filter: (src) => !['site', 'node_modules', '.git'].includes(basename(src)) || src === root });
  apply(join(copy, 'sources'));
  after = compileSite(copy, { assetsDir: before.assetsDir });
} finally {
  rmSync(copy, { recursive: true, force: true });
}
const page = (html) =>
  html
    ?.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/ data-source="[^"]*"| id="regles"/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s+/g, ' ');
const differ = [...new Set([...before.pages.keys(), ...after.pages.keys()])].filter((path) => page(before.pages.get(path)) !== page(after.pages.get(path)));
if (differ.length) {
  console.error(`Nothing written: the rebuilt site would differ on ${differ.length} page(s): ${differ.join(', ')}.`);
  report();
  process.exit(1);
}

if (!dryRun) apply(join(root, 'sources'));
report();
if (!dryRun) console.log(`Rebuilt site unchanged. Rebuild: node <skill>/scripts/build.mjs ${positional[0]}`);
