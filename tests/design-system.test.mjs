// Scripts du skill design-system sur une application minimale : socle tiré des specs de l'exemple, copie des tokens
// (à jour, en retard, modifiée à la main) et audit.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { copyExample, run } from './helpers.mjs';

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
