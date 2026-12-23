// Copie de shared/scripts/contrast.mjs : ne pas modifier ici, modifier la source puis lancer npm run sync.
/**
 * Contrastes WCAG 2.2 des tokens de couleur : lecture des couleurs CSS, rapport de contraste, paires texte / fond que
 * les maquettes emploient. Module de check-contrast.mjs (contrôle en ligne de commande) et de design-reference.mjs
 * (contrastes de la référence design, thème par thème). Aucune dépendance : Node 18+ suffit.
 */

// [texte, fond, ratio minimal, obligatoire ?] ; une paire dont un token manque est ignorée
export const PAIRS = [
  ['ink', 'canvas', 4.5, true],
  ['ink', 'surface', 4.5, true],
  ['ink', 'surface-alt', 4.5, true],
  ['muted', 'surface', 4.5, true],
  ['muted', 'canvas', 4.5, true],
  ['muted', 'surface-alt', 4.5, true],
  ['on-primary', 'primary', 4.5, true],
  ['on-primary', 'primary-hover', 4.5, true],
  ['primary', 'surface', 4.5, true],
  ['primary', 'primary-soft', 4.5, true],
  ['success', 'success-soft', 4.5, true],
  ['warning', 'warning-soft', 4.5, true],
  ['danger', 'danger-soft', 4.5, true],
  ['info', 'info-soft', 4.5, true],
  ['on-danger', 'danger', 4.5, true],
  // Couleurs d'état et de marque posées directement sur les fonds (« Haute », « 1 test en échec », liens)
  ['primary', 'canvas', 4.5, true],
  ['success', 'surface', 4.5, true],
  ['warning', 'surface', 4.5, true],
  ['danger', 'surface', 4.5, true],
  ['info', 'surface', 4.5, true],
  ['ink', 'primary-soft', 4.5, true],
  ['muted', 'primary-soft', 4.5, true],
  ['success', 'canvas', 4.5, true],
  ['warning', 'canvas', 4.5, true],
  ['danger', 'canvas', 4.5, true],
  ['nav-ink', 'nav', 4.5, true],
  ['nav-muted', 'nav', 4.5, true],
  ['nav-ink', 'nav-active', 4.5, true],
  // WCAG 1.4.11 : bordure qui délimite un champ. Souvent assoupli dans les outils internes.
  ['line-strong', 'surface', 3, false],
];

/**
 * Paires à contrôler pour ces tokens (nom sans --color- → valeur). Au sens de daisyUI, le texte d'un état est
 * <état>-content, posé sur <état> (au lieu de <état> sur <état>-soft). Un token on-<x> propre au produit se contrôle
 * sur <x>.
 */
export function pairsFor(tokens) {
  const daisy = (name) => ['success', 'warning', 'info', 'danger'].includes(name) && tokens[`${name}-content`];
  const pairs = PAIRS.map(([text, background, min, required]) => {
    if (daisy(text)) return [`${text}-content`, background.endsWith('-soft') && background.startsWith(text) ? text : background, min, required];
    return [text, background, min, required];
  });
  const known = new Set(pairs.map(([text, background]) => `${text}|${background}`));
  for (const name of Object.keys(tokens)) {
    const base = name.match(/^on-(.+)$/)?.[1];
    if (base && tokens[base] && !known.has(`${name}|${base}`)) pairs.push([name, base, 4.5, true]);
  }
  return pairs.filter(([text, background]) => tokens[text] && tokens[background]);
}

// Nombre CSS, en pourcentage ou non, ramené à [0, 1] (scale : la valeur qui vaut 1)
const unit = (s, scale) => (s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s) / scale);
function hslToRgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0), f(8), f(4)];
}

/**
 * Couleur CSS → { colorSpace: 'srgb' | 'oklch', components, alpha } (composantes sRGB dans [0, 1], OKLCH en L C H) ;
 * null pour ce que ce module ne sait pas lire (var(), color-mix(), mot-clé).
 */
export function parseColor(css) {
  const v = String(css).trim().toLowerCase();
  const hex = v.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (hex) {
    const h = hex[1].length <= 4 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
    const [r, g, b, a = 255] = h.match(/../g).map((x) => parseInt(x, 16));
    return { colorSpace: 'srgb', components: [r / 255, g / 255, b / 255], alpha: a / 255 };
  }
  const fn = v.match(/^(rgba?|hsla?|oklch)\(([^()]+)\)$/);
  if (!fn) return null;
  const [main, alphaPart] = fn[2].split('/').map((s) => s.trim());
  const parts = main.split(/[\s,]+/).filter(Boolean);
  const extra = alphaPart ?? (parts.length === 4 ? parts.pop() : undefined);
  if (parts.length !== 3) return null;
  const alpha = extra === undefined ? 1 : unit(extra, 1);
  if (fn[1].startsWith('rgb')) return { colorSpace: 'srgb', components: parts.map((p) => unit(p, 255)), alpha };
  if (fn[1].startsWith('hsl')) return { colorSpace: 'srgb', components: hslToRgb(parseFloat(parts[0]), unit(parts[1], 100), unit(parts[2], 100)), alpha };
  return { colorSpace: 'oklch', components: [unit(parts[0], 1), parseFloat(parts[1]), parseFloat(parts[2])], alpha };
}

// sRGB encodé ↔ linéaire
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toEncoded = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const clip = (c) => Math.min(1, Math.max(0, c));

/** Composantes sRGB encodées dans [0, 1] d'une couleur lue par parseColor (OKLCH converti, ramené dans le gamut). */
export function srgbOf(color) {
  if (color.colorSpace === 'srgb') return color.components.map(clip);
  const [L, C, H] = color.components;
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => toEncoded(clip(c)));
}

/** Luminance relative WCAG d'une couleur sRGB encodée ([0, 1]). */
export function luminance([r, g, b]) {
  const [R, G, B] = [r, g, b].map(toLinear);
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

/** Rapport de contraste WCAG de deux couleurs sRGB encodées. */
export function contrastRatio(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/**
 * Contrastes des paires présentes dans ces tokens (nom sans --color- → valeur CSS ; var(--color-x) suit l'alias).
 * Une paire dont une couleur est transparente ou illisible a ratio null : son rendu dépend de ce qu'il y a dessous.
 */
export function contrastRows(tokens) {
  const resolve = (name, seen = new Set()) => {
    const value = tokens[name];
    const alias = String(value ?? '').trim().match(/^var\(--color-([\w-]+)\)$/)?.[1];
    if (alias && !seen.has(alias)) return resolve(alias, seen.add(name));
    return value === undefined ? null : parseColor(value);
  };
  return pairsFor(tokens).map(([text, background, min, required]) => {
    const fg = resolve(text);
    const bg = resolve(background);
    const ratio = fg && bg && fg.alpha === 1 && bg.alpha === 1 ? contrastRatio(srgbOf(fg), srgbOf(bg)) : null;
    return { text, background, min, required, ratio, pass: ratio === null ? null : ratio >= min };
  });
}
