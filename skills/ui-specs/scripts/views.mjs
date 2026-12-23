/**
 * Vues partielles du site de specs, construites par build.mjs à côté du site complet, dans un sous-dossier :
 *
 *   site/_changes/   changements depuis une référence git (revue d'une PR de specs) : seuls les états d'écran
 *                    ajoutés, modifiés, déplacés ou retirés, avec leur version d'avant (<écran>.before.html), et les
 *                    sections des index des fonctionnalités (règles, points ouverts, journal) qui ont changé ; une
 *                    maquette modifiée s'y montre avant et après, côte à côte, zones changées encadrées (frame-diff.mjs) ;
 *                    summary.md résume les changements en Markdown (commentaire de PR).
 *   site/_status/    écrans et états qui ne sont pas livrés (à développer, en cours, à faire évoluer, écarts).
 *
 * Les liens d'une vue mènent au site complet (même dossier site/) : la vue se déploie avec lui.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { STATUSES, chip, relativeTo, statusBadge, statusDot, statusNote, stripTags, validationBadge, validationNote, withStatus } from './site.mjs';
import { frameName, mdxReasons, mdxTextDiff, wordOps } from './mdx.mjs';
import { diffFrame, framesOf } from './frame-diff.mjs';
import { touchedBudgets } from './budgets.mjs';
import { validationText } from './validation.mjs';

export const VIEW_DIRS = ['_changes', '_status'];

// ---------- Git ----------
const git = (cwd, args, input) => execFileSync('git', args, { cwd, input, maxBuffer: 1 << 30, stdio: ['pipe', 'pipe', 'pipe'] });
const gitText = (cwd, args) => git(cwd, args).toString('utf8').trim();

/** Référence de comparaison : le point de départ de la branche (merge-base), comme le diff d'une PR. */
export function resolveBase(dir, ref) {
  try {
    gitText(dir, ['rev-parse', '--show-toplevel']);
  } catch {
    throw new Error(`${dir} is not in a git repository: --changes compares with a git reference.`);
  }
  let target = ref;
  if (!target) {
    try {
      target = gitText(dir, ['rev-parse', '--abbrev-ref', 'origin/HEAD']);
    } catch {
      target = ['origin/main', 'origin/master', 'main', 'master'].find((c) => {
        try {
          return Boolean(gitText(dir, ['rev-parse', '--verify', '--quiet', `${c}^{commit}`]));
        } catch {
          return false;
        }
      });
    }
    if (!target) throw new Error('No default branch found (origin/HEAD, origin/main, main): pass the reference, e.g. --changes origin/main.');
  }
  let sha;
  try {
    sha = gitText(dir, ['rev-parse', '--verify', `${target}^{commit}`]);
  } catch {
    throw new Error(`Unknown git reference "${target}" (fetch it first, e.g. git fetch origin main).`);
  }
  try {
    sha = gitText(dir, ['merge-base', sha, 'HEAD']);
  } catch {
    // Pas d'ancêtre commun (historiques sans lien) : la référence elle-même
  }
  // Une empreinte complète s'affiche en court
  return { ref: /^[0-9a-f]{40}$/.test(target) ? target.slice(0, 7) : target, sha, short: sha.slice(0, 7) };
}

/** Écrit dans dest les fichiers de dir (sources, tokens, propositions) tels qu'au commit sha. false s'il n'y en avait pas. */
export function extractTree(dir, sha, dest) {
  const prefix = gitText(dir, ['rev-parse', '--show-prefix']);
  const paths = git(dir, ['ls-tree', '-r', '-z', '--full-name', '--name-only', sha, '--', '.'])
    .toString('utf8')
    .split('\0')
    .filter((p) => p && p.startsWith(prefix))
    .filter((p) => !/^(site|captures|design-system)\//.test(p.slice(prefix.length)));
  if (!paths.some((p) => p === `${prefix}sources/site.json`)) return false;
  // Un seul processus git pour tous les fichiers : en-tête « <oid> blob <taille> », contenu, saut de ligne
  const out = git(dir, ['cat-file', '--batch'], paths.map((p) => `${sha}:${p}`).join('\n') + '\n');
  let pos = 0;
  for (const path of paths) {
    const eol = out.indexOf(10, pos);
    const header = out.subarray(pos, eol).toString('utf8');
    pos = eol + 1;
    const size = Number(header.split(' ')[2]);
    if (!header.includes(' blob ')) continue;
    const target = join(dest, path.slice(prefix.length));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, out.subarray(pos, pos + size));
    pos += size + 1;
  }
  return true;
}

