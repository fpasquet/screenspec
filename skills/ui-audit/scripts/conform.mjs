#!/usr/bin/env node
/**
 * Recette de conformité : chaque écran livré face à sa maquette, au même format. Planche côte à côte (maquette,
 * application, différences), part de l'écran qui diffère, libellés de la maquette absents de l'application.
 *
 * Usage : node conform.mjs <projet>/ui/site --app http://localhost:3000 e1=/demandes e2=/demandes/1042 [options]
 *         node conform.mjs <projet>/ui/site --map <projet>/audit/conformite.json [options]
 *
 *   <projet>/ui/site   site des specs construit (build.mjs du skill ui-specs) : les maquettes viennent des parcours
 *   <état>=<adresse>   un état des specs (e2, e2b ; <fonctionnalité>/e2 au besoin) et l'adresse de l'application qui
 *                      le montre ; une adresse relative part de --app. L'état par défaut de chaque écran d'abord.
 *   --app <url>        adresse de base de l'application (serveur local, recette)
 *   --map <fichier>    les mêmes correspondances, à garder dans le dépôt pour les passages suivants :
 *                      { "app": "http://localhost:3000", "states": { "e1": "/demandes", "e2": "/demandes/1042" } }
 *   --out <dossier>    où écrire conformite.md, conformite.json et captures/ (défaut : ./audit/conformite)
 *   --platform web     cible du produit, qui fixe les formats (défaut : sources/site.json → platform, sinon web) :
 *                      web (desktop et mobile), mobile, desktop ; --sizes desktop,tablet,mobile pour les choisir
 *
 * Pour chaque état et chaque format où la maquette existe : le premier écran de la maquette (parcours.html?step=…, le
 * cadre seul en taille réelle) et celui de l'application, à la même taille ; captures/<fonctionnalité>-<état>-<format>.png
 * les met côte à côte avec les différences en couleur, et leur part de l'écran est mesurée. Les libellés de la maquette
 * (titres, boutons, étiquettes, en-têtes de colonne, onglets, navigation, textes indicatifs, noms accessibles) absents
 * du texte de l'application sont listés, et ceux de l'application absents de la maquette aussi ; les nombres ne
 * comptent pas (« Demandes (12) » vaut « Demandes (3) »). Une application qui montre les données du fil rouge des
 * specs (CONTEXTE.md) se compare mieux : sinon les données diffèrent forcément, et seule la planche tranche.
 *
 * Rien n'est bloquant : la planche se relit, et un écart confirmé se corrige dans le code, ou s'inscrit dans les specs
 * (status.mjs <projet>/ui --set e2=gap --note "…", skill ui-specs). Page derrière une connexion : cookie dans
 * AUDIT_COOKIE, comme audit.mjs. Nécessite Chrome ou Chromium (CHROME_PATH, CHROME_ARGS). Node 18+, aucune dépendance.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchChrome } from './chrome.mjs';

const args = process.argv.slice(2);
const WITH_VALUE = new Set(['--app', '--map', '--out', '--platform', '--sizes']);
const option = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const positional = args.filter((a, i) => !a.startsWith('--') && !WITH_VALUE.has(args[i - 1]));
const USAGE = 'Usage: node conform.mjs <projet>/ui/site --app <url> <state>=<path> [<state>=<path> …] [--map <file>] [--out <dir>] [--platform web|mobile|desktop] [--sizes desktop,tablet,mobile]';
const site = positional.find((a) => !a.includes('=')) ? resolve(positional.find((a) => !a.includes('='))) : null;
if (!site || !existsSync(site) || !statSync(site).isDirectory()) {
  console.error(`${USAGE}   (built specs site: node <ui-specs>/scripts/build.mjs <projet>/ui)`);
  process.exit(2);
}
const fail = (message) => {
  console.error(message);
  process.exit(2);
};

// Correspondances état → adresse : fichier, puis arguments
const mapFile = option('map', null);
const map = mapFile ? JSON.parse(readFileSync(mapFile, 'utf8')) : {};
const base = option('app', map.app ?? null);
const wanted = { ...(map.states ?? {}) };
for (const pair of positional.filter((a) => a.includes('='))) {
  const at = pair.indexOf('=');
  wanted[pair.slice(0, at)] = pair.slice(at + 1);
}
if (!Object.keys(wanted).length) fail(`${USAGE}\nNo state to compare: give <state>=<path> pairs or --map.`);
const urlOf = (path) => {
  if (/^(https?|file):/.test(path)) return path;
  if (!base) fail(`"${path}" is relative: give --app <url> (or "app" in --map).`);
  return new URL(path, base.endsWith('/') ? base : `${base}/`).href;
};

// Formats : ceux de la cible du produit
const SIZES = {
  desktop: { name: 'desktop', width: 1440, height: 900, mobile: false, scale: 1 },
  tablet: { name: 'tablet', width: 820, height: 1180, mobile: true, scale: 2, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
  mobile: { name: 'mobile', width: 390, height: 844, mobile: true, scale: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
};
const PLATFORMS = { web: ['desktop', 'mobile'], mobile: ['mobile'], desktop: ['desktop'] };
const siteJson = join(dirname(site), 'sources', 'site.json');
const platform = option('platform', existsSync(siteJson) ? JSON.parse(readFileSync(siteJson, 'utf8')).platform ?? 'web' : 'web');
if (!PLATFORMS[platform]) fail(`Unknown platform "${platform}" (expected: ${Object.keys(PLATFORMS).join(', ')}).`);
const sizeNames = option('sizes', null)?.split(',').map((s) => s.trim()).filter(Boolean) ?? PLATFORMS[platform];
if (!sizeNames.length || sizeNames.some((s) => !SIZES[s])) fail(`Unknown size in ${sizeNames.join(',') || '(none)'} (expected: ${Object.keys(SIZES).join(', ')}).`);
const sizes = Object.keys(SIZES).filter((s) => sizeNames.includes(s)).map((s) => SIZES[s]);

// Maquettes : les cadres des parcours (data-step), par état et par format, sans variante
const listFlows = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() && !e.name.startsWith('.') && !e.name.startsWith('_') ? listFlows(join(dir, e.name)) : e.name === 'parcours.html' ? [join(dir, e.name)] : []));
const frames = [];
for (const file of listFlows(site)) {
  const html = readFileSync(file, 'utf8');
  if (!/<div data-flow\b/.test(html)) continue;
  const feature = relative(site, file).split(/[\\/]/)[0];
  for (const [tag] of html.matchAll(/<div data-step="[^>]*>/g)) {
    const attr = (name) => tag.match(new RegExp(`\\bdata-${name}="([^"]*)"`))?.[1];
    if (attr('variant')) continue;
    frames.push({ feature, state: attr('state'), size: attr('size'), url: `${pathToFileURL(file).href}?step=${attr('step')}` });
  }
}
if (!frames.length) fail(`No mocked-up screen in ${relative(process.cwd(), site) || '.'}: build the specs first (node <ui-specs>/scripts/build.mjs <projet>/ui).`);
const known = [...new Set(frames.map((f) => `${f.feature}/${f.state}`))];
const comparisons = Object.entries(wanted).map(([key, path]) => {
  const [feature, state] = key.includes('/') ? key.split('/') : [null, key];
  const own = frames.filter((f) => f.state === state.toLowerCase() && (!feature || f.feature === feature));
  const features = [...new Set(own.map((f) => f.feature))];
  if (!own.length) fail(`Unknown state "${key}" (mocked-up states: ${known.join(', ')}).`);
  if (features.length > 1) fail(`"${key}" is in ${features.join(' and ')}: write <feature>/${state}.`);
  return { feature: features[0], state: state.toLowerCase(), url: urlOf(path), frames: own };
});

// ---------- Dans la page : libellés et texte visible ----------
const labelsInPage = () => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
  };
  const clean = (t) => (t ?? '').replace(/\s+/g, ' ').trim();
  const LABELS = 'h1,h2,h3,h4,h5,h6,button,label,legend,th,summary,[role="button"],[role="tab"],[role="menuitem"],[role="columnheader"],nav a,header a,[role="navigation"] a';
  const labels = new Set();
  for (const el of document.querySelectorAll(LABELS)) {
    if (!visible(el)) continue;
    const text = clean(el.innerText) || clean(el.getAttribute('aria-label')) || clean(el.getAttribute('title'));
    if (text && text.length <= 80) labels.add(text);
  }
  for (const el of document.querySelectorAll('input[placeholder],textarea[placeholder]')) if (visible(el)) labels.add(clean(el.getAttribute('placeholder')));
  const names = [...document.querySelectorAll('[aria-label]')].filter(visible).map((el) => clean(el.getAttribute('aria-label')));
  const placeholders = [...document.querySelectorAll('[placeholder]')].map((el) => clean(el.getAttribute('placeholder')));
  return { labels: [...labels].filter(Boolean), text: [clean(document.body?.innerText), ...names, ...placeholders].join(' \n ') };
};

// ---------- Planche : maquette, application, différences ----------
const sheetInPage = async (mockup, app, titles) => {
  const load = (data) => new Promise((ok, ko) => Object.assign(new Image(), { onload() { ok(this); }, onerror: ko, src: `data:image/png;base64,${data}` }));
  const [a, b] = await Promise.all([load(mockup), load(app)]);
  const scale = Math.min(1, 720 / a.width);
  const w = Math.round(a.width * scale);
  const h = Math.round(a.height * scale);
  const pixels = (img) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.drawImage(img, 0, 0, w, h);
    return { canvas: c, data: g.getImageData(0, 0, w, h) };
  };
  const pa = pixels(a);
  const pb = pixels(b);
  const diff = new ImageData(w, h);
  let changed = 0;
  for (let i = 0; i < pa.data.data.length; i += 4) {
    const d = Math.max(Math.abs(pa.data.data[i] - pb.data.data[i]), Math.abs(pa.data.data[i + 1] - pb.data.data[i + 1]), Math.abs(pa.data.data[i + 2] - pb.data.data[i + 2]));
    // Les différences en couleur, le reste de l'application estompé en gris
    const grey = 255 - (255 - (pb.data.data[i] * 0.3 + pb.data.data[i + 1] * 0.59 + pb.data.data[i + 2] * 0.11)) * 0.25;
    const hit = d > 48;
    if (hit) changed++;
    diff.data.set(hit ? [225, 29, 72, 255] : [grey, grey, grey, 255], i);
  }
  const gap = 16;
  const head = 36;
  const out = Object.assign(document.createElement('canvas'), { width: w * 3 + gap * 4, height: h + head + gap });
  const g = out.getContext('2d');
  g.fillStyle = '#f1f5f9';
  g.fillRect(0, 0, out.width, out.height);
  const ratio = changed / (w * h);
  const labels = [titles[0], titles[1], `${titles[2]} · ${Math.round(ratio * 100)} %`];
  g.font = '600 15px system-ui, sans-serif';
  g.fillStyle = '#0f172a';
  labels.forEach((t, k) => g.fillText(t, gap + k * (w + gap), 24));
  g.drawImage(pa.canvas, gap, head);
  g.drawImage(pb.canvas, gap * 2 + w, head);
  g.putImageData(diff, gap * 3 + w * 2, head);
  return { ratio, png: out.toDataURL('image/png').split(',')[1] };
};

// ---------- Captures ----------
const outDir = resolve(option('out', join('audit', 'conformite')));
mkdirSync(join(outDir, 'captures'), { recursive: true });
const cookies = (process.env.AUDIT_COOKIE ?? '').split(';').map((c) => c.trim()).filter((c) => c.includes('=')).map((c) => ({ name: c.slice(0, c.indexOf('=')), value: c.slice(c.indexOf('=') + 1) }));
const { send, waitFor, evaluate, sleep, quit } = await launchChrome('no comparison without a browser. Compare screenshots taken by hand instead (SKILL.md).');

const shoot = async (url, size) => {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  try {
    await send('Page.enable', {}, sessionId);
    await send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: size.scale, mobile: size.mobile }, sessionId);
    await send('Emulation.setTouchEmulationEnabled', { enabled: size.mobile }, sessionId);
    if (size.userAgent) await send('Emulation.setUserAgentOverride', { userAgent: size.userAgent }, sessionId);
    if (cookies.length && /^https?:/.test(url)) await send('Network.setCookies', { cookies: cookies.map((c) => ({ ...c, url })) }, sessionId);
    const loaded = waitFor('Page.loadEventFired', sessionId, 30000);
    const nav = await send('Page.navigate', { url }, sessionId);
    if (nav.errorText) throw new Error(`${nav.errorText} (${url})`);
    await loaded;
    await evaluate(sessionId, 'document.fonts.ready.then(() => true)');
    await sleep(1200);
    const found = await evaluate(sessionId, `(${labelsInPage})()`);
    const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
    return { ...found, png: data };
  } finally {
    await send('Target.closeTarget', { targetId });
  }
};
const sheet = async (mockup, app) => {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  try {
    return await evaluate(sessionId, `(${sheetInPage})(${JSON.stringify(mockup)}, ${JSON.stringify(app)}, ["Maquette", "Application", "Différences"])`);
  } finally {
    await send('Target.closeTarget', { targetId });
  }
};

// Nombres, ponctuation et casse ne comptent pas : « Demandes 24 » vaut « Demandes (42) »
const key = (text) => text.toLowerCase().normalize('NFC').replace(/[^\p{L}]+/gu, ' ').trim();
const missingFrom = (labels, text) => {
  const haystack = key(text);
  return labels.filter((l) => !haystack.includes(key(l)));
};

const results = [];
for (const c of comparisons) {
  for (const size of sizes) {
    const frame = c.frames.find((f) => f.size === size.name);
    const name = `${c.feature}-${c.state}-${size.name}`;
    const entry = { feature: c.feature, state: c.state, size: size.name, url: c.url };
    if (!frame) {
      results.push({ ...entry, skipped: `no ${size.name} mockup` });
      continue;
    }
    try {
      const mockup = await shoot(frame.url, size);
      const app = await shoot(c.url, size);
      const { ratio, png } = await sheet(mockup.png, app.png);
      writeFileSync(join(outDir, 'captures', `${name}.png`), Buffer.from(png, 'base64'));
      results.push({ ...entry, sheet: `captures/${name}.png`, changed: Math.round(ratio * 1000) / 1000, missing: missingFrom(mockup.labels, app.text), extra: missingFrom(app.labels, mockup.text) });
    } catch (e) {
      results.push({ ...entry, error: e.message });
    }
  }
}
await quit();

// ---------- Rapport ----------
const pct = (n) => `${Math.round(n * 100)} %`;
const quote = (list, max = 12) => list.slice(0, max).map((l) => `« ${l} »`).join(', ') + (list.length > max ? ` et ${list.length - max} autre(s)` : '');
const compared = results.filter((r) => r.sheet);
const md = [
  '# Recette de conformité',
  '',
  `Application : ${base ?? 'adresses complètes'} · maquettes : \`${relative(process.cwd(), site) || '.'}\` · ${compared.length} comparaison(s), formats ${sizes.map((s) => s.name).join(', ')}.`,
  '',
  'Chaque planche met côte à côte la maquette, l\'application et leurs différences, en couleur. La part de l\'écran qui diffère compte aussi les données : une application qui montre le fil rouge des specs se compare mieux. Un écart confirmé se corrige dans le code, ou s\'inscrit dans les specs (`status.mjs <projet>/ui --set e2=gap --note "…"`, skill `ui-specs`).',
  '',
  '| État | Format | Diffère | Libellés de la maquette absents | Planche |',
  '|---|---|---|---|---|',
  ...results.map((r) => `| ${r.feature} · ${r.state.toUpperCase()} | ${r.size} | ${r.sheet ? pct(r.changed) : '—'} | ${r.sheet ? r.missing.length : r.error ? `erreur : ${r.error.replace(/\|/g, '\\|')}` : 'pas de maquette à ce format'} | ${r.sheet ? `[${r.sheet}](${r.sheet})` : '—'} |`),
  '',
  ...compared.flatMap((r) => [
    `## ${r.feature} · ${r.state.toUpperCase()} · ${r.size}`,
    '',
    `![Maquette, application et différences](${r.sheet})`,
    '',
    `- Adresse : ${r.url}`,
    `- Part de l'écran qui diffère : ${pct(r.changed)}`,
    `- Libellés de la maquette absents de l'application (${r.missing.length}) : ${r.missing.length ? quote(r.missing) : 'aucun'}`,
    `- Libellés de l'application absents de la maquette (${r.extra.length}) : ${r.extra.length ? quote(r.extra) : 'aucun'}`,
    '',
  ]),
].join('\n');
writeFileSync(join(outDir, 'conformite.md'), md.trimEnd() + '\n');
writeFileSync(join(outDir, 'conformite.json'), `${JSON.stringify({ app: base, site: relative(process.cwd(), site) || '.', sizes: sizes.map((s) => s.name), results }, null, 2)}\n`);

const show = relative(process.cwd(), outDir) || '.';
console.log(`Compared ${compared.length} screen(s) with their mockup → ${show}/conformite.md`);
for (const r of results) {
  const what = r.sheet ? `${pct(r.changed)} differs · ${r.missing.length} mockup label(s) missing${r.missing.length ? `: ${r.missing.slice(0, 4).join(', ')}` : ''} · ${r.sheet}` : r.error ? `ERROR: ${r.error}` : `skipped: ${r.skipped}`;
  console.log(`  ${r.feature} · ${r.state.toUpperCase()} · ${r.size}: ${what}`);
}
process.exit(results.some((r) => r.error) ? 1 : 0);
