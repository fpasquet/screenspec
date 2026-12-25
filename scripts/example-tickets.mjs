#!/usr/bin/env node
/**
 * Écrit les lots de tickets de l'exemple Orbe, pour la page « Tickets » de la documentation :
 *
 *   <out>/tickets/                nouvelles specs (tickets.mjs de ui-specs, --components) : le ticket des composants
 *                                 partagés, puis ceux de la fonctionnalité « Demandes »
 *   <out>/tickets-changes/        évolution : examples/orbe/evolution.patch appliqué à une copie des specs, sur la
 *                                 branche evolution d'un dépôt git temporaire, puis tickets.mjs --changes main
 *
 * Usage : node scripts/example-tickets.mjs <out> [--no-images]
 *
 * Les captures demandent Chrome et, pour le premier lot, le site de l'exemple déjà construit (build-example.mjs le
 * construit avant) ; sans eux, les lots sortent sans captures. DOCS_SITE_URL (et DOCS_BASE_PATH) : adresse de la
 * documentation, qui rend absolus les liens du premier lot vers les écrans de la galerie. Ceux de l'évolution restent
 * du texte : la galerie ne publie pas ses écrans.
 *
 * Aucune dépendance : Node 18+ et git suffisent.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const UI = join(ROOT, 'examples', 'orbe', 'ui');
const PATCH = join(ROOT, 'examples', 'orbe', 'evolution.patch');
const [outArg, ...options] = process.argv.slice(2);
if (!outArg) {
  console.error('Usage: node scripts/example-tickets.mjs <out> [--no-images]');
  process.exit(2);
}
const out = resolve(outArg);
const noImages = options.includes('--no-images') ? ['--no-images'] : [];
const script = (name, skill = 'ui-specs') => join(ROOT, 'skills', skill, 'scripts', name);
const node = (args, stdio = 'inherit') => execFileSync(process.execPath, args, { stdio });

// Nouvelles specs, avec des liens vers les écrans de la galerie
const docsUrl = process.env.DOCS_SITE_URL?.replace(/\/+$/, '');
const galleryUi = docsUrl ? `${docsUrl}${process.env.DOCS_BASE_PATH ?? ''}/galerie/ui` : null;
node([script('tickets.mjs'), UI, '--components', '--out', join(out, 'tickets'), ...noImages, ...(galleryUi ? ['--url', galleryUi] : [])]);

// Auteur et dates fixes dans les dépôts temporaires : les mêmes sources donnent les mêmes commits, donc le même ticket
const date = '2026-12-22T09:00:00Z';
const gitIn = (cwd) => (...args) =>
  execFileSync('git', ['-c', 'user.name=Orbe', '-c', 'user.email=orbe@example.com', '-c', 'commit.gpgsign=false', ...args], {
    cwd,
    stdio: 'pipe',
    env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
  });
// Copie des specs sans leur site construit, ignoré par git
const copySpecs = (ui) => {
  cpSync(UI, ui, { recursive: true, filter: (path) => path !== join(UI, 'site') });
  writeFileSync(join(ui, '.gitignore'), 'site/\n');
};
// Un lot écrit depuis une copie désigne l'exemple du dépôt : root relatif au dossier du lot
const pointTo = (lot, root) => {
  const file = join(out, lot, 'tickets.json');
  const index = JSON.parse(readFileSync(file, 'utf8'));
  index.root = relative(dirname(file), root).split('\\').join('/');
  writeFileSync(file, `${JSON.stringify(index, null, 2)}\n`);
};

// Évolution : les specs sur main, le patch sur evolution
const work = mkdtempSync(join(tmpdir(), 'orbe-evolution-'));
const git = gitIn(work);
try {
  const ui = join(work, 'ui');
  copySpecs(ui);
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-qm', 'Orbe');
  git('checkout', '-qb', 'evolution');
  git('apply', PATCH);
  git('add', '-A');
  git('commit', '-qm', 'Confirmation avant de résoudre une demande');
  if (!noImages.length) node([script('build.mjs'), ui], 'pipe');
  node([script('tickets.mjs'), ui, '--changes', 'main', '--out', join(out, 'tickets-changes'), ...noImages]);
} finally {
  rmSync(work, { recursive: true, force: true });
}
pointTo('tickets-changes', UI);
