#!/usr/bin/env node
/**
 * Référence design de l'application : son identité et ses composants en fichiers ouverts, que toute personne et tout
 * agent lisent sans connaître ce design system (Claude, Codex, Cursor, un outil de tokens…). Même format que celle des
 * specs (skill ui-specs) : design-reference.mjs l'écrit, schemas/design-system.schema.json la décrit.
 *
 *   README.md            point d'entrée : règles d'usage, tokens par groupe, composants
 *   tokens.json          tokens au format DTCG 2025.10 (W3C Design Tokens Community Group)
 *   themes/, tokens.resolver.json   si l'application a un mode sombre ou d'autres thèmes : les valeurs de chacun, et
 *                        leur assemblage (module resolver de DTCG)
 *   components/<id>.md   un composant React de <ui> (import, variantes CVA et leurs classes, classes sémantiques), ou
 *                        une famille de classes sans composant (<styles>/classes/*.css)
 *   design-system.json   index
 *   index.html           page autonome : tokens, puis aperçus des variantes compilés par Tailwind dans le navigateur
 *                        (CDN), avec la feuille de l'application ; générée, elle ne se commite pas
 *
 * Sources : le fichier de tokens (bloc @theme), les thèmes (bloc .dark de theme.css, ou ceux que la copie des tokens
 * des specs apporte), le dossier de chaque composant de <ui> (le .tsx : appel cva() et type
 * des props ComponentProps<'button'> ; index.ts : exports ; le .css : commentaire d'en-tête et classes), les familles de
 * <styles>/classes/ (commentaire d'en-tête « Nom : rôle », classes). Avec daisyUI, la page charge sa feuille sur le CDN
 * et son thème pointé sur les tokens. Aucune date : les mêmes sources donnent les mêmes fichiers.
 *
 * Usage : node reference.mjs <app-dir> [--out <dir>] [--title <nom>] [--check] [--strict] [--force]
 *                            [--claude-design-system <dossier>]
 *   --out      dossier de la référence (défaut : <app>/design-system), réécrit en entier ; refusé s'il contient autre
 *              chose qu'une référence, sauf --force
 *   --title    nom du produit (défaut : celui de la référence en place, sinon le nom du paquet)
 *   --check    n'écrit rien : dit si la référence commitée suit le code (sans index.html, qui ne se commite pas)
 *   --strict   avec --check : code de sortie 1 si elle ne le suit pas (CI)
 *   --claude-design-system <dossier>   en plus : la référence en système du type « Design System » de claude.ai, dans
 *              <dossier>/project/ (claude-design-system.mjs), à publier comme le dit
 *              references/claude-design-system.md ; un index déjà publié, copié dans
 *              <dossier>/project/design-system.json, garde ses clés
 * Aucune dépendance : Node 18+ suffit.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeClaudeDesignSystem } from './claude-design-system.mjs';
import { contrastWarnings, designReference, writeReference } from './design-reference.mjs';
import { daisyuiBlocks, detectProject, isDir, packageDirOf, parseArgs, pascal, read, readJsonc, rel } from './project.mjs';

const { options, positional } = parseArgs(process.argv.slice(2), ['check', 'strict', 'force']);
if (!positional[0] || !isDir(positional[0])) {
  console.error('Usage: node reference.mjs <app-dir> [--out <dir>] [--title <name>] [--check [--strict]] [--force] [--claude-design-system <dir>]');
  process.exit(2);
}
if ('claude-design-system' in options && !options['claude-design-system']) {
  console.error('--claude-design-system expects a folder: node reference.mjs <app-dir> --claude-design-system <dir>');
  process.exit(2);
}
const project = detectProject(positional[0]);
const theme = read(project.tokens).match(/@theme\s*\{[\s\S]*?\n\}/)?.[0];
if (!theme) {
  console.error(`No tokens found (@theme block with --color-* in ${rel(project, project.tokens)}): set them up first (SKILL.md, step 2).`);
  process.exit(1);
}
const out = options.out ? resolve(options.out) : join(project.root, 'design-system');
const shown = relative(process.cwd(), out) || '.';
const notes = [];
const path = (file) => relative(project.root, file).split('\\').join('/');

// ---------- Lecture du code ----------
// Littéral JavaScript à partir de i (objet, tableau, chaîne ; le reste brut) : de quoi lire un appel cva()
function literal(src, i) {
  const skip = () => {
    for (;;) {
      while (/\s/.test(src[i] ?? '')) i++;
      if (src.startsWith('//', i)) i = src.indexOf('\n', i) < 0 ? src.length : src.indexOf('\n', i);
      else if (src.startsWith('/*', i)) i = src.indexOf('*/', i) + 2;
      else return;
    }
  };
  const value = () => {
    skip();
    const c = src[i];
    if (c === '"' || c === "'" || c === '`') {
      let text = '';
      for (i++; i < src.length && src[i] !== c; i++) text += src[i] === '\\' ? src[++i] : src[i];
      i++;
      return text;
    }
    if (c === '{' || c === '[') {
      const isObject = c === '{';
      const result = isObject ? {} : [];
      i++;
      for (skip(); src[i] !== (isObject ? '}' : ']') && i < src.length; skip()) {
        if (src.startsWith('...', i)) {
          i += 3;
          value();
        } else if (isObject) {
          // Clé : chaîne, identifiant, ou calculée ([…], ignorée)
          let key = null;
          if (src[i] === '"' || src[i] === "'") key = value();
          else if (src[i] === '[') value();
          else {
            key = src.slice(i).match(/^[\w$-]+/)?.[0] ?? '';
            i += Math.max(key.length, 1);
          }
          skip();
          if (src[i] === ':') {
            i++;
            const item = value();
            if (key) result[key] = item;
          }
        } else result.push(value());
        skip();
        if (src[i] === ',') i++;
      }
      i++;
      return result;
    }
    // Identifiant, nombre, appel : brut, jusqu'au séparateur de même niveau
    let depth = 0;
    const start = i;
    for (; i < src.length; i++) {
      if ('([{'.includes(src[i])) depth++;
      else if (')]}'.includes(src[i])) {
        if (!depth) break;
        depth--;
      } else if (src[i] === ',' && !depth) break;
    }
    return { raw: src.slice(start, i).trim() };
  };
  const result = value();
  return { value: result, end: i };
}