// ---------- Éléments communs ----------
const KINDS = {
  added: { label: 'Ajouté', color: 'doc-new' },
  modified: { label: 'Modifié', color: 'doc-changed' },
  moved: { label: 'Déplacé', color: 'doc-accent' },
  removed: { label: 'Retiré', color: 'doc-gap' },
};
const kindBadge = (kind) => `<span data-change="${kind}" class="rounded bg-${KINDS[kind].color}/15 px-1.5 py-0.5 font-doc text-xs font-semibold text-${KINDS[kind].color}">${KINDS[kind].label}</span>`;
const link = (href, label) => `<a href="${href}" class="text-doc-accent hover:underline">${label}</a>`;
// Ne compte pas comme un changement : un commentaire, que la page n'affiche pas, ni un lien vers l'ancre d'un écran
// qui nomme ou non la page de sa fonctionnalité (« contexte.html#e20a » et « #e20a » se résolvent pareil : les ancres d'écran
// sont uniques dans le site, et regroup.mjs retire ce nom quand l'écran rejoint la fonctionnalité du lien)
const normalize = (html) => html
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\s+data-source="[^"]*"/g, '')
  .replace(/href="[\w-]+\.html(#e\d+[a-z0-9-]*)"/gi, 'href="$1"')
  .replace(/\s+/g, ' ')
  .trim();
