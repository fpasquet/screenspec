// Correspondance daisyUI ↔ tokens (shared/scripts/daisyui-theme.mjs) : les deux tables s'accordent, et les maquettes,
// le prototype et le theme.css de l'application en tirent le même thème.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { DAISYUI_THEME, DAISYUI_TOKENS, daisyuiTokenVariable } from '../shared/scripts/daisyui-theme.mjs';
import { daisyuiTheme } from '../skills/ui-specs/scripts/daisyui.mjs';
import { daisyuiTheme as prototypeTheme } from '../skills/ui-prototype/scripts/daisyui.mjs';
import { EXAMPLE, run, tempDir } from './helpers.mjs';

const forward = new Map(DAISYUI_THEME.map(([name, value]) => [name, value]));

test('la lecture inverse désigne les tokens vers lesquels pointe le thème', () => {
  for (const [name, label] of DAISYUI_TOKENS) {
    const token = daisyuiTokenVariable(label);
    if (!token) continue;
    // primary, success, warning, info : tokens lus sous leur nom, absents du thème ; les autres pointent vers le token
    if (token === name) assert.ok(!forward.has(name), `${name} est un token : le thème ne le redéclare pas`);
    else assert.ok(forward.get(name)?.includes(`var(${token})`), `${name} → ${label}, mais le thème donne ${forward.get(name)}`);
  }
});

test('maquettes et prototype déclarent chaque variable du thème', () => {
  const tokens = readFileSync(join(EXAMPLE, 'ui', 'tokens.css'), 'utf8');
  for (const css of [daisyuiTheme(tokens), prototypeTheme(tokens)]) {
    for (const [name, value] of DAISYUI_THEME) assert.ok(css.includes(`  ${name}: ${value};`), `${name}: ${value}`);
  }
});

test("le theme.css de l'application déclare le même thème", (t) => {
  const dir = tempDir(t);
  mkdirSync(join(dir, 'app', 'src', 'app'), { recursive: true });
  writeFileSync(join(dir, 'app', 'package.json'), JSON.stringify({ dependencies: { next: '16.0.0', react: '19.0.0' }, devDependencies: { tailwindcss: '4.1.0' } }));
  writeFileSync(join(dir, 'app', 'src', 'app', 'globals.css'), '@import "tailwindcss";\n');
  const { code, output } = run('skills/design-system/scripts/scaffold.mjs', ['app', '--classes', 'daisyui'], { cwd: dir });
  assert.equal(code, 0, output);
  const theme = readFileSync(join(dir, 'app', 'src', 'styles', 'theme.css'), 'utf8');
  assert.doesNotMatch(theme, /\{\{\w+\}\}/, 'valeur de gabarit non remplie');
  for (const [name, value, usage] of DAISYUI_THEME) {
    assert.match(theme, new RegExp(`^ {2}${name}: ${value.replace(/[()*/.]/g, '\\$&')};${usage ? ' +/\\*' : '$'}`, 'm'), name);
  }
});
