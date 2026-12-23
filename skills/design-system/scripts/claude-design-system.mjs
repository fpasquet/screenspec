#!/usr/bin/env node
// Copie de shared/scripts/claude-design-system.mjs : ne pas modifier ici, modifier la source puis lancer npm run sync.
/**
 * Adaptateur facultatif : la référence design (design-reference.mjs) en système du type « Design System » de
 * claude.ai, prêt à publier dans un artifact fait de ce type (voir references/claude-design-system.md).
 *
 *   project/design-system.json   index du type : marqueur, titre, "editing": "code" (la page se lit sans se modifier,
 *                                le système suit le code), lastChange ; un index déjà là garde ses autres clés
 *   project/tokens.json          tokens en listes, la forme que la page lit (pas DTCG) : couleurs et ombres par thème,
 *                                espacements, rayons, familles de polices, autres espaces
 *   project/tokens.css           les mêmes tokens compilés : un bloc [data-theme] par thème
 *   project/README.md            livre de marque : règles d'usage, thèmes, typographie, contrastes, composants
 *   project/components/<Nom>/README.md, preview.html   fiche du composant et aperçu (Tailwind CSS v4 du CDN)
 *   project/components/Cover/preview.html               couverture : la palette en blocs, un motif, le nom
 *
 * Les noms restent ceux des variables CSS du produit (color-primary donne --color-primary) : les classes Tailwind des
 * fiches et des aperçus valent dans le système comme dans le code. Un token que la page ne sait pas lire (calc(),
 * color-mix(), thème d'un espacement…) est écarté et listé dans le livre de marque (« Non synchronisé »).
 *
 * Module : claudeDesignSystem(reference, options) → { files, skipped, notes } (chemin sous project/ → contenu) ;
 * writeClaudeDesignSystem(dir, reference, options) lit l'index déjà dans <dir>/project/, puis réécrit ce dossier en
 * entier. reference : le résultat de designReference() ; options : title, css (feuille des aperçus, lue par
 * Tailwind), head (balises en plus : daisyUI), fonts (URL d'une feuille de polices web), rules (celles de la
 * référence), sources, tagline, root (dossier du dépôt, pour l'auteur et la révision).
 * Appelé par build.mjs (ui-specs) et reference.mjs (design-system), option --claude-design-system <dossier>.
 * Aucune dépendance : Node 18+ suffit.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { contrastRatio, parseColor, srgbOf } from './contrast.mjs';
import { componentSamples, contrastLines, ruleLines } from './design-reference.mjs';

// Versions des CDN, fixées (le type refuse une version flottante) : celles des pages de specs
export const TAILWIND = '4.1.13';
export const LUCIDE = '0.469.0';

const NAME = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const COLOR_FN = /^(?:rgba?|hsla?|oklch|oklab|lab|lch)\([-+\d.%\s,/]+\)$/i;
const NAMED = { white: '#ffffff', black: '#000000', transparent: '#00000000' };
const LENGTH = /^(?:0|-?\d*\.?\d+(?:px|rem|em|%))$/;
const PLAIN = /^[A-Za-z0-9 #%(),./+_-]{1,200}$/;
// Espace d'un token (préfixe de sa variable) ; font-weight avant font
const SPACE = /^--(color|shadow|spacing|radius|font-weight|font|text|leading|tracking|breakpoint|container)(?:-|$)/;
// Espaces sans famille propre dans le système : une famille « autre » chacun, titrée par sa clé
const OTHER = { 'font-weight': 'fontWeight', leading: 'leading', tracking: 'tracking', breakpoint: 'breakpoint', container: 'container' };
const GROUPS = { base: 'Composants de base', react: 'Composants React', template: 'Composants partagés' };

const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const code = (s) => `\`${s}\``;
const cell = (s) => String(s).replace(/\|/g, '\\|');
// Phrase : majuscule, sauf devant un nom de classe (« h-control : hauteur… »), et point final
const sentence = (s) => (s ? (/^[a-z][\w]*-[\w-]*\b/.test(s) ? s[0] : s[0].toUpperCase()) + s.slice(1) + (/[.!?…]$/.test(s) ? '' : '.') : '');
const lower = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s);
const of = (title) => (/^[aeiouyàâéèêîôû]/i.test(title) ? `d'${title}` : `de ${title}`);
const clamp = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const ascii = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const pascal = (s) =>
  ascii(s)
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join('');
// Longueur CSS en pixels (rem et em à 16px) ; null sinon
const px = (v) => {
  const m = String(v).trim().match(/^(-?\d*\.?\d+)(px|rem|em)?$/);
  return m ? Number(m[1]) * (m[2] && m[2] !== 'px' ? 16 : 1) : null;
};

// ---------- Tokens ----------
/** Tokens de la référence en familles du système : listes { name, value, usage }, couleurs et ombres par thème. */
function convertTokens(reference, title) {
  const { groups, themes } = reference;
  const base = reference.contexts[0];
  const skipped = [];
  const skip = (name, reason) => skipped.push({ name, reason });
  const all = groups.flatMap((g) => g.tokens.map((t) => ({ ...t, group: g, space: t.name.match(SPACE)?.[1] ?? null })));
  const colorNames = new Set(all.filter((t) => t.space === 'color').map((t) => t.name.slice(2)));
  const overrides = themes.map((t) => ({ id: t.name, label: t.label, values: new Map(t.tokens.map((x) => [x.name, x])) }));
  const usage = (t) => {
    const own = sentence(t.note || t.group.note || t.group.title);
    const extra = overrides.map((o) => [o, o.values.get(t.name)?.note]).filter(([, note]) => note && note !== t.note);
    return clamp([own, ...extra.map(([o, note]) => `${o.label} : ${lower(sentence(note))}`)].filter(Boolean).join(' '), 1000);
  };
  const color = (v) => {
    const s = v.trim();
    const alias = s.match(/^var\(\s*--([A-Za-z0-9_.-]+)\s*\)$/);
    if (alias) return colorNames.has(alias[1]) ? `{${alias[1]}}` : null;
    if (HEX.test(s)) return s.toLowerCase();
    if (COLOR_FN.test(s)) return s;
    return NAMED[s.toLowerCase()] ?? null;
  };
  const shadow = (v) => (v.length <= 400 && !/\b(?:var|url)\(/.test(v) ? v.trim() : null);
  // Valeur par thème : celle du thème de base, puis celles que les thèmes redéfinissent (une chaîne sans thème)
  const themed = (t, read) => {
    const value = {};
    const first = read(t.value);
    if (first) value[base.name] = first;
    else skip(t.name, `valeur que la page ne lit pas (${code(t.value)})`);
    for (const o of overrides) {
      const x = o.values.get(t.name);
      if (!x) continue;
      const v = read(x.value);
      if (v) value[o.id] = v;
      else skip(`${t.name} (${o.label.toLowerCase()})`, `valeur que la page ne lit pas (${code(x.value)})`);
    }
    const keys = Object.keys(value);
    if (!keys.length) return null;
    return keys.length === 1 && keys[0] === base.name ? first : value;
  };
  const out = { color: [], shadow: [], spacing: [], radius: [], families: {}, text: new Map(), other: {} };
  for (const t of all) {
    const name = t.name.slice(2);
    if (!NAME.test(name)) {
      skip(t.name, 'nom que la page refuse');
      continue;
    }
    if (t.space !== 'color' && t.space !== 'shadow')
      for (const o of overrides) if (o.values.has(t.name)) skip(`${t.name} (${o.label.toLowerCase()})`, "thème d'un token qui n'est ni une couleur ni une ombre");
    if (t.space === 'color' || t.space === 'shadow') {
      const value = themed(t, t.space === 'color' ? color : shadow);
      if (value) out[t.space].push({ name, value, usage: usage(t) });
    } else if (t.space === 'spacing' || t.space === 'radius') {
      if (LENGTH.test(t.value)) out[t.space].push({ name, value: t.value, usage: usage(t) });
      else skip(t.name, `longueur que la page ne lit pas (${code(t.value)})`);
    } else if (t.space === 'font') {
      const key = name.slice('font-'.length).toLowerCase();
      const balanced = (t.value.match(/"/g) ?? []).length % 2 === 0 && (t.value.match(/'/g) ?? []).length % 2 === 0;
      if (NAME.test(key) && t.value.length <= 200 && !/[;{}<>\\()]/.test(t.value) && balanced) out.families[key] = t.value;
      else skip(t.name, `pile de polices que la page ne lit pas (${code(t.value)})`);
    } else if (t.space === 'text') {
      // --text-sm, et ses compléments --text-sm--line-height… : un style de texte
      const [, size, part] = name.match(/^text-(.+?)(?:--(line-height|letter-spacing|font-weight))?$/) ?? [];
      if (!size) continue;
      const style = out.text.get(size) ?? { name: `text-${size}` };
      if (!part && LENGTH.test(t.value)) style.fontSize = t.value;
      else if (part === 'line-height' && (LENGTH.test(t.value) || (/^\d*\.?\d+$/.test(t.value) && Number(t.value) < 10))) style.lineHeight = /^\d*\.?\d+$/.test(t.value) ? Number(t.value) : t.value;
      else if (part === 'letter-spacing' && LENGTH.test(t.value)) style.letterSpacing = t.value;
      else if (part === 'font-weight' && /^\d+$/.test(t.value)) style.fontWeight = Number(t.value);
      else skip(t.name, `valeur que la page ne lit pas (${code(t.value)})`);
      out.text.set(size, style);
    } else if (OTHER[t.space]) {
      if (PLAIN.test(t.value) && !/\b(?:var|url)\(/.test(t.value)) (out.other[OTHER[t.space]] ??= []).push({ name, value: t.value, usage: usage(t) });
      else skip(t.name, `valeur que la page ne lit pas (${code(t.value)})`);
    } else skip(t.name, "espace sans famille dans le système (animations, effets…)");
  }
  const styles = [...out.text.values()].filter((s) => s.fontSize);
  for (const s of out.text.values()) if (!s.fontSize) skip(`--${s.name}`, 'style de texte sans taille');
  const familyKeys = Object.keys(out.families);
  const textFamily = familyKeys.includes('sans') ? 'sans' : familyKeys[0];
  const caps = [['color', 600], ['shadow', 60], ['spacing', 60], ['radius', 60], ...Object.keys(out.other).map((k) => [k, 60])];
  for (const [family, max] of caps) {
    const list = out[family] ?? out.other[family];
    if (list.length > max) skipped.push(...list.splice(max).map((t) => ({ name: `--${t.name}`, reason: `au-delà des ${max} tokens que la page montre pour ${family}` })));
  }
  const tokens = {
    name: title,
    version: 1,
    color: { themes: reference.contexts.map((c) => ({ id: c.name, name: c.label })), tokens: out.color },
    type: {
      fonts: [],
      families: out.families,
      groups: styles.length ? [{ name: 'Texte', ...(textFamily ? { family: textFamily } : {}), styles }] : [],
    },
    ...(out.spacing.length ? { spacing: { tokens: out.spacing } } : {}),
    ...(out.radius.length ? { radius: { tokens: out.radius } } : {}),
    ...(out.shadow.length ? { shadow: { tokens: out.shadow } } : {}),
    ...Object.fromEntries(Object.entries(out.other).map(([key, list]) => [key, { tokens: list }])),
  };
  return { tokens, skipped, textScale: styles.length > 0 };
}

/** tokens.css comme le compile le système : couleurs et ombres par thème, puis le reste dans :root. */
function compileCss(tokens, title) {
  const [first, ...others] = tokens.color.themes.map((t) => t.id);
  const css = (v) => (v.startsWith('{') ? `var(--${v.slice(1, -1)})` : v);
  const valueIn = (t, theme) => (typeof t.value === 'string' ? (theme === first ? t.value : null) : t.value[theme]);
  // Valeur du premier thème : la sienne, sinon celle d'un thème suivant (la page l'emprunte)
  const firstValue = (t) => (typeof t.value === 'string' ? t.value : (t.value[first] ?? Object.values(t.value)[0]));
  const themedTokens = [...tokens.color.tokens, ...(tokens.shadow?.tokens ?? [])];
  const lines = [`/* ${title} — generated from tokens.json */`, `:root, [data-theme="${first}"] {`, ...themedTokens.map((t) => `  --${t.name}: ${css(firstValue(t))};`), '}'];
  for (const theme of others) {
    // Ce que le thème redéfinit, et les alias redéclarés : ils se résolvent là où le thème s'applique
    const declared = themedTokens.map((t) => [t, valueIn(t, theme) ?? (firstValue(t).startsWith('{') ? firstValue(t) : null)]).filter(([, v]) => v);
    lines.push('', `[data-theme="${theme}"] {`, ...declared.map(([t, v]) => `  --${t.name}: ${css(v)};`), '}');
  }
  const rest = [...(tokens.spacing?.tokens ?? []), ...(tokens.radius?.tokens ?? []), ...Object.entries(tokens).filter(([k, v]) => !['color', 'type', 'spacing', 'radius', 'shadow'].includes(k) && v?.tokens).flatMap(([, v]) => v.tokens)];
  const families = Object.entries(tokens.type.families);
  if (rest.length || families.length) lines.push('', ':root {', ...rest.map((t) => `  --${t.name}: ${t.value};`), ...families.map(([key, stack]) => `  --font-${key}: ${stack};`), '}');
  // Pas de classe par style de texte : hors couche, elle l'emporterait sur les utilitaires de Tailwind (font-mono…)
  return lines.join('\n') + '\n';
}

// ---------- Livre de marque ----------
function activation(t) {
  const how = t.activation.class ? `classe ${code(t.activation.class)}` : `attribut ${code(`${t.activation.attribute}="${t.activation.value}"`)}`;
  return `${how} sur ${code('<html>')}${t.root ? '' : ' ou un ancêtre'}`;
}

function brandBook({ title, reference, tokens, textScale, fonts, lucide, components, skipped, rules }) {
  const { themes, contexts, contrast } = reference;
  const names = reference.groups.flatMap((g) => g.tokens.map((t) => t.name));
  const spaces = [...new Set(names.map((n) => n.match(SPACE)?.[1]).filter(Boolean))];
  const lines = [
    `Identité visuelle et composants ${of(title)}, synchronisés depuis son code : cette page se lit, elle ne se modifie pas. Un changement se fait dans les sources du produit, puis la synchronisation se relance.`,
    '',
    '## Règles',
    '',
    ...ruleLines({ spaces, themes, rules, tokens: 'les tokens de ce système' }),
  ];
  if (themes.length) {
    const [base] = contexts;
    lines.push(
      '',
      '## Thèmes',
      '',
      `Un thème redéfinit des tokens sous les mêmes noms ; un token qu'il ne redéfinit pas garde sa valeur du thème ${base.label.toLowerCase()}.`,
      '',
      '| Thème | Dans ce système | Dans le produit |',
      '|---|---|---|',
      `| ${base.label} (${code(base.name)}) | par défaut | par défaut |`,
      ...themes.map((t) => `| ${t.label} (${code(t.name)}) | ${code(`data-theme="${t.name}"`)} sur ${code('<html>')} | ${activation(t)} |`),
    );
    const notes = themes.filter((t) => t.note);
    if (notes.length) lines.push('', ...notes.map((t) => `- ${t.label} : ${cell(lower(sentence(t.note)))}`));
  }
  const families = Object.entries(tokens.type.families);
  if (families.length || fonts || !textScale) {
    lines.push('', '## Typographie', '');
    if (families.length) lines.push('| Famille | Classe | Pile |', '|---|---|---|', ...families.map(([key, stack]) => `| ${code(key)} | ${code(`font-${key}`)} | ${code(cell(stack))} |`), '');
    if (fonts) lines.push(`Polices web : ${code(`<link rel="stylesheet" href="${fonts}">`)}.`, '');
    if (!textScale) lines.push("Tailles de texte : l'échelle par défaut de Tailwind CSS v4 (`text-xs`, `text-sm`, `text-base`, `text-lg`…), que le produit ne redéfinit pas.", '');
    lines.pop();
  }
  if (lucide)
    lines.push('', '## Icônes', '', `Lucide ${LUCIDE} : ${code('<i data-lucide="<nom>" class="size-5"></i>')}, que ${code('lucide.createIcons()')} remplace par l'icône (catalogue : https://lucide.dev/icons).`);
  const contrastPart = contrastLines({ contrast, contexts, themes });
  if (contrastPart.length) lines.push('', '## Contrastes', '', ...contrastPart);
  if (components.length)
    lines.push('', '## Composants', '', '| Composant | Fiche | Résumé |', '|---|---|---|', ...components.map(({ c, folder }) => `| ${c.name} | ${code(folder)} | ${cell(sentence(c.summary))} |`));
  const missing = components.filter((x) => !x.preview);
  if (skipped.length || missing.length)
    lines.push(
      '',
      '## Non synchronisé',
      '',
      ...skipped.map((s) => `- ${code(s.name)} : ${s.reason}.`),
      ...missing.map(({ c, folder }) => `- ${code(folder)} : fiche sans aperçu (${c.kind === 'classes' ? 'famille de classes sans composant' : 'aucune variante à montrer'}).`),
    );
  return lines.join('\n') + '\n';
}

// ---------- Aperçus ----------
function previewDocument({ marker, title, body, css, head, fonts, tailwind, lucide, padding = 16 }) {
  return `${marker}
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
${fonts ? `<link rel="stylesheet" href="${esc(fonts)}">\n` : ''}<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@${tailwind}"></script>
${lucide ? `<script src="https://cdn.jsdelivr.net/npm/lucide@${LUCIDE}/dist/umd/lucide.min.js"></script>\n` : ''}${head ? `${head}\n` : ''}<style type="text/tailwindcss">
${css.trim()}
</style>
<style>
/* Fond, texte et police du thème : les variables de tokens.css, que le cadre charge avant cet aperçu */
body { margin: 0; padding: ${padding}px; background: var(--color-canvas, transparent); color: var(--color-ink, inherit); font-family: var(--font-sans, system-ui, sans-serif); }
</style>
</head>
<body>
${body}${lucide ? '\n<script>lucide.createIcons();</script>' : ''}
</body>
</html>
`;
}

const BLOCK = new Set(['main', 'section', 'div', 'article', 'aside', 'ul', 'ol', 'form', 'nav']);
// Emplacements vides d'un composant partagé : leur nom, pour voir où l'écran pose son contenu
const fillSlots = (html) =>
  html.replace(/(<(\w+)\b[^>]*\sdata-slot="([^"]+)"[^>]*>)\s*(<\/\2>)/g, (m, open, tag, slot, close) =>
    BLOCK.has(tag) ? `${open}<div style="margin:16px;padding:24px;border:1px dashed currentColor;border-radius:8px;opacity:.5;font-size:14px">${esc(slot)}</div>${close}` : `${open}${esc(slot)}${close}`,
  );
// Première entrée de navigation active, comme sur l'écran qui la porte
const activeNav = (html) => (/aria-current=/.test(html) ? html : html.replace(/\sdata-nav="[^"]+"/, (m) => `${m} aria-current="page"`));

function componentPreview(c, options) {
  const group = GROUPS[c.kind];
  if (c.kind === 'template') {
    const full = /class="[^"]*\b(?:absolute|fixed)\b[^"]*\binset-0\b/.test(c.html.split('\n')[0]);
    const [width, height] = /mobile/i.test(`${c.id} ${c.name}`) ? [390, 760] : [1280, 760];
    const html = activeNav(fillSlots(c.html));
    return previewDocument({
      ...options,
      marker: full ? `<!-- @dsCard group="${group}" height=${height} width=${width} -->` : `<!-- @dsCard group="${group}" height=160 -->`,
      title: `${c.name} · aperçu`,
      body: full ? `<div style="position:relative;width:${width}px;height:${height}px;overflow:hidden">\n${html}\n</div>` : html,
      lucide: /data-lucide=/.test(c.html),
      padding: full ? 0 : 16,
    });
  }
  const rows = componentSamples(c);
  if (!group || !rows.length) return null;
  const labelled = rows.some((r) => r.label);
  const body = `<div style="display:grid;gap:16px">\n${rows
    .map(
      (r) =>
        `<div>\n${r.label ? `  <p style="margin:0 0 6px;font:600 12px/1.4 ui-monospace,monospace;opacity:.7">${esc(r.label)}</p>\n` : ''}  <div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px">\n    ${r.items.join('\n    ')}\n  </div>\n</div>`,
    )
    .join('\n')}\n</div>`;
  const height = 32 + rows.length * (labelled ? 80 : 56) + (rows.length - 1) * 16;
  return previewDocument({ ...options, marker: `<!-- @dsCard group="${group}" height=${height} -->`, title: `${c.name} · aperçu`, body, lucide: rows.some((r) => r.items.some((i) => /data-lucide=/.test(i))) });
}

// ---------- Couverture ----------
/** Couleur CSS d'un token dans un thème (alias suivis), en composantes sRGB ; null si illisible. */
function srgbIn(context, name, depth = 0) {
  const v = context.tokens[name];
  if (!v || depth > 16) return null;
  const alias = v.match(/^var\(\s*--color-([\w-]+)\s*\)$/);
  if (alias) return srgbIn(context, alias[1], depth + 1);
  const parsed = parseColor(v);
  return parsed && parsed.alpha === 1 ? srgbOf(parsed) : null;
}

function cover({ title, tagline, reference, tokens, fonts }) {
  const { contexts } = reference;
  const colors = new Set(Object.keys(contexts[0].tokens));
  const has = (n) => colors.has(n);
  const ground = ['canvas', 'surface', 'background', 'bg'].find(has);
  const ink = ['ink', 'foreground', 'text'].find(has);
  const muted = ['muted', 'muted-foreground', 'ink'].find(has);
  // Un bloc doit se voir sur le fond dans chaque thème, et se distinguer des blocs déjà pris
  const visible = (n) => has(n) && contexts.every((c) => (srgbIn(c, n) && ground && srgbIn(c, ground) ? contrastRatio(srgbIn(c, n), srgbIn(c, ground)) >= 1.15 : !!srgbIn(c, n)));
  const distinct = (n, taken) => taken.every((t) => contrastRatio(srgbIn(contexts[0], n), srgbIn(contexts[0], t)) >= 1.1);
  const chroma = (n) => {
    const c = srgbIn(contexts[0], n);
    return c ? Math.max(...c) - Math.min(...c) : 0;
  };
  const pick = (candidates, taken) => candidates.find((n) => visible(n) && !taken.includes(n) && distinct(n, taken));
  const taken = [];
  const byChroma = [...colors].filter((n) => !/-(soft|hover|active|foreground)$|^on-/.test(n)).sort((a, b) => chroma(b) - chroma(a));
  const main = pick(['primary', 'brand', 'accent', ...byChroma], taken);
  if (main) taken.push(main);
  const tone = pick([`${main}-hover`, `${main}-strong`, `${main}-active`, 'accent', 'secondary', `${main}-soft`, 'nav-active'], taken);
  if (tone) taken.push(tone);
  const deep = pick([ink, 'nav', 'foreground', ...byChroma].filter(Boolean), taken);
  if (deep) taken.push(deep);
  const signal = pick(['warning', 'success', 'info', 'danger', ...byChroma], taken);
  if (signal) taken.push(signal);

  // Échelles : le pas (une ligne de liste, sinon un espacement entre 40 et 64px), la tuile (un contrôle), les rayons
  const spacing = (tokens.spacing?.tokens ?? []).map((t) => ({ name: t.name, px: px(t.value) })).filter((t) => t.px > 0);
  const step = spacing.find((t) => /row/.test(t.name) && t.px >= 40 && t.px <= 64) ?? spacing.find((t) => t.px >= 40 && t.px <= 64);
  const u = step?.px ?? 48;
  const tileToken = spacing.find((t) => t.px < u && t.px >= u * 0.6);
  const s = tileToken?.px ?? u - 8;
  const radius = (tokens.radius?.tokens ?? []).map((t) => ({ name: t.name, px: px(t.value) })).filter((t) => t.px !== null).sort((a, b) => a.px - b.px);
  const tileRadius = radius.find((t) => /control/.test(t.name)) ?? radius[0];
  const blockRadius = radius.find((t) => /card/.test(t.name)) ?? radius.at(-1);
  const H = 288;

  // Nom : la plus grande taille (120 à 64px) où sa plus longue ligne tient dans 440px ; deux lignes au plus
  const display = tokens.type.families.display ?? tokens.type.families.sans ?? '';
  const factor = /mono/i.test(display) ? 0.62 : /(^|,)\s*serif\s*$/.test(display) ? 0.55 : 0.6;
  const splits = [[title], ...[...title.matchAll(/[ -]/g)].map((m) => [title.slice(0, m.index + (m[0] === '-' ? 1 : 0)).trim(), title.slice(m.index + 1).trim()])];
  const sizeOf = (lines, width, max) => Math.min(max, Math.floor(width / (Math.max(...lines.map((l) => l.length)) * factor)), Math.floor((H - 96) / (lines.length * 0.95)));
  let lines = splits.reduce((best, l) => (sizeOf(l, 440, 120) > sizeOf(best, 440, 120) ? l : best));
  let size = sizeOf(lines, 440, 120);
  const band = size < 64;
  if (band) {
    lines = splits.reduce((best, l) => (sizeOf(l, 864, 64) > sizeOf(best, 864, 64) ? l : best));
    size = sizeOf(lines, 864, 64);
  }

  // Blocs : côté droit (x ≥ 480) en grille modulaire, ou bande en haut si le nom est trop large
  const blocks = [];
  const tiles = [];
  if (!band) {
    const xA = 960 - 4 * u;
    if (main) blocks.push({ token: main, x: xA, y: 0, w: 4 * u, h: Math.min(5 * u, H - u) });
    if (tone) blocks.push({ token: tone, x: xA - 3 * u, y: 0, w: 3 * u, h: 2 * u });
    if (deep) blocks.push({ token: deep, x: xA - 3 * u, y: 3 * u, w: 3 * u, h: H - 3 * u });
    if (signal && 5 * u < H) blocks.push({ token: signal, x: xA, y: 5 * u, w: 2 * u, h: H - 5 * u });
    const rows = Math.floor(Math.min(5 * u, H - u) / u);
    for (const [row, col, span] of [[1, 0, 2], [1, 3, 1], [2, 1, 1], [3, 0, 1], [3, 2, 2], [4, 1, 2]])
      if (row < rows) tiles.push({ x: xA + col * u + (u - s) / 2, y: row * u + (u - s) / 2, w: span * u - (u - s), h: s });
  } else {
    const bh = 2 * u;
    let x = 960;
    for (const [token, w] of [[main, 6], [deep, 3], [tone, 4], [signal, 2]]) {
      if (!token) continue;
      x -= w * u;
      blocks.push({ token, x, y: 0, w: w * u, h: bh });
    }
    if (main) for (const [col, span] of [[0, 2], [3, 1], [4, 2]]) tiles.push({ x: 960 - 6 * u + col * u + (u - s) / 2, y: (u - s) / 2, w: span * u - (u - s), h: s });
  }
  const used = [...new Set(blocks.map((b) => b.token))];
  const cls = (token) => `c-${token}`;
  const rect = (r, classes) => `<rect class="${classes}" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/>`;
  const scale = [step ? `${step.name} ${u}px` : `pas de ${u}px`, tileToken ? `${tileToken.name} ${s}px` : `tuile de ${s}px`, tileRadius?.name, blockRadius?.name].filter(Boolean).join(', ');
  const derivation = [
    `Blocs : ${blocks.map((b) => `color-${b.token} ${b.w}×${b.h}`).join(', ')} (multiples de ${step ? step.name : `${u}px`}).`,
    band
      ? `Disposition : bande de blocs inégaux en haut, ${main ? `color-${main}` : 'le premier'} au bord droit ; le nom est trop large pour la zone de gauche.`
      : `Disposition : grille modulaire à droite, color-${main ?? '…'} déborde en haut et à droite, color-${deep ?? '…'} en bas.`,
    `Motif : tuiles de la taille d'un contrôle, découpées dans color-${main ?? '…'} au pas d'une ligne, certaines sur deux colonnes comme les boutons : une interface dense et modulaire.`,
    `Échelles : ${scale}.`,
  ];
  const nameStyle = `margin:0;font-family:var(--font-${tokens.type.families.display ? 'display' : 'sans'}, system-ui, sans-serif);font-weight:700;font-size:${size}px;line-height:${lines.length > 1 ? 0.95 : 0.92};letter-spacing:-0.02em;color:var(--color-${ink ?? 'ink'})`;
  const textBlock = band
    ? `position:absolute;left:48px;right:48px;top:${2 * u + u / 2}px`
    : `position:absolute;left:48px;bottom:40px;width:440px`;
  return `<!-- @dsCard height=${H} -->
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>${esc(title)} · couverture</title>
${fonts ? `<link rel="stylesheet" href="${esc(fonts)}">\n` : ''}<style>
body { margin: 0; }
.cover { position: relative; width: 960px; height: ${H}px; overflow: hidden; background: var(--color-${ground ?? 'canvas'}); }
${used.map((t) => `.${cls(t)} { fill: var(--color-${t}); }`).join('\n')}
.cut { fill: var(--color-${ground ?? 'canvas'}); }
${blockRadius ? `.block { rx: var(--${blockRadius.name}); }\n` : ''}${tileRadius ? `.tile { rx: var(--${tileRadius.name}); }\n` : ''}</style>
</head>
<body>
<div class="cover">
  <!--
    ${derivation.join('\n    ')}
  -->
  <svg width="960" height="${H}" viewBox="0 0 960 ${H}" style="position:absolute;inset:0" aria-hidden="true">
    ${blocks.map((b) => rect(b, `block ${cls(b.token)}`)).join('\n    ')}
    ${tiles.map((t) => rect(t, 'tile cut')).join('\n    ')}
  </svg>
  <div style="${textBlock}">
    <p style="${nameStyle}">${lines.map(esc).join('<br>')}</p>
    <p style="margin:12px 0 0;max-width:440px;font-family:var(--font-sans, system-ui, sans-serif);font-size:14px;line-height:20px;color:var(--color-${muted ?? 'muted'})">${esc(tagline)}</p>
  </div>
</div>
</body>
</html>
`;
}

// ---------- Index ----------
const identifier = (title) => {
  const id = pascal(title) || 'DesignSystem';
  return /^\d/.test(id) ? `DS${id}` : id;
};

/**
 * Fichiers du système, chemin sous project/ → contenu. options.index : l'index déjà publié (ses clés et son marqueur
 * sont gardés, lastChange remplacé) ; by, via, at : l'auteur, la source et la date de lastChange ; repo, ref : la
 * provenance notée dans tokens.json (meta).
 */
export function claudeDesignSystem(reference, options) {
  const { title, css = '', head = '', fonts = '', rules = [], sources = [], index = null, by = 'screenspec', via = 'screenspec', at = new Date().toISOString(), repo = null, ref = null } = options;
  const tailwind = /^\d+\.\d+\.\d+$/.test(options.tailwind ?? '') ? options.tailwind : TAILWIND;
  const tagline = options.tagline ?? `Identité visuelle et composants ${of(title)}.`;
  const notes = [];
  const { tokens, skipped, textScale } = convertTokens(reference, title);
  tokens.meta = { source: 'screenspec', ...(repo ? { repo } : {}), ...(ref ? { ref } : {}), sources, synced: at };
  const files = new Map();

  // Composants : un dossier chacun, au nom d'un identifiant JavaScript (Button, ShellDesktop)
  const folders = new Set(['Cover']);
  const components = reference.components.map((c) => {
    let folder = (c.kind === 'react' && c.exports?.[0]) || pascal(c.id) || 'Component';
    if (/^\d/.test(folder)) folder = `C${folder}`;
    while (folders.has(folder)) folder = `${folder}Component`;
    folders.add(folder);
    const preview = componentPreview(c, { css, head, fonts, tailwind });
    return { c, folder, preview };
  });
  for (const { c, folder, preview } of components) {
    files.set(`components/${folder}/README.md`, reference.files.get(`components/${c.id}.md`));
    if (preview) {
      files.set(`components/${folder}/preview.html`, preview);
      if (preview.length > 256 * 1024) notes.push(`components/${folder}/preview.html is over 256 KB: the page will refuse it`);
    }
  }
  const lucide = reference.components.some((c) => /data-lucide=/.test(c.html ?? ''));
  files.set('README.md', brandBook({ title, reference, tokens, textScale, fonts, lucide, components, skipped, rules }));
  files.set('tokens.json', JSON.stringify(tokens, null, 2) + '\n');
  files.set('tokens.css', compileCss(tokens, title));
  files.set('components/Cover/preview.html', cover({ title, tagline, reference, tokens, fonts }));

  // Index : écrit en dernier à la publication ; un index déjà là garde ses clés et son marqueur
  const colors = tokens.color.tokens.length;
  const lastChange = {
    by: clamp(by, 200),
    at,
    via: clamp(via, 120),
    note: clamp(`Synchronisé depuis ${sources.join(', ') || 'le code'} : ${colors} couleurs, ${components.length} composants${skipped.length ? `, ${skipped.length} tokens non repris` : ''}.`, 280),
  };
  if (index && index.editing !== 'code') notes.push('the system is edited in its page (no "editing": "code" in its index): publishing these files replaces those edits');
  const document = index
    ? { ...index, lastChange }
    : {
        v: 3,
        layout: 'files',
        createdOnFiles: { v: 1, at },
        title,
        namespace: identifier(title),
        libraries: [],
        sections: {},
        groups: [],
        assetGroups: {},
        blobs: {},
        docs: { readme: 'project/README.md', sections: [] },
        editing: 'code',
        lastChange,
      };
  files.set('design-system.json', JSON.stringify(document, null, 2) + '\n');
  return { files, skipped, notes, colors, themes: tokens.color.themes.map((t) => t.id), components: components.length };
}

/** Auteur, dépôt et révision, lus par git dans root ; null quand git ne répond pas. */
function gitInfo(root) {
  const git = (...args) => {
    try {
      return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch {
      return '';
    }
  };
  const url = git('remote', 'get-url', 'origin');
  const repo = url.match(/([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/)?.[1] ?? null;
  const sha = git('rev-parse', '--short', 'HEAD');
  const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
  return {
    user: git('config', 'user.name') || null,
    repo,
    github: /github\.com/.test(url),
    sha: sha || null,
    ref: sha ? `${branch && branch !== 'HEAD' ? branch : ''}@${sha}` : null,
  };
}

/**
 * Écrit le système dans <dir>/project/, réécrit en entier ; l'index déjà là (<dir>/project/design-system.json, lu
 * depuis l'artifact avant une nouvelle synchronisation) garde ses clés. Refuse un dossier project/ qui contient autre
 * chose, ou un index sans marqueur. SOURCE_DATE_EPOCH fixe la date (builds reproductibles).
 */
export function writeClaudeDesignSystem(dir, reference, options) {
  const project = join(dir, 'project');
  const indexFile = join(project, 'design-system.json');
  let index = null;
  if (existsSync(indexFile)) {
    index = JSON.parse(readFileSync(indexFile, 'utf8'));
    if (!index.createdOnFiles && !index.convertedFrom) throw new Error(`${indexFile} has no createdOnFiles or convertedFrom marker: it is not the index of a design system, nothing written.`);
  } else if (existsSync(project) && readdirSync(project).length) throw new Error(`${project} holds files but no design-system.json: choose an empty folder.`);
  const git = gitInfo(options.root ?? process.cwd());
  const epoch = Number(process.env.SOURCE_DATE_EPOCH);
  const at = (Number.isFinite(epoch) && epoch > 0 ? new Date(epoch * 1000) : new Date()).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const result = claudeDesignSystem(reference, {
    ...options,
    index,
    at,
    by: options.by ?? git.user ?? 'screenspec',
    via: options.via ?? (git.repo && git.sha ? `${git.github ? 'GitHub · ' : ''}${git.repo}@${git.sha}` : 'screenspec'),
    repo: git.repo,
    ref: git.ref,
  });
  rmSync(project, { recursive: true, force: true });
  for (const [path, content] of result.files) {
    const file = join(project, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  return { ...result, project, merged: index !== null };
}
