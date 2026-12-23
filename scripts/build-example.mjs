#!/usr/bin/env node
/**
 * Construit les projets d'exemple avec les skills du dépôt, comme la CI d'un projet :
 *   - examples/orbe : specs (avec la vue des statuts), prototype, puis le site statique assemblé par stage.mjs, la page
 *     du rapport d'audit (commité, sans Chrome) et les lots de tickets des specs et du cahier des charges, neufs puis
 *     après une évolution (example-tickets.mjs) ;
 *   - examples/orbe-mobile : la même application en version mobile (site.json → platform), specs et prototype, assemblés
 *     dans <out>/mobile/.
 * Sert à la galerie de la documentation et aux tests de bout en bout.
 *
 * Usage : node scripts/build-example.mjs [<out>]   (défaut : docs/public/galerie)
 *
 * Aucune dépendance : Node 18+ suffit.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EXAMPLE = join(ROOT, 'examples', 'orbe');
const MOBILE = join(ROOT, 'examples', 'orbe-mobile');
const out = resolve(process.argv[2] ?? join(ROOT, 'docs', 'public', 'galerie'));
const run = (skill, script, ...args) =>
  execFileSync(process.execPath, [join(ROOT, 'skills', skill, 'scripts', script), ...args], { stdio: 'inherit' });

run('ui-specs', 'build.mjs', join(EXAMPLE, 'ui'), '--status');
if (existsSync(join(EXAMPLE, 'prototype', 'src', 'prototype.json'))) run('ui-prototype', 'build.mjs', join(EXAMPLE, 'prototype'));
run('ui-specs', 'stage.mjs', EXAMPLE, out);
if (existsSync(join(EXAMPLE, 'audit', 'rapport.md'))) run('ui-audit', 'render.mjs', join(EXAMPLE, 'audit'), '--out', join(out, 'audit'));
// Après stage.mjs, qui vide le dossier : la page « Tickets » de la documentation montre ces lots
execFileSync(process.execPath, [join(ROOT, 'scripts', 'example-tickets.mjs'), out], { stdio: 'inherit' });
// Application mobile : son propre assemblage, dans un sous-dossier de la galerie
run('ui-specs', 'build.mjs', join(MOBILE, 'ui'));
run('ui-prototype', 'build.mjs', join(MOBILE, 'prototype'));
run('ui-specs', 'stage.mjs', MOBILE, join(out, 'mobile'));
