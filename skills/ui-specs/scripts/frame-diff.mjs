/**
 * Zones changées d'une maquette entre deux versions, pour la vue des changements (build.mjs --changes, views.mjs).
 *
 * Les deux cadres sont comparés balise par balise (plus longue sous-suite commune des balises et des textes, espaces
 * et commentaires ignorés). Chaque élément touché reçoit data-diff="before" (version d'avant : retiré ou remplacé) ou
 * data-diff="after" (version courante : ajouté ou modifié), que le gabarit des specs encadre : un texte change, son
 * élément est encadré ; une classe ou un attribut change, ou un élément apparaît, c'est cet élément ; seul le plus
 * extérieur des éléments touchés est gardé. Aucun navigateur : la page rend les deux cadres côte à côte.
 */

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea']);
const TOKEN = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>|[^<]+|</g;
// Au-delà, la comparaison balise par balise serait trop longue : toute la partie qui diffère est marquée
const MAX_CELLS = 4e6;

/** Balises et textes d'un fragment HTML, avec l'élément qui contient chacun (owner) et le parent de chaque élément. */
export function tokenize(html) {
  const tokens = [];
  const stack = [];
  TOKEN.lastIndex = 0;
  for (let m = TOKEN.exec(html); m; m = TOKEN.exec(html)) {
    const start = m.index;
    let end = start + m[0].length;
    if (m[0].startsWith('<!--')) continue;
    if (m[2]) {
      const tag = m[2].toLowerCase();
      const attrs = m[3].replace(/\s+/g, ' ').trim();
      const token = { type: 'open', tag, start, end, key: `<${tag}${attrs ? ` ${attrs}` : ''}>`, parent: stack.at(-1) ?? null };
      token.owner = tokens.length;
      tokens.push(token);
      if (RAW.has(tag)) {
        // Contenu brut (script, style) : un seul texte jusqu'à la balise fermante
        const close = html.toLowerCase().indexOf(`</${tag}`, end);
        const stop = close < 0 ? html.length : close;
        const text = html.slice(end, stop);
        if (text.trim()) tokens.push({ type: 'text', start: end, end: stop, key: `#${text.replace(/\s+/g, ' ').trim()}`, owner: token.owner });
        TOKEN.lastIndex = stop;
        stack.push(token.owner);
      } else if (!VOID.has(tag) && !m[4]) stack.push(token.owner);
    } else if (m[1]) {
      const tag = m[1].toLowerCase();
      const at = stack.findLastIndex((i) => tokens[i].tag === tag);
      // Balise fermante orpheline : ignorée
      if (at < 0) continue;
      const owner = stack[at];
      stack.length = at;
      tokens.push({ type: 'close', tag, start, end, key: `</${tag}>`, owner });
      tokens[owner].close = tokens.length - 1;
    } else {
      const text = m[0].replace(/\s+/g, ' ').trim();
      if (text) tokens.push({ type: 'text', start, end, key: `#${text}`, owner: stack.at(-1) ?? null });
    }
  }
  return tokens;
}

/** Cadres de maquette d'une section (data-frame) : nom → HTML du cadre, largeur, hauteur. */
export function framesOf(html) {
  const frames = new Map();
  const tokens = tokenize(html);
  for (const t of tokens) {
    const name = t.type === 'open' && t.key.match(/\sdata-frame="([^"]+)"/)?.[1];
    if (!name || t.close === undefined || frames.has(name)) continue;
    const frameHtml = html.slice(t.start, tokens[t.close].end);
    const size = (axis, fallback) => Number(t.key.match(new RegExp(`\\b${axis}-\\[(\\d+)px\\]`))?.[1] ?? fallback);
    // Taille par défaut du format quand le cadre ne la dit pas (w-[…px], h-[…px])
    const [w, h] = /mobile$/.test(name) ? [390, 844] : /tablet$/.test(name) ? [820, 1180] : [1280, 820];
    frames.set(name, { html: frameHtml, width: size('w', w), height: size('h', h) });
  }
  return frames;
}

