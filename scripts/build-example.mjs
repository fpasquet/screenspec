#!/usr/bin/env node
/**
 * Construit le projet d'exemple (examples/orbe) avec les skills du dépôt, comme la CI d'un projet : specs (avec la
 * vue des statuts), prototype, puis le site statique assemblé par stage.mjs, la page du rapport d'audit (commité,
 * sans Chrome) et le lot de tickets de la fonctionnalité (tickets/, captures si Chrome est là). Sert à la galerie
 * de la documentation et aux tests de bout en bout. DOCS_SITE_URL (et DOCS_BASE_PATH) : adresse de la documentation,
 * qui rend absolus les liens des tickets vers les écrans de la galerie.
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
const out = resolve(process.argv[2] ?? join(ROOT, 'docs', 'public', 'galerie'));
const run = (skill, script, ...args) =>
  execFileSync(process.execPath, [join(ROOT, 'skills', skill, 'scripts', script), ...args], { stdio: 'inherit' });

run('ui-specs', 'build.mjs', join(EXAMPLE, 'ui'), '--status');
if (existsSync(join(EXAMPLE, 'prototype', 'src', 'prototype.json'))) run('ui-prototype', 'build.mjs', join(EXAMPLE, 'prototype'));
run('ui-specs', 'stage.mjs', EXAMPLE, out);
if (existsSync(join(EXAMPLE, 'audit', 'rapport.md'))) run('ui-audit', 'render.mjs', join(EXAMPLE, 'audit'), '--out', join(out, 'audit'));
// Après stage.mjs, qui vide le dossier : la page « Tickets » de la documentation montre ce lot
const docsUrl = process.env.DOCS_SITE_URL?.replace(/\/+$/, '');
const url = docsUrl ? ['--url', `${docsUrl}${process.env.DOCS_BASE_PATH ?? ''}/galerie/ui`] : [];
run('ui-specs', 'tickets.mjs', join(EXAMPLE, 'ui'), '--out', join(out, 'tickets'), ...url);
