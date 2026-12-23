// Scripts du skill design-system sur une application minimale : socle tiré des specs de l'exemple, copie des tokens
// (à jour, en retard, modifiée à la main) et audit.
import assert from 'node:assert/strict';
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { copyExample, readJson, run, schema, validate } from './helpers.mjs';

const script = (name) => `skills/design-system/scripts/${name}.mjs`;

/** Application Next.js minimale avec Tailwind v4, à côté d'une copie de l'exemple ; renvoie les chemins utiles. */
function setup(t) {
  const project = copyExample(t);
  const cwd = join(project, '..');
  const app = join(cwd, 'app');
  mkdirSync(join(app, 'src', 'app'), { recursive: true });
  writeFileSync(
    join(app, 'package.json'),
    JSON.stringify({ name: 'app', dependencies: { next: '16.0.0', react: '19.0.0' }, devDependencies: { tailwindcss: '4.1.0' } }, null, 2),
  );
  writeFileSync(join(app, 'src', 'app', 'globals.css'), '@import "tailwindcss";\n');
  const specs = join(project, 'ui');
  const tokens = join(app, 'src', 'styles', 'tokens.css');
  // Chemins relatifs au dossier courant, comme les lance l'agent depuis la racine du dépôt
  const exec = (name, args) => run(script(name), args, { cwd });
  return { app, specs, tokens, exec };
}

test('scaffold pose le socle avec une copie des tokens des specs, sans rien écraser ensuite', (t) => {
  const { app, specs, tokens, exec } = setup(t);
  const first = exec('scaffold', ['app', '--specs', 'orbe/ui']);
  assert.equal(first.code, 0, first.output);
  for (const file of ['src/styles/theme.css', 'src/styles/components.css', 'src/styles/utilities.css', 'eslint.design-system.mjs', '.storybook/main.ts']) {
    assert.ok(existsSync(join(app, file)), `${file} absent\n${first.output}`);
  }
  const copy = readFileSync(tokens, 'utf8');
  assert.match(copy, /Copie des tokens des specs \(skill ui-specs\) : ne pas modifier ici\./);
  assert.match(copy, /Source : .* · sha256:[0-9a-f]+/);
  assert.ok(copy.endsWith(readFileSync(join(specs, 'tokens.css'), 'utf8')), 'la copie reprend les tokens tels quels');

  const theme = readFileSync(join(app, 'src', 'styles', 'theme.css'), 'utf8');
  writeFileSync(join(app, 'src', 'styles', 'theme.css'), `${theme}/* réglage du projet */\n`);
  const second = exec('scaffold', ['app', '--specs', 'orbe/ui']);
  assert.equal(second.code, 0, second.output);
  assert.match(readFileSync(join(app, 'src', 'styles', 'theme.css'), 'utf8'), /réglage du projet/, 'fichier existant écrasé');
});

