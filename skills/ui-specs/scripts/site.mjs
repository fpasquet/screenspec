/**
 * Compilation du site de specs en mémoire, partagée par build.mjs : le site complet, et les vues partielles
 * (changements depuis une référence git, écrans à développer et écarts) qui comparent ou filtrent ses pages.
 *
 * compileSite(root, { assetsDir }) lit <projet>/ui (tokens.css, sources/, propositions.html) et rend chaque page
 * du site complet, sans rien écrire. Elle lève une erreur (message prêt à afficher) sur une source invalide, et sur
 * une source HTML d'état d'écran, d'en-tête ou de section d'index : ces sources s'écrivent en MDX depuis la 4.0.0.
 * Le format des sources est décrit dans l'en-tête de build.mjs.
 *
 * La page identite.html est générée depuis tokens.css : chaque token du bloc @theme, rangé sous le commentaire de
 * groupe qui le précède (« Surfaces »), avec son commentaire d'usage et sa valeur dans chaque thème (blocs .dark ou
 * [data-theme="<nom>"] qui suivent), les composants de base dans chaque thème, puis les contrastes des paires texte /
 * fond. Les blocs des thèmes sont joints au bloc @theme de chaque page : la classe du thème sur la racine d'un cadre
 * le montre dans ce thème. Les liens « #identite » des sources y mènent.
 * La même identité, avec les composants partagés (sources/shared/*.html), donne la référence design
 * (design-reference.mjs) : des fichiers que tout agent lit, écrits par build.mjs dans site/design-system/.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { daisyuiComponents, daisyuiHead, daisyuiTheme, daisyuiThemeOverrides, daisyuiVersion } from './daisyui.mjs';
import { PLATFORMS, loadFrames, mdxKind, parseMdx, partsOf, renderMdx, withRuleIds } from './mdx.mjs';
import { contrastWarnings, designReference, parseTokens, recipes, themeCss } from './design-reference.mjs';
import { budgetsOf, checkBudgets } from './budgets.mjs';

export const STATUSES = {
  todo: { label: 'À développer', color: 'doc-muted' },
  doing: { label: 'En cours', color: 'doc-accent' },
  done: { label: 'Livré', color: 'doc-new' },
  // Livré, mais des états ajoutés ou retouchés restent à développer : l'écran évolue
  change: { label: 'À faire évoluer', color: 'doc-changed' },
  gap: { label: 'Écart', color: 'doc-gap' },
};

// Template du skill : version, habillage du document, script final
const template = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'templates', 'specs.html'), 'utf8');
export const version = template.match(/<meta name="specs-ui-template" content="([^"]+)">/)[1];
const chromeStart = template.search(/\/\* =+ 2\. Habillage du document/);
const chrome = template.slice(chromeStart, template.indexOf('</style>', chromeStart)).trimEnd();
const finalScript = [...template.matchAll(/<script>[\s\S]*?<\/script>/g)].at(-1)[0];

const read = (path, fallback = '') => (existsSync(path) ? readFileSync(path, 'utf8') : fallback);
export const stripTags = (html) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
export const relativeTo = (from, to) => posix.relative(posix.dirname(from), to) || posix.basename(to);
const extractTemplates = (html) => [...html.matchAll(/(?:<!--(?:(?!-->)[\s\S])*-->\s*)?<template id="([^"]+)">[\s\S]*?<\/template>/g)].map((m) => ({ id: m[1], html: m[0] }));
export const statusBadge = (st) => `<span data-status="${st.code}" class="rounded bg-${st.color}/15 px-1.5 py-0.5 font-doc text-xs font-semibold text-${st.color}">${st.label}</span>`;
export const statusDot = (st) => `<span title="${st.label}" class="inline-block size-2 rounded-full bg-${st.color}"></span>`;
export const chip = (href, label, current = false) =>
  `<a href="${href}"${current ? ' aria-current="page"' : ''} class="rounded-full border border-doc-line bg-doc-card px-3 py-1 text-sm hover:border-doc-accent aria-[current=page]:border-doc-accent aria-[current=page]:font-semibold aria-[current=page]:text-doc-accent">${label}</a>`;
// Le badge de statut remplace le badge « Nouveau » du titre de chaque état (ou s'ajoute à la fin du titre)
const NEW_BADGE = /<span\b[^>]*\bdoc-new\b[^>]*>Nouveau<\/span>/;
export function withStatus(html, st) {
  if (!st) return html;
  return html.replace(/(<h2\b[^>]*>)([\s\S]*?)(<\/h2>)/, (_, open, inner, close) => `${open}${NEW_BADGE.test(inner) ? inner.replace(NEW_BADGE, statusBadge(st)) : `${inner}${statusBadge(st)}`}${close}`);
}
export function progress(pages) {
  const counts = Object.fromEntries(['done', 'change', 'doing', 'gap', 'todo'].map((k) => [k, pages.filter((p) => p.status?.code === k).length]));
  return Object.entries(counts).filter(([, n]) => n).map(([k, n]) => `${statusDot(STATUSES[k])} ${n} ${STATUSES[k].label.toLowerCase()}`).join(' · ');
}
const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export { parseTokens };

// Aperçu d'un token selon son espace de noms Tailwind ; null : valeur seule
const PANGRAM = 'Portez ce vieux whisky au juge blond qui fume · 0123456789 · 128,40\u00a0€';
function tokenPreview(name) {
  const [, space, key] = name.match(/^--(color|font|radius|shadow|spacing|text)-(.+)$/) ?? [];
  if (!space || key.includes('--')) return null;
  if (space === 'color') return { wide: false, html: `<div class="h-14 rounded-lg border border-doc-line bg-${key}"></div>` };
  if (space === 'font') return { wide: true, html: `<p class="font-${key} text-lg text-doc-fg">${PANGRAM}</p>` };
  if (space === 'text') return { wide: true, html: `<p class="text-${key} text-doc-fg">${PANGRAM}</p>` };
  if (space === 'radius') return { wide: false, html: `<div class="h-14 rounded-${key} border-2 border-doc-accent bg-doc-bg"></div>` };
  if (space === 'shadow') return { wide: false, html: `<div class="grid h-14 place-items-center rounded-lg bg-doc-bg"><div class="h-9 w-3/4 rounded-md bg-doc-card shadow-${key}"></div></div>` };
  return { wide: false, html: `<div class="flex h-14 items-center overflow-hidden"><div class="h-${key} w-full rounded-md border border-dashed border-doc-accent bg-doc-accent/10"></div></div>` };
}

// Composants de base de la référence design (recipes), tracés avec les tokens : les mêmes que ses fichiers. style :
// valeurs d'un thème, posées en variables sur le cadre
const componentsPanel = (list, style = '') =>
  `<div class="mt-3 flex flex-wrap items-center gap-3 rounded-card border border-doc-line bg-canvas p-4 font-sans text-sm text-ink"${style ? ` style="${esc(style).replace(/"/g, '&quot;')}"` : ''}>
    ${list.map((c) => `<div class="flex flex-wrap items-center gap-${c.id === 'badge' ? 2 : 3}">${c.variants.map((v) => v.html).join('')}</div>`).join('\n    ')}
  </div>`;
function baseComponents(names) {
  const list = recipes(names);
  if (!list.length) return '';
  return `<section id="composants" class="mt-10">
  <h2 class="text-xl font-semibold">Composants de base</h2>
  <p class="mt-1 max-w-[80ch] text-[15px] text-doc-muted">Composés avec les tokens ci-dessus, tels que les maquettes les emploient.</p>
  ${componentsPanel(list)}
</section>`;
}

// Thèmes : activation, puis les composants de base avec les valeurs du thème
function themesSection(names, reference) {
  const list = recipes(names);
  const activation = (t) => `${t.activation.class ? `classe <code class="font-mono text-[0.9em]">${esc(t.activation.class)}</code>` : `attribut <code class="font-mono text-[0.9em]">${esc(`${t.activation.attribute}="${t.activation.value}"`)}</code>`} sur la racine de l'application${t.root ? '' : " ou d'un cadre"}`;
  return `<section id="themes" class="mt-10">
  <h2 class="text-xl font-semibold">Thèmes</h2>
  <p class="mt-1 max-w-[80ch] text-[15px] text-doc-muted">Un thème redéfinit des tokens sous les mêmes noms : les classes ne changent pas, et une maquette n'écrit jamais <code class="font-mono text-[0.9em]">dark:</code> pour une couleur. Les valeurs de chaque thème sont sous celles des tokens ci-dessus.</p>
  ${reference.themes
    .map(
      (t) => `<h3 class="mt-6 font-semibold">${esc(t.label)}</h3>
  <p class="mt-1 max-w-[80ch] text-[15px] text-doc-muted">${t.note ? `${esc(t.note[0].toUpperCase() + t.note.slice(1))} ` : ''}Activation : ${activation(t)} (${t.tokens.length} tokens redéfinis).</p>${list.length ? `\n  ${componentsPanel(list, t.tokens.map((x) => `${x.name}: ${x.value}`).join('; '))}` : ''}`,
    )
    .join('\n  ')}
</section>`;
}

// Contrastes des paires texte / fond, une colonne par thème
function contrastSection(reference) {
  const multi = reference.themes.length > 0;
  const pairs = new Map();
  for (const r of reference.contrast) {
    if (!pairs.has(`${r.text}|${r.background}`)) pairs.set(`${r.text}|${r.background}`, { ...r, results: {} });
    pairs.get(`${r.text}|${r.background}`).results[r.theme] = r;
  }
  const rows = [...pairs.values()].filter((p) => Object.values(p.results).some((r) => r.ratio !== null));
  if (!rows.length) return '';
  const number = (n) => n.toFixed(2).replace('.', ',');
  const pairClass = (name, background) => (background ? `bg-${name}` : /^line\b/.test(name) ? `border-${name}` : `text-${name}`);
  const cell = (r) => {
    if (!r || r.ratio === null) return '<td class="px-3 py-1.5 text-doc-muted">—</td>';
    if (r.pass) return `<td class="px-3 py-1.5 font-mono">${number(r.ratio)}</td>`;
    return `<td class="px-3 py-1.5 font-mono font-semibold text-doc-gap">${number(r.ratio)}${r.required ? ' · échec' : ''}</td>`;
  };
  return `<section id="contrastes" class="mt-10">
  <h2 class="text-xl font-semibold">Contrastes</h2>
  <p class="mt-1 max-w-[80ch] text-[15px] text-doc-muted">Rapports WCAG 2.2 des paires texte / fond que les maquettes emploient${multi ? ', dans chaque thème' : ''} : 4,5:1 au moins pour un texte, 3:1 conseillé pour la bordure d'un champ.</p>
  <div class="mt-3 w-fit max-w-full overflow-x-auto rounded-xl border border-doc-line bg-doc-card">
  <table class="text-sm">
    <thead class="text-left text-doc-muted"><tr><th class="px-3 py-1.5 font-medium">Texte</th><th class="px-3 py-1.5 font-medium">Fond</th><th class="px-3 py-1.5 font-medium">Minimum</th>${reference.contexts.map((c) => `<th class="px-3 py-1.5 font-medium">${esc(multi ? c.label : 'Rapport')}</th>`).join('')}</tr></thead>
    <tbody class="divide-y divide-doc-line">
      ${rows
        .map(
          (p) =>
            `<tr><td class="px-3 py-1.5 font-mono">${pairClass(p.text)}</td><td class="px-3 py-1.5 font-mono">${pairClass(p.background, true)}</td><td class="px-3 py-1.5">${String(p.min).replace('.', ',')}:1${p.required ? '' : ' (conseillé)'}</td>${reference.contexts.map((c) => cell(p.results[c.name])).join('')}</tr>`,
        )
        .join('\n      ')}
    </tbody>
  </table>
  </div>
</section>`;
}

// Fichiers de la référence design, liés depuis identite.html (site/design-system/)
function referenceSection(reference) {
  const link = (path, label) => `<a href="design-system/${path}" class="font-mono text-[0.9em] text-doc-accent hover:underline">${label ?? path}</a>`;
  return `<section id="reference" class="mt-10">
  <h2 class="text-xl font-semibold">Référence design</h2>
  <p class="mt-1 max-w-[80ch] text-[15px] text-doc-muted">La même identité en fichiers ouverts, pour concevoir ou coder un écran avec n'importe quel outil ou agent : ${link('README.md')} d'abord (règles d'usage, tokens, composants), ${link('tokens.json')} au format DTCG (W3C Design Tokens Community Group), un fichier Markdown par composant, ${link('design-system.json')} pour les outils.</p>
  <ul class="mt-3 flex flex-wrap gap-2">
    ${reference.components.map((c) => `<li><a href="design-system/components/${c.id}.md" class="rounded-full border border-doc-line bg-doc-card px-3 py-1 text-sm hover:border-doc-accent">${esc(c.name)}</a></li>`).join('\n    ')}
  </ul>
</section>`;
}

/** Corps de la page identite.html : un bloc par groupe de tokens, puis les composants de base. */
export function identityBody(theme, { title, hasPropositions, reference }) {
  const groups = parseTokens(theme);
  const names = new Set(groups.flatMap((g) => g.tokens.map((t) => t.name)));
  const themes = reference?.themes ?? [];
  // Valeur d'un token dans les thèmes qui le redéfinissent
  const themeValues = (name) =>
    themes
      .map((th) => [th, th.tokens.find((x) => x.name === name)])
      .filter(([, x]) => x)
      .map(([th, x]) => `<p class="font-mono text-xs break-all text-doc-muted">${esc(th.label)} : ${esc(x.value)}</p>`)
      .join('');
  // Couleur que des thèmes redéfinissent : l'aperçu montre chaque thème côte à côte
  const colorPreview = (t) => {
    const key = t.name.slice('--color-'.length);
    const values = themes.map((th) => th.tokens.find((x) => x.name === t.name)).filter(Boolean);
    if (!t.name.startsWith('--color-') || key.includes('--') || !values.length) return null;
    const half = (style = '') => `<div class="flex-1 bg-${key}"${style ? ` style="${esc(style).replace(/"/g, '&quot;')}"` : ''}></div>`;
    return { wide: false, html: `<div class="flex h-14 overflow-hidden rounded-lg border border-doc-line">${half()}${values.map((x) => half(`${x.name}: ${x.value}`)).join('')}</div>` };
  };
  const card = (t) => {
    const preview = colorPreview(t) ?? tokenPreview(t.name);
    return `<li class="${preview?.wide ? 'sm:col-span-2 lg:col-span-3' : ''} rounded-xl border border-doc-line bg-doc-card p-3">${preview ? preview.html : ''}<p class="${preview ? 'mt-2 ' : ''}font-mono text-sm font-medium">${esc(t.name)}</p><p class="font-mono text-xs break-all text-doc-muted">${esc(t.value)}</p>${themeValues(t.name)}${t.note ? `<p class="mt-1 text-sm text-doc-muted">${esc(t.note)}</p>` : ''}</li>`;
  };
  return `<header>
  <p class="font-mono text-xs font-medium tracking-wider text-doc-accent uppercase">${title} · Specs UI</p>
  <h1 class="mt-1 text-3xl font-semibold tracking-tight text-balance">Identité visuelle</h1>
  <p class="mt-4 max-w-[75ch] text-doc-muted">Tokens du produit, lus dans <code class="font-mono text-[0.9em]">tokens.css</code> à chaque construction du site. Les maquettes et le code emploient les mêmes noms (<code class="font-mono text-[0.9em]">bg-primary</code>, <code class="font-mono text-[0.9em]">rounded-card</code>).${hasPropositions ? ' La décision qui les a fixés est dans les <a href="propositions.html" class="text-doc-accent hover:underline">propositions d\'interface</a>.' : ''}</p>
</header>
${groups.map((g, i) => `<section id="tokens-${i + 1}" class="mt-10">
  ${g.title ? `<h2 class="text-xl font-semibold">${esc(g.title)}</h2>` : ''}${g.note ? `\n  <p class="mt-1 max-w-[80ch] text-[15px] text-doc-muted">${esc(g.note)}</p>` : ''}
  <ul class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
    ${g.tokens.map(card).join('\n    ')}
  </ul>
