#!/usr/bin/env node
/**
 * Crée une fonctionnalité dans les sources d'un projet de specs.
 *
 * Usage : node split.mjs --new <feature> --root <projet>/ui [--platform web|mobile|desktop] [--force]
 *
 * Les sources s'écrivent en MDX (format : en-tête de mdx.mjs) : 000-header.mdx, un NNN-<id>.mdx par état d'écran avec
 * ses maquettes dans <id>/desktop.html et <id>/mobile.html, les règles, points ouverts et journal en .mdx. Une section
 * qui n'a pas de format MDX (section libre, pied de page) reste en HTML.
 *
 * --platform : cible du produit, inscrite dans sources/site.json à sa création (web par défaut). Elle dit les formats
 * de maquette (PLATFORMS de mdx.mjs) : les cadres et les coquilles du gabarit d'un autre format ne sont pas repris
 * (application mobile : pas de cadre desktop ; application desktop : ni tablette ni mobile). Une cible déjà inscrite
 * ne change pas ici : la modifier dans site.json, puis reprendre les maquettes.
 *
 * Première fonctionnalité du projet (pas encore de coquilles) : découpe le template du skill (templates/specs.html)
 * en sources par section dans <projet>/ui/sources/<feature>/ (feature.json, en-tête, une source par section,
 * templates.html) et place les coquilles (<template id="tpl-shell-…">) dans <projet>/ui/sources/shared/shells.html.
 * Fonctionnalités suivantes : un squelette vide (en-tête, règles, points ouverts, journal). L'identité n'en fait pas
 * partie : build.mjs génère identite.html depuis tokens.css.
 * La fonctionnalité est inscrite dans sources/site.json (features). Reconstruire ensuite avec build.mjs.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLATFORMS, htmlStateToMdx, htmlToMdx, mdxKind, parseMdx, stringifyMdx } from './mdx.mjs';

const args = process.argv.slice(2);
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
const newFeature = valueOf('--new');
// Le template du skill, découpé dans le dossier des specs indiqué par --root
const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'templates', 'specs.html');
if (!newFeature || !valueOf('--root')) {
  console.error('Usage: node split.mjs --new <feature> --root <projet>/ui [--platform web|mobile|desktop] [--force]');
  process.exit(2);
}
const platformOption = valueOf('--platform');
if (platformOption && !PLATFORMS[platformOption]) {
  console.error(`Unknown platform "${platformOption}" (expected: ${Object.keys(PLATFORMS).join(', ')}).`);
  process.exit(2);
}
const name = newFeature;
const root = resolve(valueOf('--root'));
const featureDir = join(root, 'sources', name);
const sharedDir = join(root, 'sources', 'shared');

// site.json : liste des fonctionnalités dans features (lots dans un projet d'avant ui-specs 3.0.0, renommé ici ;
// grouping, retiré, est supprimé)
const readConfig = (path) => {
  const { lots, grouping, ...config } = JSON.parse(readFileSync(path, 'utf8'));
  return { ...config, features: config.features ?? lots ?? [] };
};
// Description d'une fonctionnalité : feature.json, ou lot.json d'avant ui-specs 3.0.0
const describedBy = (dir) => ['feature.json', 'lot.json'].map((f) => join(dir, f)).filter(existsSync).map((f) => JSON.parse(readFileSync(f, 'utf8')))[0];
// Cible du produit : celle de site.json, sinon --platform, sinon web ; --platform ne contredit pas site.json
const sitePath = join(root, 'sources', 'site.json');
const recorded = existsSync(sitePath) ? JSON.parse(readFileSync(sitePath, 'utf8')).platform : undefined;
if (recorded && !PLATFORMS[recorded]) {
  console.error(`sources/site.json: unknown platform "${recorded}" (expected: ${Object.keys(PLATFORMS).join(', ')}).`);
  process.exit(1);
}
if (platformOption && existsSync(sitePath) && platformOption !== (recorded ?? 'web')) {
  console.error(`sources/site.json says platform "${recorded ?? 'web'}": change it there if the product target changed, then rework the mockups.`);
  process.exit(1);
}
const platform = recorded ?? platformOption ?? 'web';
const formats = PLATFORMS[platform];
const mockups = formats.map((f) => `<id>/${f}.html`).join(', ');
if (existsSync(featureDir) && readdirSync(featureDir).length && !args.includes('--force')) {
  console.error(`${featureDir} already exists (use --force to overwrite).`);
  process.exit(1);
}
mkdirSync(featureDir, { recursive: true });
mkdirSync(sharedDir, { recursive: true });
// Inscrit la fonctionnalité dans site.json (features ; un ancien site.json → features est renommé au passage)
const registerFeature = (title) => {
  let config = existsSync(sitePath) ? readConfig(sitePath) : { title, heading: '', intro: '', artifact: '', features: [] };
  // Cible inscrite à la création de site.json, ou par --platform dans un site.json qui n'en a pas : avant features
  const addPlatform = !config.platform && (!existsSync(sitePath) || platformOption);
  const known = config.features.includes(name);
  if (known && !addPlatform) return false;
  if (addPlatform) {
    const entries = Object.entries(config);
    entries.splice(entries.findIndex(([key]) => key === 'features'), 0, ['platform', platform]);
    config = Object.fromEntries(entries);
  }
  if (!known) config.features.push(name);
  writeFileSync(sitePath, JSON.stringify(config, null, 2) + '\n');
  return !known;
};
// Nouvelle fonctionnalité dans un projet qui a déjà ses coquilles : squelette vide plutôt que les exemples du template
if (existsSync(join(sharedDir, 'shells.html'))) {
  const config = existsSync(sitePath) ? readConfig(sitePath) : { features: [] };
  const firstFeatureJson = config.features.map((f) => describedBy(join(root, 'sources', f))).find(Boolean) ?? {};
  const product = config.title ?? 'Produit';
  writeFileSync(join(featureDir, 'feature.json'), JSON.stringify({ label: name, title: `${product} · ${name}`, fonts: firstFeatureJson.fonts ?? '', screens: {} }, null, 2) + '\n');
  // Squelette en MDX : les MAJUSCULES sont à remplacer
  const skeleton = [
    ['000-header', { kind: 'header', data: { kicker: `${product} · ${name}`, title: 'TITRE DE LA FONCTIONNALITÉ', pills: ['Itération 1 · DATE'] }, intro: ["CONTEXTE EN DEUX OU TROIS PHRASES, AVEC L'EXEMPLE FIL ROUGE."], journeys: [{ label: 'PARCOURS', steps: [{ text: 'ÉCRAN' }, { text: 'ÉCRAN' }] }] }],
    ['010-regles', { kind: 'regles', data: { title: 'Règles fonctionnelles' }, rules: [{ id: null, text: '**RÈGLE** : DÉTAIL.' }] }],
    ['900-ouverts', { kind: 'ouverts', data: { title: 'Points ouverts' }, rows: [['QUESTION', 'RÉPONSE RECOMMANDÉE', 'QUI', 'ÉCRANS']] }],
    ['910-journal', { kind: 'journal', data: { title: 'Journal des itérations' }, entries: [{ title: 'Itération 1', date: 'DATE', paragraphs: ['Première version : ÉCRANS.'] }] }],
  ];
  for (const [base, doc] of skeleton) writeFileSync(join(featureDir, `${base}.mdx`), stringifyMdx(doc));
  const added = registerFeature(product);
  console.log(`New feature skeleton: ${featureDir}`);
  console.log(`  - feature.json, ${skeleton.map(([base]) => `${base}.mdx`).join(', ')}`);
  if (added) console.log(`  - feature "${name}" added to sources/site.json`);
  console.log(`  Write one NNN-<id>.mdx per screen state (020… to 890…), its mockups in ${mockups} (platform "${platform}"), starting from a model screen listed in CONTEXTE.md, then fill the UPPERCASE placeholders.`);
  process.exit(0);
}

const doc = readFileSync(file, 'utf8');
const report = [];
const warnings = [];

// feature.json
const feature = {
  title: doc.match(/<title>([^<]*)<\/title>/)?.[1] ?? name,
  fonts: doc.match(/<link rel="stylesheet" href="(https:\/\/fonts\.googleapis\.com\/css2[^"]*)"/)?.[1]?.replace(/&amp;/g, '&') ?? '',
  artifact: doc.match(/<!--\s*artifact\s*:\s*(https:\/\/\S+)\s*-->/)?.[1] ?? '',
};
writeFileSync(join(featureDir, 'feature.json'), JSON.stringify(feature, null, 2) + '\n');

// Style : retirer le @theme produit (repris de tokens.css) et l'habillage (repris du template)
const style = doc.match(/<style type="text\/tailwindcss">([\s\S]*?)<\/style>/)?.[1] ?? '';
const docTheme = style.match(/@theme\s*\{[\s\S]*?\n\s*\}/)?.[0] ?? '';
const tokens = existsSync(join(root, 'tokens.css')) ? readFileSync(join(root, 'tokens.css'), 'utf8') : '';
const values = (css) => [...css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => `${m[1]}:${m[2].trim()}`).sort().join('|');
const chromeStart = style.search(/\/\* =+ (?:\d+\. )?Habillage du document/);
const rest = (chromeStart >= 0 ? style.slice(0, chromeStart) : style)
  .replace(docTheme, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .trim();
if (rest) {
  writeFileSync(join(featureDir, 'style.css'), rest + '\n');
  report.push('style.css (feature-specific CSS)');
}

// Page : en-tête, sections de premier niveau, pied éventuel
const pageStart = doc.search(/<div id="page"[^>]*>/);
if (pageStart < 0) {
  console.error('<div id="page"> container not found in the template of the skill.');
  process.exit(1);
}
const body = doc.slice(doc.indexOf('>', pageStart) + 1);
const sections = [];
let depth = 0;
let start = -1;
for (const m of body.matchAll(/<section\b[^>]*>|<\/section>/g)) {
  if (m[0].startsWith('</')) {
    depth--;
    if (depth === 0) sections.push({ start, end: m.index + m[0].length });
  } else {
    if (depth === 0) start = m.index;
    depth++;
  }
}
const pad = (n) => String(n).padStart(3, '0');
// Une section s'écrit en MDX quand elle rentre dans le format (le MDX rendu redonne son HTML), sinon en HTML
const sources = { mdx: 0, html: [] };
const writeSource = (base, html) => {
  const target = `${base}.mdx`;
  const kind = mdxKind(target);
  const result = kind === 'state' ? htmlStateToMdx(html, `${name}/${target}`) : kind ? { mdx: htmlToMdx(html, `${name}/${target}`), frames: [] } : null;
  if (!result?.mdx) {
    writeFileSync(join(featureDir, `${base}.html`), html.trim() + '\n');
    sources.html.push(`${base}.html`);
    return;
  }
  // Cadres des formats de la cible seulement (le gabarit a les cadres desktop et mobile d'un site responsive)
  const sizeOf = (src) => src.match(/(desktop|tablet|mobile)\.html$/)[1];
  const kept = result.frames.filter((f) => formats.includes(sizeOf(f.src)));
  if (kept.length < result.frames.length) {
    const doc = parseMdx(result.mdx, `${name}/${target}`);
    doc.frames = doc.frames.filter((f) => formats.includes(sizeOf(f.src)));
    result.mdx = stringifyMdx(doc);
  }
  writeFileSync(join(featureDir, target), result.mdx);
  for (const frame of kept) {
    mkdirSync(dirname(join(featureDir, frame.src)), { recursive: true });
    writeFileSync(join(featureDir, frame.src), `${frame.html}\n`);
  }
  sources.mdx++;
};
// En-tête : tout ce qui précède la première section, ou le <header> du document en entier quand il contient des
// sections (règles fonctionnelles du template). Ces sections deviennent des sources à part, comme les autres :
// l'en-tête garde le reste (parcours) et sa balise fermante, sinon la page s'ouvre sur un <header> jamais refermé.
let headerHtml = body.slice(0, sections[0]?.start ?? 0);
const headerStart = body.search(/^\s*(?:<!--[\s\S]*?-->\s*)*<header\b/);
if (headerStart === 0 && sections.length) {
  let level = 0;
  let headerEnd = -1;
  for (const m of body.matchAll(/<header\b[^>]*>|<\/header>/g)) {
    level += m[0].startsWith('</') ? -1 : 1;
    if (level === 0) {
      headerEnd = m.index + m[0].length;
      break;
    }
  }
  const inner = sections.filter((section) => section.end <= headerEnd);
  if (headerEnd > 0 && inner.length) {
    headerHtml = '';
    let from = 0;
    for (const section of inner) {
      headerHtml += body.slice(from, section.start);
      from = section.end;
    }
    headerHtml = (headerHtml + body.slice(from, headerEnd)).replace(/\n\s*\n(\s*\n)+/g, '\n\n');
  }
}
writeSource('000-header', headerHtml.trim());
sections.forEach((s, i) => {
  const html = body.slice(s.start, s.end);
  const heading = html.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/)?.[1]?.replace(/<[^>]+>/g, '').trim() ?? '';
  const slug = heading.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
  const id = html.match(/^<section\b[^>]*\bid="([^"]+)"/)?.[1] ?? (slug || `section-${i + 1}`);
  writeSource(`${pad((i + 1) * 10)}-${id}`, html.trim());
});
const after = body.slice(sections.at(-1)?.end ?? 0);
const pageEnd = after.search(/<template\b|<script>/);
// Retirer les commentaires (titres de blocs, descriptions de coquilles) puis la fermeture du conteneur #page
const footer = (pageEnd >= 0 ? after.slice(0, pageEnd) : after).replace(/<!--[\s\S]*?-->/g, '').trim().replace(/<\/div>\s*$/, '').trim();
if (footer) {
  writeSource(`${pad((sections.length + 1) * 10)}-footer`, footer);
}
report.push(`header + ${sections.length} sections${footer ? ' + footer' : ''}: ${sources.mdx} in MDX${sources.html.length ? `, ${sources.html.join(', ')} in HTML (no MDX format)` : ''}`);

// Templates : coquilles en partagé (si absentes), le reste dans la fonctionnalité
const templates = [...doc.matchAll(/(?:<!--(?:(?!-->)[\s\S])*-->\s*)?<template id="([^"]+)">[\s\S]*?<\/template>/g)].map((m) => ({ id: m[1], html: m[0] }));
const shellsPath = join(sharedDir, 'shells.html');
const shells = existsSync(shellsPath) ? readFileSync(shellsPath, 'utf8') : '';
const newShells = [];
const featureTemplates = [];
const normalize = (html) => html.replace(/^<!--[\s\S]*?-->\s*/, '').replace(/\s+/g, ' ');
for (const t of templates) {
  if (!t.id.startsWith('tpl-shell')) {
    featureTemplates.push(t.html);
    continue;
  }
  // Nouvelle fonctionnalité dans un projet qui a déjà ses coquilles : celles d'exemple du template sont ignorées.
  // Coquille d'un format que la cible n'a pas (tpl-shell-desktop d'une application mobile) : écartée
  if (shells) continue;
  const shellSize = t.id.match(/-(desktop|tablet|mobile)$/)?.[1];
  if (shellSize && !formats.includes(shellSize)) continue;
  const existing = shells.match(new RegExp(`<template id="${t.id}">[\\s\\S]*?</template>`))?.[0];
  if (!existing) newShells.push(t.html);
  else if (normalize(existing) !== normalize(t.html)) {
    featureTemplates.push(t.html);
    warnings.push(`${t.id} differs from the shared shell: kept in the feature templates.html (align it with the shared version if possible)`);
  }
}
if (newShells.length) {
  writeFileSync(shellsPath, [shells.trim(), ...newShells].filter(Boolean).join('\n\n') + '\n');
  report.push(`${newShells.length} shell(s) added to sources/shared/shells.html`);
}
if (featureTemplates.length) {
  writeFileSync(join(featureDir, 'templates.html'), featureTemplates.join('\n\n') + '\n');
  report.push(`${featureTemplates.length} feature-specific template(s)`);
}

if (registerFeature(feature.title.split(' · ')[0])) report.push(`feature "${name}" added to sources/site.json`);

console.log(`Split: ${file} → ${featureDir}`);
report.forEach((r) => console.log(`  - ${r}`));
warnings.forEach((w) => console.log(`  WARNING: ${w}`));
if (platform !== 'web') console.log(`Platform "${platform}": mockups in ${mockups} only; adapt the shells to the platform conventions (references/plateformes.md).`);
console.log(`Next: node build.mjs ${root}, then capture.mjs ${join(root, 'site')} <tmp> --sheet.`);