test('tokens --check suit la copie : à jour, en retard sur les specs, modifiée à la main', (t) => {
  const { specs, tokens, exec } = setup(t);
  assert.equal(exec('scaffold', ['app', '--specs', 'orbe/ui']).code, 0);

  const fresh = exec('tokens', ['app', '--check', '--from', 'orbe/ui', '--strict']);
  assert.equal(fresh.code, 0, fresh.output);
  assert.match(fresh.output, /is up to date/);

  const specsTokens = join(specs, 'tokens.css');
  writeFileSync(specsTokens, readFileSync(specsTokens, 'utf8').replace('--color-primary: #2554c7;', '--color-primary: #1f4fb8;'));
  const behind = exec('tokens', ['app', '--check', '--from', 'orbe/ui', '--strict']);
  assert.equal(behind.code, 1, behind.output);
  assert.match(behind.output, /is behind the specs/);

  const copied = exec('tokens', ['app', '--from', 'orbe/ui']);
  assert.equal(copied.code, 0, copied.output);
  assert.match(copied.output, /Copied/);
  assert.match(copied.output, /Themes come with the specs tokens \(src\/styles\/tokens\.css\): keep the \.dark block of theme\.css empty\./);
  assert.match(readFileSync(tokens, 'utf8'), /--color-primary: #1f4fb8;/);

  writeFileSync(tokens, readFileSync(tokens, 'utf8').replace('--color-primary: #1f4fb8;', '--color-primary: #000000;'));
  const edited = exec('tokens', ['app', '--check', '--strict']);
  assert.equal(edited.code, 1, edited.output);
  assert.match(edited.output, /was edited by hand/);
});

test('audit reconnaît le socle posé et la copie des tokens des specs', (t) => {
  const { exec } = setup(t);
  assert.equal(exec('scaffold', ['app', '--specs', 'orbe/ui']).code, 0);
  const { code, output } = exec('audit', ['app']);
  assert.equal(code, 0, output);
  assert.match(output, /^ {2}entry +src\/app\/globals\.css$/m);
  assert.match(output, /^ {2}tokens +src\/styles\/tokens\.css \(\d+ tokens, copy of orbe\/ui\/tokens\.css\)$/m);
  assert.match(output, /^ {2}theme +src\/styles\/theme\.css$/m);
  assert.doesNotMatch(output, /tokens-copy-edited/);
});

test("un socle neuf passe l'audit sans erreur, avec ou sans specs", (t) => {
  for (const args of [['app', '--specs', 'orbe/ui'], ['app']]) {
    const { exec } = setup(t);
    assert.equal(exec('scaffold', args).code, 0);
    const { output } = exec('audit', ['app', '--limit', '0']);
    assert.doesNotMatch(output, /^Errors/m, `${args.join(' ')}\n${output}`);
    // Classes du socle documentées, nom de skill pas pris pour une classe
    assert.doesNotMatch(output, /undocumented-class|  ui-specs$/m, output);
  }
});

test("l'échelle restreinte se lit hors des commentaires, et une copie des specs se restreint dans les specs", (t) => {
  // Socle sans specs : les tokens du gabarit restreignent l'espacement, un pas absent est signalé
  const plain = setup(t);
  assert.equal(plain.exec('scaffold', ['app']).code, 0);
  writeFileSync(join(plain.app, 'src', 'app', 'page.tsx'), 'export default () => <main className="p-7" />;\n');
  assert.match(plain.exec('audit', ['app', '--rule', 'off-scale']).output, /page\.tsx:1 +p-7/);

  // Copie d'Orbe, non restreinte : le commentaire de theme.css sur --spacing-*: initial ne restreint rien
  const specs = setup(t);
  assert.equal(specs.exec('scaffold', ['app', '--specs', 'orbe/ui']).code, 0);
  writeFileSync(join(specs.app, 'src', 'app', 'page.tsx'), 'export default () => <main className="p-7" />;\n');
  const { output } = specs.exec('audit', ['app', '--limit', '0']);
  assert.doesNotMatch(output, /off-scale/, output);
  assert.match(output, /--spacing-\* \(copy of the specs: restrict it in orbe\/ui\/tokens\.css, then tokens\.mjs\)/);
});

test('cn : scaffold écrit la fonction du projet avec les noms des tokens, sans écraser celle en place', (t) => {
  const { app, exec } = setup(t);
  const first = exec('scaffold', ['app', '--specs', 'orbe/ui']);
  assert.equal(first.code, 0, first.output);
  const utils = join(app, 'src', 'lib', 'utils.ts');
  const written = readFileSync(utils, 'utf8');
  assert.match(written, /import \{ createCn \} from 'cn\/config';/);
  assert.match(written, /spacing: \['control', 'row'\]/, written);
  assert.match(first.output, /cn@0\.4\.0/, 'le paquet cn est demandé pour la fonction écrite');
  assert.doesNotMatch(exec('audit', ['app', '--rule', 'merge-config']).output, /merge-config/);

  // Fonction en place, écrite avec tailwind-merge : gardée, les noms qui lui manquent signalés, le paquet cn pas demandé
  const plain = setup(t);
  mkdirSync(join(plain.app, 'src', 'lib'), { recursive: true });
  const own = "import { extendTailwindMerge } from 'tailwind-merge';\nconst twMerge = extendTailwindMerge({ extend: { theme: { spacing: ['control'] } } });\nexport const cn = (...inputs: string[]) => twMerge(inputs.join(' '));\n";
  writeFileSync(join(plain.app, 'src', 'lib', 'utils.ts'), own);
  const kept = plain.exec('scaffold', ['app', '--specs', 'orbe/ui']);
  assert.equal(readFileSync(join(plain.app, 'src', 'lib', 'utils.ts'), 'utf8'), own);
  assert.match(kept.output, /src\/lib\/utils\.ts: declare spacing-row to the merge of cn/, kept.output);
  assert.doesNotMatch(kept.output, /cn@/);
});

test('merge-config : noms manquants dans la fonction cn, et cn importé du paquet', (t) => {
  const { app, exec } = setup(t);
  assert.equal(exec('scaffold', ['app', '--specs', 'orbe/ui']).code, 0);
  const utils = join(app, 'src', 'lib', 'utils.ts');

  writeFileSync(utils, "import { twMerge } from 'tailwind-merge';\nexport const cn = (...inputs: string[]) => twMerge(inputs.join(' '));\n");
  const plain = exec('audit', ['app', '--rule', 'merge-config']).output;
  assert.match(plain, /src\/lib\/utils\.ts:1 +spacing-control/, plain);
  assert.match(plain, /spacing-row/);

  // Migration vers le paquet : la fonction réduite à un ré-export perd la configuration
  writeFileSync(utils, "export { cn } from 'cn';\n");
  assert.match(exec('audit', ['app', '--rule', 'merge-config']).output, /src\/lib\/utils\.ts:1 +spacing-control/);

  writeFileSync(utils, "import { createCn } from 'cn/config';\nexport const cn = createCn({ extend: { theme: { spacing: ['control', 'row'] } } });\n");
  assert.doesNotMatch(exec('audit', ['app', '--rule', 'merge-config']).output, /spacing-/);

  writeFileSync(join(app, 'src', 'app', 'page.tsx'), "import { Slot } from 'radix-ui';\nimport { cn } from 'cn';\nexport default () => <main className={cn('h-control')} />;\n");
  const imported = exec('audit', ['app', '--rule', 'merge-config']).output;
  assert.match(imported, /page\.tsx:2 +cn imported from the package cn: import it from @\/lib\/utils/, imported);
});

test('rehome importe cn de la fonction du projet, même avec le paquet cn installé', (t) => {
  const { app, exec } = setup(t);
  assert.equal(exec('scaffold', ['app', '--specs', 'orbe/ui']).code, 0);
  const pkg = JSON.parse(readFileSync(join(app, 'package.json'), 'utf8'));
  pkg.dependencies.cn = '0.4.0';
  writeFileSync(join(app, 'package.json'), JSON.stringify(pkg, null, 2));
  const ui = join(app, 'src', 'shared', 'ui');
  mkdirSync(ui, { recursive: true });
  writeFileSync(
    join(ui, 'badge.tsx'),
    "import { cn } from 'cn';\n\nexport function Badge({ className, ...props }: React.ComponentProps<'span'>) {\n  return <span className={cn('badge', className)} {...props} />;\n}\n",
  );
  const result = exec('rehome', ['app', 'badge', '--keep-classes']);
  assert.equal(result.code, 0, result.output);
  const badge = readFileSync(join(ui, 'badge', 'badge.tsx'), 'utf8');
  assert.match(badge, /import \{ cn \} from '@\/lib\/utils';/, badge);
});

/** Socle posé depuis les specs, avec le bouton modèle du skill rangé dans <ui> et importé par components.css. */
function withButton(t, classes) {
  const ctx = setup(t);
  assert.equal(ctx.exec('scaffold', ['app', '--specs', 'orbe/ui', ...(classes ? ['--classes', classes] : [])]).code, 0);
  const ui = join(ctx.app, 'src', 'shared', 'ui');
  cpSync(join('skills', 'design-system', 'templates', 'ui', classes === 'daisyui' ? 'button-daisyui' : 'button'), join(ui, 'button'), { recursive: true });
  appendFileSync(join(ctx.app, 'src', 'styles', 'components.css'), "@import '../shared/ui/button/button.css';\n");
  return { ...ctx, ui, ref: join(ctx.app, 'design-system') };
}

test('reference écrit la référence design de l\'application : tokens DTCG, composants React, classes, page', (t) => {
  const { app, ref, exec } = withButton(t);
  const result = exec('reference', ['app', '--title', 'Orbe']);
  assert.equal(result.code, 0, result.output);
  assert.match(result.output, /Design reference: app\/design-system\/README\.md \(34 tokens, 1 component\(s\), 1 class family, preview page index\.html; themes: light, dark\)\./);
  assert.doesNotMatch(result.output, /WARNING/, result.output);
  const index = readJson(join(ref, 'design-system.json'));
  assert.deepEqual(validate(schema('design-system'), index), []);
  assert.deepEqual(index.sources, ['src/styles/tokens.css', 'src/shared/ui/', 'src/styles/classes/']);
  assert.deepEqual(index.components.map((c) => [c.id, c.kind, c.name, c.import ?? null]), [['button', 'react', 'Button', '@/shared/ui/button'], ['overlay', 'classes', 'Calques', null]]);
  assert.equal(index.page, 'index.html');
  assert.equal(readJson(join(ref, 'tokens.json')).color.primary.$value.hex, '#2554c7');

  const button = readFileSync(join(ref, 'components', 'button.md'), 'utf8');
  assert.match(button, /^# Button\n\nBoutons : variantes et tailles posées par le composant Button \(CVA\), ou directement dans le JSX\.\n/);
  assert.match(button, /Import : `import \{ Button \} from '@\/shared\/ui\/button';` \(aussi : `buttonVariants`\)\./);
  assert.match(button, /Classe de base : `btn`/);
  assert.match(button, /\| `variant` \| `default` \(défaut\) \| `btn-primary` \|/);
  assert.match(button, /\| `size` \| `icon-sm` \| `btn-icon btn-sm` \|/);
  assert.match(button, /\| `size` \| `default` \(défaut\) \| — \|/);
  assert.match(button, /`btn`, `btn-primary`, `btn-outline`.* : classes sémantiques de `src\/shared\/ui\/button\/button\.css`\./);
  assert.match(button, /Hors React, les mêmes classes donnent le même rendu : `<button class="btn btn-primary">`\./);
  assert.match(readFileSync(join(ref, 'components', 'overlay.md'), 'utf8'), /^# Calques\n[\s\S]*sans composant React[\s\S]*`overlay`, `popup`\./);

  const readme = readFileSync(join(ref, 'README.md'), 'utf8');
  assert.match(readme, /Générée depuis `src\/styles\/tokens\.css`, `src\/shared\/ui\/` et `src\/styles\/classes\/`/);
  assert.match(readme, /- Un composant de `src\/shared\/ui\/` existe déjà : l'importer \(`import \{ Button \} from '@\/shared\/ui\/button'`\)/);
  assert.match(readme, /\| `index\.html` \| la même référence en page HTML/);

  const page = readFileSync(join(ref, 'index.html'), 'utf8');
  assert.match(page, /<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@tailwindcss\/browser@4\.1\.0"><\/script>/, 'version de Tailwind de l\'application');
  assert.match(page, /:root \{[\s\S]*--color-primary: #2554c7;/, 'tokens hors couche pour les aperçus');
  assert.match(page, /<style type="text\/tailwindcss">[\s\S]*\.btn-outline \{[\s\S]*<\/style>/, 'feuille du composant compilée dans la page');
  assert.doesNotMatch(page.match(/<style type="text\/tailwindcss">([\s\S]*?)<\/style>/)[1], /@import|@plugin|\.overlay \{/, 'ni import, ni greffon, ni famille sans aperçu');
  assert.match(page, /<p class="dsr-prop">variant<\/p>\s*<div class="dsr-preview">\s*<button type="button" class="btn btn-primary" title="default">default<\/button>/);
  assert.match(page, /class="btn btn-icon btn-sm btn-primary" title="icon-sm">\+</, 'bouton carré : un symbole, la valeur en titre');
  assert.ok(existsSync(join(app, 'design-system', 'components', 'button.md')));

  // Thèmes : ceux de la copie des tokens des specs, puis le bloc .dark de theme.css, qui l'emporte
  assert.deepEqual(index.themes.map((th) => [th.name, th.file, th.count ?? null]), [['light', 'tokens.json', null], ['dark', 'themes/dark.tokens.json', 25]]);
  assert.equal(readJson(join(ref, 'themes', 'dark.tokens.json')).color.primary.$value.hex, '#86a8ff');
  assert.ok(index.contrast.every((r) => r.pass !== false || !r.required), 'Orbe passe dans les deux thèmes');
  assert.match(readme, /\| `--color-primary` \| `#2554c7` \| `#86a8ff` \|/);
  assert.match(page, /data-dsr-theme="dark"/, 'la page bascule de thème');
  const themeCssFile = join(app, 'src', 'styles', 'theme.css');
  writeFileSync(themeCssFile, `${readFileSync(themeCssFile, 'utf8')}\n.dark {\n  --color-primary: #9db6ff;\n}\n`);
  assert.equal(exec('reference', ['app']).code, 0);
  assert.equal(readJson(join(ref, 'themes', 'dark.tokens.json')).color.primary.$value.hex, '#9db6ff', 'theme.css l\'emporte');
});

test('reference --claude-design-system : aperçus du composant React par prop, famille de classes sans aperçu', (t) => {
  const { app, exec } = withButton(t);
  const result = exec('reference', ['app', '--title', 'Orbe', '--claude-design-system', 'claude']);
  assert.equal(result.code, 0, result.output);
  assert.match(result.output, /claude\.ai design system: claude\/project\/ \(\d+ files: 25 colors, themes light, dark, 2 components and the cover\)\./);
  const p = join(app, '..', 'claude', 'project');
  const preview = readFileSync(join(p, 'components', 'Button', 'preview.html'), 'utf8');
  assert.match(preview, /^<!-- @dsCard group="Composants React" height=\d+ -->\n/);
  assert.match(preview, /@tailwindcss\/browser@4\.1\.0/, "version de Tailwind de l'application");
  assert.match(preview, /<style type="text\/tailwindcss">[\s\S]*\.btn-outline \{/, 'feuille du composant');
  assert.match(preview, />variant<\/p>\s*<div [^>]*>\s*<button type="button" class="btn btn-primary" title="default">default<\/button>/);
  assert.match(readFileSync(join(p, 'components', 'Button', 'README.md'), 'utf8'), /^# Button\n/);
  assert.ok(existsSync(join(p, 'components', 'Overlay', 'README.md')));
  assert.ok(!existsSync(join(p, 'components', 'Overlay', 'preview.html')));
  const readme = readFileSync(join(p, 'README.md'), 'utf8');
  assert.match(readme, /- Un composant de `src\/shared\/ui\/` existe déjà : l'importer/, 'règles de la référence');
  assert.match(readme, /- `Overlay` : fiche sans aperçu \(famille de classes sans composant\)\./);
  assert.deepEqual(readJson(join(p, 'tokens.json')).meta.sources, ['src/styles/tokens.css', 'src/shared/ui/', 'src/styles/classes/']);
});

test('reference --check suit le code, et le dossier d\'un autre contenu est refusé', (t) => {
  const { ui, ref, exec } = withButton(t);
  assert.equal(exec('reference', ['app', '--title', 'Orbe']).code, 0);
  const fresh = exec('reference', ['app', '--check', '--strict']);
  assert.equal(fresh.code, 0, fresh.output);
  assert.match(fresh.output, /app\/design-system is up to date with the code\./, 'le nom se reprend de la référence en place');
  const again = exec('reference', ['app']);
  assert.match(again.output, /No file changed\./);

  const tsx = join(ui, 'button', 'button.tsx');
  writeFileSync(tsx, readFileSync(tsx, 'utf8').replace("ghost: 'btn-ghost',", "ghost: 'btn-ghost',\n      quiet: 'btn-quiet',"));
  const behind = exec('reference', ['app', '--check', '--strict']);
  assert.equal(behind.code, 1, behind.output);
  assert.match(behind.output, /WARNING: app\/design-system is behind the code \(changed: components\/button\.md\): run reference\.mjs again/);
  writeFileSync(join(ref, 'components', 'old.md'), '# Ancien\n');
  assert.match(exec('reference', ['app', '--check']).output, /without source: components\/old\.md/);
  const rewritten = exec('reference', ['app']);
  assert.match(rewritten.output, /Changed: components\/button\.md, index\.html, components\/old\.md \(removed\)/);
  assert.ok(!existsSync(join(ref, 'components', 'old.md')));

  const refused = exec('reference', ['app', '--out', 'app/src/design-system']);
  assert.equal(refused.code, 1, refused.output);
  assert.match(refused.output, /holds other files than a design reference/);
});

test('reference lit un appel cva() à guillemets, commentaires, clés calculées et variantes composées', (t) => {
  const { ui, ref, exec } = withButton(t);
  mkdirSync(join(ui, 'badge'));
  writeFileSync(
    join(ui, 'badge', 'badge.tsx'),
    `import { cva } from 'class-variance-authority';
// Pastille : statut court
const badgeVariants = cva(["badge", 'badge-pill'], {
  variants: {
    // ton de la pastille
    tone: { "neutral": 'badge-neutral', success: "badge-success", [dynamicKey]: 'x', ...extra },
    size: { sm: ['badge-sm', 'text-xs'], md: '' },
  },
  compoundVariants: [{ tone: 'success', size: 'sm', className: 'font-bold' }],
  defaultVariants: { tone: 'neutral', size: 'md' },
});
/** Pastille d'état. */
export function Badge({ className, ...props }: React.ComponentProps<'span'>) {
  return <span className={badgeVariants({ className })} {...props} />;
}
export { badgeVariants };
`,
  );
  writeFileSync(join(ui, 'badge', 'badge.css'), '@layer components {\n  .badge { @apply rounded-full; }\n  .badge-success, .badge-neutral[data-x] { @apply bg-success-soft; }\n}\n');
  const result = exec('reference', ['app', '--title', 'Orbe']);
  assert.equal(result.code, 0, result.output);
  const badge = readFileSync(join(ref, 'components', 'badge.md'), 'utf8');
  assert.match(badge, /^# Badge\n\nPastille d'état\.\n/, 'résumé : la JSDoc du composant, sans feuille commentée');
  assert.match(badge, /Classe de base : `badge badge-pill`/);
  assert.match(badge, /\| `tone` \| `neutral` \(défaut\) \| `badge-neutral` \|\n\| `tone` \| `success` \| `badge-success` \|\n\| `size` \| `sm` \| `badge-sm text-xs` \|/);
  assert.match(badge, /`badge`, `badge-success`, `badge-neutral`/);
  assert.match(badge, /`<span class="badge badge-pill badge-neutral">`/);
  assert.match(readFileSync(join(ref, 'index.html'), 'utf8'), /<span class="badge badge-pill badge-success" title="success">success<\/span>/);
});

test('reference avec daisyUI : sa feuille et le thème de l\'application dans la page, règle dans le README', (t) => {
  const { ref, exec } = withButton(t, 'daisyui');
  const result = exec('reference', ['app', '--title', 'Orbe']);
  assert.equal(result.code, 0, result.output);
  const page = readFileSync(join(ref, 'index.html'), 'utf8');
  assert.match(page, /<link rel="stylesheet" href="https:\/\/cdn\.jsdelivr\.net\/npm\/daisyui@5\.\d+\.\d+\/daisyui\.css">/);
  assert.match(page, /<style>\n:root \{\n[^}]*--color-base-100: var\(--color-surface\);/, 'thème daisyUI hors couche');
  assert.doesNotMatch(page.match(/<style type="text\/tailwindcss">([\s\S]*?)<\/style>/)[1], /@plugin/);
  assert.match(readFileSync(join(ref, 'README.md'), 'utf8'), /- Les classes sémantiques sont celles de daisyUI 5\.\d+\.\d+, réglées par le thème de l'application/);
  assert.match(readFileSync(join(ref, 'components', 'button.md'), 'utf8'), /\| `variant` \| `destructive` \| `btn-error` \|/);
});
