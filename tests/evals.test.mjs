// Les évaluations de déclenchement (evals/declenchement.json) se lancent à la main avec un agent ; ce test garde le
// fichier exploitable : skills existants, phrases uniques, assez de cas positifs et de cas sans skill.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT, readJson } from './helpers.mjs';

const evals = readJson(join(ROOT, 'evals', 'declenchement.json'));
const skills = readdirSync(join(ROOT, 'skills'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();

test('les skills évalués sont ceux du dépôt', () => {
  assert.deepEqual([...evals.skills].sort(), skills);
});

test('chaque cas a une phrase unique et un skill attendu connu, ou null', () => {
  const prompts = new Set();
  for (const c of evals.cases) {
    assert.equal(typeof c.prompt, 'string');
    assert.ok(c.prompt.trim().length > 10, c.prompt);
    assert.ok(!prompts.has(c.prompt), `phrase en double : ${c.prompt}`);
    prompts.add(c.prompt);
    assert.ok(c.expected === null || evals.skills.includes(c.expected), `skill inconnu : ${c.expected}`);
    assert.deepEqual(Object.keys(c).filter((k) => !['prompt', 'expected', 'note'].includes(k)), [], c.prompt);
  }
});

test('au moins cinq cas par skill et cinq cas sans skill', () => {
  for (const skill of [...evals.skills, null]) {
    const count = evals.cases.filter((c) => c.expected === skill).length;
    assert.ok(count >= 5, `${skill ?? 'aucun skill'} : ${count} cas`);
  }
});