// Opérations de la plus longue sous-suite commune entre deux listes de clés : indices retirés de a, ajoutés à b
function changedIndices(a, b) {
  let prefix = 0;
  while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (suffix < a.length - prefix && suffix < b.length - prefix && a[a.length - 1 - suffix] === b[b.length - 1 - suffix]) suffix++;
  const n = a.length - prefix - suffix;
  const m = b.length - prefix - suffix;
  const range = (from, count) => Array.from({ length: count }, (_, k) => from + k);
  if (!n || !m || n * m > MAX_CELLS) return { removed: range(prefix, n), added: range(prefix, m) };
  const lcs = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) lcs[i][j] = a[prefix + i] === b[prefix + j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const removed = [], added = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[prefix + i] === b[prefix + j]) (i++, j++);
    else if (lcs[i + 1][j] >= lcs[i][j + 1]) removed.push(prefix + i++);
    else added.push(prefix + j++);
  }
  while (i < n) removed.push(prefix + i++);
  while (j < m) added.push(prefix + j++);
  return { removed, added };
}

// Un bloc de balises ajouté entre deux éléments semblables peut se lire à plusieurs places (« </p><p>texte » ou
// « <p>texte</p> ») : chaque suite de balises touchées glisse, entre balises identiques, jusqu'à la première place où
// elle forme des éléments entiers, pour ne pas encadrer l'élément voisin
function slide(tokens, indices) {
  const set = new Set(indices);
  const sorted = [...set].sort((x, y) => x - y);
  const complete = (x, y) => {
    for (let k = x; k < y; k++) {
      const t = tokens[k];
      if (t.type === 'open' && t.close !== undefined && t.close >= y) return false;
      if (t.type === 'close' && t.owner < x) return false;
    }
    return true;
  };
  for (let r = 0; r < sorted.length; ) {
    let end = r;
    while (end + 1 < sorted.length && sorted[end + 1] === sorted[end] + 1) end++;
    const start = sorted[r];
    const stop = sorted[end] + 1;
    r = end + 1;
    if (complete(start, stop)) continue;
    // La suite sort de l'ensemble le temps de glisser : seules les autres suites l'arrêtent
    for (let k = start; k < stop; k++) set.delete(k);
    let x = start, y = stop;
    while (x > 0 && !set.has(x - 1) && tokens[x - 1].key === tokens[y - 1].key) (x--, y--);
    for (; !complete(x, y); x++, y++) if (y >= tokens.length || set.has(y) || tokens[x].key !== tokens[y].key) break;
    if (!complete(x, y)) [x, y] = [start, stop];
    for (let k = x; k < y; k++) set.add(k);
  }
  return [...set];
}

// Éléments à encadrer : l'élément de chaque balise ou texte touché, sans ceux qu'un autre élément touché contient déjà
function outermost(tokens, indices) {
  const marked = new Set();
  for (const k of indices) {
    const owner = tokens[k].owner;
    if (owner !== null && owner !== undefined) marked.add(owner);
  }
  const inside = (i) => {
    for (let p = tokens[i].parent; p !== null; p = tokens[p].parent) if (marked.has(p)) return true;
    return false;
  };
  return [...marked].filter((i) => !inside(i));
}

// Ajoute data-diff aux balises ouvrantes des éléments, de la fin vers le début pour garder les positions
function mark(html, tokens, elements, side) {
  let out = html;
  for (const i of [...elements].sort((x, y) => tokens[y].start - tokens[x].start)) {
    const at = tokens[i].start + 1 + tokens[i].tag.length;
    out = `${out.slice(0, at)} data-diff="${side}"${out.slice(at)}`;
  }
  return out;
}

/**
 * Compare deux versions d'un cadre. Rend leur HTML avec les zones changées marquées (data-diff) et leur nombre,
 * de chaque côté ; zéro des deux côtés si seuls des espaces ou des commentaires diffèrent.
 */
export function diffFrame(beforeHtml, afterHtml) {
  const a = tokenize(beforeHtml);
  const b = tokenize(afterHtml);
  const { removed, added } = changedIndices(a.map((t) => t.key), b.map((t) => t.key));
  const before = outermost(a, slide(a, removed));
  const after = outermost(b, slide(b, added));
  return { before: mark(beforeHtml, a, before, 'before'), after: mark(afterHtml, b, after, 'after'), removed: before.length, added: after.length };
}