/** Appels cva() d'un fichier : variable, classe de base, props de variantes avec leur valeur par défaut. */
function cvaCalls(tsx) {
  const calls = [];
  for (const m of tsx.matchAll(/(?:const\s+(\w+)\s*=\s*)?\bcva\(/g)) {
    const first = literal(tsx, m.index + m[0].length);
    const base = [first.value].flat().filter((v) => typeof v === 'string').join(' ').trim();
    let i = first.end;
    while (/\s/.test(tsx[i])) i++;
    const config = tsx[i] === ',' ? literal(tsx, i + 1).value : {};
    const defaults = config?.defaultVariants ?? {};
    const props = Object.entries(config?.variants ?? {}).map(([name, values]) => ({
      name,
      default: typeof defaults[name] === 'string' ? defaults[name] : null,
      values: Object.entries(values ?? {}).map(([value, classes]) => ({ name: value, classes: [classes].flat().filter((c) => typeof c === 'string').join(' ').trim() })),
    }));
    calls.push({ variable: m[1] ?? '', base, props });
  }
  return calls;
}

/** Noms exportés : `export { A, B as C } from …`, `export function X`, `export const X`. */
function exportsOf(text) {
  const names = [];
  for (const m of text.matchAll(/export\s*\{([^}]*)\}/g))
    for (const part of m[1].split(',')) {
      const name = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/).pop();
      if (name && !/^type\s/.test(part.trim())) names.push(name);
    }
  for (const m of text.matchAll(/export\s+(?:default\s+)?(?:async\s+)?(?:function|const|let|class)\s+(\w+)/g)) names.push(m[1]);
  return [...new Set(names)];
}

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
/** Première phrase du commentaire d'en-tête d'une feuille : la suite s'adresse à qui maintient la feuille. */
const headerComment = (css) => firstSentence((css.match(/^\s*\/\*([\s\S]*?)\*\//)?.[1] ?? '').replace(/^\s*\*\s?/gm, '').replace(/\s+/g, ' ').trim());
const firstSentence = (text) => text.match(/^.*?[.!?](?=\s+[A-ZÀÉÈÊ]|$)/)?.[0] ?? text;
/** Classes définies par une feuille : celles des sélecteurs, dans l'ordre. */
function classesOf(css) {
  const classes = [];
  for (const m of stripComments(css).matchAll(/([^{};]+)\{/g)) {
    const selector = m[1].trim();
    if (selector.startsWith('@')) continue;
    for (const c of selector.replace(/\[[^\]]*\]/g, '').matchAll(/\.(-?[A-Za-z_][\w-]*)/g)) classes.push(c[1]);
  }
  return [...new Set(classes)];
}
// « Nom : rôle » d'un commentaire d'en-tête
const named = (comment) => {
  const [head, ...rest] = comment.split(/\s:\s/);
  return rest.length && head.length <= 40 ? { name: head, summary: rest.join(' : ') } : { name: null, summary: comment };
};

// Chemin d'import d'un dossier de <ui> : alias de components.json, sinon « @/ » de tsconfig, sinon chemin relatif
const tsconfig = readJsonc(join(project.root, 'tsconfig.json'));
const aliasRoot = resolve(project.root, (tsconfig?.compilerOptions?.paths?.['@/*']?.[0] ?? (existsSync(join(project.root, 'src')) ? './src/*' : './*')).replace(/\*$/, ''));
const importOf = (id) =>
  project.componentsJson?.aliases?.ui
    ? `${project.componentsJson.aliases.ui}/${id}`
    : resolve(project.ui).startsWith(aliasRoot)
      ? `@/${[relative(aliasRoot, project.ui).split('\\').join('/'), id].filter(Boolean).join('/')}`
      : `./${path(join(project.ui, id))}`;

/** Composant React d'un dossier de <ui> : exports, variantes CVA, classes et résumé de sa feuille. */
function reactComponent(dir) {
  const id = basename(dir);
  const files = readdirSync(dir).sort();
  const tsx = files.filter((f) => /\.tsx$/.test(f) && !/\.(stories|test|spec)\.tsx$/.test(f));
  if (!tsx.length) return null;
  const mainFile = tsx.includes(`${id}.tsx`) ? `${id}.tsx` : tsx[0];
  const main = read(join(dir, mainFile));
  const exports = exportsOf(read(join(dir, 'index.ts')) || tsx.map((f) => read(join(dir, f))).join('\n'));
  const components = exports.filter((n) => /^[A-Z]/.test(n));
  if (!components.length) return null;
  const primary = components.includes(pascal(id)) ? pascal(id) : components[0];
  const cssFile = files.find((f) => f === `${id}.css`) ?? files.find((f) => f.endsWith('.css'));
  const css = cssFile ? read(join(dir, cssFile)) : '';
  const calls = cvaCalls(main);
  const call = calls.find((c) => c.variable === `${id.replace(/-(\w)/g, (_, ch) => ch.toUpperCase())}Variants`) ?? calls[0];
  const jsdoc = main.match(new RegExp(`/\\*\\*([\\s\\S]*?)\\*/\\s*(?:export\\s+)?function\\s+${primary}\\b`))?.[1] ?? '';
  const summary = headerComment(css) || firstSentence(jsdoc.replace(/^\s*\*\s?/gm, '').replace(/\s+/g, ' ').trim());
  const element = main.match(/ComponentProps(?:WithoutRef|WithRef)?<\s*['"](\w+)['"]\s*>/)?.[1] ?? null;
  const base = call?.base ?? '';
  const defaults = (call?.props ?? []).map((p) => p.values.find((v) => v.name === p.default)?.classes ?? '');
  const htmlClasses = [base, ...defaults].filter(Boolean).join(' ');
  return {
    kind: 'react',
    id,
    name: primary,
    summary,
    import: importOf(id),
    exports: [primary, ...exports.filter((n) => n !== primary)],
    sources: [mainFile, ...(cssFile ? [cssFile] : [])].map((f) => path(join(dir, f))),
    element,
    base,
    props: call?.props.filter((p) => p.values.length) ?? [],
    classes: classesOf(css),
    html: htmlClasses && element ? `<${element} class="${htmlClasses}">` : '',
    css,
  };
}

const uiDirs = isDir(project.ui) ? readdirSync(project.ui, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => join(project.ui, e.name)).sort() : [];
const flat = isDir(project.ui) ? readdirSync(project.ui).filter((f) => f.endsWith('.tsx') && !f.includes('.stories.')) : [];
if (flat.length) notes.push(`components not yet in their own folder, left out: ${flat.map((f) => path(join(project.ui, f))).join(', ')} (rehome.mjs)`);
const react = uiDirs.map(reactComponent).filter(Boolean);

const classesDir = join(project.styles, 'classes');
const families = (isDir(classesDir) ? readdirSync(classesDir).filter((f) => f.endsWith('.css')).sort() : [])
  .map((f) => {
    const css = read(join(classesDir, f));
    const classes = classesOf(css);
    const { name, summary } = named(headerComment(css));
    const id = f.replace(/\.css$/, '');
    // Une famille porte le nom d'un composant (dialog.css et dialog/) : sa fiche prend un autre identifiant
    return classes.length ? { kind: 'classes', id: react.some((c) => c.id === id) ? `${id}-classes` : id, name: name ?? id, summary, source: path(join(classesDir, f)), classes } : null;
  })
  .filter(Boolean);

// ---------- Feuille des aperçus ----------
// Ce que le Tailwind du navigateur ne sait pas lire est retiré : imports (intégrés à part), greffons, sources
const clean = (css) =>
  stripComments(css)
    .replace(/@import\s+[^;]+;/g, '')
    .replace(/@plugin\s+(['"])[^'"]+\1\s*\{[^}]*\}/g, '')
    .replace(/@(?:plugin|source|config)\s+[^;{]+;/g, '');
const previewed = react.filter((c) => c.props.length);
const sheets = [project.tokens, project.theme, join(project.styles, 'utilities.css')].filter((f) => f && existsSync(f));
let css = [...sheets.map((f) => `/* ${path(f)} */\n${clean(read(f))}`), ...previewed.filter((c) => c.css).map((c) => `/* ${c.sources.at(-1)} */\n${clean(c.css)}`)].join('\n\n');
// tw-animate-css : intégré depuis node_modules ; sans lui, un @apply de ses classes arrête Tailwind dans la page
const animateDir = packageDirOf(project.root, 'tw-animate-css');
const animatePkg = animateDir ? readJsonc(join(animateDir, 'package.json')) : null;
const animateFile = animateDir && join(animateDir, animatePkg?.exports?.['.']?.style ?? animatePkg?.style ?? 'dist/tw-animate.css');
if (animateFile && existsSync(animateFile)) css = `/* tw-animate-css */\n${read(animateFile)}\n\n${css}`;
else if (/@apply[^;]*\b(?:animate-(?:in|out)|fade-(?:in|out)|zoom-(?:in|out)|slide-(?:in|out))/.test(css))
  notes.push('tw-animate-css is not installed here: the previews of index.html that use its classes stay unstyled (npm install)');

// Version d'un paquet pour le CDN : installée, sinon déclarée, sinon celle que le skill a testée (templates/versions.json)
const tested = readJsonc(join(dirname(fileURLToPath(import.meta.url)), '..', 'templates', 'versions.json')) ?? {};
const installed = (name, fallback) => {
  const dir = packageDirOf(project.root, name);
  return (dir && readJsonc(join(dir, 'package.json'))?.version) ?? project.deps[name]?.match(/\d+\.\d+\.\d+/)?.[0] ?? fallback;
};
const tailwind = installed('tailwindcss', tested.devDependencies?.tailwindcss ?? '4');
let head = '';
const rules = [
  `Un composant de ${code(path(project.ui) + '/')} existe déjà : l'importer (${react[0] ? code(`import { ${react[0].name} } from '${react[0].import}'`) : 'son dossier'}) plutôt que d'en recomposer un. Ses variantes posent les classes sémantiques.`,
  `Hors React (maquette, autre framework), les mêmes classes sémantiques donnent le même rendu${react.find((c) => c.html) ? ` : ${code(react.find((c) => c.html).html)}` : ''}.`,
  "Un style répété devient une classe, un motif d'interface un composant ; un ajustement ponctuel reste un utilitaire.",
];
if (project.classes === 'daisyui') {
  const version = installed('daisyui', project.daisyui?.version?.match(/\d+\.\d+\.\d+/)?.[0] ?? tested.classes?.daisyui?.daisyui ?? '5');
  const blocks = project.theme ? daisyuiBlocks(project.theme).themes : [];
  const themeVars = (blocks.find((t) => t.isDefault) ?? blocks[0])?.variables ?? [];
  head = [
    `<!-- daisyUI ${version} : feuille du CDN, thème de l'application pointé sur les tokens (hors couche, il l'emporte) -->`,
    '<style>@layer theme, base, components, utilities;</style>',
    `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@${version}/daisyui.css">`,
    ...(themeVars.length ? [`<style>\n:root {\n${themeVars.map((d) => `  ${d.name}: ${d.value};`).join('\n')}\n}\n</style>`] : []),
  ].join('\n');
  rules.splice(1, 0, `Les classes sémantiques sont celles de daisyUI ${version}, réglées par le thème de l'application, qui pointe vers les tokens : ses composants s'emploient aussi, jamais ses thèmes intégrés.`);
}
function code(s) {
  return `\`${s}\``;
}

// Nom du produit : --title, sinon celui de la référence en place (un --check sans --title la compare à elle-même),
// sinon le nom du paquet
const pkg = readJsonc(join(project.root, 'package.json')) ?? {};
const title = options.title ?? readJsonc(join(out, 'design-system.json'))?.name ?? pkg.name ?? basename(project.root);
// Thèmes : ceux du fichier de tokens (copie des specs), puis le bloc .dark de theme.css, qui l'emporte
const themeSheet = project.theme && project.theme !== project.tokens ? read(project.theme) : '';
const sources = [path(project.tokens)].concat(react.length ? [`${path(project.ui)}/`] : [], families.length ? [`${path(classesDir)}/`] : []);
const reference = designReference({
  theme,
  css: `${read(project.tokens)}\n${themeSheet}`,
  title,
  base: false,
  components: [...react.map(({ css: _, ...c }) => c), ...families],
  rules,
  page: { css, head, tailwind },
  sources,
});

// ---------- Contrôle ou écriture ----------
const listFiles = (dir) => (isDir(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listFiles(join(dir, e.name)) : [join(dir, e.name)])) : []);
const existing = listFiles(out).map((f) => relative(out, f).split('\\').join('/'));
const report = () => {
  for (const s of reference.skipped) notes.push(`${s.name} left out of ${s.theme ? `themes/${s.theme}.tokens.json` : 'tokens.json'} (${s.reason})`);
  for (const line of contrastWarnings(reference.contrast)) console.log(`WARNING: ${line}`);
  for (const note of notes) console.log(`NOTE: ${note}.`);
};

if (options.check) {
  const committed = [...reference.files].filter(([file]) => file !== 'index.html');
  const changed = committed.filter(([file, content]) => read(join(out, file)) !== content).map(([file]) => file);
  const extra = existing.filter((file) => file !== 'index.html' && !reference.files.has(file));
  const ok = !changed.length && !extra.length;
  console.log(
    ok
      ? `${shown} is up to date with the code.`
      : `WARNING: ${shown} is behind the code${changed.length ? ` (changed: ${changed.join(', ')})` : ''}${extra.length ? ` (without source: ${extra.join(', ')})` : ''}: run reference.mjs again and commit it.`,
  );
  report();
  process.exit(options.strict && !ok ? 1 : 0);
}

if (existing.length && !existing.includes('design-system.json') && !options.force) {
  console.error(`${shown} holds other files than a design reference (no design-system.json): choose another --out, or --force to rewrite it.`);
  process.exit(1);
}
const changed = [...reference.files].filter(([file, content]) => read(join(out, file)) !== content).map(([file]) => file);
const removed = existing.filter((file) => !reference.files.has(file));
writeReference(out, reference.files);
const familiesCount = families.length ? `, ${families.length} class famil${families.length > 1 ? 'ies' : 'y'}` : '';
const themesCount = reference.themes.length ? `; themes: ${reference.contexts.map((c) => c.name).join(', ')}` : '';
console.log(`Design reference: ${join(shown, 'README.md')} (${reference.tokens} tokens, ${react.length} component(s)${familiesCount}, preview page index.html${themesCount}).`);
console.log(changed.length || removed.length ? `Changed: ${[...changed, ...removed.map((f) => `${f} (removed)`)].join(', ')}` : 'No file changed.');
// La page se régénère : elle ne se commite pas
try {
  execFileSync('git', ['check-ignore', '-q', join(out, 'index.html')], { cwd: dirname(out), stdio: 'ignore' });
} catch (error) {
  if (error.status === 1) notes.push(`${join(shown, 'index.html')} is generated: add it to .gitignore, commit the rest`);
}
// Système du type « Design System » de claude.ai : la même référence, en fichiers à publier ; les polices web sont
// celles de la feuille Google Fonts que l'application charge, s'il y en a une
if (options['claude-design-system']) {
  const pages = [join(project.root, 'index.html'), project.tokens, project.theme].filter((f) => f && existsSync(f)).map((f) => read(f));
  const fonts = pages.join('\n').match(/https:\/\/fonts\.googleapis\.com\/css2\?[^"')\s]+/)?.[0]?.replace(/&amp;/g, '&');
  try {
    const claude = writeClaudeDesignSystem(resolve(options['claude-design-system']), reference, { title, css, head, tailwind, fonts, rules, sources, root: project.root });
    console.log(
      `claude.ai design system: ${relative(process.cwd(), claude.project) || claude.project}/ (${claude.files.size} files: ${claude.colors} colors, themes ${claude.themes.join(', ')}, ${claude.components} components and the cover${claude.merged ? '; index of the published system kept' : ''}). Publish it as references/claude-design-system.md says.`,
    );
    if (claude.skipped.length) notes.push(`left out of the claude.ai system (README.md, « Non synchronisé »): ${claude.skipped.map((t) => t.name).join(', ')}`);
    notes.push(...claude.notes);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
report();
