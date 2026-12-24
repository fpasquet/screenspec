#!/usr/bin/env node
/**
 * Écrit les lots de tickets de l'exemple Orbe, pour la page « Tickets » de la documentation :
 *
 *   <out>/tickets/                nouvelles specs (tickets.mjs de ui-specs, --components) : le ticket des composants
 *                                 partagés, puis ceux de la fonctionnalité « Demandes »
 *   <out>/tickets-changes/        évolution : examples/orbe/evolution.patch appliqué à une copie des specs, sur la
 *                                 branche evolution d'un dépôt git temporaire, puis tickets.mjs --changes main
 *   <out>/tickets-requirements/   cahier des charges (tickets.mjs de requirements-doc) : un cahier des charges posé par
 *                                 init.mjs sur une copie des specs, avec les critères d'acceptation et une exigence de
 *                                 performance de la fonctionnalité, dans un dépôt git temporaire
 *   <out>/tickets-requirements-changes/
 *                                 évolution du cahier des charges : la même évolution des specs sur la branche evolution,
 *                                 chapitre extrait de nouveau et critères mis à jour, puis tickets.mjs --changes main
 *
 * Usage : node scripts/example-tickets.mjs <out> [--no-images]
 *
 * Les captures demandent Chrome et, pour le premier lot, le site de l'exemple déjà construit (build-example.mjs le
 * construit avant) ; sans eux, les lots sortent sans captures. DOCS_SITE_URL (et DOCS_BASE_PATH) : adresse de la
 * documentation, qui rend absolus les liens du premier lot et du cahier des charges vers les écrans de la galerie. Ceux
 * de l'évolution restent du texte : la galerie ne publie pas ses écrans. Le cahier des charges n'est pas publié : ses
 * renvois restent du texte.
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

// Cahier des charges : les critères d'acceptation de « Demandes » et une exigence de performance qui cite une de ses
// règles ; le reste du gabarit reste à rédiger, sans effet sur le ticket
const CRITERIA = `#### Critères d'acceptation

- **CA-DEMA-01** · Étant donné une demande résolue, quand l'agent la rouvre, alors son statut repasse à « à traiter » et l'historique le note (RF-DEMA-01, RF-DEMA-03).
- **CA-DEMA-02** · Étant donné une note interne, quand le client reçoit une réponse, alors la note n'apparaît ni dans l'e-mail ni dans son espace (RF-DEMA-02).
- **CA-DEMA-03** · Étant donné une réponse en brouillon, quand l'agent veut résoudre la demande, alors « Résoudre » reste désactivé (E2, règle 3).
- **CA-DEMA-04** · Étant donné la liste des demandes, quand l'agent l'ouvre, alors l'onglet « À traiter » est sélectionné et trié par priorité puis ancienneté (E1, règles 1 et 3).
`;
const PERFORMANCE = "| **NF-01** | Performance | L'historique d'une demande (RF-DEMA-03) s'affiche en moins de 300 ms jusqu'à 500 événements | Test de charge en recette |";
// Évolution du cahier des charges : la confirmation avant de résoudre (evolution.patch) change un critère et en ajoute un
const EVOLUTION = [
  [/^- \*\*CA-DEMA-03\*\* .*$/m, "- **CA-DEMA-03** · Étant donné une réponse en brouillon, quand l'agent veut résoudre la demande, alors « Résoudre… » reste désactivé (E2, RF-DEMA-04)."],
  [/\n$/, "\n- **CA-DEMA-05** · Étant donné une demande sans brouillon, quand l'agent choisit « Résoudre… », alors une confirmation « Résoudre la demande #4821 ? » s'affiche, et la demande ne passe en Résolue qu'une fois confirmée (E2, RF-DEMA-04).\n"],
];

/** Cahier des charges posé par init.mjs sur une copie des specs, commité sur main ; url : adresse des specs publiées. */
function requirementsProject(project, url) {
  const ui = join(project, 'ui');
  const requirements = join(project, 'requirements');
  copySpecs(ui);
  if (url) {
    const site = join(ui, 'sources', 'site.json');
    writeFileSync(site, `${JSON.stringify({ ...JSON.parse(readFileSync(site, 'utf8')), url: `${url}/` }, null, 2)}\n`);
  }
  node([script('init.mjs', 'requirements-doc'), '--specs', ui, '--out', requirements], 'pipe');
  writeFileSync(join(requirements, 'sources', 'features', 'demandes-criteres.md'), CRITERIA);
  const nf = join(requirements, 'sources', '50-exigences-non-fonctionnelles.md');
  writeFileSync(nf, readFileSync(nf, 'utf8').replace(/^\| \*\*NF-01\*\* .*$/m, PERFORMANCE));
  const git = gitIn(project);
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-qm', 'Orbe : cahier des charges');
  return { requirements, git };
}

const cdc = mkdtempSync(join(tmpdir(), 'orbe-requirements-'));
try {
  // Écrans liés à la galerie, comme le premier lot
  const current = requirementsProject(join(cdc, 'orbe'), galleryUi);
  node([script('tickets.mjs', 'requirements-doc'), current.requirements, '--out', join(out, 'tickets-requirements')]);

  // Évolution : evolution.patch appliqué aux specs sur la branche evolution, chapitre extrait de nouveau, critères mis à
  // jour. Sans adresse des specs, comme le lot d'évolution des specs : la galerie ne publie pas ces écrans
  const { requirements, git } = requirementsProject(join(cdc, 'evolution', 'orbe'), null);
  git('checkout', '-qb', 'evolution');
  git('apply', PATCH);
  node([script('extract.mjs', 'requirements-doc'), requirements], 'pipe');
  const criteria = join(requirements, 'sources', 'features', 'demandes-criteres.md');
  writeFileSync(criteria, EVOLUTION.reduce((text, [from, to]) => text.replace(from, to), readFileSync(criteria, 'utf8')));
  git('add', '-A');
  git('commit', '-qm', 'Confirmation avant de résoudre une demande');
  node([script('tickets.mjs', 'requirements-doc'), requirements, '--changes', 'main', '--out', join(out, 'tickets-requirements-changes')]);
} finally {
  rmSync(cdc, { recursive: true, force: true });
}
pointTo('tickets-requirements', dirname(UI));
pointTo('tickets-requirements-changes', dirname(UI));