</section>`).join('\n')}
${baseComponents(names)}${themes.length ? `\n${themesSection(names, reference)}` : ''}${reference ? `\n${contrastSection(reference)}\n${referenceSection(reference)}` : ''}`;
}

// Ajoute data-source="<fonctionnalité>/<fichier>" à la première balise <section> ou <header> d'une source
const withSource = (html, source) => html.replace(/<(section|header)\b(?![^>]*\bdata-source=)/, `<$1 data-source="${source}"`);

/**
 * Lit sources/site.json : site.features liste les fonctionnalités. La cible du produit (platform) vaut web quand elle
 * est absente. Un projet d'avant ui-specs 3.0.0 (site.json → lots) est refusé.
 */
export function readSite(root) {
  const site = JSON.parse(read(join(root, 'sources', 'site.json')));
  if (!site.features && site.lots)
    throw new Error(`sources/site.json: "lots" (before ui-specs 3.0.0) is no longer read. Move the project to features with ui-specs 4.x (regroup.mjs, https://github.com/fpasquet/specfirst/tree/9ce88a5/skills/ui-specs).`);
  site.features = site.features ?? [];
  site.platform = site.platform ?? 'web';
  if (!PLATFORMS[site.platform]) throw new Error(`sources/site.json: unknown platform "${site.platform}" (expected: ${Object.keys(PLATFORMS).join(', ')}).`);
  return { site };
}

