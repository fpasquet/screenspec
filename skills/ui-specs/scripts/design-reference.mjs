#!/usr/bin/env node
// Copie de shared/scripts/design-reference.mjs : ne pas modifier ici, modifier la source puis lancer npm run sync.
/**
 * Référence design : l'identité d'un produit et ses composants, en fichiers ouverts que toute personne et tout agent
 * lisent sans dépendre d'un outil (format : schemas/design-system.schema.json).
 *
 *   README.md            point d'entrée : règles d'usage, tokens par groupe, composants
 *   design-system.json   index : nom, sources, fichiers, composants, tokens écartés
 *   tokens.json          tokens au format DTCG 2025.10 (W3C Design Tokens Community Group)
 *   components/<id>.md   un fichier par composant : usage, variantes ou emplacements, balisage
 *
 * Sources : le bloc @theme de tokens.css (Tailwind CSS v4), rangé par commentaires de groupe (« Surfaces »), chaque
 * token suivi de son commentaire d'usage ; les composants de base que ces tokens permettent (bouton, champ,
 * pastilles d'état) ; les composants partagés (<template id="tpl-…">, précédé d'un commentaire qui le décrit).
 * Un token que le format DTCG ne sait pas dire (var(), calc(), unité em…) est écarté et listé. Aucune date : les
 * mêmes sources donnent les mêmes fichiers.
 *
 * Usage : node design-reference.mjs <tokens.css> <dossier> [--title <nom>] [--components <a.html>[,<b.html>…]]
 *   Le dossier est réécrit en entier. Module : designReference({ theme, title, components, sources }) → { files, skipped,
 *   tokens, components }, puis writeReference(dossier, files).
 * Aucune dépendance : Node 18+ suffit.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FORMAT = 1;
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

// ---------- Valeurs DTCG ----------
const round = (n, digits = 4) => Number(n.toFixed(digits));
const hex2 = (n) => Math.round(n * 255).toString(16).padStart(2, '0');
const srgb = (r, g, b, alpha = 1) => {
  const value = { colorSpace: 'srgb', components: [r, g, b].map((c) => round(c)) };
  if (alpha < 1) value.alpha = round(alpha, 3);
  value.hex = `#${[r, g, b].map(hex2).join('')}`;
  return value;
};
// Nombre CSS, en pourcentage ou non, ramené à [0, 1] (scale : la valeur qui vaut 1)
const unit = (s, scale) => (s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s) / scale);
function hslToRgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0), f(8), f(4)];
}
/** Couleur CSS → valeur DTCG ; alias pour var(--color-…) ; null si le format ne sait pas la dire. */
export function dtcgColor(css) {
  const v = css.trim().toLowerCase();
  const alias = v.match(/^var\(--color-([\w-]+)\)$/);
  if (alias) return `{color.${alias[1]}}`;
  const hex = v.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (hex) {
    const h = hex[1].length <= 4 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
    const [r, g, b, a = 255] = h.match(/../g).map((x) => parseInt(x, 16));
    return srgb(r / 255, g / 255, b / 255, a / 255);
  }
  const fn = v.match(/^(rgba?|hsla?|oklch)\(([^()]+)\)$/);
  if (!fn) return null;
  const [main, alphaPart] = fn[2].split('/').map((s) => s.trim());
  const parts = main.split(/[\s,]+/).filter(Boolean);
  const extra = alphaPart ?? (parts.length === 4 ? parts.pop() : undefined);
  if (parts.length !== 3) return null;
  const alpha = extra === undefined ? 1 : unit(extra, 1);
  if (fn[1].startsWith('rgb')) return srgb(...parts.map((p) => unit(p, 255)), alpha);
  if (fn[1].startsWith('hsl')) return srgb(...hslToRgb(parseFloat(parts[0]), unit(parts[1], 100), unit(parts[2], 100)), alpha);
  const value = { colorSpace: 'oklch', components: [round(unit(parts[0], 1)), round(parseFloat(parts[1])), round(parseFloat(parts[2]))] };
  if (alpha < 1) value.alpha = round(alpha, 3);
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
    out.push({ id: 'button', name: 'Bouton', summary: 'Déclenche une action ; sa variante dit son poids.', source: 'tokens.css', variants });
  }
  if (has('--spacing-control', '--radius-control', '--color-line-strong', '--color-surface', '--color-muted'))
    out.push({
      id: 'input',
      name: 'Champ de saisie',
      summary: "Saisie d'un texte court, à la hauteur des boutons.",
      source: 'tokens.css',
      variants: [{ name: 'default', label: 'Champ', use: 'toujours précédé de son libellé', html: '<input type="text" placeholder="Champ de saisie" class="h-control w-56 rounded-control border border-line-strong bg-surface px-3 placeholder:text-muted">' }],
    });
  const states = [...names].filter((n) => /^--color-[\w-]+-soft$/.test(n) && names.has(n.replace(/-soft$/, '')) && !/primary/.test(n)).map((n) => n.slice(8, -5));
  if (states.length)
    out.push({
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
  const lines = [`# ${c.name}`, '', sentence(c.summary) || `Composant partagé ${code(c.id)}.`, '', `Source : ${code(c.source)}${c.variants ? '' : ` (template ${code(`tpl-${c.id}`)})`}.`];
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

function readme({ title, groups, dtcg, components, sources }) {
  const count = groups.reduce((n, g) => n + g.tokens.length, 0) - dtcg.skipped.length;
  const spaces = NAMESPACES.filter((ns) => ns.classes.length && dtcg.json[ns.space]);
  const lines = [
    `# ${title} · référence design`,
    '',
    `Identité visuelle et composants ${of(title)}, à lire avant de concevoir ou de coder un écran. Générée depuis ${enumerate(sources.map(code))} : ne pas la modifier à la main.`,
    '',
    '## Fichiers',
    '',
    '| Fichier | Contenu |',
    '|---|---|',
    `| ${code('tokens.json')} | ${count} tokens au format DTCG 2025.10 (W3C Design Tokens Community Group) |`,
    ...(components.length ? [`| ${code('components/')} | ${components.length} composants, un fichier chacun |`] : []),
    `| ${code('design-system.json')} | index de ces fichiers |`,
    '',
    '## Règles',
    '',
    '- Employer seulement les tokens ci-dessous, par leurs classes Tailwind CSS v4 : ni couleur de la palette par défaut (`bg-blue-600`), ni valeur arbitraire (`bg-[#2554c7]`, `h-[40px]`).',
    '- Un token est une variable CSS `--<espace>-<nom>` du bloc `@theme` ; son espace donne ses classes :',
    '',
    '| Espace | Classes |',
    '|---|---|',
    ...spaces.map((ns) => `| ${code(ns.space)} | ${ns.classes.map((c) => code(`${c}-<nom>`)).join(', ')} |`),
    '',
    '- Hors Tailwind, la même valeur se lit par sa variable : `var(--color-primary)`.',
    '- Un composant ci-dessous existe déjà : le reprendre plutôt que d\'en composer un autre.',
    '',
    '## Tokens',
  ];
  for (const g of groups) {
    lines.push('', `### ${g.title || 'Sans groupe'}`, '');
    if (g.note) lines.push(sentence(g.note), '');
    lines.push('| Token | Valeur | Usage |', '|---|---|---|');
    for (const t of g.tokens) lines.push(`| ${code(t.name)} | ${code(cell(t.value))} | ${cell(t.note)} |`);
  }
  if (dtcg.skipped.length) lines.push('', `Absents de ${code('tokens.json')} : ${dtcg.skipped.map((s) => `${code(s.name)} (${s.reason})`).join(', ')}.`);
  if (components.length) {
    lines.push('', '## Composants', '', '| Composant | Résumé |', '|---|---|');
    for (const c of components) lines.push(`| [${c.name}](components/${c.id}.md) | ${cell(sentence(c.summary))} |`);
  }
  return lines.join('\n') + '\n';
}

/**
 * Fichiers de la référence : chemin → contenu. theme : le bloc @theme ; components : [{ source, html }] des
 * fichiers de templates partagés ; sources : noms à citer (tokens.css et ces fichiers).
 */
export function designReference({ theme, title, components = [], sources = ['tokens.css'] }) {
  const groups = parseTokens(theme);
  const names = new Set(groups.flatMap((g) => g.tokens.map((t) => t.name)));
  const dtcg = dtcgTokens(groups, { title });
  const list = [...recipes(names), ...components.flatMap((f) => templateComponents(f.html, f.source))];
  const files = new Map();
  files.set('README.md', readme({ title, groups, dtcg, components: list, sources }));
  files.set('tokens.json', JSON.stringify(dtcg.json, null, 2) + '\n');
  for (const c of list) files.set(`components/${c.id}.md`, componentDoc(c));
  const index = {
    $schema: 'https://github.com/fpasquet/screenspec/blob/main/schemas/design-system.schema.json',
    format: FORMAT,
    name: title,
    readme: 'README.md',
    tokens: { file: 'tokens.json', format: 'dtcg-2025.10', count: names.size - dtcg.skipped.length },
    sources,
    components: list.map((c) => ({ id: c.id, name: c.name, summary: sentence(c.summary), file: `components/${c.id}.md`, source: c.source })),
    skipped: dtcg.skipped,
  };
  files.set('design-system.json', JSON.stringify(index, null, 2) + '\n');
  return { files, skipped: dtcg.skipped, tokens: index.tokens.count, components: list };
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
  const theme = readFileSync(tokensFile, 'utf8').match(/@theme\s*\{[\s\S]*?\n\}/)?.[0];
  if (!theme) {
    console.error(`@theme block not found in ${tokensFile}`);
    process.exit(1);
  }
  const files = (option('components') ?? '').split(',').filter(Boolean);
  for (const f of files) if (!existsSync(f)) (console.error(`Not found: ${f}`), process.exit(1));
  const reference = designReference({
    theme,
    title: option('title') ?? 'Produit',
    components: files.map((f) => ({ source: basename(f), html: readFileSync(f, 'utf8') })),
    sources: [basename(tokensFile), ...files.map((f) => basename(f))],
  });
  writeReference(out, reference.files);
  console.log(`Design reference: ${reference.tokens} token(s), ${reference.components.length} component(s) → ${join(out, 'README.md')}`);
  if (reference.skipped.length) console.log(`Not in tokens.json: ${reference.skipped.map((s) => `${s.name} (${s.reason})`).join(', ')}`);
}
