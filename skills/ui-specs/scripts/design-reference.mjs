#!/usr/bin/env node
// Copie de shared/scripts/design-reference.mjs : ne pas modifier ici, modifier la source puis lancer npm run sync.
/**
 * Référence design : l'identité d'un produit et ses composants, en fichiers ouverts que toute personne et tout agent
 * lisent sans dépendre d'un outil (format : schemas/design-system.schema.json).
 *
 *   README.md            point d'entrée : règles d'usage, tokens par groupe, composants
 *   design-system.json   index : nom, sources, fichiers, composants, tokens écartés
 *   tokens.json          tokens au format DTCG 2025.10 (W3C Design Tokens Community Group)
 *   themes/<nom>.tokens.json   (si le produit a des thèmes) valeurs qu'un thème redéfinit, au même format
 *   tokens.resolver.json (si le produit a des thèmes) tokens.json et un thème assemblés (module resolver de DTCG)
 *   components/<id>.md   un fichier par composant : usage, variantes, emplacements ou classes, balisage
 *   index.html           (facultatif) la même référence en page autonome, avec les aperçus
 *
 * Sources : le bloc @theme de tokens.css (Tailwind CSS v4), rangé par commentaires de groupe (« Surfaces »), chaque
 * token suivi de son commentaire d'usage. Thèmes : les blocs .<nom> (.dark) ou [data-theme="<nom>"] de la feuille, qui
 * redéfinissent des tokens du bloc @theme, précédés d'un commentaire « Sombre : rôle ». Contrastes : ceux des paires
 * texte / fond (contrast.mjs), dans chaque thème. Composants, selon qui appelle :
 *   - specs (ui-specs) : ceux de base que les tokens permettent (bouton, champ, pastilles d'état), puis les composants
 *     partagés (<template id="tpl-…">, précédé d'un commentaire « Nom : rôle ») ;
 *   - application (design-system) : les composants React décrits par l'appelant (variantes CVA, classes sémantiques)
 *     et les familles de classes sans composant.
 * Un token que le format DTCG ne sait pas dire (var(), calc(), unité em…) est écarté et listé. Aucune date : les
 * mêmes sources donnent les mêmes fichiers.
 *
 * Usage : node design-reference.mjs <tokens.css> <dossier> [--title <nom>] [--components <a.html>[,<b.html>…]]
 *   Le dossier est réécrit en entier. Module : designReference({ theme, css, title, templates, components, sources, page })
 *   → { files, skipped, tokens, groups, components, themes, contexts, contrast }, puis writeReference(dossier, files) ;
 *   referencePage() : la page HTML ; themeCss() : les blocs des thèmes, à joindre au bloc @theme d'une page ;
 *   ruleLines(), contrastLines(), componentSamples() : règles, contrastes et aperçus, repris par claude-design-system.mjs.
 * Aucune dépendance : Node 18+ suffit.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contrastRows, parseColor } from './contrast.mjs';

export const FORMAT = 1;
// Clé d'extension DTCG : un identifiant stable, gardé tel quel depuis le renommage du dépôt en specfirst, car les outils
// qui lisent les références déjà écrites s'y fient.
const EXTENSION = 'com.github.fpasquet.screenspec';

/**
 * Tokens du bloc @theme, par groupe. Un commentaire seul sur sa ligne ouvre un groupe (« Surfaces », ou « Polices :
 * note ») ; un commentaire en fin de déclaration décrit l'usage du token.
 */
export function parseTokens(theme) {
  const body = theme.slice(theme.indexOf('{') + 1, theme.lastIndexOf('}'));
  const groups = [];
  let group = null;
  for (const m of body.matchAll(/\/\*([\s\S]*?)\*\/|(--[\w-]+)\s*:\s*([^;]+);[ \t]*(?:\/\*([\s\S]*?)\*\/)?/g)) {
    if (m[1] !== undefined) {
      const text = m[1].replace(/\s+/g, ' ').trim();
      const [title, ...rest] = text.split(/\s:\s/);
      const note = rest.join(' : ');
      groups.push((group = { title, note: note && note[0].toUpperCase() + note.slice(1), tokens: [] }));
      continue;
    }
    if (!group) groups.push((group = { title: '', note: '', tokens: [] }));
    group.tokens.push({ name: m[2], value: m[3].trim(), note: (m[4] ?? '').replace(/\s+/g, ' ').trim() });
  }
  return groups.filter((g) => g.tokens.length);
}

// ---------- Thèmes ----------
/**
 * Règles d'une feuille CSS : { selector, body, comment } (comment : le commentaire qui précède le sélecteur). Les blocs
 * @layer, @media et @supports sont parcourus ; les autres règles @ (dont @theme) sont ignorées.
 */
function cssRules(css) {
  const out = [];
  let i = 0;
  let prelude = '';
  let comment = '';
  const skipComment = (j) => {
    const end = css.indexOf('*/', j + 2);
    return end < 0 ? css.length : end + 2;
  };
  while (i < css.length) {
    if (css.startsWith('/*', i)) {
      const end = skipComment(i);
      if (!prelude.trim()) comment = css.slice(i + 2, end - 2);
      i = end;
    } else if (css[i] === ';' || css[i] === '}') {
      prelude = comment = '';
      i++;
    } else if (css[i] === '{') {
      let depth = 1;
      let j = i + 1;
      while (j < css.length && depth) {
        if (css.startsWith('/*', j)) {
          j = skipComment(j);
          continue;
        }
        if (css[j] === '{') depth++;
        else if (css[j] === '}') depth--;
        j++;
      }
      const selector = prelude.trim();
      const body = css.slice(i + 1, j - 1);
      if (/^@(?:layer|media|supports)\b/.test(selector)) out.push(...cssRules(body));
      else if (!selector.startsWith('@')) out.push({ selector, body, comment: comment.replace(/[\s*]+/g, ' ').trim() });
      prelude = comment = '';
      i = j;
    } else prelude += css[i++];
  }
  return out;
}