export function compileSite(root, options = {}) {
  const { site } = readSite(root);
  const daisyui = daisyuiVersion(site);
  const daisyuiOverrides = daisyuiThemeOverrides(site);
  const tokensCss = read(join(root, 'tokens.css'));
  const theme = tokensCss.match(/@theme\s*\{[\s\S]*?\n\}/)?.[0];
  if (!theme) throw new Error(`@theme block not found in ${join(root, 'tokens.css')}`);
  // Écarts du thème daisyUI : vérifiés une fois, avant de construire (un écart ne doit pas redéfinir un token)
  if (daisyui) daisyuiTheme(theme, daisyuiOverrides);
  const sharedDir = join(root, 'sources', 'shared');
  const sharedFiles = existsSync(sharedDir) ? readdirSync(sharedDir).filter((f) => f.endsWith('.html')).sort().map((f) => ({ source: `sources/shared/${f}`, html: read(join(sharedDir, f)) })) : [];
  const sharedTemplates = sharedFiles.flatMap((f) => extractTemplates(f.html));
  // Référence design : identité et composants en fichiers ouverts (build.mjs l'écrit dans site/design-system/)
  const referenceSources = ['tokens.css', ...sharedFiles.map((f) => f.source)];
  const reference = designReference({ theme, css: tokensCss, title: site.title, templates: sharedFiles, sources: referenceSources });
  // Thèmes (blocs .dark, [data-theme]) : joints au bloc @theme de chaque page

  // ---------- Statut d'implémentation ----------
  const tracking = site.implementation === true;
  const invalidStatuses = new Set();
  const orphanStatuses = new Set();
  function statusOf(feature, screen, fallback = 'todo') {
    if (!tracking) return null;
    const raw = feature.status?.[screen] ?? fallback;
    const code = typeof raw === 'string' ? raw : raw.status;
    if (!STATUSES[code]) invalidStatuses.add(`${screen}: ${code}`);
    return { code: STATUSES[code] ? code : 'todo', note: typeof raw === 'object' ? raw.note ?? '' : '', ...STATUSES[STATUSES[code] ? code : 'todo'] };
  }
  // Un état peut avoir son propre statut (« e2e »: "todo" dans un écran « e2 »: "change") ; sinon, celui de l'écran.
  // Dans un écran à faire évoluer, un état sans statut propre est livré : seuls les états ajoutés ou retouchés en ont un.
  function stateStatus(feature, section, screenStatus) {
    if (!tracking || !section.id || section.id === section.screen) return screenStatus;
    if (feature.status?.[section.id] !== undefined) return statusOf(feature, section.id);
    return screenStatus?.code === 'change' ? statusOf(feature, section.id, 'done') : screenStatus;
  }

  // ---------- Lecture des fonctionnalités ----------
  // Sources HTML d'un genre qui s'écrit en MDX (état, en-tête, règles, points ouverts, journal) : refusées
  const htmlSources = [];
  // Brief du projet (sources/brief.mdx, facultatif) : contexte, objectifs, périmètre, contraintes, sur l'accueil
  const briefFile = join(root, 'sources', 'brief.mdx');
  const brief = existsSync(briefFile) ? parseMdx(read(briefFile), 'brief.mdx') : null;
  const features = site.features.map((name) => {
    const dir = join(root, 'sources', name);
    const feature = { name, ...JSON.parse(read(join(dir, 'feature.json'), '{}')) };
    const files = readdirSync(dir)
      .filter((f) => /^\d+-.*\.(?:html|mdx)$/.test(f))
      .sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b));
    htmlSources.push(...files.filter((f) => f.endsWith('.html') && mdxKind(f.replace(/\.html$/, '.mdx'))).map((f) => `${name}/${f}`));
    // En-tête : 000-header.mdx (mdx.mjs)
    const headerFile = files.find((f) => /^0+-/.test(f));
    feature.header = '';
    if (headerFile?.endsWith('.mdx')) {
      const doc = parseMdx(read(join(dir, headerFile)), `${name}/${headerFile}`);
      feature.header = withSource(renderMdx(doc), `${name}/${headerFile}`);
      feature.headerMdx = partsOf(doc);
      feature.journeys = doc.journeys;
    }
    let stateSeen = false;
    feature.sections = files.filter((f) => !/^0+-/.test(f)).map((f) => {
      // Source MDX (mdx.mjs) : section d'index (règles, points ouverts, journal), dont l'ancre est le genre, ou état
      // d'écran, texte dans la source et maquettes dans <id>/desktop.html et <id>/mobile.html
      if (f.endsWith('.mdx')) {
        const doc = parseMdx(read(join(dir, f)), `${name}/${f}`);
        // Chaque règle affiche son identifiant (RF-DEMA-01), que citent le code, les tests et les tickets
        if (doc.kind === 'regles') doc.rules = withRuleIds(doc.rules, name);
        if (doc.kind !== 'state') return { file: f, id: doc.kind, screen: null, html: withSource(renderMdx(doc), `${name}/${f}`), mdx: partsOf(doc), doc };
        if (f.replace(/^\d+-|\.mdx$/g, '') !== doc.data.id) throw new Error(`${name}/${f}: id "${doc.data.id}" differs from the file name (expected NNN-${doc.data.id}.mdx).`);
        const frames = loadFrames(doc, dir, `${name}/${f}`);
        // Formats permis par la cible du produit : pas de maquette desktop pour une application mobile
        const allowed = PLATFORMS[site.platform];
        const outside = frames.find((frame) => !allowed.includes(frame.size));
        if (outside) throw new Error(`${name}/${f}: ${outside.src} is a ${outside.size} mockup, but the product target (sources/site.json → platform: "${site.platform}") only has ${allowed.join(', ')} mockups.`);
        let section = renderMdx(doc, frames);
        // Comme dans le gabarit, le premier état de la fonctionnalité, juste après les règles, est moins espacé (mt-10)
        if (!stateSeen) section = section.replace(/^(<section\b[^>]*\bclass=")mt-16\b/, '$1mt-10');
        stateSeen = true;
        const html = withSource(section, `${name}/${f}`);
        return { file: f, id: doc.data.id, screen: doc.data.id.match(/^e\d+/)[0], html, mdx: partsOf(doc, frames), doc, frames };
      }
      // Section libre en HTML (écarts…). La source de chaque section est inscrite dans la page (data-source) : un
      // retour de relecture la cite.
      const html = withSource(read(join(dir, f)).trim(), `${name}/${f}`);
      const id = html.match(/^<section\b[^>]*\bid="([^"]+)"/)?.[1] ?? f.replace(/^\d+-|\.html$/g, '');
      const screen = id.match(/^e(\d+)/i)?.[0].toLowerCase() ?? null;
      if (screen) stateSeen = true;
      return { file: f, id, screen, html };
    });
    feature.style = read(join(dir, 'style.css')).trim();
    feature.templates = extractTemplates(read(join(dir, 'templates.html')));
    feature.allTemplates = [...sharedTemplates.filter((t) => !feature.templates.some((l) => l.id === t.id)), ...feature.templates];
    // Pages d'écran : sections regroupées par numéro d'écran, dans l'ordre d'apparition
    feature.pages = [];
    for (const s of feature.sections.filter((s) => s.screen)) {
      let page = feature.pages.find((p) => p.screen === s.screen);
      if (!page) feature.pages.push((page = { screen: s.screen, sections: [] }));
      page.sections.push(s);
    }
    for (const page of feature.pages) {
      const h2 = page.sections[0].html.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? '';
      const full = stripTags(h2.replace(/<span\b[^>]*>[\s\S]*?<\/span>/g, ''));
      page.title = feature.screens?.[page.screen] ?? full.split(/\s[:·–—]\s/)[0] ?? page.screen.toUpperCase();
      page.path = `${name}/${page.screen}.html`;
      page.status = statusOf(feature, page.screen);
      page.states = page.sections.map((s) => ({ id: s.id, title: stripTags((s.html.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? '').replace(/<span\b[^>]*>[\s\S]*?<\/span>/g, '')) }));
      for (const s of page.sections) s.status = stateStatus(feature, s, page.status);
    }
    // Statut d'un écran ou d'un état qui n'existe plus (renommé, retiré) : il vit à part des sources et ne suit pas
    if (tracking)
      for (const id of Object.keys(feature.status ?? {}))
        if (!feature.pages.some((p) => p.screen === id || p.sections.some((s) => s.id === id))) orphanStatuses.add(`${name}/${id}`);
    feature.indexPath = `${name}/index.html`;
    // Parcours cliquable : une page qui enchaîne les maquettes de la fonctionnalité (data-goto)
    feature.flowPath = feature.sections.some((s) => s.frames?.length) ? `${name}/parcours.html` : null;
    return feature;
  });
  if (htmlSources.length) {
    const list = htmlSources.length > 6 ? [...htmlSources.slice(0, 5), `${htmlSources.length - 5} more`] : htmlSources;
    throw new Error(
      `HTML sources no longer read since ui-specs 4.0.0 (screen states, header, rules, open points and journal are written in MDX): ${list.join(', ')}.\n` +
        `Convert the project with ui-specs 4.x, pages unchanged (to-mdx.mjs, https://github.com/fpasquet/specfirst/tree/9ce88a5/skills/ui-specs).`,
    );
  }

  // ---------- Réécriture des liens ----------
  const anchorPage = new Map(); // id → page (chemin depuis la racine du site)
  const featurePage = new Map(); // nom de l'ancien document (connexion.html) → index de la fonctionnalité
  const duplicates = new Set();
  for (const feature of features) {
    if (feature.output) featurePage.set(feature.output, feature.indexPath);
    featurePage.set(`${feature.name}.html`, feature.indexPath);
    for (const s of feature.sections) {
      // Les ancres de section non-écran (ouverts, journal…) se répètent d'une fonctionnalité à l'autre : seules les ancres d'écran doivent être uniques
      if (s.screen && anchorPage.has(s.id)) duplicates.add(`${s.id} (${feature.name} and ${anchorPage.get(s.id).split('/')[0]})`);
      if (s.screen || !anchorPage.has(s.id)) anchorPage.set(s.id, s.screen ? `${feature.name}/${s.screen}.html` : feature.indexPath);
    }
    // Renvoi vers un écran entier (« #e9 ») : sa page, quand aucun état ne porte déjà cet identifiant
    for (const p of feature.pages) if (!anchorPage.has(p.screen)) anchorPage.set(p.screen, p.path);
  }
  // ---------- Parcours cliquable ----------
  // data-goto="e2b" sur un élément de maquette : l'état affiché au clic dans parcours.html. La cible est un état, ou un
  // écran (son premier état), de la fonctionnalité ou d'une autre ; une cible inconnue est signalée.
  const flowTarget = new Map(); // identifiant d'état ou d'écran → fonctionnalité
  for (const feature of features)
    for (const p of feature.pages) for (const id of [p.screen, ...p.sections.filter((s) => s.frames?.length).map((s) => s.id)]) if (!flowTarget.has(id)) flowTarget.set(id, feature);
  const unknownGoto = new Set();
  for (const feature of features) {
    feature.flowExternal = {}; // cible d'une autre fonctionnalité → sa page de parcours
    const sources = [
      ...feature.sections.flatMap((s) => (s.frames ?? []).map((f) => ({ where: `${feature.name}/${f.src}`, html: f.html }))),
      ...feature.allTemplates.map((t) => ({ where: `<template id="${t.id}">`, html: t.html })),
    ];
    for (const { where, html } of sources)
      for (const [, id] of html.matchAll(/\bdata-goto="([^"]*)"/g)) {
        const target = flowTarget.get(id);
        if (!target?.flowPath) unknownGoto.add(`${id || '(empty)'} (${where})`);
        else if (target !== feature) feature.flowExternal[id] = relativeTo(`${feature.name}/parcours.html`, target.flowPath);
      }
  }
  // Écrans qu'aucun clic n'atteint depuis le premier écran de leur fonctionnalité : le parcours ne les montre jamais.
  // Le contrôle porte sur les écrans, pas les états : un état vide ou d'erreur s'atteint par les données, pas d'un clic.
  // Seules les fonctionnalités qui emploient data-goto sont contrôlées.
  const screenOf = (id) => id.match(/^e\d+/i)?.[0].toLowerCase();
  const flowFeatures = features.filter((f) => f.flowPath);
  const linksOf = new Map(); // écran → écrans qu'il ouvre (maquettes de ses états et coquilles qu'elles emploient)
  const usesGoto = new Set();
  for (const feature of flowFeatures)
    for (const s of feature.sections.filter((x) => x.frames?.length && x.screen)) {
      const html = s.frames.map((f) => [f.html, ...usedTemplates(f.html, feature.allTemplates).map((t) => t.html)].join('\n')).join('\n');
      const targets = [...html.matchAll(/\bdata-goto="([^"]*)"/g)].map((m) => screenOf(m[1])).filter((id) => id && flowTarget.get(id)?.flowPath);
      if (targets.length) usesGoto.add(feature);
      linksOf.set(s.screen, [...(linksOf.get(s.screen) ?? []), ...targets]);
    }
  const reached = new Set();
  const queue = flowFeatures.map((f) => f.sections.find((x) => x.frames?.length && x.screen)?.screen).filter(Boolean);
  while (queue.length) {
    const screen = queue.shift();
    if (reached.has(screen)) continue;
    reached.add(screen);
    queue.push(...(linksOf.get(screen) ?? []));
  }
  const unreachableScreens = [...usesGoto].flatMap((f) => [...new Set(f.sections.filter((x) => x.frames?.length && x.screen).map((x) => x.screen))].filter((id) => !reached.has(id)).map((id) => `${f.name}/${id}`));

  // Ancre d'écran ou d'état (« #e13 », « #e13b ») : un lien vers un écran qui n'existe pas (retiré, renuméroté) est signalé
  const screenAnchor = (anchor) => /^#e\d+[a-z]?$/i.test(anchor ?? '');
  const hasPropositions = existsSync(join(root, 'propositions.html'));
  // Images : « assets/… » dans les sources, chemin relatif à la page dans le site ; citées → copiées
  const assetsDir = options.assetsDir ?? (site.assets ? resolve(root, site.assets) : join(root, 'assets'));
  const usedAssets = new Map(); // chemin dans assets/ → première page qui le cite
  const rewriteAssets = (html, pagePath) =>
    html.replace(/(\b(?:src|href|poster)=["']|url\(["']?)assets\/([^"')?#\s]+)/g, (match, prefix, path) => {
      if (path.split('/').includes('..')) return match;
      if (!usedAssets.has(path)) usedAssets.set(path, pagePath);
      return `${prefix}${relativeTo(pagePath, `assets/${path}`)}`;
    });
  const unresolved = new Set();
  // Balises de structure non fermées dans le contenu d'une page (un <header> ouvert avale tout ce qui suit)
  const unbalanced = new Set();
  const checkStructure = (path, html) => {
    const text = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<script\b[\s\S]*?<\/script>/gi, '');
    for (const tag of ['header', 'section', 'div', 'table', 'template', 'aside', 'main', 'nav']) {
      const opened = (text.match(new RegExp(`<${tag}[\\s>]`, 'gi')) ?? []).length;
      const closed = (text.match(new RegExp(`</${tag}>`, 'gi')) ?? []).length;
      if (opened !== closed) unbalanced.add(`${path} (<${tag}> ${opened} opened, ${closed} closed)`);
    }
  };
  // Ancres hors écran (ouverts, journal, regles…) de chaque fonctionnalité : elles se répètent d'une fonctionnalité à l'autre
  const featureAnchors = new Map(features.map((feature) => [feature.indexPath, new Set(feature.sections.filter((s) => !s.screen).map((s) => s.id))]));
  // pagePath : page du site complet où la source s'affiche ; fromPath : page où le lien est écrit, quand elle est
  // ailleurs (vue partielle, dans un sous-dossier du site) : le lien vise alors toujours la page du site complet.
  function rewriteLinks(html, pagePath, fromPath = pagePath) {
    const ownIndex = `${pagePath.split('/')[0]}/index.html`;
    return html.replace(/href="([\w.-]+\.html)?(#[\w-]+)?"/g, (link, file, anchor) => {
      if (!file && !anchor) return link;
      if (file === 'propositions.html' && hasPropositions) return `href="${relativeTo(fromPath, 'propositions.html')}${anchor ?? ''}"`;
      // Identité : la page générée, depuis « #identite » comme depuis « identite.html »
      if (file === 'identite.html' || (anchor === '#identite' && (!file || featurePage.has(file)))) return `href="${relativeTo(fromPath, 'identite.html')}"`;
      let target;
      const id = anchor?.slice(1);
      // « chat.html#ouverts » vise l'index de cette fonctionnalité-là, « #ouverts » celui de la fonctionnalité de la page : jamais la première qui porte l'ancre
      const featureIndex = file ? featurePage.get(file) : ownIndex;
      if (anchor && featureIndex && featureAnchors.get(featureIndex)?.has(id)) target = featureIndex;
      else if (anchor && anchorPage.has(id) && (!file || featurePage.has(file))) target = anchorPage.get(id);
      else if (screenAnchor(anchor)) {
        unresolved.add(`${file ?? ''}${anchor} (in ${pagePath}, unknown screen)`);
        return link;
      } else if (file && featurePage.has(file)) target = featurePage.get(file);
      else if (file) {
        unresolved.add(`${file}${anchor ?? ''} (in ${pagePath})`);
        return link;
      } else return fromPath === pagePath ? link : `href="${relativeTo(fromPath, pagePath)}${anchor}"`; // ancre propre à la page (section non découpée)
      if (target === pagePath && fromPath === pagePath) return `href="${anchor ?? '#'}"`;
      return `href="${relativeTo(fromPath, target)}${anchor ?? ''}"`;
    });
  }

  // ---------- Gabarit de page ----------
  function usedTemplates(html, available) {
    const byId = new Map(available.map((t) => [t.id, t]));
    const used = new Set();
    const queue = [...html.matchAll(/data-use="([^"]+)"/g)].map((m) => `tpl-${m[1]}`);
    while (queue.length) {
      const id = queue.shift();
      if (used.has(id) || !byId.has(id)) continue;
      used.add(id);
      for (const m of byId.get(id).html.matchAll(/data-use="([^"]+)"/g)) queue.push(`tpl-${m[1]}`);
    }
    return available.filter((t) => used.has(t.id));
  }
  function renderPage({ title, fonts, featureStyle = '', templates = [], body }) {
    // daisyUI : seulement les feuilles des composants que la page emploie (maquettes et calques réutilisés)
    const daisyuiFiles = daisyui ? daisyuiComponents(`${body}\n${templates.map((t) => t.html).join('\n')}`) : [];
    const pageTheme = `${daisyui ? daisyuiTheme(theme, daisyuiOverrides) : theme}${reference.themes.length ? `\n${themeCss(reference.themes)}` : ''}`;
    return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="specs-ui-template" content="${version}">
<!-- Page construite par build.mjs (skill ui-specs) depuis les sources : modifier les sources, pas ce fichier. -->
<title>${title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
${fonts ? `<link rel="stylesheet" href="${fonts}">\n` : ''}${daisyuiFiles.length ? `${daisyuiHead(daisyui, daisyuiFiles)}\n` : ''}<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.1.13"></script>
<script src="https://cdn.jsdelivr.net/npm/lucide@0.469.0/dist/umd/lucide.min.js"></script>
<style type="text/tailwindcss">
  /* ===== 1. Identité du produit : tokens.css ===== */
  ${pageTheme.replace(/\n/g, '\n  ')}
${featureStyle ? `\n  /* ===== CSS propre à la fonctionnalité (style.css) ===== */\n  ${featureStyle.replace(/\n/g, '\n  ')}\n` : ''}
  ${chrome}
</style>
</head>
<body>
<div id="page" class="mx-auto max-w-[1400px] px-4 pt-6 pb-24 sm:px-6">
${body}
</div>

${templates.map((t) => t.html).join('\n\n')}

${finalScript}
</body>
</html>
`;
  }
  function featureNav(feature, pagePath) {
    const rel = (to) => relativeTo(pagePath, to);
    return `<nav aria-label="Écrans de la fonctionnalité" class="sticky top-[env(safe-area-inset-top,0px)] z-40 -mx-4 mb-6 flex flex-wrap items-center gap-2 bg-doc-bg/95 px-4 py-2.5 backdrop-blur sm:-mx-6 sm:px-6">
  <a href="${rel('index.html')}" class="text-sm text-doc-muted hover:text-doc-accent">${site.title}</a><span class="text-doc-muted">/</span>
  ${chip(rel(feature.indexPath), feature.label ?? feature.name, pagePath === feature.indexPath)}
  ${feature.pages.map((p) => chip(rel(p.path), `${p.status ? `${statusDot(p.status)} ` : ''}${p.screen.toUpperCase()} · ${p.title}`, pagePath === p.path)).join('\n  ')}${feature.flowPath ? `\n  <span class="ml-auto">${chip(rel(feature.flowPath), '▶ Parcours')}</span>` : ''}
</nav>`;
  }
  // Liens « Parcourir » vers parcours.html : au bout de chaque parcours de l'en-tête (sa première étape), et dans le
  // titre de chaque état maquetté (son premier cadre)
  const PARCOURIR = 'text-sm font-semibold text-doc-accent hover:underline';
  function withJourneyLinks(feature, html) {
    if (!feature.flowPath || !feature.journeys?.length) return html;
    let i = 0;
    return html.replace(/(<div class="flex flex-wrap items-center gap-1\.5"><span class="w-40 text-sm text-doc-muted">[\s\S]*?)(<\/div>)/g, (row, start, end) => {
      const id = feature.journeys[i++]?.steps.find((step) => step.href)?.href.match(/^#(e\d+[\w-]*)$/)?.[1];
      return id && flowTarget.get(id) === feature ? `${start}<a href="${relativeTo(feature.indexPath, feature.flowPath)}#${id}" class="ml-2 ${PARCOURIR}">▶ Parcourir</a>${end}` : row;
    });
  }
  // Format montré d'abord : le téléphone pour une application mobile, sinon le desktop (ou le premier cadre)
  const flowSize = site.platform === 'mobile' ? 'mobile' : 'desktop';
  const firstFrame = (s) => s.frames.find((f) => f.size === flowSize && !f.variant) ?? s.frames[0];
  const withFlowLink = (feature, s, html) =>
    feature.flowPath && s.frames?.length ? html.replace('</h2>', `<a href="parcours.html#${s.id}-${firstFrame(s).key}" class="ml-auto font-doc font-normal ${PARCOURIR.replace('font-semibold ', '')}">▶ Parcourir</a></h2>`) : html;
  // Page de parcours : un cadre à la fois, réduit à la fenêtre ; le script du gabarit suit les data-goto au clic
  const SIZE_LABELS = { desktop: 'Desktop', tablet: 'Tablette', mobile: 'Mobile' };
  const attr = (text) => esc(text).replace(/"/g, '&quot;');
  const stateLabel = (id) => id.replace(/^e/, 'E').replace(/-[a-z0-9]+/g, (x) => x.toUpperCase());
  function flowBody(feature) {
    const steps = feature.pages.flatMap((p) =>
      p.sections.flatMap((s) =>
        (s.frames ?? []).map((f) => {
          const label = [SIZE_LABELS[f.size], f.label ?? f.variant].filter(Boolean).join(' · ');
          const title = `${stateLabel(s.id)} · ${p.states.find((x) => x.id === s.id)?.title ?? p.title}`;
          const data = { step: `${s.id}-${f.key}`, state: s.id, screen: p.screen, size: f.size, variant: f.variant, label, title, spec: `${relativeTo(feature.flowPath, p.path)}#${s.id}`, w: f.width, h: f.height };
          const attrs = Object.entries(data).filter(([, v]) => v).map(([k, v]) => ` data-${k}="${attr(v)}"`).join('');
          return `    <div${attrs} hidden>\n${f.html.replace(/\bdata-frame="/, 'data-flow-frame="').replace(/^(?=.)/gm, '      ')}\n    </div>`;
        }),
      ),
    );
    const button = 'rounded-full border border-doc-line bg-doc-card px-3 py-1 text-sm hover:border-doc-accent disabled:opacity-40 disabled:hover:border-doc-line aria-pressed:border-doc-accent aria-pressed:font-semibold aria-pressed:text-doc-accent';
    return `<div data-flow data-size="${flowSize}" data-external="${attr(JSON.stringify(feature.flowExternal))}" class="fixed inset-0 z-50 flex flex-col bg-doc-bg">
  <nav aria-label="Parcours" class="flex flex-wrap items-center gap-2 border-b border-doc-line bg-doc-card px-4 py-2">
    <a href="${relativeTo(feature.flowPath, 'index.html')}" class="text-sm text-doc-muted hover:text-doc-accent">${site.title}</a><span class="text-doc-muted">/</span>
    <a href="${relativeTo(feature.flowPath, feature.indexPath)}" class="text-sm text-doc-muted hover:text-doc-accent">${feature.label ?? feature.name}</a><span class="text-doc-muted">/</span>
    <span class="text-sm font-semibold">Parcours</span>
    <span data-flow-title class="ml-2 text-sm"></span>
    <span class="ml-auto flex flex-wrap items-center gap-2">
      <button type="button" data-flow-back class="${button}" disabled>← Retour</button>
      <span data-flow-frames class="flex flex-wrap gap-2"></span>
      <button type="button" data-flow-zones aria-pressed="false" class="${button}">Zones cliquables</button>
      <a data-flow-spec href="${relativeTo(feature.flowPath, feature.indexPath)}" class="${button}">Voir la spec</a>
    </span>
  </nav>
  <div data-flow-stage class="grid min-h-0 flex-1 place-items-center overflow-hidden p-4">
${steps.join('\n')}
  </div>
  <p class="border-t border-doc-line px-4 py-1.5 text-xs text-doc-muted">Un clic dans l'écran suit l'élément cliqué ; un clic à côté montre les zones cliquables. Retour arrière : écran précédent. Échap : la spec de l'écran.</p>
</div>`;
  }

  // ---------- Génération ----------
  const pages = new Map(); // chemin → html
  for (const feature of features) {
    // Index de la fonctionnalité : en-tête, liste des écrans, sections hors écran
    // Une fonctionnalité sans écran (revue, décisions à prendre) ne montre que ses sections
    const screenList = !feature.pages.length ? '' : `<section id="ecrans" class="mt-10 scroll-mt-16">
  <h2 class="text-xl font-semibold">Écrans de la fonctionnalité</h2>
  ${tracking ? `<p class="mt-1 text-sm text-doc-muted">Implémentation : ${progress(feature.pages)}</p>` : ''}
  <ol class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    ${feature.pages.map((p) => `<li class="rounded-xl border border-doc-line bg-doc-card px-4 py-3"><a href="${relativeTo(feature.indexPath, p.path)}" class="font-semibold hover:text-doc-accent"><span class="font-mono text-sm text-doc-accent">${p.screen.toUpperCase()}</span> ${p.title}</a>${p.status ? ` ${statusBadge(p.status)}` : ''}${p.status?.note ? `<p class="mt-1 text-sm text-doc-gap">${p.status.note}</p>` : ''}<ul class="mt-1 text-sm text-doc-muted">${p.states.map((s) => `<li><a href="${relativeTo(feature.indexPath, p.path)}#${s.id}" class="hover:text-doc-accent"><span class="font-mono">${s.id.toUpperCase()}</span> ${s.title}</a></li>`).join('')}</ul></li>`).join('\n    ')}
  </ol>
</section>`;
    // Seul le contenu issu des sources est réécrit ; la navigation générée a déjà des liens relatifs
    const indexBody = [featureNav(feature, feature.indexPath), withJourneyLinks(feature, rewriteLinks(feature.header, feature.indexPath)), screenList, ...feature.sections.filter((s) => !s.screen).map((s) => rewriteLinks(s.html, feature.indexPath))].join('\n\n');
    checkStructure(feature.indexPath, indexBody);
    pages.set(feature.indexPath, renderPage({ title: `${feature.title ?? feature.label}`, fonts: feature.fonts, featureStyle: feature.style, templates: usedTemplates(indexBody, feature.allTemplates), body: indexBody }));
    // Une page par écran
    feature.pages.forEach((p, i) => {
      const prev = feature.pages[i - 1];
      const next = feature.pages[i + 1];
      const pager = `<div class="mt-16 flex justify-between gap-4 border-t border-doc-line pt-4 text-sm">${prev ? `<a href="${relativeTo(p.path, prev.path)}" class="hover:text-doc-accent">← ${prev.screen.toUpperCase()} · ${prev.title}</a>` : '<span></span>'}${next ? `<a href="${relativeTo(p.path, next.path)}" class="hover:text-doc-accent">${next.screen.toUpperCase()} · ${next.title} →</a>` : '<span></span>'}</div>`;
      const body = [featureNav(feature, p.path), statusNote(p.status), ...p.sections.map((s) => withFlowLink(feature, s, withStatus(rewriteLinks(s.html, p.path), s.status))), pager].filter(Boolean).join('\n\n');
      checkStructure(p.path, body);
      pages.set(p.path, renderPage({ title: `${p.screen.toUpperCase()} · ${p.title} · ${site.title}`, fonts: feature.fonts, featureStyle: feature.style, templates: usedTemplates(body, feature.allTemplates), body }));
    });
    if (feature.flowPath) {
      const body = flowBody(feature);
      checkStructure(feature.flowPath, body);
      pages.set(feature.flowPath, renderPage({ title: `Parcours · ${feature.label ?? feature.name} · ${site.title}`, fonts: feature.fonts, featureStyle: feature.style, templates: usedTemplates(body, feature.allTemplates), body }));
    }
  }
  // Changements à venir, sur l'accueil : ce que les specs annoncent et que l'application n'a pas encore. Avec le statut
  // d'implémentation, les écrans et les états non livrés (statut, note) ; sans lui, les états marqués Nouveau ou Modifié.
  // Par fonctionnalité, avec le ticket de chaque écran s'il a été créé, et la dernière entrée du journal des specs.
  const mark = (label) => `<span data-mark="${label === 'Nouveau' ? 'new' : 'changed'}" class="rounded bg-${label === 'Nouveau' ? 'doc-new' : 'doc-changed'}/15 px-1.5 py-0.5 font-doc text-xs font-semibold text-${label === 'Nouveau' ? 'doc-new' : 'doc-changed'}">${label}</span>`;
  const ticketLink = (t) => (t ? ` <a${t.url ? ` href="${esc(t.url)}"` : ''} class="font-mono text-xs text-doc-muted hover:text-doc-accent">${esc(t.ref)}</a>` : '');
  function upcomingOf(feature) {
    const ticketOf = (screen) => [...(feature.tickets ?? [])].reverse().find((t) => (screen ? t.screens?.includes(screen) : !t.screens?.length));
    const items = feature.pages.flatMap((p) => {
      if (tracking) {
        if (p.status.code === 'done') return [];
        const states = p.status.code === 'change' ? p.sections.filter((s) => s.id !== p.screen && s.status && s.status.code !== 'done').map((s) => ({ id: s.id, badge: statusBadge(s.status), title: p.states.find((x) => x.id === s.id)?.title })) : [];
        return [{ page: p, badge: statusBadge(p.status), note: p.status.note, isNew: p.status.code === 'todo' && !p.status.note, states }];
      }
      const marked = p.sections.filter((s) => ['Nouveau', 'Modifié'].includes(s.doc?.data.badge));
      if (!marked.length) return [];
      const isNew = marked.length === p.sections.length && marked.every((s) => s.doc.data.badge === 'Nouveau');
      return [{ page: p, badge: mark(isNew ? 'Nouveau' : 'Modifié'), note: '', isNew, states: isNew ? [] : marked.map((s) => ({ id: s.id, badge: mark(s.doc.data.badge), title: p.states.find((x) => x.id === s.id)?.title })) }];
    });
    if (!items.length) return '';
    const link = (p, anchor = '') => `<a href="${p.path}${anchor}" class="hover:text-doc-accent"><span class="font-mono">${(anchor.slice(1) || p.screen).toUpperCase()}</span> ${anchor ? p.states.find((x) => `#${x.id}` === anchor)?.title ?? '' : p.title}</a>`;
    // Fonctionnalité entièrement nouvelle : ses écrans sur une ligne, plutôt qu'une liste
    const allNew = items.length > 1 && items.length === feature.pages.length && items.every((i) => i.isNew);
    const list = allNew
      ? `<p class="mt-2 text-sm">${mark('Nouveau')} Nouvelle fonctionnalité, ${items.length} écrans : ${items.map((i) => `${link(i.page)}${ticketLink(ticketOf(i.page.screen))}`).join(' · ')}</p>`
      : `<ul class="mt-2 flex flex-col gap-1.5 text-sm">${items.map((i) => `<li>${i.badge} ${link(i.page)}${ticketLink(ticketOf(i.page.screen))}${i.note ? `<span class="text-doc-muted"> : ${i.note}</span>` : ''}${i.states.length ? `<ul class="mt-1 ml-4 flex flex-col gap-1">${i.states.map((st) => `<li>${st.badge} ${link(i.page, `#${st.id}`)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>`;
    const journal = feature.sections.find((s) => s.id === 'journal');
    const latest = journal?.html.match(/<li\b[^>]*>([\s\S]*?)<\/li>/)?.[1];
    return `<li class="rounded-xl border border-doc-line bg-doc-card px-5 py-4"><a href="${feature.indexPath}" class="text-lg font-semibold hover:text-doc-accent">${feature.label ?? feature.name}</a>${ticketLink(ticketOf(null))}
      ${list}${latest ? `
      <div class="mt-3 border-t border-doc-line pt-2 text-sm"><p class="font-mono text-xs font-medium tracking-wider text-doc-muted uppercase">Dernière itération des specs</p>${rewriteLinks(latest, feature.indexPath, 'index.html')}</div>` : ''}</li>`;
  }
  const upcomingCards = features.map(upcomingOf).filter(Boolean);
  const upcoming = upcomingCards.length
    ? `<section id="a-venir" class="mt-8">
  <h2 class="text-xl font-semibold">Changements à venir</h2>
  <p class="mt-1 text-sm text-doc-muted">${tracking ? "Ce que les specs annoncent et que l'application n'a pas encore : écrans à développer, en cours, à faire évoluer, et écarts." : 'Les écrans et les états marqués « Nouveau » ou « Modifié » dans les specs.'}</p>
  <ol class="mt-3 flex flex-col gap-4">
    ${upcomingCards.join('\n    ')}
  </ol>
</section>`
    : '';
  // Accueil du projet
  const homeBody = `<header>
  <p class="font-mono text-xs font-medium tracking-wider text-doc-accent uppercase">${site.title} · Specs UI</p>
  <h1 class="mt-1 text-3xl font-semibold tracking-tight text-balance">${site.heading ?? site.title}</h1>
  ${[site.intro ?? []].flat().map((paragraph) => `<p class="mt-4 text-doc-muted">${paragraph}</p>`).join('\n  ')}
</header>
${tracking ? `<p class="mt-6 text-sm text-doc-muted"><b class="font-semibold text-doc-fg">Implémentation</b> : ${progress(features.flatMap((l) => l.pages))}</p>` : ''}
<p class="mt-6 flex flex-wrap gap-2">${hasPropositions ? `<a href="propositions.html" class="rounded-full border border-doc-line bg-doc-card px-3 py-1 text-sm hover:border-doc-accent">Propositions d'interface et décision →</a>` : ''}<a href="identite.html" class="rounded-full border border-doc-line bg-doc-card px-3 py-1 text-sm hover:border-doc-accent">Identité visuelle →</a></p>
${brief ? `${rewriteLinks(renderMdx(brief), 'index.html')}
` : ''}${upcoming}
<section id="fonctionnalites" class="mt-8">
  <h2 class="text-xl font-semibold">Fonctionnalités</h2>
  <ol class="mt-3 grid gap-4 md:grid-cols-2">
    ${features.map((feature) => `<li class="rounded-xl border border-doc-line bg-doc-card px-5 py-4"><a href="${feature.indexPath}" class="text-lg font-semibold hover:text-doc-accent">${feature.label ?? feature.name}</a>${feature.pages.length ? `<p class="mt-1 text-sm text-doc-muted">${feature.pages.map((p) => `<a href="${p.path}" class="hover:text-doc-accent">${p.status ? `${statusDot(p.status)} ` : ''}${p.screen.toUpperCase()} ${p.title}</a>`).join(' · ')}</p>${tracking ? `<p class="mt-2 text-sm text-doc-muted">Implémentation : ${progress(feature.pages)}</p>` : ''}` : feature.summary ? `<p class="mt-1 text-sm text-doc-muted">${feature.summary}</p>` : ''}</li>`).join('\n    ')}
  </ol>
</section>`;
  pages.set('index.html', renderPage({ title: `${site.title} · Specs UI`, fonts: features[0]?.fonts, body: homeBody }));
  // Identité visuelle, générée depuis tokens.css
  const identityNav = `<nav aria-label="Identité" class="sticky top-[env(safe-area-inset-top,0px)] z-40 -mx-4 mb-6 flex flex-wrap items-center gap-2 bg-doc-bg/95 px-4 py-2.5 backdrop-blur sm:-mx-6 sm:px-6">
  <a href="index.html" class="text-sm text-doc-muted hover:text-doc-accent">${site.title}</a><span class="text-doc-muted">/</span>
  ${chip('identite.html', 'Identité visuelle', true)}
</nav>`;
  pages.set('identite.html', renderPage({ title: `Identité visuelle · ${site.title}`, fonts: features[0]?.fonts, body: `${identityNav}\n\n${identityBody(theme, { title: site.title, hasPropositions, reference })}` }));

  // Budgets des specs (budgets.mjs) : taille au-delà de laquelle un écran ou une fonctionnalité se valide mal
  const { budgets, invalid: invalidBudgets } = budgetsOf(site);
  return {
    root, site, tracking, theme, brief, features, pages, reference, referenceSources, daisyui, daisyuiOverrides, hasPropositions, assetsDir, usedAssets, sharedTemplates,
    rewriteAssets, rewriteLinks, usedTemplates, renderPage, checkStructure,
    budgets: checkBudgets(features, budgets),
    warnings: { unresolved, unknownGoto, unreachableScreens, unbalanced, duplicates, invalidStatuses, orphanStatuses, invalidBudgets, contrast: contrastWarnings(reference.contrast) },
  };
}

// Note de statut en tête d'une page d'écran (écart, évolution…)
export const statusNote = (st) => (st?.note ? `<p class="mb-6 max-w-[100ch] rounded-xl border border-doc-line border-l-4 border-l-${st.color} bg-doc-card px-5 py-3 text-sm"><b class="font-semibold">${st.label}</b> · ${st.note}</p>` : '');
