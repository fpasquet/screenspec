#!/usr/bin/env node
/**
 * Parcours à blanc : un agent qui ne connaît pas les specs essaie une tâche, un clic à la fois, comme un utilisateur.
 * Chaque appel rejoue depuis le départ les actions données, puis montre l'écran atteint : sa capture et ce qu'on peut y
 * cliquer ou remplir, numéroté. L'agent choisit l'action suivante et rappelle le script avec une action de plus.
 *
 * Usage : node walk.mjs <parcours.html | url> [--from e1] [--size mobile] [--out <dossier>] [actions…]
 *
 *   <parcours.html>   parcours d'une fonctionnalité du site des specs construit (<projet>/ui/site/<fonctionnalité>/) :
 *                     les maquettes, un cadre seul en taille réelle, qui suit les clics comme le parcours
 *   <url>             application en recette ou en local (http://…, file://…), jamais la production : les clics y agissent
 *   --from e1         état de départ dans le parcours (défaut : le premier)
 *   --size mobile     format : desktop, tablet, mobile (défaut : celui du parcours, desktop pour une adresse)
 *   --out <dossier>   où écrire les captures (step-<n>.png) et le journal walk.json (défaut : ./audit/parcours)
 *   actions, dans l'ordre :
 *     --click 3            clique l'élément numéroté 3 de l'écran où on est arrivé
 *     --type 5 "texte"     remplit le champ 5
 *     --at 640,320         clique ce point de la capture (pixels de la capture) : ce qui a l'air cliquable sans être
 *                          dans la liste, comme un champ seulement dessiné dans une maquette
 *     --scroll             fait défiler d'un écran vers le bas
 * Après chaque action, la sortie dit si l'écran a changé : un clic sans effet est un renseignement, pour l'agent comme
 * pour qui juge l'essai.
 *
 * La sortie ne montre que ce que verrait un utilisateur : l'écran, ses éléments, la capture. walk.json, pour qui juge
 * l'essai, garde à chaque pas l'adresse et le cadre des specs atteint (parcours : e2-desktop) : l'agent qui fait l'essai ne le lit pas.
 * Page derrière une connexion : cookie dans AUDIT_COOKIE, comme audit.mjs (compte de test seulement). Nécessite Chrome
 * ou Chromium (CHROME_PATH, CHROME_ARGS). Node 18+, aucune dépendance.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchChrome } from './chrome.mjs';

const args = process.argv.slice(2);
const USAGE = 'Usage: node walk.mjs <parcours.html | url> [--from e1] [--size desktop|tablet|mobile] [--out <dir>] [--click <n>] [--type <n> "<text>"] [--at <x>,<y>] [--scroll] …';
// Échelle 1 partout : un pixel de la capture est un pixel de la page, --at vise juste
const SIZES = {
  desktop: { width: 1440, height: 900, mobile: false, scale: 1 },
  tablet: { width: 820, height: 1180, mobile: true, scale: 1, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
  mobile: { width: 390, height: 844, mobile: true, scale: 1, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
};
const fail = (message) => {
  console.error(message);
  process.exit(2);
};

// Arguments dans l'ordre : options, puis actions rejouées une à une
let input = null;
const options = {};
const actions = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--click') actions.push({ kind: 'click', n: Number(args[++i]) });
  else if (a === '--type') actions.push({ kind: 'type', n: Number(args[++i]), text: args[++i] ?? '' });
  else if (a === '--at') {
    const [x, y] = (args[++i] ?? '').split(',').map(Number);
    if (![x, y].every((v) => Number.isFinite(v) && v >= 0)) fail(`--at takes a point of the screenshot: --at 640,320.\n${USAGE}`);
    actions.push({ kind: 'at', x, y });
  } else if (a === '--scroll') actions.push({ kind: 'scroll' });
  else if (['--from', '--size', '--out'].includes(a)) options[a.slice(2)] = args[++i];
  else if (a.startsWith('--')) fail(`Unknown option ${a}.\n${USAGE}`);
  else if (!input) input = a;
  else fail(`One page only.\n${USAGE}`);
}
if (!input) fail(USAGE);
if (actions.some((x) => ['click', 'type'].includes(x.kind) && (!Number.isInteger(x.n) || x.n < 1))) fail(`--click and --type take the number of an element of the screen.\n${USAGE}`);

let start;
let size = options.size;
if (/^(https?|file):/.test(input)) start = input;
else {
  const file = resolve(input);
  if (!existsSync(file)) fail(`Not found: ${input}`);
  const html = readFileSync(file, 'utf8');
  if (!/<div data-flow\b/.test(html)) fail(`${input} is not a clickable flow: give <projet>/ui/site/<feature>/parcours.html (built by ui-specs) or an http(s) address.`);
  const steps = [...html.matchAll(/<div data-step="[^>]*>/g)].map(([tag]) => Object.fromEntries(['step', 'state', 'screen', 'size', 'variant'].map((k) => [k, tag.match(new RegExp(`\\bdata-${k}="([^"]*)"`))?.[1]])));
  size ??= html.match(/<div data-flow data-size="([^"]+)"/)?.[1] ?? 'desktop';
  const wanted = options.from ?? steps[0]?.state;
  const own = steps.filter((s) => s.state === wanted);
  const list = own.length ? own : steps.filter((s) => s.screen === wanted);
  const first = list.find((s) => s.size === size && !s.variant) ?? list.find((s) => s.size === size);
  if (!first) fail(`No ${size} mockup for "${wanted}" in ${input} (states: ${[...new Set(steps.map((s) => s.state))].join(', ')}).`);
  start = `${pathToFileURL(file).href}?step=${encodeURIComponent(first.step)}`;
}
size ??= 'desktop';
if (!SIZES[size]) fail(`Unknown size "${size}" (expected: ${Object.keys(SIZES).join(', ')}).`);
const viewport = SIZES[size];
const outDir = resolve(options.out ?? join('audit', 'parcours'));
mkdirSync(outDir, { recursive: true });

// ---------- Dans la page : ce qu'un utilisateur peut cliquer ou remplir ----------
const listInPage = () => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
  };
  const clean = (t) => (t ?? '').replace(/\s+/g, ' ').trim();
  // Un lien sans adresse reste un lien pour qui le voit : les maquettes n'en mettent pas toujours
  const CONTROLS = 'a,button,input:not([type="hidden"]),select,textarea,summary,[role="button"],[role="link"],[role="tab"],[role="menuitem"],[role="checkbox"],[role="switch"],[contenteditable="true"],tbody tr';
  // Un élément au curseur main compte aussi : c'est ce qu'un utilisateur prend pour cliquable
  const candidates = [...document.querySelectorAll(`${CONTROLS},*`)].filter((el, i, all) => all.indexOf(el) === i && visible(el) && (el.matches(CONTROLS) || (getComputedStyle(el).cursor === 'pointer' && getComputedStyle(el.parentElement ?? el).cursor !== 'pointer')));
  // Le contenu d'un lien ou d'un bouton ne fait pas un élément de plus
  const list = candidates.filter((el) => !candidates.some((other) => other !== el && other.matches('a,button,[role="button"],[role="link"]') && other.contains(el)));
  const kindOf = (el) => {
    const tag = el.tagName.toLowerCase();
    if (tag === 'a' || el.getAttribute('role') === 'link') return 'link';
    if (tag === 'button' || el.getAttribute('role') === 'button' || tag === 'summary') return 'button';
    if (tag === 'select') return 'list';
    if (tag === 'textarea' || el.isContentEditable || (tag === 'input' && !['checkbox', 'radio', 'submit', 'button'].includes(el.type))) return 'field';
    if (tag === 'input') return el.type;
    if (tag === 'tr') return 'row';
    return el.getAttribute('role') ?? 'element';
  };
  // Texte vu à l'écran : les morceaux séparés d'une espace, comme à l'œil (deux étiquettes côte à côte ne se collent pas)
  const seen = (el) => {
    const parts = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) if (node.parentElement && visible(node.parentElement)) parts.push(node.textContent);
    return clean(parts.join(' '));
  };
  const labelOf = (el) => {
    const byId = (el.getAttribute('aria-labelledby') ?? '').split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
    const label = el.labels?.[0]?.textContent ?? '';
    const img = el.querySelector?.('img[alt]')?.getAttribute('alt') ?? '';
    return clean(el.getAttribute('aria-label')) || clean(byId) || clean(label) || seen(el) || clean(el.getAttribute('title')) || clean(el.getAttribute('placeholder')) || clean(img) || clean(el.value) || '(sans libellé)';
  };
  window.__walk = list;
  return list.map((el) => {
    const r = el.getBoundingClientRect();
    const text = labelOf(el);
    return { kind: kindOf(el), label: text.length > 70 ? `${text.slice(0, 69)}…` : text, below: r.top >= innerHeight, value: 'value' in el && kindOf(el) === 'field' ? clean(el.value) : undefined };
  });
};

// ---------- Rejouer les actions ----------
const cookies = (process.env.AUDIT_COOKIE ?? '').split(';').map((c) => c.trim()).filter((c) => c.includes('=')).map((c) => ({ name: c.slice(0, c.indexOf('=')), value: c.slice(c.indexOf('=') + 1) }));
const { send, waitFor, evaluate, sleep, quit } = await launchChrome('no walk without a browser. Use the browser tool of the agent (Claude in Chrome, built-in browser) instead (SKILL.md).');
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId);
await send('Emulation.setDeviceMetricsOverride', { width: viewport.width, height: viewport.height, deviceScaleFactor: viewport.scale, mobile: viewport.mobile }, sessionId);
await send('Emulation.setTouchEmulationEnabled', { enabled: viewport.mobile }, sessionId);
if (viewport.userAgent) await send('Emulation.setUserAgentOverride', { userAgent: viewport.userAgent }, sessionId);
if (cookies.length && /^https?:/.test(start)) await send('Network.setCookies', { cookies: cookies.map((c) => ({ ...c, url: start })) }, sessionId);

const settle = async () => {
  await evaluate(sessionId, 'document.fonts.ready.then(() => true)').catch(() => {});
  await sleep(600);
};
const where = async () => evaluate(sessionId, '({ url: location.href, title: document.title, frame: document.body?.dataset.frameIsolated ?? null })');
const loaded = waitFor('Page.loadEventFired', sessionId, 30000);
const nav = await send('Page.navigate', { url: start }, sessionId);
if (nav.errorText) {
  await quit();
  fail(`${nav.errorText} (${start})`);
}
await loaded;
await settle();
const journal = [{ step: 0, action: 'start', ...(await where()) }];
let screen = await evaluate(sessionId, `(${listInPage})()`);
// Ce qui change à l'écran pour un utilisateur : l'adresse, le défilement, le texte, les valeurs saisies
const signature = () => evaluate(sessionId, `JSON.stringify([location.href, scrollY, document.body?.innerText ?? '', [...document.querySelectorAll('input,select,textarea')].map((el) => (['checkbox', 'radio'].includes(el.type) ? el.checked : el.value))])`).catch(() => '');
const click = async (x, y) => {
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, sessionId);
};
for (const [k, action] of actions.entries()) {
  const target = action.n ? screen[action.n - 1] : null;
  if (action.n && !target) {
    await quit();
    fail(`Step ${k + 1}: no element ${action.n} on this screen (1 to ${screen.length}).`);
  }
  if (action.kind === 'at' && (action.x >= viewport.width || action.y >= viewport.height)) {
    await quit();
    fail(`Step ${k + 1}: ${action.x},${action.y} is outside the screenshot (${viewport.width} × ${viewport.height}).`);
  }
  const before = await signature();
  const navigated = waitFor('Page.frameNavigated', sessionId, 1500);
  if (action.kind === 'scroll') await evaluate(sessionId, 'scrollBy(0, Math.round(innerHeight * 0.8))');
  else if (action.kind === 'at') await click(action.x, action.y);
  else {
    // Un vrai clic de souris, au milieu de l'élément : ce qui est dessus le reçoit, comme pour un utilisateur
    const box = await evaluate(sessionId, `(() => { const el = window.__walk[${action.n - 1}]; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    await click(box.x, box.y);
    if (action.kind === 'type') {
      await evaluate(sessionId, `(() => { const el = window.__walk[${action.n - 1}]; el.focus(); if ('value' in el) el.value = ''; return true; })()`);
      await send('Input.insertText', { text: action.text }, sessionId);
    }
  }
  // Une nouvelle page : attendre qu'elle ait fini de se charger
  if (await navigated)
    for (let i = 0; i < 120 && (await evaluate(sessionId, 'document.readyState').catch(() => '')) !== 'complete'; i++) await sleep(250);
  await settle();
  const changed = (await signature()) !== before;
  journal.push({
    step: k + 1,
    action: action.kind,
    ...(target ? { element: action.n, label: target.label } : {}),
    ...(action.kind === 'at' ? { x: action.x, y: action.y } : {}),
    ...(action.kind === 'type' ? { text: action.text } : {}),
    changed,
    ...(await where()),
  });
  screen = await evaluate(sessionId, `(${listInPage})()`);
}
const n = actions.length;
const shot = join(outDir, `step-${n}.png`);
const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
writeFileSync(shot, Buffer.from(data, 'base64'));
await quit();
writeFileSync(join(outDir, 'walk.json'), `${JSON.stringify({ start, size, steps: journal }, null, 2)}\n`);

// ---------- Ce que voit l'utilisateur ----------
const last = journal.at(-1);
const lastAction = actions.at(-1);
const did = !lastAction ? '' : ` · after ${lastAction.kind}${lastAction.n ? ` ${lastAction.n}` : lastAction.kind === 'at' ? ` ${lastAction.x},${lastAction.y}` : ''}`;
console.log(`Step ${n}${did} · ${size} ${viewport.width} × ${viewport.height} · page « ${last.title || '(no title)'} »`);
if (n && !last.changed) console.log('Nothing changed on screen after this action.');
console.log(`Screenshot: ${relative(process.cwd(), shot)}`);
console.log(`On this screen (${screen.length}):`);
screen.forEach((el, i) => console.log(`  [${i + 1}] ${el.kind} « ${el.label} »${el.value ? ` = « ${el.value} »` : ''}${el.below ? ' (below, scroll)' : ''}`));
console.log(`Next: the same command with one more action (--click <n>, --type <n> "<text>", --at <x>,<y> on the screenshot, --scroll), or stop when the task is done or you give up.`);
