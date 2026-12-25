#!/usr/bin/env node
/**
 * Contrôles automatiques d'une interface existante, aux formats de sa cible (desktop puis mobile pour un site), et
 * captures à relire.
 *
 * Usage : node audit.mjs <url | dossier | page.html> [<url> …] [--out <projet>/audit] [options]
 *
 *   <url>              une ou plusieurs pages (https://…, http://localhost:3000/…, file://…)
 *   <dossier>          les pages .html d'un site construit (export statique), index d'abord ; pour un site de specs
 *                      (ui-specs), les maquettes : chaque état de chaque parcours.html, seul et à son format
 *   --out <dossier>    où écrire audit.json, checks.md et captures/ (défaut : ./audit)
 *   --max-pages 20     au plus ce nombre de pages d'un dossier
 *   --platform web     cible du produit, qui fixe les formats audités : web (desktop et mobile, par défaut), mobile
 *                      (application mobile : mobile), desktop (application desktop : desktop)
 *   --sizes a,b        formats audités, à la place de ceux de la cible : desktop, tablet, mobile
 *   --screens 2        écrans capturés par page et par taille, en descendant (1 : le premier écran seulement)
 *   --no-screenshots   contrôles seulement, sans captures
 *   --no-baseline      ne pas comparer au passage précédent (<out>/audit.json)
 *   --strict           code de sortie 1 s'il reste un défaut bloquant (CI)
 *
 * Une page derrière une connexion : cookie de session dans la variable AUDIT_COOKIE (« nom=valeur; nom2=valeur2 »),
 * jamais en argument ni dans un fichier du projet.
 *
 * Pour chaque page et chaque taille (desktop 1440 × 900, tablette 820 × 1180 et mobile 390 × 844 avec émulation
 * tactile) ; document, noms accessibles et clavier sur le premier format audité :
 *   - document : langue, titre, viewport mobile, un seul h1, niveaux de titre sans saut ;
 *   - noms accessibles : images sans alt, champs sans étiquette, boutons et liens sans nom ;
 *   - contraste du texte sur son fond (WCAG AA : 4,5:1, 3:1 pour le grand texte), fond calculé sur les ancêtres
 *     (un texte sur une image ou un dégradé est compté « à vérifier ») ;
 *   - cibles tactiles en mobile et en tablette : moins de 24 × 24 px trop proches d'une autre (WCAG 2.5.8) bloquant, moins de
 *     44 × 44 px à revoir ;
 *   - débordement horizontal, texte coupé (overflow masqué ou points de suspension), texte de moins de 12 px en mobile ;
 *   - clavier : parcours à la touche Tab, éléments atteints, indicateur de focus visible, focus masqué,
 *     piège ; éléments cliquables (curseur main) hors d'atteinte du clavier.
 * Sortie : audit.json (tout le détail), checks.md (résumé à lire en premier, avec ce qui a changé depuis le passage
 * précédent), captures/<page>-<desktop|tablet|mobile>[-<n>].png (un fichier par écran). Le résumé s'affiche aussi.
 *
 * Ces contrôles ne remplacent ni la relecture des captures (references/grille-audit.md), ni un test au lecteur
 * d'écran. Nécessite Chrome ou Chromium (CHROME_PATH si le chemin n'est pas standard, CHROME_ARGS pour des options
 * en plus, « --no-sandbox » dans un conteneur). Node 18+, aucune dépendance.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const WITH_VALUE = new Set(['--out', '--max-pages', '--screens', '--platform', '--sizes']);
const option = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const inputs = args.filter((a, i) => !a.startsWith('--') && !WITH_VALUE.has(args[i - 1]));
if (!inputs.length) {
  console.error('Usage: node audit.mjs <url | folder | page.html> [<url> …] [--out <projet>/audit] [--platform web|mobile|desktop] [--sizes desktop,tablet,mobile] [--max-pages 20] [--screens 2] [--no-screenshots] [--no-baseline] [--strict]');
  process.exit(2);
}
// Formats audités : ceux de la cible du produit (comme sources/site.json → platform des specs), ou --sizes
const SIZES = {
  desktop: { name: 'desktop', label: 'desktop', width: 1440, height: 900, mobile: false, scale: 1 },
  tablet: { name: 'tablet', label: 'tablette', width: 820, height: 1180, mobile: true, scale: 2, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
  mobile: { name: 'mobile', label: 'mobile', width: 390, height: 844, mobile: true, scale: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
};
const PLATFORMS = { web: ['desktop', 'mobile'], mobile: ['mobile'], desktop: ['desktop'] };
const platform = option('platform', 'web');
if (!PLATFORMS[platform]) {
  console.error(`Unknown platform "${platform}" (expected: ${Object.keys(PLATFORMS).join(', ')}).`);
  process.exit(2);
}
const sizeNames = option('sizes', null)?.split(',').map((s) => s.trim()).filter(Boolean) ?? PLATFORMS[platform];
const unknownSizes = sizeNames.filter((s) => !SIZES[s]);
if (unknownSizes.length || !sizeNames.length) {
  console.error(`Unknown size(s) ${unknownSizes.join(', ') || '(none)'} (expected: ${Object.keys(SIZES).join(', ')}).`);
  process.exit(2);
}
// Ordre fixe (desktop, tablette, mobile) ; le premier format porte les contrôles du document et le clavier
const sizes = Object.keys(SIZES).filter((s) => sizeNames.includes(s)).map((s) => SIZES[s]);
const primary = sizes[0].name;
const outDir = resolve(option('out', 'audit'));
const maxPages = Number(option('max-pages', 20));
const screens = args.includes('--no-screenshots') ? 0 : Math.max(1, Number(option('screens', 2)));
const strict = args.includes('--strict');

// Pages à auditer : adresses telles quelles, pages .html d'un dossier (index d'abord), fichiers
const slug = (path) => path.replace(/^\/+|\/+$/g, '').replace(/\.html$/, '').replace(/[^a-zA-Z0-9-]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'index';
const depth = (path) => path.split(/[\\/]/).length;
const listHtml = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.name.startsWith('.') || e.name === 'node_modules' ? [] : e.isDirectory() ? listHtml(join(dir, e.name)) : e.name.endsWith('.html') ? [join(dir, e.name)] : [],
  );
const pages = [];
for (const input of inputs) {
  if (/^(https?|file):/.test(input)) pages.push({ name: slug(new URL(input).pathname), url: input });
  else if (existsSync(input) && statSync(input).isDirectory()) {
    const isIndex = (f) => (f.endsWith('index.html') ? 0 : 1);
    const files = listHtml(resolve(input)).sort((a, b) => depth(a) - depth(b) || isIndex(a) - isIndex(b) || a.localeCompare(b));
    // Site de specs : ses pages sont des documents de travail ; l'interface, ce sont les maquettes, que parcours.html
    // affiche une à une (?step=e2-mobile : le cadre seul, en taille réelle, sans pastilles). Chaque état à son format.
    const flows = files.filter((f) => f.endsWith('parcours.html') && /<div data-flow\b/.test(readFileSync(f, 'utf8')));
    if (flows.length) {
      // Une page par état (et par variante : Android, Jira…), une adresse par format : <fonctionnalité>-<état>[-<variante>]
      const states = new Map();
      for (const f of flows) {
        const feature = relative(resolve(input), f).split(/[\\/]/)[0];
        for (const [tag] of readFileSync(f, 'utf8').matchAll(/<div data-step="[^>]*>/g)) {
          const attr = (name) => tag.match(new RegExp(`\\bdata-${name}="([^"]*)"`))?.[1];
          if (!sizes.some((size) => size.name === attr('size'))) continue;
          const name = slug([feature, attr('state'), attr('variant')].filter(Boolean).join('-'));
          if (!states.has(name)) states.set(name, { name, urls: {} });
          states.get(name).urls[attr('size')] = `${pathToFileURL(f).href}?step=${attr('step')}`;
        }
      }
      const found = [...states.values()].map((p) => ({ ...p, url: Object.values(p.urls)[0], sizes: Object.keys(p.urls) }));
      if (found.length > maxPages) console.log(`NOTE: ${found.length} mocked-up states in ${input}, auditing the first ${maxPages} (--max-pages).`);
      console.log(`Specs site: auditing its mockups, each state alone at its formats (${Math.min(found.length, maxPages)} state(s)).`);
      pages.push(...found.slice(0, maxPages));
      continue;
    }
    if (files.length > maxPages) console.log(`NOTE: ${files.length} pages in ${input}, auditing the first ${maxPages} (--max-pages).`);
    for (const f of files.slice(0, maxPages)) pages.push({ name: slug(relative(resolve(input), f)), url: pathToFileURL(f).href });
  } else if (existsSync(input)) pages.push({ name: slug(input.split(/[\\/]/).pop()), url: pathToFileURL(resolve(input)).href });
  else {
    console.error(`Not found: ${input}`);
    process.exit(2);
  }
}
// Deux pages au même nom (« index » de deux dossiers, même chemin avec deux paramètres) : suffixe numéroté
const seen = new Map();
for (const p of pages) {
  const n = seen.get(p.name) ?? 0;
  seen.set(p.name, n + 1);
  if (n) p.name = `${p.name}-${n + 1}`;
}

const chrome = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].filter(Boolean).find((c) => existsSync(c));
if (!chrome) {
  console.error('No Chrome/Chromium found (set CHROME_PATH): no check without a browser. Audit from screenshots instead (SKILL.md).');
  process.exit(1);
}

// Protocole DevTools sur un tube (--remote-debugging-pipe) : messages JSON séparés par un octet nul, sans WebSocket
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const profile = mkdtempSync(join(tmpdir(), 'ui-audit-'));
const proc = spawn(
  chrome,
  ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, '--remote-debugging-pipe', ...(process.env.CHROME_ARGS ?? '').split(/\s+/).filter(Boolean), 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] },
);
let stderr = '';
proc.stderr.on('data', (d) => (stderr += d));
const exited = new Promise((ok) => proc.once('exit', ok));
const toChrome = proc.stdio[3];
const fromChrome = proc.stdio[4];
let nextId = 1;
const pending = new Map();
const listeners = new Set();
let buffer = '';
fromChrome.on('data', (chunk) => {
  buffer += chunk.toString('utf8');
  let end;
  while ((end = buffer.indexOf('\0')) >= 0) {
    const message = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    if (message.id && pending.has(message.id)) {
      const { ok, ko } = pending.get(message.id);
      pending.delete(message.id);
      message.error ? ko(new Error(message.error.message)) : ok(message.result);
    } else listeners.forEach((listener) => listener(message));
  }
});
const send = (method, params = {}, sessionId) =>
  new Promise((ok, ko) => {
    const id = nextId++;
    pending.set(id, { ok, ko });
    toChrome.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
  });
const waitFor = (method, sessionId, timeout) =>
  new Promise((ok) => {
    const done = (value) => {
      clearTimeout(timer);
      listeners.delete(listener);
      ok(value);
    };
    const timer = setTimeout(() => done(false), timeout);
    const listener = (m) => m.method === method && m.sessionId === sessionId && done(true);
    listeners.add(listener);
  });
const evaluate = async (sessionId, expression) => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
};
// Chrome écrit encore dans son profil juste après l'arrêt : attendre sa sortie avant de supprimer le profil
const quit = async () => {
  proc.kill();
  await Promise.race([exited, sleep(5000)]);
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    // profil temporaire : le système le nettoiera
  }
};
const startup = setTimeout(() => {
  console.error(`Chrome did not answer (${chrome}). In a container, CHROME_ARGS=--no-sandbox. ${stderr.split('\n').find((l) => /error|fatal/i.test(l)) ?? ''}`.trim());
  quit().then(() => process.exit(1));
}, 30000);
await send('Browser.getVersion');
clearTimeout(startup);

// Outils communs aux évaluations dans la page, installés une fois par page (window.__audit)
const helpers = () => {
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"]),[contenteditable="true"]';
  // Visible à l'écran : les éléments réservés aux lecteurs d'écran (sr-only, 1 × 1 px) ne comptent pas
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
  };
  const describe = (el) => {
    let d = el.tagName.toLowerCase();
    if (el.id) d += `#${el.id}`;
    else if (el.classList.length) d += `.${[...el.classList].slice(0, 2).join('.')}`;
    const text = (el.innerText || el.getAttribute('aria-label') || el.getAttribute('alt') || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ');
    return text ? `${d} « ${text.slice(0, 50)}${text.length > 50 ? '…' : ''} »` : d;
  };
  // Signature visuelle d'un élément, pour savoir si le focus change son apparence
  const signature = (el) => {
    const s = getComputedStyle(el);
    return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.backgroundColor, s.borderTopColor, s.color, s.textDecorationLine].join('|');
  };
  window.__audit = { FOCUSABLE, visible, describe, signature };
};

// Contrôles de la page ; ne renvoie que des données sérialisables
const inPage = (mobile) => {
  const { FOCUSABLE, visible, describe } = window.__audit;
  const MAX = 12;
  const name = (el) => {
    const labelledby = el.getAttribute('aria-labelledby');
    const byIds = labelledby ? labelledby.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ') : '';
    const labels = el.labels ? [...el.labels].map((l) => l.textContent).join(' ') : '';
    const imgAlt = [...el.querySelectorAll('img[alt], svg title')].map((i) => i.getAttribute('alt') ?? i.textContent).join(' ');
    return [el.getAttribute('aria-label'), byIds, labels, el.getAttribute('title'), el.innerText, el.value && el.type === 'submit' ? el.value : '', imgAlt].filter(Boolean).join(' ').trim();
  };
  const sample = (list) => ({ count: list.length, examples: [...new Set(list)].slice(0, MAX) });
  const all = document.body ? [...document.body.querySelectorAll('*')] : [];
  const ownText = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();

  // Document
  const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(visible).map((h) => Number(h.tagName[1]));
  const doc = {
    lang: document.documentElement.getAttribute('lang') || null,
    title: document.title || null,
    viewport: document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? null,
    h1: headings.filter((l) => l === 1).length,
    headingSkips: headings.filter((level, i) => i > 0 && level > headings[i - 1] + 1).length,
  };

  // Noms accessibles
  const images = [...document.querySelectorAll('img')].filter((i) => visible(i) && !i.hasAttribute('alt') && i.getAttribute('role') !== 'presentation' && i.getAttribute('aria-hidden') !== 'true').map((i) => `img ${i.getAttribute('src')?.split('/').pop()?.slice(0, 60) ?? ''}`);
  const fields = [...document.querySelectorAll('input,select,textarea')].filter((f) => visible(f) && !['hidden', 'submit', 'button', 'reset', 'image'].includes(f.type) && !name(f)).map(describe);
  const placeholderOnly = [...document.querySelectorAll('input,textarea')].filter((f) => visible(f) && f.placeholder && !(f.labels?.length || f.getAttribute('aria-label') || f.getAttribute('aria-labelledby'))).map(describe);
  const controls = [...document.querySelectorAll('button,a[href],[role="button"],[role="link"]')].filter((c) => visible(c) && c.getAttribute('aria-hidden') !== 'true' && !name(c)).map((c) => `${c.tagName.toLowerCase()} ${c.outerHTML.slice(0, 80)}`);

  // Contraste : texte direct de l'élément sur le premier fond opaque de ses ancêtres. Les couleurs passent par un
  // canvas, qui convertit tous les formats (oklch, lab, color()…) en sRGB.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const colors = new Map();
  const parse = (css) => {
    if (!css || css === 'transparent') return null;
    if (!colors.has(css)) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      colors.set(css, a ? { r, g, b, a: a / 255 } : null);
    }
    return colors.get(css);
  };
  const hex = ({ r, g, b }) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const luminance = ({ r, g, b }) => {
    const ch = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
  };
  const blend = (top, bottom) => ({ r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1 });
  const background = (el) => {
    const layers = [];
    for (let node = el; node; node = node.parentElement) {
      const s = getComputedStyle(node);
      if (s.backgroundImage && s.backgroundImage !== 'none') return null;
      const c = parse(s.backgroundColor);
      if (c) {
        layers.push(c);
        if (c.a >= 1) break;
      }
    }
    return layers.reverse().reduce((acc, c) => blend(c, acc), { r: 255, g: 255, b: 255, a: 1 });
  };
  const failing = new Map();
  const unknown = [];
  let checkedText = 0;
  for (const el of all) {
    if (!ownText(el) || !visible(el) || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'OPTION'].includes(el.tagName)) continue;
    const s = getComputedStyle(el);
    const fg = parse(s.color);
    if (!fg) continue;
    checkedText++;
    const bg = background(el);
    if (!bg) {
      unknown.push(describe(el));
      continue;
    }
    const color = blend(fg, bg);
    const [l1, l2] = [luminance(color), luminance(bg)].sort((a, b) => b - a);
    const ratio = (l1 + 0.05) / (l2 + 0.05);
    const size = parseFloat(s.fontSize);
    const required = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5;
    if (ratio < required) {
      const pair = `${hex(color)} sur ${hex(bg)}`;
      const entry = failing.get(pair) ?? { pair, ratio: Math.round(ratio * 100) / 100, required, count: 0, example: describe(el) };
      entry.count++;
      failing.set(pair, entry);
    }
  }

  // Cibles tactiles (mobile), WCAG 2.5.8 : une cible de moins de 24 × 24 px passe si un cercle de 24 px centré sur elle
  // ne touche aucune autre cible ni le cercle d'une autre petite cible ; les liens dans une phrase sont exclus
  const small = [];
  const tight = [];
  if (mobile) {
    const targets = [];
    for (const el of document.querySelectorAll('a[href],button,input:not([type="hidden"]),select,textarea,[role="button"],[role="link"],[role="tab"],[role="checkbox"],[role="switch"],[onclick],summary')) {
      if (!visible(el) || el.closest('[inert]') || targets.some((t) => t.el.contains(el) || el.contains(t.el))) continue;
      if (el.tagName === 'A' && getComputedStyle(el).display === 'inline' && (el.parentElement?.innerText.trim().length ?? 0) > el.innerText.trim().length + 20) continue;
      const r = el.getBoundingClientRect();
      targets.push({ el, r, x: r.left + r.width / 2, y: r.top + r.height / 2, undersized: r.width < 24 || r.height < 24 });
    }
    const distance = (t, r) => Math.hypot(Math.max(r.left - t.x, 0, t.x - r.right), Math.max(r.top - t.y, 0, t.y - r.bottom));
    for (const t of targets) {
      const label = `${describe(t.el)} (${Math.round(t.r.width)} × ${Math.round(t.r.height)})`;
      if (t.undersized) {
        const crowded = targets.some((o) => o !== t && (distance(t, o.r) < 12 || (o.undersized && Math.hypot(o.x - t.x, o.y - t.y) < 24)));
        (crowded ? small : tight).push(label);
      } else if (t.r.width < 44 || t.r.height < 44) tight.push(label);
    }
  }

  // Débordement, texte coupé, petits textes, éléments cliquables hors d'atteinte du clavier
  const overflowX = Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth ?? 0) - window.innerWidth;
  const clipped = [];
  const tiny = [];
  const mouseOnly = [];
  for (const el of all) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    const hasText = !!ownText(el);
    if (hasText && (s.overflow === 'hidden' || s.overflowX === 'hidden' || s.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) clipped.push(describe(el));
    if (mobile && hasText && parseFloat(s.fontSize) < 12) tiny.push(`${describe(el)} (${s.fontSize})`);
    if (!mobile && s.cursor === 'pointer' && el.tabIndex < 0 && !el.closest('[inert]') && !el.closest(FOCUSABLE) && !el.closest('label') && !el.querySelector(FOCUSABLE) && getComputedStyle(el.parentElement ?? el).cursor !== 'pointer') mouseOnly.push(describe(el));
  }

  return {
    doc,
    images: sample(images),
    fields: sample(fields),
    placeholderOnly: sample(placeholderOnly),
    controls: sample(controls),
    contrast: { checked: checkedText, failing: [...failing.values()].sort((a, b) => a.ratio - b.ratio).slice(0, MAX), failingPairs: failing.size, unknown: sample(unknown) },
    targets: { small: sample(small), tight: sample(tight) },
    overflowX: overflowX > 1 ? overflowX : 0,
    clipped: sample(clipped),
    tiny: sample(tiny),
    mouseOnly: sample(mouseOnly),
  };
};

// Parcours au clavier : prépare la page (sans transitions, signature de chaque élément focusable hors focus)
const keyboardPrepare = () => {
  const { FOCUSABLE, visible, signature } = window.__audit;
  const style = document.createElement('style');
  style.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}';
  document.head.append(style);
  document.activeElement?.blur?.();
  // Un conteneur inert (panneau replié, fond d'une fenêtre modale) n'est pas atteignable, et c'est voulu
  const focusable = [...document.querySelectorAll(FOCUSABLE)].filter((el) => visible(el) && !el.closest('[inert]'));
  focusable.forEach((el, i) => {
    el.__auditBase = signature(el);
    el.__auditIndex = i;
  });
  return focusable.length;
};
const keyboardStep = () => {
  const { describe, signature } = window.__audit;
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return { end: true };
  const r = el.getBoundingClientRect();
  const tiny = r.width <= 1 || r.height <= 1;
  const top = tiny ? null : document.elementFromPoint(Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1), Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1));
  return {
    // Identité de l'élément : deux liens au même libellé restent distincts
    id: el.__auditIndex ?? `other:${describe(el)}`,
    label: describe(el),
    // Le focus est entré dans un cadre : la page ne voit plus que l'iframe, jusqu'à ce qu'il en ressorte
    frame: el.tagName === 'IFRAME',
    // null : élément invisible (case à cocher stylée par son libellé…), indicateur impossible à juger
    indicator: tiny || el.__auditBase === undefined ? null : signature(el) !== el.__auditBase,
    obscured: !!top && !el.contains(top) && !top.contains(el),
  };
};
const keyboard = async (sessionId) => {
  const total = await evaluate(sessionId, `(${keyboardPrepare})()`);
  const frames = await evaluate(sessionId, `document.querySelectorAll('iframe').length`);
  const order = [];
  const ids = [];
  const noIndicator = [];
  const obscured = [];
  let trap = null;
  let repeat = 0;
  // Assez d'appuis pour les éléments comptés, ceux qui n'apparaissent qu'au focus (lien d'évitement) et les cadres
  for (let i = 0; i < Math.min(total * 2 + 10, 150) + Math.min(frames, 4) * 40; i++) {
    for (const type of ['rawKeyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }, sessionId);
    const step = await evaluate(sessionId, `(${keyboardStep})()`);
    if (step.end || (ids.length > 1 && step.id === ids[0])) break;
    if (step.id === ids.at(-1)) {
      if (!step.frame && ++repeat >= 2 && total > 1) {
        trap = step.label;
        break;
      }
      continue;
    }
    repeat = 0;
    ids.push(step.id);
    order.push(step.label);
    if (step.indicator === false) noIndicator.push(step.label);
    if (step.obscured) obscured.push(step.label);
  }
  const reached = [...new Set(ids.filter((id) => typeof id === 'number'))];
  // Éléments jamais atteints, pour les citer dans le constat
  const unreached = await evaluate(
    sessionId,
    `(() => { const seen = new Set(${JSON.stringify(reached)}); return [...document.querySelectorAll(window.__audit.FOCUSABLE)].filter((el) => el.__auditIndex !== undefined && !seen.has(el.__auditIndex)).slice(0, 12).map(window.__audit.describe); })()`,
  );
  return { focusable: total, reached: reached.length, unreached, order: order.slice(0, 30), noIndicator: noIndicator.slice(0, 12), noIndicatorCount: noIndicator.length, obscured: obscured.slice(0, 12), trap };
};

const previous = !args.includes('--no-baseline') && existsSync(join(outDir, 'audit.json')) ? JSON.parse(readFileSync(join(outDir, 'audit.json'), 'utf8')) : null;
mkdirSync(screens ? join(outDir, 'captures') : outDir, { recursive: true });
const cookies = (process.env.AUDIT_COOKIE ?? '').split(';').map((c) => c.trim()).filter((c) => c.includes('=')).map((c) => ({ name: c.slice(0, c.indexOf('=')), value: c.slice(c.indexOf('=') + 1) }));

const results = [];
// Format où se font les contrôles du document et du clavier : le premier audité, celui de la maquette pour un état des specs
const primaryOf = new Map();
for (const page of pages) {
  primaryOf.set(page.name, page.sizes ? sizes.find((s) => page.sizes.includes(s.name)).name : primary);
  const local = page.url.startsWith('file:') ? relative(process.cwd(), fileURLToPath(page.url)) : null;
  const entry = { name: page.name, ...(local ? { file: local } : { url: page.url }), sizes: {} };
  for (const size of sizes.filter((s) => !page.sizes || page.sizes.includes(s.name))) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const r = {};
    try {
      await send('Page.enable', {}, sessionId);
      await send('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId);
      await send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: size.scale, mobile: size.mobile }, sessionId);
      await send('Emulation.setTouchEmulationEnabled', { enabled: size.mobile }, sessionId);
      if (size.userAgent) await send('Emulation.setUserAgentOverride', { userAgent: size.userAgent }, sessionId);
      if (cookies.length && /^https?:/.test(page.url)) await send('Network.setCookies', { cookies: cookies.map((c) => ({ ...c, url: page.url })) }, sessionId);
      const loaded = waitFor('Page.loadEventFired', sessionId, 30000);
      const nav = await send('Page.navigate', { url: page.urls?.[size.name] ?? page.url }, sessionId);
      if (nav.errorText) throw new Error(nav.errorText);
      if (!(await loaded)) r.warning = 'load event not fired in 30 s';
      // Polices, scripts et animations d'entrée
      await evaluate(sessionId, 'document.fonts.ready.then(() => true)');
      await sleep(1200);
      await evaluate(sessionId, `(${helpers})()`);
      Object.assign(r, await evaluate(sessionId, `(${inPage})(${size.mobile})`));
      // Captures : un fichier par écran, en faisant défiler la page (les éléments fixes restent à leur place)
      if (screens) {
        const { height, viewport } = await evaluate(sessionId, '({ height: document.scrollingElement.scrollHeight, viewport: innerHeight })');
        const count = Math.min(screens, height - viewport < 50 ? 1 : Math.ceil(height / viewport));
        r.screenshots = [];
        for (let i = 0; i < count; i++) {
          await evaluate(sessionId, `window.scrollTo(0, ${Math.min(i * viewport, height - viewport)}); new Promise((ok) => setTimeout(ok, ${i ? 400 : 0}))`);
          const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
          const file = `captures/${page.name}-${size.name}${i ? `-${i + 1}` : ''}.png`;
          writeFileSync(join(outDir, file), Buffer.from(data, 'base64'));
          r.screenshots.push(file);
        }
        r.screens = { captured: count, total: Math.max(1, Math.ceil(height / viewport)) };
        await evaluate(sessionId, 'window.scrollTo(0, 0)');
      }
      if (size.name === primaryOf.get(page.name)) r.keyboard = await keyboard(sessionId);
    } catch (e) {
      r.error = e.message;
    } finally {
      await send('Target.closeTarget', { targetId });
    }
    entry.sizes[size.name] = r;
  }
  results.push(entry);
}
await quit();

// Défauts : bloquants (critères WCAG A et AA mesurables) et à revoir. Les textes vont dans checks.md, en français.
const issues = [];
const add = (level, check, page, size, text, key = '') => issues.push({ level, check, page, size, text, ...(key ? { key } : {}) });
const fr = (n) => String(n).replace('.', ',');
const list = (examples, max = 6) => examples.slice(0, max).join(', ');
for (const { name, sizes: bySize } of results) {
  for (const [size, r] of Object.entries(bySize)) {
    if (r.error) {
      add('blocking', 'error', name, size, `page non auditée : ${r.error}`);
      continue;
    }
    if (size === primaryOf.get(name)) {
      if (!r.doc.lang) add('blocking', 'lang', name, size, "pas d'attribut lang sur <html> (WCAG 3.1.1)");
      if (!r.doc.title) add('blocking', 'title', name, size, 'pas de <title> (WCAG 2.4.2)');
      if (r.doc.h1 !== 1) add('review', 'h1', name, size, `${r.doc.h1} h1 visible(s), un seul attendu`);
      if (r.doc.headingSkips) add('review', 'headings', name, size, `${r.doc.headingSkips} saut(s) de niveau de titre`);
      if (r.images.count) add('blocking', 'alt', name, size, `${r.images.count} image(s) sans alt (WCAG 1.1.1) : ${list(r.images.examples)}`);
      if (r.fields.count) add('blocking', 'label', name, size, `${r.fields.count} champ(s) sans étiquette (WCAG 1.3.1, 4.1.2) : ${list(r.fields.examples)}`);
      if (r.placeholderOnly.count) add('review', 'placeholder', name, size, `${r.placeholderOnly.count} champ(s) étiqueté(s) par leur seul texte indicatif : ${list(r.placeholderOnly.examples)}`);
      if (r.controls.count) add('blocking', 'name', name, size, `${r.controls.count} bouton(s) ou lien(s) sans nom accessible (WCAG 4.1.2) : ${list(r.controls.examples)}`);
      if (r.mouseOnly.count) add('review', 'mouse-only', name, size, `${r.mouseOnly.count} élément(s) cliquable(s) (curseur main) hors d'atteinte du clavier (WCAG 2.1.1) : ${list(r.mouseOnly.examples)}`);
      const k = r.keyboard;
      if (k?.trap) add('blocking', 'keyboard-trap', name, size, `le focus reste bloqué sur ${k.trap} (WCAG 2.1.2)`);
      if (k && k.focusable && k.reached < k.focusable && !k.trap) add('review', 'keyboard-reach', name, size, `${k.reached} élément(s) atteint(s) à la touche Tab sur ${k.focusable} focusable(s) visibles ; jamais atteints : ${list(k.unreached)}`);
      if (k?.noIndicatorCount) add('review', 'focus-visible', name, size, `${k.noIndicatorCount} élément(s) sans changement visible au focus (WCAG 2.4.7) : ${list(k.noIndicator)}`);
      if (k?.obscured.length) add('review', 'focus-obscured', name, size, `${k.obscured.length} élément(s) masqué(s) par un autre élément quand ils ont le focus (WCAG 2.4.11) : ${list(k.obscured)}`);
    }
    if (SIZES[size].mobile && !r.doc.viewport) add('blocking', 'viewport', name, size, 'pas de <meta name="viewport"> : la page s\'affiche dézoomée sur téléphone');
    for (const f of r.contrast.failing) add('blocking', 'contrast', name, size, `contraste ${fr(f.ratio)}:1 au lieu de ${fr(f.required)}:1 (WCAG 1.4.3), ${f.pair}, ${f.count} élément(s), par exemple ${f.example}`, f.pair);
    if (r.contrast.unknown.count) add('review', 'contrast-unknown', name, size, `${r.contrast.unknown.count} texte(s) sur image ou dégradé, contraste à vérifier à l'œil : ${list(r.contrast.unknown.examples, 4)}`);
    if (r.overflowX) add('blocking', 'overflow', name, size, `défilement horizontal de ${r.overflowX} px (WCAG 1.4.10)`);
    if (r.clipped.count) add('review', 'clipped', name, size, `${r.clipped.count} texte(s) coupé(s) : ${list(r.clipped.examples)}`);
    if (r.targets.small.count) add('blocking', 'target-small', name, size, `${r.targets.small.count} cible(s) tactile(s) de moins de 24 × 24 px trop proches d'une autre (WCAG 2.5.8) : ${list(r.targets.small.examples)}`);
    if (r.targets.tight.count) add('review', 'target-tight', name, size, `${r.targets.tight.count} cible(s) tactile(s) de moins de 44 × 44 px : ${list(r.targets.tight.examples)}`);
    if (r.tiny.count) add('review', 'tiny-text', name, size, `${r.tiny.count} texte(s) de moins de 12 px : ${list(r.tiny.examples)}`);
  }
}

// Comparaison avec le passage précédent, sur les pages auditées les deux fois, par page, taille et contrôle (et
// couleurs pour le contraste)
const id = (i) => `${i.page}|${i.size}|${i.check}|${i.key ?? ''}`;
let since = null;
if (previous?.issues && previous.pages && previous.sizes) {
  // Pages et formats audités les deux fois
  const common = new Set(previous.pages.map((p) => p.name).filter((n) => pages.some((p) => p.name === n)));
  const commonSizes = new Set(previous.sizes.filter((s) => sizeNames.includes(s)));
  const before = previous.issues.filter((i) => common.has(i.page) && commonSizes.has(i.size));
  const now = issues.filter((i) => common.has(i.page) && commonSizes.has(i.size));
  const [beforeIds, nowIds] = [new Set(before.map(id)), new Set(now.map(id))];
  if (common.size && commonSizes.size) since = { date: previous.date, pages: common.size, fixed: before.filter((i) => !nowIds.has(id(i))), added: now.filter((i) => !beforeIds.has(id(i))) };
}

const blocking = issues.filter((i) => i.level === 'blocking');
const review = issues.filter((i) => i.level === 'review');
const date = new Date();
writeFileSync(join(outDir, 'audit.json'), JSON.stringify({ date: date.toISOString(), platform, sizes: sizes.map((s) => s.name), pages: results, issues }, null, 2) + '\n');
const PLATFORM_LABELS = { web: 'site ou application web', mobile: 'application mobile', desktop: 'application desktop' };
const sizesText = sizes.map((s) => `${s.label} (${s.width} × ${s.height})`).join(', ').replace(/, ([^,]*)$/, ' et $1');
const line = (i) => `- **${i.page}** (${i.size}) : ${i.text}`;
const md = [
  '# Contrôles automatiques',
  '',
  `${pages.length} page(s), ${sizesText}, le ${date.toLocaleDateString('fr-FR')} (cible : ${PLATFORM_LABELS[platform]}). Détail : \`audit.json\`${screens ? ` ; captures : \`captures/\`, ${screens} écran(s) au plus par page et par taille` : ''}.`,
  '',
  `## Bloquants (${blocking.length})`,
  '',
  ...(blocking.length ? blocking.map(line) : ['Aucun.']),
  '',
  `## À revoir (${review.length})`,
  '',
  ...(review.length ? review.map(line) : ['Aucun.']),
  '',
  ...(since
    ? [
        `## Depuis le passage du ${new Date(since.date).toLocaleDateString('fr-FR')}`,
        '',
        `Sur les ${since.pages} page(s) auditées les deux fois.`,
        '',
        `- Corrigés (${since.fixed.length})${since.fixed.length ? ' :' : '.'}`,
        ...since.fixed.map((i) => `  - **${i.page}** (${i.size}) : ${i.text}`),
        `- Nouveaux (${since.added.length})${since.added.length ? ' :' : '.'}`,
        ...since.added.map((i) => `  - **${i.page}** (${i.size}) : ${i.text}`),
        '',
      ]
    : []),
  '## Non vérifié automatiquement',
  '',
  "- lecteur d'écran : annonces des messages, des erreurs et des changements d'état ;",
  '- contraste des textes sur image ou dégradé, des icônes et des bordures de champs (WCAG 1.4.11) ;',
  '- zoom à 200 % et espacement du texte (WCAG 1.4.4, 1.4.12) ;',
  "- états qui n'apparaissent pas au chargement : vide, chargement, erreur, menus et fenêtres ouverts ;",
  '- ordre du parcours au clavier : suit-il la lecture ? (`keyboard.order` dans `audit.json`)',
  '',
].join('\n');
writeFileSync(join(outDir, 'checks.md'), md);

const shown = relative(process.cwd(), outDir);
console.log(`Audited ${pages.length} page(s) in ${sizes.map((s) => s.name).join(', ').replace(/, ([^,]*)$/, ' and $1')} → ${shown && !shown.startsWith('..') ? shown : outDir}/ (audit.json, checks.md${screens ? ', captures/' : ''}).`);
console.log(`Blocking: ${blocking.length} · To review: ${review.length}`);
if (since) console.log(`Since ${since.date} (${since.pages} page(s) in both runs): ${since.fixed.length} fixed, ${since.added.length} new.`);
for (const i of [...blocking, ...review].slice(0, 40)) console.log(`${i.level === 'blocking' ? 'BLOCKING' : 'REVIEW'} ${i.page} (${i.size}): ${i.text}`);
if (issues.length > 40) console.log(`… ${issues.length - 40} more in checks.md`);
process.exit(strict && blocking.length ? 1 : 0);
