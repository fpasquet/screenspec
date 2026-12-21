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
