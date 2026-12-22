#!/usr/bin/env node
/**
 * Génère les pages de la documentation tirées des fichiers du dépôt, qui restent leur seule source :
 *
 *   content/docs/skills/<skill>.md        README.md du skill, avec la version et la description de son SKILL.md
 *   content/docs/reference/format-projet.md  tables des schémas de schemas/ (format des projets)
 *   content/docs/reference/sources-mdx.md  format des sources MDX : en-tête de mdx.mjs, schéma du frontmatter,
 *                                          fichiers et état E2 de l'exemple Orbe
 *   content/docs/reference/scripts.md      en-têtes des scripts des skills (usage et options)
 *
 * Les deux dossiers sont entièrement générés (et ignorés par git) : ne rien y écrire à la main.
 * Usage : node scripts/generate-pages.mjs   (lancé par npm run dev et npm run build)
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DOCS = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(DOCS, '..');
const CONTENT = join(DOCS, 'content', 'docs');
const REPO = 'https://github.com/fpasquet/screenspec/blob/main';

const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const json = (value) => JSON.stringify(value, null, 2) + '\n';

/** Échappe les chevrons hors du code : en Markdown, « <projet> » serait lu comme une balise HTML et disparaîtrait. */
function escapeText(markdown) {
  let fence = null;
  return markdown
    .split('\n')
    .map((line) => {
      const marker = line.match(/^\s*(```+|~~~+)/)?.[1];
      if (marker && (!fence || marker.startsWith(fence))) {
        fence = fence ? null : marker;
        return line;
      }
      if (fence) return line;
      return line
        .split(/(`+[^`]*`+)/)
        .map((part, i) => (i % 2 ? part : part.replace(/</g, '&lt;')))
        .join('');
    })
    .join('\n');
}

/** Frontmatter YAML de la page : valeurs simples, toujours quotées. */
const frontmatter = (fields) =>
  `---\n${Object.entries(fields)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join('\n')}\n---\n\n`;

/** Champs utiles du frontmatter d'un SKILL.md (name, description en bloc plié, metadata.version). */
function skillMeta(text) {
  const block = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
  const lines = block.split('\n');
  const meta = {};
  for (let i = 0; i < lines.length; i++) {
    const [, key, value] = lines[i].match(/^(\w[\w-]*):\s*(.*)$/) ?? [];
    if (!key) continue;
    if (/^[>|]-?$/.test(value)) {
      const folded = [];
      while (lines[i + 1]?.startsWith('  ')) folded.push(lines[++i].trim());
      meta[key] = folded.join(' ');
    } else meta[key] = value.replace(/^["']|["']$/g, '');
  }
  meta.version = block.match(/^\s+version:\s*["']?([^"'\n]+)/m)?.[1];
  return meta;
}

// Skills : ordre du tableau du README de la racine (la chaîne de travail), puis les autres par ordre alphabétique
const skillDirs = readdirSync(join(ROOT, 'skills'), { withFileTypes: true })
  .filter((e) => e.isDirectory() && existsSync(join(ROOT, 'skills', e.name, 'SKILL.md')))
  .map((e) => e.name);
const rootReadme = read('README.md');
const rank = (name) => {
  const at = rootReadme.indexOf(`skills/${name}/`);
  return at < 0 ? Infinity : at;
};
const skills = skillDirs.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));

function skillPage(name) {
  const meta = skillMeta(read(`skills/${name}/SKILL.md`));
  let body = read(`skills/${name}/README.md`).replace(/^# .*\n+/, '');
  // Liens du README : vers un autre skill → sa page ; vers un fichier du dépôt → GitHub
  body = body.replace(/\]\((?!https?:|#|mailto:)([^)\s]+)\)/g, (_, target) => {
    const [path, anchor = ''] = target.split('#');
    const other = path.match(/^\.\.\/([a-z0-9-]+)\/README\.md$/)?.[1];
    if (other && skills.includes(other)) return `](/docs/skills/${other}${anchor && `#${anchor}`})`;
    const resolved = new URL(path, `${REPO}/skills/${name}/`).href;
    return `](${resolved}${anchor && `#${anchor}`})`;
  });
  const header = `**Version ${meta.version}** · [SKILL.md](${REPO}/skills/${name}/SKILL.md) · [Journal des versions](${REPO}/skills/${name}/CHANGELOG.md)\n\n`;
  return (
    frontmatter({ title: name, description: meta.description.split(' Utiliser dès que')[0], source: `skills/${name}/README.md` }) +
    header +
    escapeText(body)
  );
}

// Schémas : une table par objet (clé, type, obligatoire, description), les sous-objets en clés pointées
function typeLabel(schema, root) {
  if (schema.$ref) return `\`${schema.$ref.split('/').pop()}\` (plus bas)`;
  if (schema.enum) return schema.enum.map((v) => `\`${v}\``).join(', ');
  if (schema.oneOf) return schema.oneOf.map((s) => typeLabel(s, root)).join(' ou ');
  if (schema.type === 'array') return `liste de ${typeLabel(schema.items ?? {}, root)}`;
  if (schema.type === 'object') {
    if (schema.properties) return 'objet (plus bas)';
    const keys = schema.propertyNames?.pattern ? `clés \`${schema.propertyNames.pattern}\`` : 'clés libres';
    return schema.additionalProperties ? `objet, ${keys} → ${typeLabel(schema.additionalProperties, root)}` : `objet, ${keys}`;
  }
  const types = { string: 'texte', boolean: 'booléen', integer: 'entier', number: 'nombre' };
  const label = types[schema.type] ?? schema.type ?? 'valeur';
  return schema.pattern ? `${label} \`${schema.pattern}\`` : label;
}

const cell = (text = '') => text.replace(/\|/g, '\\|').replace(/\n/g, ' ');

function schemaTables(schema, root, path = '') {
  const rows = [];
  const nested = [];
  for (const [key, prop] of Object.entries(schema.properties ?? {})) {
    const name = path + key;
    const required = (schema.required ?? []).includes(key) ? 'oui' : '';
    rows.push(`| \`${name}\` | ${cell(typeLabel(prop, root))} | ${required} | ${cell(escapeText(prop.description ?? ''))} |`);
    const inner = prop.type === 'array' ? prop.items : prop;
    if (inner?.properties) nested.push([`${name}${prop.type === 'array' ? '[]' : ''}.`, inner]);
    for (const option of prop.oneOf ?? []) if (option.properties) nested.push([`${name}.`, option]);
  }
  let out = rows.length ? `| Clé | Type | Obligatoire | Description |\n|---|---|---|---|\n${rows.join('\n')}\n` : '';
  for (const [prefix, inner] of nested) out += `\n${schemaTables(inner, root, prefix)}`;
  return out;
}

function formatPage() {
  // Le frontmatter des sources MDX a sa page, avec le reste du format des sources
  const files = readdirSync(join(ROOT, 'schemas')).filter((f) => f.endsWith('.schema.json') && f !== 'mdx.schema.json').sort();
  const order = ['site', 'feature', 'prototype', 'published', 'design-system', 'tickets'];
  files.sort((a, b) => order.indexOf(a.split('.')[0]) - order.indexOf(b.split('.')[0]));
  let body =
    "Le format des projets est un contrat : les skills de conception de screenspec l'écrivent, `design-system` le lit pour l'application, et `requirements-doc` (dépôt `fpasquet/skills`) pour le cahier des charges. Les schémas JSON de [`schemas/`](" +
    `${REPO.replace('/blob/main', '/tree/main')}/schemas) en sont la référence ; cette page en est tirée. Les clés inconnues sont tolérées, sauf dans les étapes des scénarios. Les sources des écrans ont leur page : [Sources MDX](/docs/reference/sources-mdx). Un projet complet : [l'exemple Orbe](/docs/galerie).\n`;
  for (const file of files) {
    const schema = JSON.parse(read(`schemas/${file}`));
    body += `\n## ${escapeText(schema.title)}\n\n${escapeText(schema.description ?? '')} Schéma : [\`${file}\`](${REPO}/schemas/${file}).\n\n`;
    if (schema.properties) body += schemaTables(schema, schema);
    else if (schema.additionalProperties) body += `Un objet : ${escapeText(typeLabel(schema, schema))}.\n`;
    for (const [name, def] of Object.entries(schema.$defs ?? {})) {
      body += `\n### \`${name}\`\n\n${def.description ? `${escapeText(def.description)}\n\n` : ''}`;
      body += def.properties ? schemaTables(def, schema) : `${escapeText(typeLabel(def, schema))}\n`;
    }
  }
  return frontmatter({ title: 'Format des projets', description: 'Les fichiers de configuration des projets, tirés des schémas JSON (format 2).', source: 'schemas' }) + body;
}

// Scripts : l'en-tête /** … */ de chaque script, tel quel ; les copies de shared/ une seule fois
// Sources MDX : l'exemple Orbe pour se repérer, puis le schéma du frontmatter et l'en-tête de mdx.mjs, qui fait foi
function mdxPage() {
  const schema = JSON.parse(read('schemas/mdx.schema.json'));
  const feature = 'examples/orbe/ui/sources/demandes';
  const tree = readdirSync(join(ROOT, feature), { recursive: true })
    .map((f) => f.split('\\').join('/'))
    .filter((f) => /\.(mdx|html|json)$/.test(f))
    .sort();
  let body =
    "Les specs s'écrivent en MDX : le texte d'un écran dans un fichier `.mdx`, chacune de ses maquettes dans un fichier HTML à part. Une relecture lit le texte comme un document, et un diff montre une phrase changée sans la noyer dans le balisage des maquettes. `build.mjs` rend ces sources en pages HTML, qui ne se committent pas. `split.mjs` écrit les sources d'une nouvelle fonctionnalité dans ce format. Seules les sections libres (écarts…) s'écrivent en HTML. Un projet d'avant \`ui-specs\` 4.0.0, aux sources HTML, se convertit avec `to-mdx.mjs`, pages inchangées (voir [Scripts](/docs/reference/scripts)) : `build.mjs` refuse ses sources HTML.\n" +
    `\n## Les fichiers d'une fonctionnalité\n\nLa fonctionnalité « demandes » de l'exemple Orbe, dans \`ui/sources/demandes/\` :\n\n\`\`\`text\n${tree.join('\n')}\n\`\`\`\n` +
    "\nLe préfixe numérique donne l'ordre des sections dans la page de la fonctionnalité ; le nom dit le genre de la source. Chaque maquette est un fichier HTML dont l'élément racine porte `data-frame=\"e2-desktop\"`.\n" +
    `\n## Un état d'écran\n\n\`030-e2.mdx\`, tel qu'il est dans l'exemple :\n\n\`\`\`mdx\n${read(`${feature}/030-e2.mdx`).trim()}\n\`\`\`\n` +
    `\n## Frontmatter\n\n${escapeText(schema.description)} Schéma : [\`mdx.schema.json\`](${REPO}/schemas/mdx.schema.json).\n`;
  for (const [name, def] of Object.entries(schema.$defs)) body += `\n### \`${name}\`\n\n${escapeText(def.description)}\n\n${schemaTables(def, schema)}`;
  body += `\n## Règles du format\n\nL'en-tête de [\`mdx.mjs\`](${REPO}/shared/scripts/mdx.mjs), qui lit les sources et refuse tout écart, avec le fichier et la ligne :\n\n\`\`\`text\n${scriptHeader(read('shared/scripts/mdx.mjs'))}\n\`\`\`\n`;
  return frontmatter({ title: 'Sources MDX', description: "Le format des sources des specs : le texte en MDX, chaque maquette dans son fichier HTML.", source: 'shared/scripts/mdx.mjs' }) + body;
}

function scriptHeader(text) {
  const doc = text.match(/^(?:#!.*\n)?(?:\/\/.*\n)*\/\*\*\n([\s\S]*?)\n\s*\*\//)?.[1];
  return doc?.split('\n').map((line) => line.replace(/^ \* ?| \*$/, '')).join('\n').trim();
}

function scriptsPage() {
  const manifest = JSON.parse(read('shared/manifest.json')).files;
  const section = (title, intro, entries) =>
    `\n## ${title}\n\n${intro}\n` +
    entries.map(([file, header]) => `\n### \`${file}\`\n\n\`\`\`text\n${header ?? '(pas d’en-tête)'}\n\`\`\`\n`).join('');
  let body =
    "L'en-tête de chaque script, tel qu'il est dans le code : usage, options et sorties. Les scripts se lancent avec Node 18 ou plus, sans dépendance, depuis la racine du dépôt qui contient les specs (`node <dossier du skill>/scripts/build.mjs specs/ui`), ou de l'application pour `design-system`. Les agents les appellent d'eux-mêmes ; cette page sert à les lancer à la main ou en CI.\n";
  for (const skill of skills) {
    const dir = join(ROOT, 'skills', skill, 'scripts');
    if (!existsSync(dir)) continue;
    const own = readdirSync(dir)
      .filter((f) => f.endsWith('.mjs') && !manifest[`scripts/${f}`]?.includes(skill))
      .sort()
      .map((f) => [f, scriptHeader(readFileSync(join(dir, f), 'utf8'))]);
    if (own.length) body += section(skill, `Dans \`skills/${skill}/scripts/\`.`, own);
  }
  const shared = Object.entries(manifest)
    .filter(([path]) => path.startsWith('scripts/'))
    .map(([path, owners]) => [`${path.slice(8)}`, `${scriptHeader(read(`shared/${path}`))}\n\n(dans ${owners.join(', ')})`]);
  body += section('Communs', 'Une seule source dans `shared/scripts/`, copiée dans chaque skill qui en a besoin.', shared);
  return frontmatter({ title: 'Scripts', description: 'Usage et options des scripts des skills, tirés de leurs en-têtes.', source: 'shared/scripts' }) + escapeText(body);
}

// Écriture : les dossiers générés sont recréés à chaque fois (un skill retiré disparaît de la documentation)
for (const [folder, pages, meta] of [
  ['skills', skills.map((name) => [`${name}.md`, skillPage(name)]), { title: 'Skills', pages: skills }],
  [
    'reference',
    [['format-projet.md', formatPage()], ['sources-mdx.md', mdxPage()], ['scripts.md', scriptsPage()]],
    { title: 'Référence', pages: ['format-projet', 'sources-mdx', 'scripts'] },
  ],
]) {
  const dir = join(CONTENT, folder);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const [file, text] of pages) writeFileSync(join(dir, file), text);
  writeFileSync(join(dir, 'meta.json'), json(meta));
}
console.log(`Generated ${skills.length} skill page(s) and the reference (format, MDX sources, scripts) in ${CONTENT}.`);