const h2Text = (html) => stripTags((html.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? '').replace(/<span\b[^>]*>[\s\S]*?<\/span>/g, ''));
// Textes visibles d'une source (un par nœud de texte), pour dire ce qui a changé sans comparer les maquettes à l'œil
const decode = (s) => s.replace(/&nbsp;|&#160;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, "'").replace(/&amp;/g, '&');
const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const textsOf = (html) =>
  html
    .replace(/<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<svg\b[\s\S]*?<\/svg>/gi, '')
    // Balises de texte (lien, gras, code…) : la phrase reste d'un seul tenant
    .replace(/<\/?(?:a|b|strong|em|i|u|s|del|ins|span|code|kbd|small|abbr|mark|sup|sub|q|cite|time)\b[^>]*>/gi, '')
    .split(/<[^>]+>/)
    .map((t) => decode(t).replace(/\s+/g, ' ').trim())
    .filter((t) => t && /[\p{L}\p{N}]/u.test(t));
/** Textes retirés et ajoutés entre deux versions (plus longue sous-suite commune ; null si trop long à comparer). */
export function textDiff(before, after) {
  const a = textsOf(before);
  const b = textsOf(after);
  if (a.length * b.length > 4e6) return null;
  const n = a.length, m = b.length;
  const lcs = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const removed = [], added = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) (i++, j++);
    else if (lcs[i + 1][j] >= lcs[i][j + 1]) removed.push(a[i++]);
    else added.push(b[j++]);
  }
  removed.push(...a.slice(i));
  added.push(...b.slice(j));
  return { removed, added };
}
// Un texte modifié sur deux lignes, avant et après, avec les mots retirés et ajoutés surlignés
function changedPair({ before, after }) {
  const ops = wordOps(before, after);
  const side = (keep, cls) =>
    ops
      .filter((o) => o.op === 'same' || o.op === keep)
      .map((o, k, list) => {
        // Un espace seul entre deux passages changés en fait partie : le passage se lit d'un tenant
        const between = o.op === 'same' && !/\S/.test(o.text) && list[k - 1]?.op === keep && list[k + 1]?.op === keep;
        return o.op === keep || between ? `<${keep} class="${cls}">${escapeHtml(o.text)}</${keep}>` : escapeHtml(o.text);
      })
      .join('')
      .replace(new RegExp(`</${keep}><${keep} class="${cls}">`, 'g'), '');
  return `<li class="text-doc-muted"><span aria-hidden="true" class="font-mono text-doc-gap">− </span>${side('del', 'rounded-sm bg-doc-gap/15 text-doc-gap')}</li><li class="text-doc-muted"><span aria-hidden="true" class="font-mono text-doc-new">+ </span>${side('ins', 'rounded-sm bg-doc-new/15 text-doc-new no-underline')}</li>`;
}
const plural = (k, word) => `${k} ${word}${k > 1 ? 's' : ''}`;
// Sources MDX des deux côtés : textes comparés champ par champ (titre, note, parcours, annotation, règle, point ouvert,
// entrée du journal), sans les maquettes
function textDiffBlock(before, after, beforeParts, afterParts) {
  const diff = beforeParts && afterParts ? mdxTextDiff(beforeParts, afterParts) : textDiff(before, after);
  const changed = diff?.changed ?? [];
  if (!diff || (!diff.removed.length && !diff.added.length && !changed.length)) return '';
  const items = [...changed.map(changedPair), ...diff.removed.map((t) => `<li class="text-doc-gap"><del>${escapeHtml(t)}</del></li>`), ...diff.added.map((t) => `<li class="text-doc-new">${escapeHtml(t)}</li>`)];
  const counts = [changed.length && plural(changed.length, 'modifié'), diff.removed.length && plural(diff.removed.length, 'retiré'), diff.added.length && plural(diff.added.length, 'ajouté')].filter(Boolean).join(', ');
  return `<details class="mb-4 max-w-[100ch] rounded-xl border border-doc-line bg-doc-card px-4 py-2 text-sm"${items.length <= 12 ? ' open' : ''}><summary class="cursor-pointer font-semibold">Textes modifiés · ${counts}</summary><ul class="mt-2 space-y-1">${items.join('')}</ul></details>`;
}
// Maquettes modifiées d'un état : version d'avant et version courante côte à côte, réduites à la largeur d'une colonne,
// les zones changées encadrées (frame-diff.mjs, data-diff que le gabarit met en évidence)
function frameCompare(id, beforeHtml, afterHtml) {
  const before = framesOf(beforeHtml);
  const blocks = [];
  for (const [name, a] of framesOf(afterHtml)) {
    const b = before.get(name);
    if (!b) continue;
    const d = diffFrame(b.html, a.html);
    if (!d.removed && !d.added) continue;
    const pane = (label, html, f, count) => {
      const scale = Math.min(1, Math.round((620 / f.width) * 1000) / 1000);
      // Copie du cadre : data-frame reste unique dans la page (capture.mjs, ?frame=)
      const frame = html.replace(/^(<[a-z]+\b[^>]*?)\sdata-frame="/i, '$1 data-frame-copy="');
      const body = scale < 1 ? `<div class="w-fit origin-top-left scale-[${scale}] [--diff-scale:${scale}]">${frame}</div>` : frame;
      return `<figure><figcaption class="mb-1.5 font-mono text-xs text-doc-muted">${label} · ${count ? plural(count, 'zone') : 'aucune zone'}</figcaption><div class="overflow-hidden rounded-lg border border-doc-line p-3"><div class="h-[${Math.round(f.height * scale)}px] w-[${Math.round(f.width * scale)}px]">${body}</div></div></figure>`;
    };
    blocks.push(`<div data-frame-diff="${name}" class="mb-4 w-fit max-w-full overflow-x-auto rounded-xl border border-doc-line bg-doc-card px-4 py-3"><p class="text-sm font-semibold">Maquette ${frameName(name.slice(id.length + 1))} modifiée <span class="font-normal text-doc-muted">· zones changées encadrées</span></p><div class="mt-3 flex flex-wrap items-start gap-4">${pane('Avant', d.before, b, d.removed)}${pane('Après', d.after, a, d.added)}</div></div>`);
  }
  return blocks.join('\n');
}
const statusText = (st) => (st ? `${st.label}${st.note ? ` (${stripTags(st.note)})` : ''}` : '');

function viewNav(ctx, { home, homeLabel, pagePath, feature, entries }) {
  const rel = (to) => relativeTo(pagePath, to);
  return `<nav aria-label="${homeLabel}" class="sticky top-[env(safe-area-inset-top,0px)] z-40 -mx-4 mb-6 flex flex-wrap items-center gap-2 bg-doc-bg/95 px-4 py-2.5 backdrop-blur sm:-mx-6 sm:px-6">
  <a href="${rel('index.html')}" class="text-sm text-doc-muted hover:text-doc-accent">${ctx.site.title}</a><span class="text-doc-muted">/</span>
  ${chip(rel(`${home}/index.html`), homeLabel, pagePath === `${home}/index.html`)}
  ${feature ? `<span class="text-doc-muted">/</span><span class="text-sm">${feature.label ?? feature.name}</span>` : ''}
  ${(entries ?? []).map((e) => chip(rel(e.path), e.label, pagePath === e.path)).join('\n  ')}
</nav>`;
}
function viewHeader(ctx, kicker, title, lines) {
  return `<header>
  <p class="font-mono text-xs font-medium tracking-wider text-doc-accent uppercase">${ctx.site.title} · ${kicker}</p>
  <h1 class="mt-1 text-3xl font-semibold tracking-tight text-balance">${title}</h1>
  ${lines.map((l) => `<p class="mt-3 text-doc-muted">${l}</p>`).join('\n  ')}
</header>`;
}

// ---------- Changements ----------
function stateMap(ctx) {
  const map = new Map();
  for (const feature of ctx.features)
    for (const page of feature.pages)
      for (const s of page.sections) {
        const templates = ctx.usedTemplates(s.html, feature.allTemplates);
        map.set(s.id, {
          feature, page, section: s, title: h2Text(s.html) || s.id.toUpperCase(),
          markup: normalize(s.html), parts: s.mdx ?? null, templates: new Map(templates.map((t) => [t.id, normalize(t.html)])),
          status: statusText(s.status),
        });
      }
  return map;
}
function featureSectionMap(ctx) {
  const map = new Map();
  for (const feature of ctx.features) {
    if (feature.header) map.set(`${feature.name}/#header`, { feature, id: null, title: 'En-tête', html: feature.header, markup: normalize(feature.header), parts: feature.headerMdx ?? null });
    for (const s of feature.sections.filter((x) => !x.screen)) {
      // Une section d'index se reconnaît à son genre, lu dans le nom du fichier, plutôt qu'à son ancre, qui peut changer
      // (« 010-regles-fonctionnelles.html » sans ancre devenu « 010-regles.mdx », ancre #regles) ; à son ancre sinon
      const kind = s.file.match(/^\d+-(regles|ouverts|journal)/)?.[1];
      const key = kind && !map.has(`${feature.name}/#${kind}`) ? `${feature.name}/#${kind}` : `${feature.name}/${s.id}`;
      map.set(key, { feature, id: s.id, title: h2Text(s.html) || s.id, html: s.html, markup: normalize(s.html), parts: s.mdx ?? null });
    }
  }
  return map;
}

/** Compare la version courante (head) à celle de la référence (base, null si le projet n'existait pas). */
export function diffSites(head, base) {
  const after = stateMap(head);
  const before = base ? stateMap(base) : new Map();
  const states = [];
  for (const [id, h] of after) {
    const b = before.get(id);
    if (!b) {
      states.push({ id, kind: 'added', head: h, reasons: [] });
      continue;
    }
    const reasons = [];
    // Deux versions MDX : ce qui a changé se nomme (texte, annotation, maquette desktop ou mobile)
    if (h.markup !== b.markup) {
      const named = h.parts && b.parts ? mdxReasons(b.parts, h.parts) : [];
      reasons.push(...(named.length ? named : ['maquette ou texte']));
    }
    const shared = [...new Set([...h.templates.keys(), ...b.templates.keys()])].filter((t) => h.templates.get(t) !== b.templates.get(t));
    if (shared.length) reasons.push(`composant partagé (${shared.map((t) => t.replace(/^tpl-/, '')).join(', ')})`);
    if (h.status !== b.status) reasons.push(`statut : ${b.status || '—'} → ${h.status || '—'}`);
    const moved = h.feature.name !== b.feature.name;
    if (moved) reasons.push(`déplacé depuis « ${b.feature.label ?? b.feature.name} »`);
    if (reasons.length) states.push({ id, kind: moved && reasons.length === 1 ? 'moved' : 'modified', head: h, base: b, reasons });
  }
  for (const [id, b] of before) if (!after.has(id)) states.push({ id, kind: 'removed', base: b, reasons: [] });

  const featureAfter = featureSectionMap(head);
  const featureBefore = base ? featureSectionMap(base) : new Map();
  const sections = [];
  for (const [key, h] of featureAfter) {
    const b = featureBefore.get(key);
    if (!b) sections.push({ key, kind: 'added', head: h });
    else if (b.markup !== h.markup) sections.push({ key, kind: 'modified', head: h, base: b });
  }
  for (const [key, b] of featureBefore) if (!featureAfter.has(key)) sections.push({ key, kind: 'removed', base: b });

  // Changements globaux : ils touchent tous les écrans sans en modifier aucun
  const notes = [];
  if (base) {
    if (normalize(head.theme) !== normalize(base.theme)) notes.push('Identité modifiée (tokens.css) : tous les écrans changent d\'apparence.');
    const headFeatures = head.features.map((l) => l.name);
    const baseFeatures = base.features.map((l) => l.name);
    const addedFeatures = headFeatures.filter((l) => !baseFeatures.includes(l));
    const removedFeatures = baseFeatures.filter((l) => !headFeatures.includes(l));
    if (addedFeatures.length) notes.push(`Fonctionnalités ajoutées : ${addedFeatures.join(', ')}.`);
    if (removedFeatures.length) notes.push(`Fonctionnalités retirées : ${removedFeatures.join(', ')}.`);
    if (!addedFeatures.length && !removedFeatures.length && headFeatures.join() !== baseFeatures.join()) notes.push('Ordre des fonctionnalités modifié.');
    for (const feature of head.features) {
      const old = base.features.find((l) => l.name === feature.name);
      if (old && (old.label ?? old.name) !== (feature.label ?? feature.name)) notes.push(`« ${old.label ?? old.name} » renommé « ${feature.label ?? feature.name} ».`);
    }
    if (JSON.stringify([head.site.heading, head.site.intro]) !== JSON.stringify([base.site.heading, base.site.intro])) notes.push('Présentation du projet modifiée (accueil).');
    if (head.hasPropositions !== base.hasPropositions) notes.push(head.hasPropositions ? 'Propositions d\'interface ajoutées.' : 'Propositions d\'interface retirées.');
  }
  return { states, sections, notes };
}

const ORDER = { added: 0, modified: 1, moved: 2, removed: 3 };

/** Pages de site/_changes/ (chemin → html non encore typographié) et résumé Markdown. */
export function changesView(head, base, diff, { ref, short, url = '' }) {
  const home = '_changes';
  const pages = new Map();
  const label = 'Changements';
  // États regroupés par page : après (fonctionnalité et écran de la version courante), avant (ceux de la référence)
  const groups = new Map(); // chemin de la page « après » → { feature, screen, title, items }
  const keyOf = (c) => {
    const side = c.head ?? c.base;
    return `${home}/${side.feature.name}/${side.page.screen}`;
  };
  for (const c of diff.states) {
    const key = keyOf(c);
    const side = c.head ?? c.base;
    if (!groups.has(key)) groups.set(key, { key, feature: side.feature, page: side.page, items: [] });
    groups.get(key).items.push(c);
  }
  const byFeature = new Map(); // nom de la fonctionnalité → { feature, screens: [], sections: [] }
  const featureEntry = (feature) => {
    if (!byFeature.has(feature.name)) byFeature.set(feature.name, { feature, screens: [], sections: [] });
    return byFeature.get(feature.name);
  };
  for (const g of groups.values()) featureEntry(g.feature).screens.push(g);
  for (const s of diff.sections) featureEntry((s.head ?? s.base).feature).sections.push(s);

  const fullPath = (c) => `${(c.head ?? c.base).feature.name}/${(c.head ?? c.base).page.screen}.html`;
  for (const g of groups.values()) {
    g.items.sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
    g.after = g.items.some((c) => c.head) ? `${g.key}.html` : null;
    g.before = g.items.some((c) => c.base && c.kind !== 'added') ? `${g.key}.before.html` : null;
    // Page de l'écran dans la version courante : sa validation (validation.mjs)
    g.headPage = g.items.find((c) => c.head)?.head.page ?? null;
  }
  for (const g of groups.values()) {
    const shown = g.items.filter((c) => c.head);
    const old = g.items.filter((c) => c.base && c.kind !== 'added');
    const entries = byFeature.get(g.feature.name).screens.map((x) => ({ path: x.after ?? x.before, label: `${x.page.screen.toUpperCase()} · ${x.page.title}` }));
    const bar = (c, side, path) => {
      const links = [];
      if (side === 'after' && g.before && c.base && c.kind !== 'added') links.push(link(`${relativeTo(path, g.before)}#${c.id}`, 'Avant'));
      if (side === 'before' && g.after && c.head) links.push(link(`${relativeTo(path, g.after)}#${c.id}`, 'Après'));
      if (c.head) links.push(link(`${relativeTo(path, fullPath(c))}#${c.id}`, 'Dans les specs'));
      return `<p class="mt-12 mb-2 flex flex-wrap items-center gap-2 text-sm">${side === 'before' && c.kind !== 'removed' ? `<span class="rounded bg-doc-muted/15 px-1.5 py-0.5 font-doc text-xs font-semibold text-doc-muted">Avant</span>` : kindBadge(c.kind)}<span class="font-mono text-doc-accent">${c.id.toUpperCase()}</span>${c.reasons.length ? `<span class="text-doc-muted">${c.reasons.join(' · ')}</span>` : ''}${links.length ? `<span class="text-doc-muted">·</span> ${links.join(' <span class="text-doc-muted">·</span> ')}` : ''}</p>`;
    };
    if (g.after) {
      const path = g.after;
      const body = [
        viewNav(head, { home, homeLabel: label, pagePath: path, feature: g.feature, entries }),
        validationNote(g.headPage?.validation),
        statusNote(g.page.status),
        ...shown.map((c) => {
          const html = head.rewriteLinks(c.head.section.html, `${g.feature.name}/${g.page.screen}.html`, path);
          const changed = c.base && c.head.markup !== c.base.markup;
          const frames = changed ? frameCompare(c.id, base.rewriteLinks(c.base.section.html, `${c.base.feature.name}/${c.base.page.screen}.html`, path), html) : '';
          return `${bar(c, 'after', path)}\n${changed ? textDiffBlock(c.base.section.html, c.head.section.html, c.base.parts, c.head.parts) : ''}${frames}${withStatus(html, c.head.section.status)}`;
        }),
      ].filter(Boolean).join('\n\n');
      pages.set(path, head.renderPage({ title: `${g.page.screen.toUpperCase()} · changements · ${head.site.title}`, fonts: g.feature.fonts, featureStyle: g.feature.style, templates: head.usedTemplates(body, g.feature.allTemplates), body }));
    }
    if (g.before) {
      const path = g.before;
      const baseFeature = old[0].base.feature;
      const body = [
        viewNav(head, { home, homeLabel: label, pagePath: path, feature: g.feature, entries }),
        `<p class="mb-6 max-w-[100ch] rounded-xl border border-doc-line border-l-4 border-l-doc-muted bg-doc-card px-5 py-3 text-sm"><b class="font-semibold">Version d'avant</b> · ${ref} (${short}).</p>`,
        ...old.map((c) => `${bar(c, 'before', path)}\n${withStatus(base.rewriteLinks(c.base.section.html, `${c.base.feature.name}/${c.base.page.screen}.html`, path), c.base.section.status)}`),
      ].join('\n\n');
      pages.set(path, base.renderPage({ title: `${g.page.screen.toUpperCase()} · avant · ${head.site.title}`, fonts: baseFeature.fonts, featureStyle: baseFeature.style, templates: base.usedTemplates(body, baseFeature.allTemplates), body }));
    }
  }
  // Sections des index des fonctionnalités (en-tête, règles, points ouverts, journal)
  for (const entry of byFeature.values()) {
    if (!entry.sections.length) continue;
    const after = entry.sections.filter((s) => s.head);
    const old = entry.sections.filter((s) => s.base && s.kind !== 'added');
    entry.after = after.length ? `${home}/${entry.feature.name}/index.html` : null;
    entry.before = old.length ? `${home}/${entry.feature.name}/index.before.html` : null;
    // Ancre de la section dans la version visée : elle peut différer d'une version à l'autre
    const anchor = (version) => (version?.id ? `#${version.id}` : '');
    const bar = (s, side, path) => {
      const links = [];
      if (side === 'after' && entry.before && s.base) links.push(link(`${relativeTo(path, entry.before)}${anchor(s.base)}`, 'Avant'));
      if (side === 'before' && entry.after && s.head) links.push(link(`${relativeTo(path, entry.after)}${anchor(s.head)}`, 'Après'));
      if (s.head) links.push(link(`${relativeTo(path, s.head.feature.indexPath)}${anchor(s.head)}`, 'Dans les specs'));
      return `<p class="mt-12 mb-2 flex flex-wrap items-center gap-2 text-sm">${side === 'before' && s.kind !== 'removed' ? `<span class="rounded bg-doc-muted/15 px-1.5 py-0.5 font-doc text-xs font-semibold text-doc-muted">Avant</span>` : kindBadge(s.kind)}<span>${(s.head ?? s.base).title}</span>${links.length ? `<span class="text-doc-muted">·</span> ${links.join(' <span class="text-doc-muted">·</span> ')}` : ''}</p>`;
    };
    const nav = (path) => viewNav(head, { home, homeLabel: label, pagePath: path, feature: entry.feature, entries: [] });
    if (entry.after) {
      const path = entry.after;
      const body = [nav(path), ...after.map((s) => `${bar(s, 'after', path)}\n${s.base ? textDiffBlock(s.base.html, s.head.html, s.base.parts, s.head.parts) : ''}${head.rewriteLinks(s.head.html, s.head.feature.indexPath, path)}`)].join('\n\n');
      pages.set(path, head.renderPage({ title: `${entry.feature.label ?? entry.feature.name} · changements · ${head.site.title}`, fonts: entry.feature.fonts, featureStyle: entry.feature.style, templates: head.usedTemplates(body, entry.feature.allTemplates), body }));
    }
    if (entry.before) {
      const path = entry.before;
      const baseFeature = old[0].base.feature;
      const body = [nav(path), ...old.map((s) => `${bar(s, 'before', path)}\n${base.rewriteLinks(s.base.html, baseFeature.indexPath, path)}`)].join('\n\n');
      pages.set(path, base.renderPage({ title: `${entry.feature.label ?? entry.feature.name} · avant · ${head.site.title}`, fonts: baseFeature.fonts, featureStyle: baseFeature.style, templates: base.usedTemplates(body, baseFeature.allTemplates), body }));
    }
  }

  // Accueil de la vue
  const count = (kind) => diff.states.filter((c) => c.kind === kind).length;
  const counts = Object.keys(KINDS).map((k) => [k, count(k)]).filter(([, n]) => n);
  const summaryLine = counts.length ? `États d'écran : ${counts.map(([k, n]) => `${n} ${KINDS[k].label.toLowerCase()}${n > 1 ? 's' : ''}`).join(', ')}.` : 'Aucun état d\'écran modifié.';
  const sectionLine = diff.sections.length ? `Sections des fonctionnalités (en-tête, règles, points ouverts, journal) : ${diff.sections.length} modifiée${diff.sections.length > 1 ? 's' : ''}.` : '';
  const nothing = !diff.states.length && !diff.sections.length && !diff.notes.length;
  const homePath = `${home}/index.html`;
  // Budgets dépassés (budgets.mjs) par les écrans touchés, et par la fonctionnalité si elle change
  // Validation des écrans ajoutés ou modifiés (validation.mjs), si le projet la suit : ce qui reste à valider après la revue
  const toValidate = (entry) => (head.validation ? entry.screens.filter((g) => g.after && g.headPage && g.headPage.validation.code !== 'validated') : []);
  const overOf = (entry) => touchedBudgets(head.budgets ?? [], entry.feature.name, entry.screens.flatMap((g) => g.items.filter((c) => c.head).map((c) => c.id.match(/^e\d+/)[0])));
  const rowsOf = (entry) => {
    const rows = [];
    for (const g of entry.screens)
      for (const c of g.items) {
        const side = c.head ?? c.base;
        const target = c.head ? g.after : g.before;
        rows.push(`<li class="flex flex-wrap items-baseline gap-2 py-1">${kindBadge(c.kind)}<a href="${relativeTo(homePath, target)}#${c.id}" class="hover:text-doc-accent"><span class="font-mono text-sm text-doc-accent">${c.id.toUpperCase()}</span> ${side.title}</a>${c.reasons.length ? `<span class="text-sm text-doc-muted">${c.reasons.join(' · ')}</span>` : ''}${c.head?.section.status ? statusBadge(c.head.section.status) : ''}${c.head && g.headPage?.validation ? validationBadge(g.headPage.validation) : ''}</li>`);
      }
    for (const s of entry.sections) {
      const target = s.head ? entry.after : entry.before;
      const id = (s.head ?? s.base).id;
      rows.push(`<li class="flex flex-wrap items-baseline gap-2 py-1">${kindBadge(s.kind)}<a href="${relativeTo(homePath, target)}${id ? `#${id}` : ''}" class="hover:text-doc-accent">${(s.head ?? s.base).title}</a></li>`);
    }
    return rows;
  };
  const homeBody = [
    viewNav(head, { home, homeLabel: label, pagePath: homePath, entries: [] }),
    viewHeader(head, 'Changements des specs', `Changements depuis ${ref}`, [
      `Comparaison avec ${ref} (${short}, point de départ de la branche) : seul ce qui a changé est montré, avec sa version d'avant. ${link(relativeTo(homePath, 'index.html'), 'Specs complètes')}.`,
      ...(nothing ? ['Aucun changement des specs.'] : [summaryLine, sectionLine].filter(Boolean)),
    ]),
    diff.notes.length ? `<section class="mt-8"><h2 class="text-xl font-semibold">Changements d'ensemble</h2><ul class="mt-2 list-disc pl-5 text-sm">${diff.notes.map((n) => `<li>${n}</li>`).join('')}</ul></section>` : '',
    ...[...byFeature.values()].map((entry) => `<section class="mt-8 rounded-xl border border-doc-line bg-doc-card px-5 py-4">
  <h2 class="text-lg font-semibold">${entry.feature.label ?? entry.feature.name}</h2>
  <ul class="mt-2">${rowsOf(entry).join('')}</ul>${overOf(entry).length ? `
  <p class="mt-2 text-sm text-doc-muted"><b class="font-semibold text-doc-gap">Budgets dépassés</b>, plus longs à relire et à valider : ${overOf(entry).map((b) => b.label).join(' ; ')}.</p>` : ''}
</section>`),
  ].filter(Boolean).join('\n\n');
  pages.set(homePath, head.renderPage({ title: `Changements · ${head.site.title}`, fonts: head.features[0]?.fonts, body: homeBody }));

  // Résumé Markdown (commentaire de PR) : liens relatifs à _changes/, ou absolus avec --url
  const base_ = url ? url.replace(/\/?$/, '/') : '';
  const mdLink = (path, text) => `[${text}](${base_}${path.slice(home.length + 1)})`;
  let md = `### Specs UI · changements depuis \`${ref}\` (${short})\n\n`;
  md += nothing ? 'Aucun changement des specs.\n' : `${[summaryLine, sectionLine].filter(Boolean).join(' ')}\n`;
  if (diff.notes.length) md += `\n${diff.notes.map((n) => `- ${n}`).join('\n')}\n`;
  for (const entry of byFeature.values()) {
    md += `\n**${entry.feature.label ?? entry.feature.name}**\n\n`;
    for (const g of entry.screens)
      for (const c of g.items) md += `- ${KINDS[c.kind].label} · ${mdLink(`${c.head ? g.after : g.before}#${c.id}`, `${c.id.toUpperCase()} · ${(c.head ?? c.base).title}`)}${c.reasons.length ? ` · ${c.reasons.join(' · ')}` : ''}\n`;
    for (const s of entry.sections) md += `- ${KINDS[s.kind].label} · ${mdLink(`${s.head ? entry.after : entry.before}${(s.head ?? s.base).id ? `#${(s.head ?? s.base).id}` : ''}`, (s.head ?? s.base).title)}\n`;
    // Budgets dépassés par ce que la PR touche : plus long à relire et à valider
    const over = overOf(entry);
    if (over.length) md += `\nBudgets dépassés, plus longs à relire et à valider : ${over.map((b) => b.label).join(' ; ')}.\n`;
    // Écrans touchés à valider : une case à cocher par écran, puis validate.mjs pour l'inscrire
    const pending = toValidate(entry);
    if (pending.length) md += `\nÀ valider (cocher l'écran une fois relu en entier, puis l'inscrire avec validate.mjs) :\n\n${pending.map((g) => `- [ ] ${mdLink(g.after, `${g.headPage.screen.toUpperCase()} · ${g.headPage.title}`)} · ${validationText(g.headPage.validation)}`).join('\n')}\n`;
  }
  if (!nothing) md += `\n${mdLink(`${home}/index.html`, 'Voir les changements')}\n`;
  return { pages, summary: md, empty: nothing };
}

// ---------- À développer et écarts ----------
export const DEFAULT_STATUS_FILTER = ['gap', 'change', 'doing', 'todo'];

/** Pages de site/_status/ : états dont le statut fait partie de filter. */
export function statusView(ctx, filter) {
  const home = '_status';
  const label = filter.length === 1 ? STATUSES[filter[0]].label : 'À développer et écarts';
  const pages = new Map();
  const homePath = `${home}/index.html`;
  const selected = []; // { feature, page, sections, path }
  for (const feature of ctx.features)
    for (const page of feature.pages) {
      const sections = page.sections.filter((s) => s.status && filter.includes(s.status.code));
      if (sections.length) selected.push({ feature, page, sections, path: `${home}/${feature.name}/${page.screen}.html` });
    }
  for (const item of selected) {
    const entries = selected.filter((x) => x.feature === item.feature).map((x) => ({ path: x.path, label: `${statusDot(x.page.status)} ${x.page.screen.toUpperCase()} · ${x.page.title}` }));
    const full = `${item.feature.name}/${item.page.screen}.html`;
    const body = [
      viewNav(ctx, { home, homeLabel: label, pagePath: item.path, feature: item.feature, entries }),
      statusNote(item.page.status),
      ...item.sections.map((s) => `<p class="mt-12 mb-2 flex flex-wrap items-center gap-2 text-sm">${statusBadge(s.status)}<span class="font-mono text-doc-accent">${s.id.toUpperCase()}</span><span class="text-doc-muted">·</span> ${link(`${relativeTo(item.path, full)}#${s.id}`, 'Dans les specs')}</p>\n${withStatus(ctx.rewriteLinks(s.html, full, item.path), s.status)}`),
    ].filter(Boolean).join('\n\n');
    pages.set(item.path, ctx.renderPage({ title: `${item.page.screen.toUpperCase()} · ${label} · ${ctx.site.title}`, fonts: item.feature.fonts, featureStyle: item.feature.style, templates: ctx.usedTemplates(body, item.feature.allTemplates), body }));
  }
  const byStatus = filter.map((code) => {
    const rows = selected.flatMap((item) => item.sections.filter((s) => s.status.code === code).map((s) => `<li class="flex flex-wrap items-baseline gap-2 py-1"><a href="${relativeTo(homePath, item.path)}#${s.id}" class="hover:text-doc-accent"><span class="font-mono text-sm text-doc-accent">${s.id.toUpperCase()}</span> ${h2Text(s.html)}</a><span class="text-sm text-doc-muted">${item.feature.label ?? item.feature.name}</span></li>`));
    return rows.length ? `<section class="mt-8 rounded-xl border border-doc-line bg-doc-card px-5 py-4"><h2 class="flex items-center gap-2 text-lg font-semibold">${statusDot(STATUSES[code])} ${STATUSES[code].label} <span class="text-sm font-normal text-doc-muted">${rows.length} état${rows.length > 1 ? 's' : ''}</span></h2><ul class="mt-2">${rows.join('')}</ul></section>` : '';
  });
  const notes = selected.filter((x) => x.page.status?.note).map((x) => `<li><a href="${relativeTo(homePath, x.path)}" class="hover:text-doc-accent"><span class="font-mono text-doc-accent">${x.page.screen.toUpperCase()}</span> ${x.page.title}</a> · <b class="font-semibold">${x.page.status.label}</b> · ${x.page.status.note}</li>`);
  const homeBody = [
    viewNav(ctx, { home, homeLabel: label, pagePath: homePath, entries: [] }),
    viewHeader(ctx, 'Specs UI', label, [
      `Seuls les états d'écran ${filter.map((c) => `« ${STATUSES[c].label} »`).join(', ')} sont montrés. ${link(relativeTo(homePath, 'index.html'), 'Specs complètes')}.`,
      selected.length ? `${selected.reduce((n, x) => n + x.sections.length, 0)} états sur ${selected.length} écrans.` : 'Aucun état concerné : tout est livré.',
    ]),
    notes.length ? `<section class="mt-8"><h2 class="text-xl font-semibold">Notes des écrans</h2><ul class="mt-2 space-y-1 text-sm">${notes.join('')}</ul></section>` : '',
    ...byStatus,
  ].filter(Boolean).join('\n\n');
  pages.set(homePath, ctx.renderPage({ title: `${label} · ${ctx.site.title}`, fonts: ctx.features[0]?.fonts, body: homeBody }));
  return { pages, count: selected.length };
}
