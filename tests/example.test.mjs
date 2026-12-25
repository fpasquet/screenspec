// Les exemples complets, tels que la documentation les publie : Orbe (specs avec la vue des écarts et les parcours
// cliquables, audit, tickets, accueil) et Orbe mobile (specs d'une application mobile, dans mobile/).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { run, tempDir } from './helpers.mjs';

test("build-example construit et assemble les exemples Orbe et Orbe mobile", { timeout: 120_000 }, (t) => {
  const out = join(tempDir(t), 'galerie');
  const { code, output } = run('scripts/build-example.mjs', [out]);
  assert.equal(code, 0, output);
  assert.doesNotMatch(output, /WARNING/, output);
  assert.match(output, /Staged .*orbe in .+: Specs UI;/);
  for (const path of ['index.html', 'ui/index.html', 'ui/propositions.html', 'ui/demandes/e1.html', 'ui/_status/index.html', 'ui/demandes/parcours.html', 'audit/index.html', 'audit/captures/demandes-e1-desktop.png', 'tickets/tickets.json', 'tickets/demandes.md', 'tickets/demandes-e2.md', 'tickets-changes/tickets.json', 'tickets-changes/demandes.md', 'tickets-changes/demandes-e2.md']) {
    assert.ok(existsSync(join(out, path)), `${path} absent\n${output}`);
  }
  const home = readFileSync(join(out, 'index.html'), 'utf8');
  assert.match(home, /Orbe/);
  // Le ticket d'évolution : evolution.patch s'applique encore, et seul ce qu'il change est décrit
  const changes = JSON.parse(readFileSync(join(out, 'tickets-changes', 'tickets.json'), 'utf8'));
  assert.deepEqual(changes.tickets.map((x) => [x.title, x.parent ?? null]), [
    ['Demandes · évolution : E2 modifié, en-tête, règles fonctionnelles, points ouverts', null],
    ['Demandes · E2 · évolution : E2 modifié', 'demandes'],
  ]);
  assert.match(readFileSync(join(out, 'tickets-changes', 'demandes.md'), 'utf8'), /- Retiré : Faut-il confirmer avant de résoudre/);
  // Orbe mobile : maquettes de téléphone et de tablette, variante Android, parcours qui commence sur le téléphone
  assert.match(output, /Staged .*orbe-mobile in .+mobile: Specs UI \(/);
  for (const path of ['mobile/index.html', 'mobile/ui/demandes/e1.html', 'mobile/ui/demandes/e2.html', 'mobile/ui/demandes/parcours.html']) {
    assert.ok(existsSync(join(out, path)), `${path} absent\n${output}`);
  }
  const e1 = readFileSync(join(out, 'mobile', 'ui', 'demandes', 'e1.html'), 'utf8');
  assert.match(e1, /data-frame="e1-tablet"/);
  assert.match(e1, /data-frame="e1-mobile"/);
  assert.doesNotMatch(e1, /data-frame="e1-desktop"/);
  assert.match(readFileSync(join(out, 'mobile', 'ui', 'demandes', 'e2.html'), 'utf8'), /data-frame="e2-android-mobile"/);
  assert.match(readFileSync(join(out, 'mobile', 'ui', 'demandes', 'parcours.html'), 'utf8'), /<div data-flow data-size="mobile"/);
});
