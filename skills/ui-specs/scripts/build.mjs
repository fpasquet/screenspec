#!/usr/bin/env node
/**
 * Construit le site de specs d'un projet à partir de ses sources : une page d'accueil, une page
 * d'index par fonctionnalité, une page par écran (tous les états d'un écran sur la même page) et la page de l'identité
 * visuelle, générée depuis tokens.css.
 *
 * Usage : node build.mjs <projet>/ui [--changes [<ref>]] [--status [<statuts>]] [--url <adresse de _changes/>]
 *                                  [--claude-design-system <dossier>]
 *
 * Modes (le site complet est toujours construit ; une vue partielle s'y ajoute dans un sous-dossier, que les liens
 * relient au site complet : elle se déploie avec lui, et ne se publie jamais dans l'artifact) :
 *   (aucun)                 site complet, site/ ; supprime les vues partielles d'un build précédent
 *   --changes [<ref>]       site/_changes/ : ce qui a changé depuis <ref> (défaut : la branche par défaut du dépôt,
 *                           origin/HEAD), comparé au point de départ de la branche comme une PR : états d'écran
 *                           ajoutés, modifiés (maquette, composant partagé, statut), déplacés ou retirés, avec leur
 *                           version d'avant (une maquette modifiée côte à côte avec la sienne, zones changées
 *                           encadrées), et sections des index des fonctionnalités modifiées. Les modifications pas
 *                           encore dans un commit comptent. site/_changes/summary.md résume en Markdown (commentaire de PR) ;
 *                           --url <adresse de site/_changes/ une fois déployé> y rend les liens absolus.
 *   --status [<statuts>]    site/_status/ : états à développer et écarts (défaut : gap,change,doing,todo ; statut
 *                           d'implémentation activé)
 *   --claude-design-system <dossier>   en plus : la référence design en système du type « Design System » de claude.ai,
 *                           dans <dossier>/project/ (claude-design-system.mjs), à publier comme le dit
 *                           references/claude-design-system.md ; un index déjà publié, copié dans
 *                           <dossier>/project/design-system.json, garde ses clés
 *
 * Sources (voir SKILL.md, « Sources et site ») :
 *   ui/tokens.css                   bloc @theme du produit, injecté dans chaque page et détaillé dans identite.html
 *   ui/propositions.html            (facultatif) copié tel quel dans le site
 *   ui/sources/site.json            { "title", "heading", "intro" (texte ou liste de paragraphes), "artifact" (URL de
 *                                   l'artifact), "url" (adresse du site statique déployé, lue par les outils qui reprennent les specs),
 *                                   "features": ["connexion", …] (fonctionnalités, dans l'ordre d'affichage),
 *                                   "implementation": true (statut d'implémentation affiché),
 *                                   "validation": true (facultatif : validation par écran affichée dès le cadrage),
 *                                   "assets": "../../apps/web/public/assets" (facultatif : dossier des images, voir plus bas),
 *                                   "daisyui": "5.7.50" ou { "version", "theme" } (facultatif : le produit emploie daisyUI),
 *                                   "budgets": { "annotations": 8 } (facultatif : budgets des specs, budgets.mjs ; false les retire) }
 *   ui/sources/shared/*.html        <template> partagés par toutes les fonctionnalités : shells.html (coquilles),
 *                                   components.html (composants communs : en-tête de projet…)
 *   ui/sources/<feature>/feature.json { "label", "title", "fonts", "screens": { "e13": "titre court" },
 *                                   "status": { "e13": "done", "e14": { "status": "gap", "note": "…" },
 *                                               "e15": "change", "e15c": "todo" } } (un état peut avoir le sien),
 *                                   "validation": { "e13": { "by", "date", "fingerprint" } } (inscrit par validate.mjs) }
 *                                   Une fonctionnalité sans écran (revue, décisions à prendre) n'a que des sections ;
 *                                   "summary" la décrit sur l'accueil du site.
 *   ui/sources/<feature>/style.css  (facultatif) CSS propre à la fonctionnalité
 *   ui/sources/<feature>/NNN-*.mdx  une section par fichier (ordre numérique), en MDX restreint (format : en-tête de
 *                                   mdx.mjs) : 000-header.mdx ; un état d'écran NNN-<id>.mdx, ses maquettes dans
 *                                   <id>/desktop.html et <id>/mobile.html ; NNN-regles.mdx, NNN-ouverts.mdx,
 *                                   NNN-journal.mdx. Les états eN… vont sur la page de l'écran N, les autres
 *                                   sections sur l'index de la fonctionnalité
 *   ui/sources/<feature>/NNN-*.html une section libre (écarts…), en HTML. Un état, un en-tête ou une section d'index
 *                                   en HTML (projet d'avant la 4.0.0) est refusé : to-mdx.mjs convertit le projet
 *   ui/sources/<feature>/templates.html (facultatif) <template> propres à la fonctionnalité (même id = remplace le partagé)
 *
 * Images (logos, illustrations, photos du produit) : les sources les citent par « assets/<chemin> »
 * (src, href, poster, url(…)). Le dossier vient de site.json → assets (chemin relatif à ui/, par exemple le
 * dossier public de l'application, pour reprendre ses vraies images) ou, par défaut, ui/assets/. Seules les
 * images citées sont copiées dans site/assets/, et chaque page les cite par un chemin relatif.
 *
 * Statut d'implémentation (site.json → implementation) : todo (défaut), doing, done, gap. Le badge remplace
 * le badge « Nouveau » de chaque état, et l'avancement apparaît dans la navigation, l'index de la fonctionnalité et
 * l'accueil.
 *
 * Validation par écran (feature.json → validation, inscrite par validate.mjs ; validation.mjs) : chaque page d'écran
 * dit « Validé », « À valider » ou « À revalider » (modifié depuis sa validation), l'index de la fonctionnalité et
 * l'accueil donnent l'avancement, et le build liste les écrans à valider (NOTE).
 *
 * Projet d'avant ui-specs 3.0.0 (site.json → lots, <lot>/lot.json, site.json → grouping) : toujours lu, avec une note
 * qui dit quoi renommer. Un projet découpé en lots se réorganise en fonctionnalités avec regroup.mjs.
 *
 * daisyUI (site.json → daisyui, version exacte) : chaque page intègre les feuilles des composants de
 * daisyUI qu'elle emploie, et un thème daisyUI pointé sur les tokens (scripts/daisyui.mjs). Un produit dont le
 * thème s'en écarte déclare ses écarts dans daisyui.theme ({ "--color-success": "var(--color-success-soft)" }).
 *
 * Sortie : ui/site/index.html, site/identite.html, site/<feature>/index.html, site/<feature>/eN.html,
 * site/propositions.html, et site/design-system/ : la référence design (README.md, tokens.json au format DTCG,
 * components/<id>.md, design-system.json), que tout agent lit sans connaître ces specs (design-reference.mjs). Une ancienne annexe d'identité (NNN-identite.html) est ignorée et signalée : identite.html la remplace.
 * Le build est déterministe (aucune date) : le site construit ne change que si ses sources changent.
 * Les liens « #e13b », « sessions.html#e13b », « propositions.html#retenu » ou « #identite » sont réécrits vers la bonne page.
 * L'habillage, le script et la version viennent du template du skill ; la typographie française est appliquée.
 * Affiche la liste des pages modifiées depuis la construction précédente, et les budgets dépassés (BUDGET) : un état,
 * un écran ou une fonctionnalité trop longs pour se relire, se valider et se tester d'un coup (budgets.mjs).
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync, mkdtempSync, unlinkSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { applyTypography } from './typography.mjs';
import { STATUSES, compileSite, version } from './site.mjs';
import { DEFAULT_STATUS_FILTER, VIEW_DIRS, changesView, diffSites, extractTree, resolveBase, statusView } from './views.mjs';
import { writeClaudeDesignSystem } from './claude-design-system.mjs';
import { daisyuiComponents, daisyuiHead, daisyuiTheme } from './daisyui.mjs';
import { BUDGETS } from './budgets.mjs';

const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith('--') && resolve(args[0]);
if (!root || !existsSync(join(root, 'sources', 'site.json'))) {
  console.error('Usage: node build.mjs <projet>/ui [--changes [<ref>]] [--status [<statuses>]] [--url <url>] [--claude-design-system <dir>]   (the folder must contain sources/site.json)');
  process.exit(2);
}
// Valeur facultative d'une option : l'argument suivant, s'il n'est pas lui-même une option
const optional = (flag) => {
  const i = args.indexOf(flag);
  if (i < 0) return undefined;
  const next = args[i + 1];
  return next && !next.startsWith('--') ? next : null;
};
const changesRef = optional('--changes');
const statusArg = optional('--status');
const url = optional('--url') ?? '';
const claudeDir = optional('--claude-design-system');
if (claudeDir === null) {
  console.error('--claude-design-system expects a folder: node build.mjs <projet>/ui --claude-design-system <dir>');
  process.exit(2);
}
const read = (path, fallback = '') => (existsSync(path) ? readFileSync(path, 'utf8') : fallback);
const outDir = join(root, 'site');

let ctx;
try {
  ctx = compileSite(root);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
const { pages, hasPropositions, assetsDir, usedAssets, tracking, features } = ctx;
const { unresolved, unbalanced, duplicates, invalidStatuses, orphanStatuses, obsoleteIdentity, legacyFormat } = ctx.warnings;

// ---------- Vues partielles ----------
const views = new Map(); // chemin → html (sous site/_changes/ ou site/_status/)
const viewReports = [];
if (changesRef !== undefined) {
  let base = null;
  let target;
  const tmp = mkdtempSync(join(tmpdir(), 'ui-specs-base-'));
  try {
    target = resolveBase(root, changesRef ?? undefined);
    // Référence compilée depuis ses sources, avec les images de la version courante
    // La référence peut précéder la conversion en MDX : ses sources HTML se lisent encore
    if (extractTree(root, target.sha, tmp)) base = compileSite(tmp, { assetsDir, legacyHtml: true });
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  const diff = diffSites(ctx, base);
  const view = changesView(ctx, base, diff, { ...target, url });
  for (const [path, html] of view.pages) views.set(path, html);
  views.set('_changes/summary.md', view.summary);
  const n = (kind) => diff.states.filter((c) => c.kind === kind).length;
  viewReports.push(
    `Changes since ${target.ref} (${target.short}${base ? '' : ', project not there yet'}): ${view.empty ? 'none' : `${n('added')} added, ${n('modified')} modified, ${n('moved')} moved, ${n('removed')} removed state(s), ${diff.sections.length} group section(s)${diff.notes.length ? `, ${diff.notes.length} global note(s)` : ''}`} → ${relative(process.cwd(), join(outDir, '_changes', 'index.html'))}, summary in _changes/summary.md.`,
  );
}
if (statusArg !== undefined) {
  const filter = statusArg ? statusArg.split(',').map((s) => s.trim()).filter(Boolean) : DEFAULT_STATUS_FILTER;
  const unknown = filter.filter((s) => !STATUSES[s]);
  if (unknown.length) {
    console.error(`Unknown status in --status: ${unknown.join(', ')} (expected: ${Object.keys(STATUSES).join(', ')}).`);
    process.exit(2);
  }
  if (!tracking) {
    console.error('--status needs the implementation status: set "implementation": true in sources/site.json.');
    process.exit(2);
  }
  const view = statusView(ctx, filter);
  for (const [path, html] of view.pages) views.set(path, html);
  viewReports.push(`Status view (${filter.join(', ')}): ${view.count} screen(s) → ${relative(process.cwd(), join(outDir, '_status', 'index.html'))}.`);
}

// Écriture, avec typographie et liste des pages modifiées
const finalize = (html, path) => applyTypography(ctx.rewriteAssets(html, path)).html;
const changed = [];
for (const [path, html] of pages) {
  const output = finalize(html, path);
  const target = join(outDir, path);
  mkdirSync(dirname(target), { recursive: true });
  if (read(target) !== output) changed.push(path);
  writeFileSync(target, output);
}
if (hasPropositions) {
  const target = join(outDir, 'propositions.html');
  if (read(target) !== read(join(root, 'propositions.html'))) changed.push('propositions.html');
  writeFileSync(target, read(join(root, 'propositions.html')));
}
// Vues partielles : toujours réécrites en entier (une vue d'un build précédent ne doit pas rester en ligne)
for (const dir of VIEW_DIRS) rmSync(join(outDir, dir), { recursive: true, force: true });
const viewOutputs = [...views].map(([path, content]) => [path, path.endsWith('.html') ? finalize(content, path) : content]);
// Images citées : copiées si elles ont changé ; les autres sortent du site (jamais publiées par erreur)
const missingAssets = [];
for (const [path, page] of usedAssets) {
  const source = join(assetsDir, path);
  if (!existsSync(source)) {
    missingAssets.push(`assets/${path} (in ${page})`);
    continue;
  }
  const target = join(outDir, 'assets', path);
  const before = existsSync(target) ? readFileSync(target) : null;
  const content = readFileSync(source);
  if (before && before.equals(content)) continue;
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
  if (!page.startsWith('_')) changed.push(`assets/${path}`);
}
const listFiles = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listFiles(join(dir, e.name)) : [join(dir, e.name)])) : []);
const removedAssets = [];
for (const file of listFiles(join(outDir, 'assets'))) {
  const path = relative(join(outDir, 'assets'), file).split('\\').join('/');
  if (!usedAssets.has(path)) {
    unlinkSync(file);
    removedAssets.push(`assets/${path}`);
  }
}
// Pages sans source (écran retiré, fonctionnalité retirée) : supprimées, pour ne jamais les publier par erreur
const listPages = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listPages(join(dir, e.name)) : e.name.endsWith('.html') ? [join(dir, e.name)] : []));
const removed = [];
for (const file of listPages(outDir)) {
  const path = relative(outDir, file).split('\\').join('/');
  if (!pages.has(path) && !(path === 'propositions.html' && hasPropositions)) {
    unlinkSync(file);
    removed.push(path);
  }
}
// Référence design (design-reference.mjs) : fichiers changés listés comme les pages, fichiers sans source supprimés
const referenceFiles = new Map([...ctx.reference.files].map(([path, content]) => [`design-system/${path}`, content]));
for (const [path, content] of referenceFiles) {
  const target = join(outDir, path);
  mkdirSync(dirname(target), { recursive: true });
  if (read(target) !== content) changed.push(path);
  writeFileSync(target, content);
}
for (const file of listFiles(join(outDir, 'design-system'))) {
  const path = relative(outDir, file).split('\\').join('/');
  if (!referenceFiles.has(path)) {
    unlinkSync(file);
    removed.push(path);
  }
}
for (const [path, content] of viewOutputs) {
  const target = join(outDir, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}
// Changement de version du template entre deux constructions : toutes les pages changent, le dire.
// Aucune date dans ce fichier : deux builds des mêmes sources donnent un site identique (commitable).
const buildInfoPath = join(outDir, '.build.json');
const previousVersion = existsSync(buildInfoPath) ? JSON.parse(readFileSync(buildInfoPath, 'utf8')).version : null;
writeFileSync(buildInfoPath, JSON.stringify({ version }, null, 2) + '\n');
if (previousVersion && previousVersion !== version) console.log(`NOTE: template changed from ${previousVersion} to ${version} since the last build (skill updated): every page is rebuilt.`);
const sizes = [...pages.values()].map((h) => h.length);
console.log(`Built ${relative(process.cwd(), outDir) || outDir}: ${pages.size + (hasPropositions ? 1 : 0)} pages (largest ${Math.round(Math.max(...sizes) / 1024)} KB), template ${version}.`);
console.log(changed.length ? `Changed pages (${changed.length}): ${changed.join(', ')}` : 'No page changed.');
const referenceThemes = ctx.reference.themes.length ? `; themes: ${ctx.reference.contexts.map((c) => c.name).join(', ')}` : '';
console.log(`Design reference: ${relative(process.cwd(), join(outDir, 'design-system')) || 'design-system'}/README.md (${ctx.reference.tokens} tokens, ${ctx.reference.components.length} components${referenceThemes}).`);
for (const line of ctx.warnings.contrast) console.log(`WARNING: ${line}`);
if (ctx.reference.skipped.length) console.log(`NOTE: tokens left out of design-system/tokens.json (no DTCG value): ${ctx.reference.skipped.map((t) => `${t.name} (${t.reason})`).join(', ')}.`);
// Système du type « Design System » de claude.ai : la même référence, en fichiers à publier
if (claudeDir) {
  const { reference, theme, daisyui, daisyuiOverrides } = ctx;
  const markup = reference.components.map((c) => c.html ?? (c.variants ?? []).map((v) => v.html).join('\n')).join('\n');
  const daisyuiFiles = daisyui ? daisyuiComponents(markup) : [];
  try {
    const claude = writeClaudeDesignSystem(resolve(claudeDir), reference, {
      title: ctx.site.title,
      css: daisyui ? daisyuiTheme(theme, daisyuiOverrides) : theme,
      head: daisyuiFiles.length ? daisyuiHead(daisyui, daisyuiFiles) : '',
      fonts: features[0]?.fonts,
      sources: ctx.referenceSources,
      root,
    });
    console.log(
      `claude.ai design system: ${relative(process.cwd(), claude.project) || claude.project}/ (${claude.files.size} files: ${claude.colors} colors, themes ${claude.themes.join(', ')}, ${claude.components} components and the cover${claude.merged ? '; index of the published system kept' : ''}). Publish it as references/claude-design-system.md says.`,
    );
    if (claude.skipped.length) console.log(`NOTE: left out of the claude.ai system (README.md, « Non synchronisé »): ${claude.skipped.map((t) => t.name).join(', ')}.`);
    for (const note of claude.notes) console.log(`NOTE: ${note}.`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
for (const report of viewReports) console.log(report);
if (duplicates.size) console.log(`WARNING: screen ids used in several features (links will be wrong): ${[...duplicates].join(', ')}`);
if (removed.length) console.log(`Removed pages and files without source: ${removed.join(', ')}`);
if (usedAssets.size) console.log(`Images: ${usedAssets.size} cited, copied from ${relative(process.cwd(), assetsDir) || assetsDir}.`);
if (removedAssets.length) console.log(`Removed images no page cites: ${removedAssets.join(', ')}`);
if (missingAssets.length) console.log(`WARNING: images not found in ${relative(process.cwd(), assetsDir) || assetsDir} (${missingAssets.length}): ${missingAssets.join(', ')}`);
if (invalidStatuses.size) console.log(`WARNING: unknown implementation status (todo, doing, done, change, gap): ${[...invalidStatuses].join(', ')}`);
if (orphanStatuses.size) console.log(`WARNING: implementation status of a screen or state that does not exist (renamed or removed?): ${[...orphanStatuses].join(', ')}. Fix or remove it in feature.json → status.`);
// Écran « À faire évoluer » sans aucun état marqué : tous ses états s'affichent « Livré », et rien ne dit ce qui reste à développer
const changeWithoutStates = tracking
  ? features.flatMap((feature) => feature.pages.filter((p) => p.status?.code === 'change' && !p.sections.some((s) => s.id && s.id !== p.screen && feature.status?.[s.id] !== undefined)).map((p) => `${feature.name}/${p.screen}`))
  : [];
if (changeWithoutStates.length) console.log(`WARNING: screens to evolve (change) without any state marked, all their states show as delivered: ${changeWithoutStates.join(', ')}. Mark the added states "todo" and the retouched ones "change" in feature.json → status (e.g. "e4d": "todo").`);
if (unbalanced.size) console.log(`WARNING: unclosed or extra tags, the layout breaks after them (${unbalanced.size}): ${[...unbalanced].join(', ')}`);
if (obsoleteIdentity.size) console.log(`NOTE: the identity page is now generated from tokens.css (identite.html); these old annexes are ignored, delete them: ${[...obsoleteIdentity].join(', ')}`);
if (legacyFormat.length) console.log(`NOTE: names from before ui-specs 3.0.0, still read: ${legacyFormat.join('; ')}.`);
if (ctx.warnings.invalidBudgets.length) console.log(`WARNING: unknown or invalid budgets in sources/site.json → budgets (${Object.keys(BUDGETS).join(', ')}: a positive integer, or null): ${ctx.warnings.invalidBudgets.join(', ')}`);
// Budgets dépassés : écrans et fonctionnalités trop longs pour se relire, se valider et se tester d'un coup
for (const b of ctx.budgets.slice(0, 15)) console.log(`BUDGET: ${b.message}`);
if (ctx.budgets.length > 15) console.log(`BUDGET: ${ctx.budgets.length - 15} more (sources/site.json → budgets to change them).`);
// Validation par écran : ce qui reste à relire avant de lancer les développements
if (ctx.validation) {
  const screens = (code) => features.flatMap((f) => f.pages.filter((p) => p.validation.code === code).map((p) => `${f.name}/${p.screen}`));
  const changed = screens('changed');
  const pending = screens('pending');
  if (changed.length) console.log(`NOTE: changed since validated, to validate again (${changed.length}): ${changed.join(', ')}`);
  if (pending.length) console.log(`NOTE: not validated yet (${pending.length}): ${pending.join(', ')}`);
  if (changed.length || pending.length) console.log('NOTE: once a screen is validated, record it: node <skill>/scripts/validate.mjs <projet>/ui <feature>/<screen> --by "<name>"');
}
if (ctx.warnings.orphanValidations.length) console.log(`WARNING: validation of a screen that does not exist (renamed or removed?): ${ctx.warnings.orphanValidations.join(', ')}. Remove it from feature.json → validation.`);
if (unresolved.size) console.log(`WARNING: unresolved links (${unresolved.size}): ${[...unresolved].slice(0, 15).join(', ')}${unresolved.size > 15 ? ', …' : ''}`);