// Partie de sélecteur d'un thème : .dark ou [data-theme="dark"], éventuellement sur :root ou html
const THEME_PART = /^(:root|html)?(?:\.([a-z][\w-]*)|\[data-theme=(["']?)([\w-]+)\3\])$/i;
const THEME_LABELS = { dark: 'Sombre', light: 'Clair' };

/**
 * Thèmes de la feuille : un bloc dont le sélecteur nomme un thème (.dark, [data-theme="dark"], en liste) et qui ne
 * déclare que des variables (et color-scheme). Seules les variables du bloc @theme (names) comptent : un thème
 * redéfinit des tokens, il n'en crée pas. Plusieurs blocs du même thème s'ajoutent, le dernier l'emporte.
 * → [{ name, label, note, selector, activation: { class } | { attribute, value }, root, tokens: [{ name, value, note }] }]
 */
export function parseThemes(css, names) {
  const themes = new Map();
  for (const rule of cssRules(css)) {
    const parts = rule.selector.split(',').map((p) => p.trim().match(THEME_PART));
    if (!parts.length || parts.includes(null)) continue;
    const ids = new Set(parts.map((m) => m[2] ?? m[4]));
    if (ids.size !== 1) continue;
    const body = rule.body.replace(/\/\*[\s\S]*?\*\//g, '');
    const properties = body.split(';').map((d) => d.split(':')[0].trim()).filter(Boolean);
    if (properties.some((p) => !p.startsWith('--') && p !== 'color-scheme')) continue;
    // Un commentaire est lu en entier (une déclaration mise en commentaire n'est pas un token), sauf celui qui suit une
    // déclaration : son usage
    const tokens = [...rule.body.matchAll(/\/\*[\s\S]*?\*\/|(--[\w-]+)\s*:\s*([^;]+);[ \t]*(?:\/\*([\s\S]*?)\*\/)?/g)]
      .filter((m) => m[1] && names.has(m[1]))
      .map((m) => ({ name: m[1], value: m[2].trim(), note: (m[3] ?? '').replace(/\s+/g, ' ').trim() }));
    if (!tokens.length) continue;
    const [name] = ids;
    // « Sombre : rôle » : le nom avant « : », la première phrase du rôle après
    const [head, ...rest] = rule.comment.split(/\s:\s/);
    const named = rest.length > 0 && head.length <= 40;
    const theme = themes.get(name) ?? {
      name,
      label: named ? head : THEME_LABELS[name] ?? name,
      note: named ? rest.join(' : ').match(/^[\s\S]*?(?:\.(?=\s)|$)/)[0].trim() : '',
      selectors: new Set(),
      activation: parts[0][2] ? { class: name } : { attribute: 'data-theme', value: name },
      root: true,
      tokens: new Map(),
    };
    for (const part of rule.selector.split(',')) theme.selectors.add(part.trim());
    theme.root &&= parts.every((m) => m[1]);
    for (const t of tokens) theme.tokens.set(t.name, t);
    themes.set(name, theme);
  }
  return [...themes.values()].map(({ selectors, tokens, ...t }) => ({ ...t, selector: [...selectors].join(', '), tokens: [...tokens.values()] }));
}

/** Paires obligatoires sous le seuil WCAG, une ligne par paire (messages des scripts). */
export function contrastWarnings(contrast) {
  return contrast
    .filter((r) => r.required && r.pass === false)
    .map((r) => `contrast ${r.ratio} below ${r.min}:1 for ${r.text} on ${r.background} (theme ${r.theme}): change a value in the tokens.`);
}

/** Blocs CSS des thèmes, à joindre au bloc @theme d'une page : la classe ou l'attribut du thème change les tokens. */
export function themeCss(themes) {
  return themes.map((t) => `${t.selector} {\n${t.tokens.map((x) => `  ${x.name}: ${x.value};`).join('\n')}\n}`).join('\n');
}

// ---------- Valeurs DTCG ----------
const round = (n, digits = 4) => Number(n.toFixed(digits));
const hex2 = (n) => Math.round(n * 255).toString(16).padStart(2, '0');
const srgb = (r, g, b, alpha = 1) => {
  const value = { colorSpace: 'srgb', components: [r, g, b].map((c) => round(c)) };
  if (alpha < 1) value.alpha = round(alpha, 3);
  value.hex = `#${[r, g, b].map(hex2).join('')}`;
  return value;
};
/** Couleur CSS → valeur DTCG ; alias pour var(--color-…) ; null si le format ne sait pas la dire. */
export function dtcgColor(css) {
  const v = css.trim().toLowerCase();
  const alias = v.match(/^var\(--color-([\w-]+)\)$/);
  if (alias) return `{color.${alias[1]}}`;
  const color = parseColor(v);
  if (!color) return null;
  if (color.colorSpace === 'srgb') return srgb(...color.components, color.alpha);
  const value = { colorSpace: 'oklch', components: color.components.map((c) => round(c)) };
  if (color.alpha < 1) value.alpha = round(color.alpha, 3);
  return value;
}
/** Longueur CSS → dimension DTCG (px ou rem, les seules unités du format) ; null sinon. */
export function dtcgDimension(css) {
  const m = css.trim().match(/^(-?\d*\.?\d+)(px|rem)?$/);
  if (!m || (!m[2] && Number(m[1]) !== 0)) return null;
  return { value: Number(m[1]), unit: m[2] ?? 'px' };
}
// Découpe aux virgules hors parenthèses et hors guillemets
const splitTop = (s) => {
  const out = [];
  let depth = 0, quote = null, current = '';
  for (const c of s) {
    if (quote) quote = c === quote ? null : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ',' && !depth) {
      out.push(current.trim());
      current = '';
      continue;
    }
    current += c;
  }
  return [...out, current.trim()].filter(Boolean);
};
function dtcgShadow(css) {
  const layers = splitTop(css).map((layer) => {
    const color = layer.match(/(?:rgba?|hsla?|oklch)\([^()]*\)|#[0-9a-f]{3,8}\b|var\(--color-[\w-]+\)/i)?.[0];
    const rest = (color ? layer.replace(color, ' ') : layer).trim().split(/\s+/);
    const inset = rest[0] === 'inset' || rest.at(-1) === 'inset';
    const lengths = rest.filter((p) => p !== 'inset').map(dtcgDimension);
    if (!color || lengths.length < 2 || lengths.length > 4 || lengths.includes(null)) return null;
    const [offsetX, offsetY, blur = { value: 0, unit: 'px' }, spread = { value: 0, unit: 'px' }] = lengths;
    const value = { color: dtcgColor(color), offsetX, offsetY, blur, spread };
    if (!value.color) return null;
    if (inset) value.inset = true;
    return value;
  });
  if (!layers.length || layers.includes(null)) return null;
  return layers.length === 1 ? layers[0] : layers;
}
// Espaces de noms de Tailwind v4 : type DTCG, conversion, classes qu'ils donnent (README)
const NAMESPACES = [
  { space: 'color', type: 'color', convert: dtcgColor, classes: ['bg', 'text', 'border', 'ring', 'fill'] },
  { space: 'font-weight', type: 'fontWeight', convert: (v) => (/^\d+$/.test(v) ? Number(v) : null), classes: ['font'] },
  { space: 'font', type: 'fontFamily', convert: (v) => splitTop(v).map((f) => f.replace(/^["']|["']$/g, '')), classes: ['font'] },
  { space: 'text', type: 'dimension', convert: dtcgDimension, classes: ['text'] },
  { space: 'leading', type: 'number', convert: (v) => (/^\d*\.?\d+$/.test(v) ? Number(v) : null), classes: ['leading'] },
  { space: 'tracking', type: 'dimension', convert: dtcgDimension, classes: ['tracking'] },
  { space: 'radius', type: 'dimension', convert: dtcgDimension, classes: ['rounded'] },
  { space: 'spacing', type: 'dimension', convert: dtcgDimension, classes: ['h', 'w', 'p', 'm', 'gap'] },
  { space: 'shadow', type: 'shadow', convert: dtcgShadow, classes: ['shadow'] },
  { space: 'breakpoint', type: 'dimension', convert: dtcgDimension, classes: [] },
  { space: 'container', type: 'dimension', convert: dtcgDimension, classes: ['max-w'] },
];
const namespaceOf = (name) => NAMESPACES.find((n) => name.startsWith(`--${n.space}-`));

/** Tokens au format DTCG : un groupe par espace de noms ; ceux que le format ne sait pas dire, avec la raison. */
export function dtcgTokens(groups, { title } = {}) {
  const json = { $description: `${title ? `${title} · ` : ''}tokens de tokens.css (bloc @theme de Tailwind CSS v4), format DTCG 2025.10.` };
  const skipped = [];
  for (const g of groups)
    for (const t of g.tokens) {
      const ns = namespaceOf(t.name);
      const key = ns ? t.name.slice(ns.space.length + 3) : '';
      if (!ns) skipped.push({ name: t.name, reason: 'espace de noms sans type DTCG' });
      else if (key.includes('--')) skipped.push({ name: t.name, reason: 'modificateur Tailwind (--)' });
      else if (/[.{}$]/.test(key)) skipped.push({ name: t.name, reason: 'nom interdit par DTCG (. { } $)' });
      else {
        const value = ns.convert(t.value);
        if (value === null) {
          skipped.push({ name: t.name, reason: `valeur que DTCG ne sait pas dire (${t.value})` });
          continue;
        }
        const token = { $type: ns.type, $value: value };
        if (t.note) token.$description = t.note;
        token.$extensions = { [EXTENSION]: { variable: t.name, ...(g.title ? { group: g.title } : {}) } };
        (json[ns.space] ??= {})[key] = token;
      }
    }
  return { json, skipped };
}

// ---------- Composants ----------
const BUTTON = 'inline-flex h-control items-center gap-2 rounded-control';
/**
 * Composants de base que les tokens du gabarit permettent, tels que les maquettes les emploient. Un composant dont
 * un token manque n'est pas proposé.
 */
export function recipes(names) {
  const has = (...list) => list.every((n) => names.has(n));
  const out = [];
  if (has('--color-primary', '--color-on-primary', '--spacing-control', '--radius-control')) {
    const variants = [
      { name: 'primary', label: 'Principal', use: "l'action principale de la zone, une seule à la fois", html: `<button type="button" class="${BUTTON} bg-primary px-4 font-medium text-on-primary">Principal</button>` },
    ];
    if (has('--color-line-strong', '--color-surface'))
      variants.push({ name: 'secondary', label: 'Secondaire', use: 'les autres actions', html: `<button type="button" class="${BUTTON} border border-line-strong bg-surface px-4 font-medium">Secondaire</button>` });
    if (has('--color-muted')) variants.push({ name: 'ghost', label: 'Discret', use: 'une action de faible poids (Annuler, Plus)', html: `<button type="button" class="${BUTTON} px-3 font-medium text-muted">Discret</button>` });
    if (has('--color-danger', '--color-on-danger'))
      variants.push({ name: 'danger', label: 'Supprimer', use: 'une action destructrice, confirmée', html: `<button type="button" class="${BUTTON} bg-danger px-4 font-medium text-on-danger">Supprimer</button>` });
    out.push({ kind: 'base', id: 'button', name: 'Bouton', summary: 'Déclenche une action ; sa variante dit son poids.', source: 'tokens.css', variants });
  }
  if (has('--spacing-control', '--radius-control', '--color-line-strong', '--color-surface', '--color-muted'))
    out.push({
      kind: 'base',
      id: 'input',
      name: 'Champ de saisie',
      summary: "Saisie d'un texte court, à la hauteur des boutons.",
      source: 'tokens.css',
      variants: [{ name: 'default', label: 'Champ', use: 'toujours précédé de son libellé', html: '<input type="text" placeholder="Champ de saisie" class="h-control w-56 rounded-control border border-line-strong bg-surface px-3 placeholder:text-muted">' }],
    });
  const states = [...names].filter((n) => /^--color-[\w-]+-soft$/.test(n) && names.has(n.replace(/-soft$/, '')) && !/primary/.test(n)).map((n) => n.slice(8, -5));
  if (states.length)
    out.push({
      kind: 'base',
      id: 'badge',
      name: "Pastille d'état",
      summary: "Statut court d'un objet : fond -soft, texte de la couleur pleine.",
      source: 'tokens.css',
      variants: states.map((k) => ({ name: k, label: k, use: `état « ${k} »`, html: `<span class="inline-flex items-center rounded-full bg-${k}-soft px-2 py-0.5 text-xs font-medium text-${k}">${k}</span>` })),
    });
  return out;
}

/** Composants partagés d'un fichier de templates : <template id="tpl-…">, décrit par le commentaire qui le précède. */
export function templateComponents(html, source) {
  return [...html.matchAll(/(?:<!--((?:(?!-->)[\s\S])*)-->\s*)?<template id="tpl-([\w-]+)">([\s\S]*?)<\/template>/g)].map((m) => {
    const body = m[3].replace(/^\n+|\s+$/g, '');
    const indent = Math.min(...body.split('\n').filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
    const attr = (name) => [...new Set([...body.matchAll(new RegExp(`\\s${name}="([^"]+)"`, 'g'))].map((x) => x[1]))];
    // « Coquille mobile : barre du haut… » : le nom avant « : », le résumé après (sinon, l'id et tout le commentaire)
    const comment = (m[1] ?? '').replace(/\s+/g, ' ').trim();
    const [head, ...rest] = comment.split(/\s:\s/);
    const named = rest.length > 0 && head.length <= 40;
    return {
      kind: 'template',
      id: m[2],
      name: named ? head : m[2],
      summary: named ? rest.join(' : ') : comment,
      source,
      slots: attr('data-slot'),
      zones: attr('data-zone'),
      navs: attr('data-nav'),
      html: body.split('\n').map((l) => l.slice(indent)).join('\n'),
    };
  });
}

// ---------- Fichiers ----------
const code = (s) => `\`${s}\``;
const cell = (s) => String(s).replace(/\|/g, '\\|');
const sentence = (s) => (s ? s[0].toUpperCase() + s.slice(1) + (/[.!?…]$/.test(s) ? '' : '.') : '');
// « a, b et c »
const enumerate = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} et ${items.at(-1)}` : items.join(''));
// « de Orbe » → « d'Orbe »
const of = (title) => (/^[aeiouyàâéèêîôû]/i.test(title) ? `d'${title}` : `de ${title}`);

function componentDoc(c) {
  const lines = [`# ${c.name}`, '', sentence(c.summary) || `Composant partagé ${code(c.id)}.`, ''];
  if (c.kind === 'react') {
    const [main, ...others] = c.exports;
    lines.push(`Import : ${code(`import { ${main} } from '${c.import}';`)}${others.length ? ` (aussi : ${others.map(code).join(', ')})` : ''}.`, '', `Sources : ${c.sources.map(code).join(', ')}.`);
    if (c.props.length) {
      lines.push('', '## Variantes', '', `Classe de base : ${code(c.base)} ; chaque valeur ajoute ses classes.`, '', '| Prop | Valeur | Classes |', '|---|---|---|');
      for (const p of c.props) for (const v of p.values) lines.push(`| ${code(p.name)} | ${code(v.name)}${v.name === p.default ? ' (défaut)' : ''} | ${v.classes ? code(v.classes) : '—'} |`);
    }
    if (c.classes.length) {
      lines.push('', '## Classes', '', `${c.classes.map(code).join(', ')} : classes sémantiques de ${code(c.sources.find((f) => f.endsWith('.css')) ?? c.sources[0])}.`);
      if (c.html) lines.push('', `Hors React, les mêmes classes donnent le même rendu : ${code(c.html)}.`);
    }
    return lines.join('\n') + '\n';
  }
  if (c.kind === 'classes') {
    lines.push(`Source : ${code(c.source)}, sans composant React : les classes se posent directement dans le balisage.`, '', '## Classes', '', c.classes.map(code).join(', ') + '.');
    return lines.join('\n') + '\n';
  }
  lines.push(`Source : ${code(c.source)}${c.variants ? '' : ` (template ${code(`tpl-${c.id}`)})`}.`);
  if (c.variants) {
    lines.push('', '## Variantes', '', '| Variante | Quand | Balisage |', '|---|---|---|');
    for (const v of c.variants) lines.push(`| ${code(v.name)} | ${cell(sentence(v.use))} | ${code(cell(v.html))} |`);
  } else {
    if (c.slots.length) lines.push('', '## Emplacements', '', ...c.slots.map((s) => `- ${code(s)} : rempli par l'écran qui emploie le composant (${code(`data-slot="${s}"`)}).`));
    if (c.zones.length) lines.push('', '## Zones', '', `${c.zones.map(code).join(', ')} : parties nommées (${code('data-zone')}), qu'un écran peut retirer.`);
    if (c.navs.length) lines.push('', '## Navigation', '', `Entrées ${c.navs.map(code).join(', ')} (${code('data-nav')}) : l'entrée de l'écran courant porte ${code('aria-current="page"')}.`);
    lines.push('', '## Balisage', '', '```html', c.html, '```');
  }
  return lines.join('\n') + '\n';
}

// Rapport de contraste à la française (4,62) ; seuil (4,5:1)
const ratioText = (n) => n.toFixed(2).replace('.', ',');
const minText = (n) => `${String(n).replace('.', ',')}:1`;
// Classe d'un token dans une paire : une bordure (line, line-strong) ou un texte, sur un fond
const pairClass = (name, background) => (background ? `bg-${name}` : /^line\b/.test(name) ? `border-${name}` : `text-${name}`);
const activationText = (t) =>
  `${t.activation.class ? `classe ${code(t.activation.class)}` : `attribut ${code(`${t.activation.attribute}="${t.activation.value}"`)}`} sur ${code('<html>')}${t.root ? '' : ' ou un ancêtre'}`;

/** Contrastes par paire, une colonne par thème (contexts : le thème de base, puis les autres). */
function contrastTable(contrast) {
  const pairs = new Map();
  for (const row of contrast) {
    const key = `${row.text}|${row.background}`;
    if (!pairs.has(key)) pairs.set(key, { ...row, results: {} });
    pairs.get(key).results[row.theme] = row;
  }
  return [...pairs.values()];
}

/**
 * Règles d'usage, en lignes Markdown : tokens par leurs classes, une classe par espace (spaces : color, radius…),
 * thèmes, puis rules ou celle des composants. tokens : les tokens que la première règle désigne.
 */
export function ruleLines({ spaces, themes = [], rules = [], tokens = 'les tokens ci-dessous' }) {
  const known = NAMESPACES.filter((ns) => ns.classes.length && spaces.includes(ns.space));
  return [
    `- Employer seulement ${tokens}, par leurs classes Tailwind CSS v4 : ni couleur de la palette par défaut (\`bg-blue-600\`), ni valeur arbitraire (\`bg-[#2554c7]\`, \`h-[40px]\`).`,
    '- Un token est une variable CSS `--<espace>-<nom>` du bloc `@theme` ; son espace donne ses classes :',
    '',
    '| Espace | Classes |',
    '|---|---|',
    ...known.map((ns) => `| ${code(ns.space)} | ${ns.classes.map((c) => code(`${c}-<nom>`)).join(', ')} |`),
    '',
    '- Hors Tailwind, la même valeur se lit par sa variable : `var(--color-primary)`.',
    ...(themes.length ? ["- Un thème change la valeur des tokens, pas leurs noms : les classes restent les mêmes, et un composant n'écrit jamais `dark:` pour une couleur."] : []),
    ...(rules.length ? rules.map((r) => `- ${r}`) : ["- Un composant ci-dessous existe déjà : le reprendre plutôt que d'en composer un autre."]),
  ];
}

/** Contrastes des paires texte / fond, en lignes Markdown (paragraphe, puis tableau : une colonne par thème) ; [] sans paire mesurée. */
export function contrastLines({ contrast, contexts, themes = [] }) {
  const table = contrastTable(contrast).filter((p) => Object.values(p.results).some((r) => r.ratio !== null));
  if (!table.length) return [];
  const failing = contrast.filter((r) => r.required && r.pass === false);
  const themeOf = (r) => (themes.length ? ` (${contexts.find((c) => c.name === r.theme).label.toLowerCase()})` : '');
  const cellOf = (r) => {
    if (!r || r.ratio === null) return '—';
    return r.pass ? ratioText(r.ratio) : r.required ? `**${ratioText(r.ratio)}** (échec)` : `${ratioText(r.ratio)} (sous le conseil)`;
  };
  return [
    `Rapports de contraste WCAG 2.2 des paires texte / fond que les écrans emploient${themes.length ? ', dans chaque thème' : ''} : 4,5:1 au moins pour un texte, 3:1 conseillé pour la bordure d'un champ. ${
      failing.length ? `Sous le seuil : ${failing.map((r) => `${code(pairClass(r.text))} sur ${code(pairClass(r.background, true))}${themeOf(r)}`).join(', ')}.` : 'Toutes les paires obligatoires passent.'
    }`,
    '',
    `| Texte | Fond | Minimum | ${contexts.map((c) => (themes.length ? c.label : 'Rapport')).join(' | ')} |`,
    `|---|---|---|${contexts.map(() => '---|').join('')}`,
    ...table.map(
      (p) => `| ${code(pairClass(p.text))} | ${code(pairClass(p.background, true))} | ${minText(p.min)}${p.required ? '' : ' (conseillé)'} | ${contexts.map((c) => cellOf(p.results[c.name])).join(' | ')} |`,
    ),
  ];
}

function readme({ title, groups, dtcg, components, sources, rules, page, themes, contexts, contrast }) {
  const count = groups.reduce((n, g) => n + g.tokens.length, 0) - dtcg.skipped.length;
  const spaces = NAMESPACES.filter((ns) => ns.classes.length && dtcg.json[ns.space]).map((ns) => ns.space);
  const [base] = contexts;
  const lines = [
    `# ${title} · référence design`,
    '',
    `Identité visuelle et composants ${of(title)}, à lire avant de concevoir ou de coder un écran. Générée depuis ${enumerate(sources.map(code))} : ne pas la modifier à la main.`,
    '',
    '## Fichiers',
    '',
    '| Fichier | Contenu |',
    '|---|---|',
    `| ${code('tokens.json')} | ${count} tokens au format DTCG 2025.10 (W3C Design Tokens Community Group)${themes.length ? `, thème ${base.label.toLowerCase()}` : ''} |`,
    ...themes.map((t) => `| ${code(t.file)} | ${t.tokens.length === 1 ? 'le token' : `les ${t.tokens.length} tokens`} que le thème ${t.label.toLowerCase()} redéfinit, au même format |`),
    ...(themes.length ? [`| ${code('tokens.resolver.json')} | ${code('tokens.json')} et un thème assemblés (module resolver de DTCG 2025.10) |`] : []),
    ...(components.length ? [`| ${code('components/')} | ${components.length} composants, un fichier chacun |`] : []),
    `| ${code('design-system.json')} | index de ces fichiers${contrast.length ? ', contrastes mesurés' : ''} |`,
    ...(page ? [`| ${code('index.html')} | la même référence en page HTML, avec les aperçus |`] : []),
    '',
    '## Règles',
    '',
    ...ruleLines({ spaces, themes, rules }),
  ];
  if (themes.length) {
    lines.push(
      '',
      '## Thèmes',
      '',
      `Un thème redéfinit des tokens sous les mêmes noms. Dans les tableaux de tokens, une case vide reprend la valeur du thème ${base.label.toLowerCase()}.`,
      '',
      '| Thème | Activation | Tokens redéfinis | Fichiers |',
      '|---|---|---|---|',
      `| ${base.label} (${code(base.name)}) | par défaut | — | ${code('tokens.json')} |`,
      ...themes.map((t) => `| ${t.label} (${code(t.name)}) | ${activationText(t)} | ${t.tokens.length} | ${code('tokens.json')}, puis ${code(t.file)} |`),
    );
    const notes = themes.filter((t) => t.note);
    // « Sombre : pour la nuit. » : la note suit les deux-points, sans capitale
    if (notes.length) lines.push('', ...notes.map((t) => `- ${t.label} : ${cell(sentence(t.note).replace(/^./, (c) => t.note[0]))}`));
    lines.push('', `Un outil obtient les tokens d'un thème avec ${code('tokens.resolver.json')} et l'entrée ${code(`{ "theme": "${themes[0].name}" }`)} (${code(`"${base.name}"`)} par défaut).`);
  }
  lines.push('', '## Tokens');
  const overrides = themes.map((t) => new Map(t.tokens.map((x) => [x.name, x.value])));
  for (const g of groups) {
    lines.push('', `### ${g.title || 'Sans groupe'}`, '');
    if (g.note) lines.push(sentence(g.note), '');
    lines.push(`| Token | ${themes.length ? [base.label, ...themes.map((t) => t.label)].join(' | ') : 'Valeur'} | Usage |`, `|---|---|${themes.map(() => '---|').join('')}---|`);
    for (const t of g.tokens) lines.push(`| ${code(t.name)} | ${code(cell(t.value))} | ${overrides.map((o) => (o.has(t.name) ? `${code(cell(o.get(t.name)))} | ` : ' | ')).join('')}${cell(t.note)} |`);
  }
  if (dtcg.skipped.length) lines.push('', `Absents de ${code('tokens.json')} : ${dtcg.skipped.map((s) => `${code(s.name)} (${s.reason})`).join(', ')}.`);
  const contrastPart = contrastLines({ contrast, contexts, themes });
  if (contrastPart.length) lines.push('', '## Contrastes', '', ...contrastPart);
  if (components.length) {
    lines.push('', '## Composants', '', '| Composant | Résumé |', '|---|---|');
    for (const c of components) lines.push(`| [${c.name}](components/${c.id}.md) | ${cell(sentence(c.summary))} |`);
  }
  return lines.join('\n') + '\n';
}

/**
 * Thèmes de la référence : le thème de base (tokens.json seul), puis ceux de la feuille, chacun avec ses tokens au
 * format DTCG (themes/<nom>.tokens.json). Le thème de base s'appelle light, ou default si un thème s'appelle déjà light.
 */
function referenceThemes(groups, css, title) {
  const names = new Set(groups.flatMap((g) => g.tokens.map((t) => t.name)));
  const themes = parseThemes(css, names);
  const baseName = themes.some((t) => t.name === 'light') ? 'default' : 'light';
  const base = { name: baseName, label: baseName === 'light' ? 'Clair' : 'Par défaut' };
  const origin = new Map(groups.flatMap((g) => g.tokens.map((t) => [t.name, { group: g.title, note: t.note }])));
  const skipped = [];
  for (const t of themes) {
    t.file = `themes/${t.name}.tokens.json`;
    // Mêmes groupes et même usage que dans tokens.json, sauf usage propre au thème
    const dtcg = dtcgTokens(t.tokens.map((x) => ({ title: origin.get(x.name).group, tokens: [{ ...x, note: x.note || origin.get(x.name).note }] })));
    dtcg.json.$description = `${title ? `${title} · ` : ''}thème ${t.label.toLowerCase()} (${t.name}) : valeurs qui remplacent celles de tokens.json (${t.selector}), format DTCG 2025.10.`;
    t.json = dtcg.json;
    skipped.push(...dtcg.skipped.map((x) => ({ ...x, theme: t.name })));
  }
  // Contrastes, thème par thème : les couleurs de base, puis celles que le thème redéfinit
  const colors = (overrides = []) =>
    Object.fromEntries(
      [...groups.flatMap((g) => g.tokens), ...overrides].filter((t) => t.name.startsWith('--color-')).map((t) => [t.name.slice('--color-'.length), t.value]),
    );
  const contexts = [{ ...base, tokens: colors() }, ...themes.map((t) => ({ name: t.name, label: t.label, tokens: colors(t.tokens) }))];
  const contrast = contexts.flatMap((c) =>
    contrastRows(c.tokens).map((r) => ({ theme: c.name, text: r.text, background: r.background, min: r.min, required: r.required, ratio: r.ratio === null ? null : round(r.ratio, 2), pass: r.pass })),
  );
  return { themes, base, contexts, contrast, skipped };
}

/** Document resolver de DTCG 2025.10 : tokens.json, puis le fichier du thème choisi (entrée « theme »). */
function resolverDocument(title, base, themes) {
  return {
    $schema: 'https://www.designtokens.org/schemas/2025.10/resolver.json',
    name: title,
    version: '2025.10',
    description: `Tokens ${of(title)} par thème : tokens.json, puis les valeurs du thème choisi.`,
    sets: { base: { sources: [{ $ref: 'tokens.json' }] } },
    modifiers: {
      theme: {
        description: `Thème : ${[base, ...themes].map((t) => `${t.name} (${t.label.toLowerCase()})`).join(', ')}.`,
        contexts: Object.fromEntries([[base.name, []], ...themes.map((t) => [t.name, [{ $ref: t.file }]])]),
        default: base.name,
      },
    },
    resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/theme' }],
  };
}

/**
 * Fichiers de la référence : chemin → contenu. theme : le bloc @theme ; css : la feuille où chercher les thèmes
 * (tokens.css entier, ou le fichier de tokens et le thème de l'application) ; templates : [{ source, html }] des
 * fichiers de templates partagés (specs) ; components : composants déjà décrits (kind react ou classes, application) ;
 * base : les composants de base tirés des tokens (specs) ; rules : règles d'usage qui remplacent celle des composants ;
 * page : options de referencePage, pour écrire aussi index.html ; sources : noms à citer.
 */
export function designReference({ theme, css = '', title, templates = [], components = [], base = true, rules = [], page = null, sources = ['tokens.css'] }) {
  const groups = parseTokens(theme);
  const names = new Set(groups.flatMap((g) => g.tokens.map((t) => t.name)));
  const dtcg = dtcgTokens(groups, { title });
  const { themes, base: baseTheme, contexts, contrast, skipped: themeSkipped } = referenceThemes(groups, css, title);
  const list = [...(base ? recipes(names) : []), ...components, ...templates.flatMap((f) => templateComponents(f.html, f.source))];
  const files = new Map();
  files.set('README.md', readme({ title, groups, dtcg, components: list, sources, rules, page, themes, contexts, contrast }));
  files.set('tokens.json', JSON.stringify(dtcg.json, null, 2) + '\n');
  for (const t of themes) files.set(t.file, JSON.stringify(t.json, null, 2) + '\n');
  if (themes.length) files.set('tokens.resolver.json', JSON.stringify(resolverDocument(title, baseTheme, themes), null, 2) + '\n');
  for (const c of list) files.set(`components/${c.id}.md`, componentDoc(c));
  const index = {
    $schema: 'https://github.com/fpasquet/specfirst/blob/main/schemas/design-system.schema.json',
    format: FORMAT,
    name: title,
    readme: 'README.md',
    tokens: { file: 'tokens.json', format: 'dtcg-2025.10', count: names.size - dtcg.skipped.length },
    ...(page ? { page: 'index.html' } : {}),
    sources,
    components: list.map((c) => ({
      id: c.id,
      kind: c.kind,
      name: c.name,
      summary: sentence(c.summary),
      file: `components/${c.id}.md`,
      source: c.source ?? c.sources[0],
      ...(c.import ? { import: c.import } : {}),
    })),
    ...(themes.length
      ? {
          resolver: 'tokens.resolver.json',
          themes: [
            { name: baseTheme.name, label: baseTheme.label, default: true, file: 'tokens.json' },
            ...themes.map((t) => ({ name: t.name, label: t.label, selector: t.selector, file: t.file, count: t.tokens.length - themeSkipped.filter((x) => x.theme === t.name).length })),
          ],
        }
      : {}),
    contrast,
    skipped: [...dtcg.skipped, ...themeSkipped],
  };
  files.set('design-system.json', JSON.stringify(index, null, 2) + '\n');
  if (page) files.set('index.html', referencePage({ title, theme, groups, components: list, themes, contexts, contrast, ...page }));
  return { files, skipped: index.skipped, tokens: index.tokens.count, groups, components: list, themes, contexts, contrast };
}

// ---------- Page HTML ----------
const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const PANGRAM = 'Portez ce vieux whisky au juge blond qui fume · 0123456789';
const VOID = new Set(['input', 'img', 'hr', 'br']);
// Aperçu d'un token en style en ligne : il ne dépend que de la variable CSS, pas de Tailwind
function tokenSample(name) {
  const space = namespaceOf(name)?.space;
  const v = `var(${name})`;
  if (space === 'color') return `<div class="dsr-sample" style="background:${v}"></div>`;
  if (space === 'font') return `<p class="dsr-text" style="font-family:${v}">${PANGRAM}</p>`;
  if (space === 'text') return `<p class="dsr-text" style="font-size:${v}">${PANGRAM}</p>`;
  if (space === 'radius') return `<div class="dsr-sample dsr-outline" style="border-radius:${v}"></div>`;
  if (space === 'shadow') return `<div class="dsr-sample dsr-raised" style="box-shadow:${v}"></div>`;
  if (space === 'spacing') return `<div class="dsr-bar" style="width:${v}"></div>`;
  return '';
}
/**
 * Aperçus d'un composant, une rangée par prop de variantes : chaque valeur rendue par ses classes (compilées par
 * Tailwind dans la page), les autres props à leur valeur par défaut. [{ label, items: [html] }] ; [] sans aperçu.
 */
export function componentSamples(c) {
  if (c.kind === 'base') return [{ label: '', items: c.variants.map((v) => v.html) }];
  if (c.kind !== 'react' || !c.props.length) return [];
  const element = c.element ?? 'div';
  // Libellé : la valeur ; un symbole dans un bouton carré (icon), où un mot déborderait
  const render = (classes, label) =>
    VOID.has(element)
      ? `<${element} class="${esc(classes)}"${element === 'input' ? ` placeholder="${esc(label)}"` : ''} title="${esc(label)}">`
      : `<${element}${element === 'button' ? ' type="button"' : ''} class="${esc(classes)}" title="${esc(label)}">${/icon/.test(label) ? '+' : esc(label)}</${element}>`;
  return c.props.map((p) => {
    const others = c.props.filter((o) => o !== p).map((o) => o.values.find((v) => v.name === o.default)?.classes ?? '');
    return { label: p.name, items: p.values.map((v) => render([c.base, v.classes, ...others].filter(Boolean).join(' '), v.name)) };
  });
}
// Texte d'un résumé : `code` Markdown rendu
const inline = (text) => esc(text).replace(/`([^`]+)`/g, '<code>$1</code>');

/**
 * Page HTML autonome de la référence : tokens (aperçus par leurs variables, sans compilation), contrastes, puis
 * composants (aperçus de leurs variantes, compilés dans le navigateur par Tailwind CSS v4 avec la feuille de
 * l'application). Des boutons changent de thème : la classe ou l'attribut du thème sur <html>. css : feuille pour
 * Tailwind (bloc @theme, thème, classes) ; head : balises en plus (daisyUI) ; tailwind : version du CDN.
 */
export function referencePage({ title, theme, groups, components, themes = [], contexts = [], contrast = [], css = '', head = '', tailwind = '4' }) {
  const vars = theme.slice(theme.indexOf('{') + 1, theme.lastIndexOf('}'));
  const themeValues = (name) =>
    themes
      .map((t) => [t, t.tokens.find((x) => x.name === name)])
      .filter(([, x]) => x)
      .map(([t, x]) => `<p class="dsr-value">${esc(t.label)} : ${esc(x.value)}</p>`)
      .join('');
  const tokenCards = (g) =>
    g.tokens
      .map((t) => `<li class="dsr-card">${tokenSample(t.name)}<p class="dsr-name">${esc(t.name)}</p><p class="dsr-value">${esc(t.value)}</p>${themeValues(t.name)}${t.note ? `<p class="dsr-note">${inline(t.note)}</p>` : ''}</li>`)
      .join('\n      ');
  const switcher = themes.length
    ? `\n    <p class="dsr-themes">Thème : ${contexts
        .map((c, i) => `<button type="button" data-dsr-theme="${esc(c.name)}" aria-pressed="${i === 0}">${esc(c.label)}</button>`)
        .join(' ')}</p>`
    : '';
  const switchScript = themes.length
    ? `\n<script>
// Thème choisi : sa classe ou son attribut sur <html>, ceux des autres retirés
const themes = ${JSON.stringify(themes.map((t) => ({ name: t.name, ...t.activation })))};
for (const button of document.querySelectorAll('[data-dsr-theme]'))
  button.addEventListener('click', () => {
    const html = document.documentElement;
    for (const t of themes) t.class ? html.classList.remove(t.class) : html.removeAttribute(t.attribute);
    const chosen = themes.find((t) => t.name === button.dataset.dsrTheme);
    if (chosen) chosen.class ? html.classList.add(chosen.class) : html.setAttribute(chosen.attribute, chosen.value);
    for (const other of document.querySelectorAll('[data-dsr-theme]')) other.setAttribute('aria-pressed', String(other === button));
  });
</script>`
    : '';
  const rows = contrastTable(contrast).filter((p) => Object.values(p.results).some((r) => r.ratio !== null));
  const contrastSection = rows.length
    ? `\n  <h2>Contrastes</h2>
  <p class="dsr-lead">WCAG 2.2 : 4,5:1 au moins pour un texte, 3:1 conseillé pour la bordure d'un champ.</p>
  <table class="dsr-table">
    <thead><tr><th>Texte</th><th>Fond</th><th>Minimum</th>${contexts.map((c) => `<th>${esc(themes.length ? c.label : 'Rapport')}</th>`).join('')}</tr></thead>
    <tbody>
      ${rows
        .map(
          (p) =>
            `<tr><td><code>${esc(pairClass(p.text))}</code></td><td><code>${esc(pairClass(p.background, true))}</code></td><td>${minText(p.min)}${p.required ? '' : ' (conseillé)'}</td>${contexts
              .map((c) => {
                const r = p.results[c.name];
                if (!r || r.ratio === null) return '<td>—</td>';
                return r.pass ? `<td>${ratioText(r.ratio)}</td>` : `<td class="dsr-fail">${ratioText(r.ratio)}${r.required ? ' (échec)' : ''}</td>`;
              })
              .join('')}</tr>`,
        )
        .join('\n      ')}
    </tbody>
  </table>`
    : '';
  const componentBlock = (c) => {
    const samples = componentSamples(c);
    return `<section class="dsr-section" id="${esc(c.id)}">
    <h3>${esc(c.name)}</h3>${c.summary ? `\n    <p class="dsr-lead">${inline(sentence(c.summary))}</p>` : ''}${samples
      .map((row) => `\n    ${row.label ? `<p class="dsr-prop">${esc(row.label)}</p>\n    ` : ''}<div class="dsr-preview">\n      ${row.items.join('\n      ')}\n    </div>`)
      .join('')}
    <p class="dsr-links"><a href="components/${esc(c.id)}.md">components/${esc(c.id)}.md</a>${c.import ? ` · <code>${esc(`import { ${c.exports[0]} } from '${c.import}'`)}</code>` : ''}</p>
  </section>`;
  };
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · référence design</title>
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@${tailwind}"></script>${head ? `\n${head}` : ''}
<style>
/* Tokens hors couche : les aperçus les lisent même si une feuille en couche (daisyUI) redéfinit un nom */
:root {${vars}}${themes.length ? `\n/* Thèmes : la classe ou l'attribut sur <html> redéfinit les tokens */\n${themeCss(themes)}` : ''}
</style>
<style>
/* Habillage de la page, préfixé dsr- pour ne croiser aucune classe de l'application */
body { margin: 0; background: #fff; }
.dsr-page { max-width: 72rem; margin: 0 auto; padding: 2rem 1.5rem 4rem; font: 15px/1.5 system-ui, sans-serif; color: #1f2328; }
.dsr-page h1 { font-size: 1.8rem; margin: 0; }
.dsr-page h2 { font-size: 1.3rem; margin: 2.5rem 0 0.5rem; }
.dsr-page h3 { font-size: 1.05rem; margin: 0; }
.dsr-lead, .dsr-note, .dsr-links { color: #59636e; margin: 0.25rem 0 0; }
.dsr-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); gap: 0.75rem; list-style: none; padding: 0; margin: 0.75rem 0 0; }
.dsr-card { border: 1px solid #d1d9e0; border-radius: 0.75rem; padding: 0.75rem; background: #fff; }
.dsr-sample { height: 3.5rem; border-radius: 0.5rem; border: 1px solid #d1d9e0; background: #fff; }
.dsr-outline { border: 2px solid #59636e; }
.dsr-raised { border: 0; margin: 0.25rem; }
.dsr-bar { height: 0.75rem; max-width: 100%; border-radius: 0.25rem; background: #9ec5fe; }
.dsr-text { margin: 0; overflow-wrap: anywhere; }
.dsr-name { font: 600 0.85rem ui-monospace, monospace; margin: 0.5rem 0 0; }
.dsr-value { font: 0.75rem ui-monospace, monospace; color: #59636e; margin: 0; overflow-wrap: anywhere; }
.dsr-group { margin-top: 1.5rem; }
.dsr-section { margin-top: 1.5rem; padding-top: 1.5rem; border-top: 1px solid #d1d9e0; }
.dsr-prop { font: 600 0.8rem ui-monospace, monospace; color: #59636e; margin: 0.75rem 0 0; }
/* Un aperçu est un bloc contenant : un composant en position fixe y reste */
.dsr-preview { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin-top: 0.75rem; padding: 1rem; border: 1px solid #d1d9e0; border-radius: 0.75rem; transform: translateZ(0); overflow: hidden; background: var(--color-canvas, #fff); color: var(--color-ink, inherit); }
.dsr-themes button { font: inherit; padding: 0.25rem 0.75rem; border: 1px solid #d1d9e0; border-radius: 999px; background: #fff; color: #1f2328; cursor: pointer; }
.dsr-themes button[aria-pressed="true"] { border-color: #1f2328; font-weight: 600; }
.dsr-table { border-collapse: collapse; margin-top: 0.75rem; font-size: 0.9rem; }
.dsr-table th, .dsr-table td { border-bottom: 1px solid #d1d9e0; padding: 0.35rem 0.75rem; text-align: left; }
.dsr-fail { color: #b42318; font-weight: 600; }
.dsr-page code { font: 0.85em ui-monospace, monospace; }
</style>
<style type="text/tailwindcss">
${css.trim()}
</style>
</head>
<body>
<main class="dsr-page">
  <header>
    <h1>${esc(title)} · référence design</h1>
    <p class="dsr-lead">Générée depuis le code : ne pas la modifier à la main. Les agents lisent <a href="README.md">README.md</a> ; les outils, <a href="tokens.json">tokens.json</a> (DTCG 2025.10)${themes.length ? ', <a href="tokens.resolver.json">tokens.resolver.json</a> (un thème)' : ''} et <a href="design-system.json">design-system.json</a>.</p>${switcher}
  </header>
  <h2>Tokens</h2>
${groups.map((g) => `  <section class="dsr-group">
    ${g.title ? `<h3>${esc(g.title)}</h3>` : ''}${g.note ? `<p class="dsr-lead">${inline(g.note)}</p>` : ''}
    <ul class="dsr-grid">
      ${tokenCards(g)}
    </ul>
  </section>`).join('\n')}${contrastSection}
${components.length ? `  <h2>Composants</h2>\n  ${components.map(componentBlock).join('\n  ')}` : ''}
</main>${switchScript}
</body>
</html>
`;
}

/** Écrit la référence dans dir, réécrit en entier. */
export function writeReference(dir, files) {
  rmSync(dir, { recursive: true, force: true });
  for (const [path, content] of files) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
}

// ---------- Ligne de commande ----------
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const option = (name) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const [tokensFile, out] = args.filter((a, i) => !a.startsWith('--') && !['--title', '--components'].includes(args[i - 1]));
  if (!tokensFile || !out) {
    console.error('Usage: node design-reference.mjs <tokens.css> <dir> [--title <name>] [--components <a.html>[,<b.html>…]]');
    process.exit(2);
  }
  const css = readFileSync(tokensFile, 'utf8');
  const theme = css.match(/@theme\s*\{[\s\S]*?\n\}/)?.[0];
  if (!theme) {
    console.error(`@theme block not found in ${tokensFile}`);
    process.exit(1);
  }
  const files = (option('components') ?? '').split(',').filter(Boolean);
  for (const f of files) if (!existsSync(f)) (console.error(`Not found: ${f}`), process.exit(1));
  const reference = designReference({
    theme,
    css,
    title: option('title') ?? 'Produit',
    templates: files.map((f) => ({ source: basename(f), html: readFileSync(f, 'utf8') })),
    sources: [basename(tokensFile), ...files.map((f) => basename(f))],
  });
  writeReference(out, reference.files);
  const themes = reference.themes.length ? `, theme(s) ${reference.themes.map((t) => t.name).join(', ')}` : '';
  console.log(`Design reference: ${reference.tokens} token(s)${themes}, ${reference.components.length} component(s) → ${join(out, 'README.md')}`);
  for (const line of contrastWarnings(reference.contrast)) console.log(`WARNING: ${line}`);
  if (reference.skipped.length) console.log(`Not in tokens.json: ${reference.skipped.map((s) => `${s.name} (${s.reason})`).join(', ')}`);
}
