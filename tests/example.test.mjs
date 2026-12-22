// L'exemple complet, tel que la documentation le publie : specs (avec la vue des écarts), prototype, audit et accueil.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { run, tempDir } from './helpers.mjs';

test("build-example construit et assemble l'exemple Orbe", { timeout: 120_000 }, (t) => {
  const out = join(tempDir(t), 'galerie');
  const { code, output } = run('scripts/build-example.mjs', [out]);
  assert.equal(code, 0, output);
  assert.doesNotMatch(output, /WARNING/, output);
  assert.match(output, /Staged .*orbe in .+: Specs UI, Prototype/);
  for (const path of ['index.html', 'ui/index.html', 'ui/propositions.html', 'ui/demandes/e1.html', 'ui/_status/index.html', 'prototype/index.html', 'prototype/e1.html', 'audit/index.html', 'audit/captures/e1-desktop.png', 'tickets/tickets.json', 'tickets/demandes.md', 'tickets-changes/tickets.json', 'tickets-changes/demandes.md']) {
    assert.ok(existsSync(join(out, path)), `${path} absent\n${output}`);
  }
  const home = readFileSync(join(out, 'index.html'), 'utf8');
  assert.match(home, /Orbe/);
  // Le ticket d'évolution : evolution.patch s'applique encore, et seul ce qu'il change est décrit
  const changes = JSON.parse(readFileSync(join(out, 'tickets-changes', 'tickets.json'), 'utf8'));
  assert.deepEqual(changes.tickets.map((x) => x.title), ['Demandes · évolution : E2 modifié, en-tête, règles fonctionnelles, points ouverts']);
  assert.match(readFileSync(join(out, 'tickets-changes', 'demandes.md'), 'utf8'), /- Retiré : Faut-il confirmer avant de résoudre/);
});
