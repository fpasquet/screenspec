#!/usr/bin/env node
/**
 * Crée une fonctionnalité dans les sources d'un projet de specs.
 *
 * Usage : node split.mjs --new <feature> --root <projet>/ui [--force]
 *
 * Première fonctionnalité du projet (pas encore de coquilles) : découpe le template du skill (templates/specs.html)
 * en sources par écran dans <projet>/ui/sources/<feature>/ (feature.json, 000-header.html, un NNN-<id>.html par
 * section, templates.html) et place les coquilles (<template id="tpl-shell-…">) dans
 * <projet>/ui/sources/shared/shells.html. Fonctionnalités suivantes : un squelette vide (en-tête, règles, points
 * ouverts, journal). L'identité n'en fait pas partie : build.mjs génère identite.html depuis tokens.css.
 * La fonctionnalité est inscrite dans sources/site.json (features). Reconstruire ensuite avec build.mjs.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
const newFeature = valueOf('--new');
// Le template du skill, découpé dans le dossier des specs indiqué par --root
const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'templates', 'specs.html');
if (!newFeature || !valueOf('--root')) {
  console.error('Usage: node split.mjs --new <feature> --root <projet>/ui [--force]');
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
if (existsSync(featureDir) && readdirSync(featureDir).length && !args.includes('--force')) {
  console.error(`${featureDir} already exists (use --force to overwrite).`);
  process.exit(1);
}
mkdirSync(featureDir, { recursive: true });
mkdirSync(sharedDir, { recursive: true });
// Inscrit la fonctionnalité dans site.json (features ; un ancien site.json → features est renommé au passage)
const registerFeature = (title) => {
  const sitePath = join(root, 'sources', 'site.json');
  const config = existsSync(sitePath) ? readConfig(sitePath) : { title, heading: '', intro: '', artifact: '', features: [] };
  if (config.features.includes(name)) return false;
  config.features.push(name);
  writeFileSync(sitePath, JSON.stringify(config, null, 2) + '\n');
  return true;
};
// Nouvelle fonctionnalité dans un projet qui a déjà ses coquilles : squelette vide plutôt que les exemples du template
if (existsSync(join(sharedDir, 'shells.html'))) {
  const sitePath = join(root, 'sources', 'site.json');
  const config = existsSync(sitePath) ? readConfig(sitePath) : { features: [] };
  const firstFeatureJson = config.features.map((f) => describedBy(join(root, 'sources', f))).find(Boolean) ?? {};
  const product = config.title ?? 'Produit';
  writeFileSync(join(featureDir, 'feature.json'), JSON.stringify({ label: name, title: `${product} · ${name}`, fonts: firstFeatureJson.fonts ?? '', screens: {} }, null, 2) + '\n');
  writeFileSync(join(featureDir, '000-header.html'), `<header>
  <p class="font-mono text-xs font-medium tracking-wider text-doc-accent uppercase">${product} · ${name}</p>
  <h1 class="mt-1 text-3xl font-semibold tracking-tight text-balance">TITRE DE LA FONCTIONNALITÉ</h1>
  <div class="mt-3 flex flex-wrap gap-2 text-sm text-doc-muted"><span class="rounded-full border border-doc-line bg-doc-card px-2.5 py-0.5">Itération 1 · DATE</span></div>
  <p class="mt-4 max-w-[75ch] text-doc-muted">CONTEXTE EN DEUX OU TROIS PHRASES, AVEC L'EXEMPLE FIL ROUGE.</p>
</header>
`);
  writeFileSync(join(featureDir, '010-regles.html'), `<section id="regles" class="mt-6 max-w-[100ch] rounded-xl border border-doc-line border-l-4 border-l-doc-accent bg-doc-card px-5 py-4">
  <h2 class="text-base font-semibold">Règles fonctionnelles</h2>
  <ul class="mt-2 list-disc space-y-1 pl-5 text-[15px]">
    <li><b>RÈGLE</b> : DÉTAIL.</li>
  </ul>
</section>
`);
  writeFileSync(join(featureDir, '900-ouverts.html'), `<section id="ouverts" class="mt-16 scroll-mt-16">
  <h2 class="text-xl font-semibold">Points ouverts</h2>
  <div class="mt-3 overflow-x-auto rounded-xl border border-doc-line bg-doc-card">
    <table class="w-full min-w-[640px] text-left text-[15px]">
      <thead class="border-b border-doc-line text-sm text-doc-muted"><tr><th class="px-4 py-2 font-medium">Question</th><th class="px-4 py-2 font-medium">Recommandé</th><th class="px-4 py-2 font-medium">À trancher par</th><th class="px-4 py-2 font-medium">Écrans</th></tr></thead>
      <tbody class="divide-y divide-doc-line">
        <tr><td class="px-4 py-2.5">QUESTION</td><td class="px-4 py-2.5">RÉPONSE RECOMMANDÉE</td><td class="px-4 py-2.5 text-doc-muted">QUI</td><td class="px-4 py-2.5">ÉCRANS</td></tr>
      </tbody>
    </table>
  </div>
</section>
`);
  writeFileSync(join(featureDir, '910-journal.html'), `<section id="journal" class="mt-16 scroll-mt-16">
  <h2 class="text-xl font-semibold">Journal des itérations</h2>
  <ol class="mt-3 flex flex-col gap-3 text-[15px]">
    <li class="rounded-xl border border-doc-line bg-doc-card px-4 py-3"><b class="font-semibold">Itération 1</b> <span class="text-doc-muted">· DATE</span><p class="mt-1 text-doc-muted">Première version : ÉCRANS.</p></li>
  </ol>
</section>
`);
  const added = registerFeature(product);
  console.log(`New feature skeleton: ${featureDir}`);
  console.log('  - feature.json, 000-header.html, 010-regles.html, 900-ouverts.html, 910-journal.html');
  if (added) console.log(`  - feature "${name}" added to sources/site.json`);
  console.log('  Write one file per screen state (020… to 890…), starting from a model screen listed in CONTEXTE.md, then fill the UPPERCASE placeholders.');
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
writeFileSync(join(featureDir, '000-header.html'), headerHtml.trim() + '\n');
sections.forEach((s, i) => {
  const html = body.slice(s.start, s.end);
  const heading = html.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/)?.[1]?.replace(/<[^>]+>/g, '').trim() ?? '';
  const slug = heading.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
  const id = html.match(/^<section\b[^>]*\bid="([^"]+)"/)?.[1] ?? (slug || `section-${i + 1}`);
  writeFileSync(join(featureDir, `${pad((i + 1) * 10)}-${id}.html`), html.trim() + '\n');
});
const after = body.slice(sections.at(-1)?.end ?? 0);
const pageEnd = after.search(/<template\b|<script>/);
// Retirer les commentaires (titres de blocs, descriptions de coquilles) puis la fermeture du conteneur #page
const footer = (pageEnd >= 0 ? after.slice(0, pageEnd) : after).replace(/<!--[\s\S]*?-->/g, '').trim().replace(/<\/div>\s*$/, '').trim();
if (footer) {
  writeFileSync(join(featureDir, `${pad((sections.length + 1) * 10)}-footer.html`), footer + '\n');
  report.push('footer');
}
report.push(`header + ${sections.length} sections`);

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
  // Nouvelle fonctionnalité dans un projet qui a déjà ses coquilles : celles d'exemple du template sont ignorées
  if (shells) continue;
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
console.log(`Next: node build.mjs ${root}, then capture.mjs ${join(root, 'site')} <tmp> --sheet.`);
