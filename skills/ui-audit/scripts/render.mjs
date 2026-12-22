#!/usr/bin/env node
/**
 * Met le rapport d'audit en page HTML, pour l'ouvrir dans un navigateur ou le publier.
 *
 * Usage : node render.mjs <projet>/audit [--out <dossier>] [--inline]
 *
 *   <projet>/audit     dossier qui contient rapport.md (et checks.md, captures/)
 *   --out <dossier>    où écrire index.html (défaut : <projet>/audit/site)
 *   --inline           un seul fichier, captures incluses (version autonome, chat claude.ai) ; sinon les captures
 *                      citées sont copiées à côté de index.html
 *
 * checks.md, s'il existe, est ajouté en annexe (« Contrôles automatiques ») et les liens vers lui y mènent.
 * Markdown reconnu : titres, paragraphes, listes (imbriquées par indentation), tableaux, citations, blocs de code,
 * gras, italique, code, liens et images ; une image seule sur sa ligne devient une figure légendée par son texte
 * alternatif. Les gravités en gras (**Bloquant**, **Majeur**, **Mineur**) deviennent des badges. Node 18+.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';

const args = process.argv.slice(2);
const dir = args[0] && !args[0].startsWith('--') && resolve(args[0]);
if (!dir || !existsSync(join(dir, 'rapport.md'))) {
  console.error('Usage: node render.mjs <projet>/audit [--out <folder>] [--inline]   (the folder must contain rapport.md)');
  process.exit(2);
}
const out = resolve(args.includes('--out') ? args[args.indexOf('--out') + 1] : join(dir, 'site'));
const inline = args.includes('--inline');

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml' };
const images = new Set();
const missing = new Set();

// Adresse d'une image locale : copiée à côté de la page, ou incluse en data: avec --inline
const imageSrc = (src) => {
  if (/^(https?:|data:)/.test(src)) return src;
  const file = join(dir, decodeURI(src.replace(/&amp;/g, '&')));
  if (!existsSync(file)) {
    missing.add(src);
    return src;
  }
  if (inline) return `data:${MIME[extname(file).toLowerCase()] ?? 'application/octet-stream'};base64,${readFileSync(file).toString('base64')}`;
  images.add(file);
  return src;
};
const href = (url) => (/^(\.\/)?checks\.md$/.test(url) ? '#controles' : url);

const inlineMd = (text) => {
  const codes = [];
  let s = escape(text).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => `<img src="${imageSrc(src)}" alt="${alt}" loading="lazy"${/-(mobile|tablet)(-\d+)?\.\w+$/.test(src) ? ` class="${/-tablet/.test(src) ? 'tablet' : 'mobile'}"` : ''}>`);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, url) => `<a href="${href(url)}">${t}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, (_, t) => (/^(Bloquant|Majeur|Mineur)$/.test(t) ? `<strong class="sev sev-${slugify(t)}">${t}</strong>` : `<strong>${t}</strong>`));
  s = s.replace(/(^|[^\w*])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
};

// Blocs : lecture ligne à ligne ; shift décale les niveaux de titre (annexe)
const render = (markdown, shift = 0) => {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const html = [];
  const ids = new Set();
  let i = 0;
  const isTableSep = (l) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(l ?? '');
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const isList = (l) => /^\s*([-*]|\d+\.)\s+/.test(l);
  const startsBlock = (l) => /^(#{1,6}\s|```|>|\s*\|)/.test(l) || isList(l) || /^-{3,}\s*$/.test(l);
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    let m;
    if (line.startsWith('```')) {
      const code = [];
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) code.push(lines[i]);
      i++;
      html.push(`<pre><code>${escape(code.join('\n'))}</code></pre>`);
    } else if ((m = line.match(/^(#{1,6})\s+(.*)$/))) {
      const level = Math.min(m[1].length + shift, 6);
      let id = slugify(m[2].replace(/[*`]/g, '')) || 'section';
      while (ids.has(id)) id += '-';
      ids.add(id);
      html.push(`<h${level} id="${id}">${inlineMd(m[2])}</h${level}>`);
      i++;
    } else if (/^-{3,}\s*$/.test(line)) {
      html.push('<hr>');
      i++;
    } else if (line.trim().startsWith('|') && isTableSep(lines[i + 1])) {
      const head = cells(line);
      const rows = [];
      for (i += 2; i < lines.length && lines[i].trim().startsWith('|'); i++) rows.push(cells(lines[i]));
      html.push(`<div class="table"><table><thead><tr>${head.map((c) => `<th>${inlineMd(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inlineMd(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    } else if (line.startsWith('>')) {
      const quote = [];
      for (; i < lines.length && lines[i].startsWith('>'); i++) quote.push(lines[i].replace(/^>\s?/, ''));
      html.push(`<blockquote>${render(quote.join('\n'), shift)}</blockquote>`);
    } else if (isList(line)) {
      // Listes imbriquées : une pile de niveaux d'indentation
      const stack = [];
      let item = null;
      const close = () => {
        if (item !== null) html.push(`${inlineMd(item)}</li>`);
        item = null;
      };
      for (; i < lines.length && (isList(lines[i]) || (lines[i].trim() && /^\s+/.test(lines[i]) && !startsBlock(lines[i].trim()))); i++) {
        const l = lines[i];
        const lm = l.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
        if (!lm) {
          item += ' ' + l.trim();
          continue;
        }
        const indent = lm[1].length;
        const tag = /\d/.test(lm[2]) ? 'ol' : 'ul';
        if (!stack.length || indent > stack.at(-1).indent) {
          if (item !== null) html.push(inlineMd(item));
          item = null;
          stack.push({ indent, tag });
          html.push(`<${tag}>`);
        } else {
          close();
          while (stack.length > 1 && indent < stack.at(-1).indent) html.push(`</${stack.pop().tag}></li>`);
        }
        html.push('<li>');
        item = lm[3];
      }
      close();
      while (stack.length) html.push(`</${stack.pop().tag}>${stack.length ? '</li>' : ''}`);
    } else if ((m = line.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/))) {
      html.push(`<figure>${inlineMd(line.trim())}${m[1] ? `<figcaption>${inlineMd(m[1])}</figcaption>` : ''}</figure>`);
      i++;
    } else {
      const para = [];
      for (; i < lines.length && lines[i].trim() && !(para.length && startsBlock(lines[i])); i++) para.push(lines[i].trim());
      html.push(`<p>${inlineMd(para.join(' '))}</p>`);
    }
  }
  return html.join('\n');
};

const report = readFileSync(join(dir, 'rapport.md'), 'utf8');
const title = report.match(/^#\s+(.+)$/m)?.[1].replace(/[*`]/g, '') ?? 'Audit';
let body = render(report);
const checks = join(dir, 'checks.md');
if (existsSync(checks)) body += `\n<section id="controles" class="annexe">\n${render(readFileSync(checks, 'utf8').replace(/^# .*$/m, '# Annexe · Contrôles automatiques'), 1)}\n</section>`;

const page = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="ui-audit-render" content="1">
<title>${escape(title)}</title>
<style>
  :root { --bg: #f4f4f1; --fg: #1c1c1a; --muted: #62625b; --line: #dcdcd5; --card: #ffffff; --accent: #4f46e5; --red: #b42318; --orange: #924400; --blue: #2554c7; color-scheme: light; }
  @media (prefers-color-scheme: dark) { :root { --bg: #151514; --fg: #ececea; --muted: #a3a39c; --line: #33332f; --card: #1e1e1c; --accent: #a5b4fc; --red: #fda29b; --orange: #fbbf77; --blue: #93b4ff; color-scheme: dark; } }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.6 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 880px; margin: 0 auto; padding: 48px 24px 96px; }
  h1 { font-size: 2rem; line-height: 1.2; margin: 0 0 8px; letter-spacing: -0.01em; }
  h2 { font-size: 1.4rem; margin: 48px 0 12px; padding-top: 16px; border-top: 1px solid var(--line); }
  h3 { font-size: 1.15rem; margin: 32px 0 8px; }
  h4, h5, h6 { font-size: 1rem; margin: 24px 0 8px; }
  p, ul, ol, blockquote, figure, pre, .table { margin: 0 0 16px; }
  ul, ol { padding-left: 1.4em; }
  li > ul, li > ol { margin: 4px 0 0; }
  a { color: var(--accent); text-underline-offset: 2px; }
  a:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; border-radius: 2px; }
  code { font: 0.9em ui-monospace, SFMono-Regular, Menlo, monospace; background: var(--card); border: 1px solid var(--line); border-radius: 4px; padding: 0 4px; }
  pre { background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 12px 16px; overflow-x: auto; }
  pre code { border: 0; padding: 0; }
  blockquote { margin-left: 0; padding: 8px 16px; border-left: 4px solid var(--line); background: var(--card); border-radius: 0 8px 8px 0; }
  blockquote > :last-child { margin-bottom: 0; }
  .table { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; background: var(--card); font-size: 0.95em; }
  th, td { border: 1px solid var(--line); padding: 6px 10px; text-align: left; vertical-align: top; }
  th { font-weight: 600; }
  figure { margin-left: 0; margin-right: 0; }
  img { display: block; max-width: 100%; height: auto; border: 1px solid var(--line); border-radius: 8px; background: var(--card); }
  img.mobile { max-width: 320px; }
  img.tablet { max-width: 480px; }
  figcaption { color: var(--muted); font-size: 0.9em; margin-top: 6px; }
  .sev { display: inline-block; padding: 0 8px; border-radius: 999px; font-size: 0.85em; line-height: 1.6; border: 1px solid currentColor; }
  .sev-bloquant { color: var(--red); }
  .sev-majeur { color: var(--orange); }
  .sev-mineur { color: var(--blue); }
  .annexe { margin-top: 64px; }
  @media print { body { background: #fff; } main { padding: 0; } h2 { break-after: avoid; } figure, img { break-inside: avoid; } }
</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>
`;

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.html'), page);
for (const file of images) {
  const target = join(out, relative(dir, file));
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(file, target);
}
const size = statSync(join(out, 'index.html')).size;
const shown = relative(process.cwd(), out);
console.log(`Rendered ${shown && !shown.startsWith('..') ? shown : out}/index.html (${Math.round(size / 1024)} KB${inline ? ', screenshots inlined' : `, ${images.size} screenshot(s) copied`}).`);
if (missing.size) console.log(`WARNING: image(s) not found: ${[...missing].join(', ')}`);
if (inline && size > 15 * 1024 * 1024) console.log('WARNING: over 15 MB, too large to publish as one file: cite fewer screenshots, or publish without --inline.');
