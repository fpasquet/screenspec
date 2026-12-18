#!/usr/bin/env node
/**
 * Recopie les fichiers communs de shared/ dans les skills qui les reçoivent.
 *
 * `npx skills add` ne copie que le dossier d'un skill : un script ou une référence commune à plusieurs skills
 * doit donc exister dans chacun d'eux. shared/ en est la seule source, et shared/manifest.json dit qui reçoit
 * quoi, au même chemin relatif :
 *
 *   { "files": { "scripts/capture.mjs": ["ui-directions", "ui-specs"] } }
 *   → shared/scripts/capture.mjs copié dans skills/ui-directions/scripts/capture.mjs et skills/ui-specs/scripts/capture.mjs
 *
 * Chaque copie porte un en-tête qui renvoie à sa source, sauf les fichiers JSON (pas de commentaires) et les gabarits
 * (templates/) : un gabarit est recopié dans le projet de la personne, où cet en-tête n'aurait pas de sens. Leurs
 * copies restent contrôlées par --check, au contenu près.
 * Aucun nom de skill n'est codé ici. Aucune dépendance : Node 18+ suffit.
 *
 *   node scripts/sync-shared.mjs           écrit les copies manquantes ou en retard
 *   node scripts/sync-shared.mjs --check   n'écrit rien ; code de sortie 1 si une copie manque, diffère ou n'a plus de source
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SHARED_DIR = join(ROOT, 'shared');
const SKILLS_DIR = join(ROOT, 'skills');
const MANIFEST = join(SHARED_DIR, 'manifest.json');
const MARKER = 'Copie de shared/';
const check = process.argv.includes('--check');

const problems = [];
let written = 0;
let upToDate = 0;

// L'en-tête d'une copie, selon le type de fichier. null : pas d'en-tête (JSON, gabarit).
function header(file) {
  if (file.startsWith('templates/')) return null;
  const text = `${MARKER}${file} : ne pas modifier ici, modifier la source puis lancer npm run sync.`;
  switch (extname(file)) {
    case '.mjs':
    case '.cjs':
    case '.js':
      return `// ${text}`;
    case '.css':
      return `/* ${text} */`;
    case '.md':
    case '.html':
      return `<!-- ${text} -->`;
    default:
      return null;
  }
}

// Le contenu attendu d'une copie : la source, avec l'en-tête placé là où il ne gêne pas
// (après le shebang d'un script, le doctype d'une page ou le premier titre d'un document).
function expected(file, source) {
  const line = header(file);
  if (!line) return source;
  const lines = source.split('\n');
  const first = lines[0] ?? '';
  if (first.startsWith('#!') || /^<!doctype/i.test(first)) return [first, line, ...lines.slice(1)].join('\n');
  if (extname(file) === '.md' && first.startsWith('# ')) return [first, '', line, ...lines.slice(1)].join('\n');
  return [line, source].join('\n');
}

function walk(dir, files = []) {
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, files);
    else files.push(path);
  }
  return files;
}

if (!existsSync(MANIFEST)) {
  console.error(`✗ shared/manifest.json est absent`);
  process.exit(1);
}

let manifest;
try {
  manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
} catch (error) {
  console.error(`✗ shared/manifest.json n'est pas un JSON valide : ${error.message}`);
  process.exit(1);
}

const entries = Object.entries(manifest.files ?? {});
const expectedCopies = new Set();

for (const [file, skills] of entries) {
  const sourcePath = join(SHARED_DIR, file);
  if (!existsSync(sourcePath)) {
    problems.push(`shared/${file} : listé dans le manifeste, mais absent`);
    continue;
  }
  if (!Array.isArray(skills) || skills.length === 0) {
    problems.push(`shared/${file} : aucun skill ne le reçoit (liste vide dans le manifeste)`);
    continue;
  }
  const content = expected(file, readFileSync(sourcePath, 'utf8'));
  for (const skill of skills) {
    if (!existsSync(join(SKILLS_DIR, skill, 'SKILL.md'))) {
      problems.push(`shared/${file} : le skill « ${skill} » n'existe pas (skills/${skill}/SKILL.md)`);
      continue;
    }
    const target = join(SKILLS_DIR, skill, file);
    expectedCopies.add(target);
    const current = existsSync(target) ? readFileSync(target, 'utf8') : null;
    if (current === content) {
      upToDate++;
      continue;
    }
    const where = relative(ROOT, target);
    if (check) {
      problems.push(current === null ? `${where} : copie absente` : `${where} : diffère de shared/${file} (modifiée sur place ?)`);
      continue;
    }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
    written++;
    console.log(`${current === null ? 'created' : 'updated'} ${where}`);
  }
}

// Une copie qui n'a plus de source dans le manifeste : à supprimer, ou à réinscrire dans le manifeste.
for (const path of walk(SKILLS_DIR)) {
  if (expectedCopies.has(path)) continue;
  const head = readFileSync(path, 'utf8').split('\n').slice(0, 3).join('\n');
  if (head.includes(MARKER)) problems.push(`${relative(ROOT, path)} : copie de shared/ qui n'est plus dans le manifeste`);
}

for (const problem of problems) console.log(`✗ ${problem}`);
const total = expectedCopies.size;
if (problems.length > 0) {
  console.log(`\n${problems.length} problème(s), ${total} copie(s) attendue(s)${check ? ' : corriger shared/ ou le manifeste, puis lancer npm run sync' : ''}.`);
  process.exit(1);
}
console.log(check ? `✓ ${upToDate} copie(s) de shared/ à jour.` : `✓ ${written} copie(s) écrite(s), ${upToDate} déjà à jour.`);
