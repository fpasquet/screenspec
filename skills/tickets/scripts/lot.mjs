#!/usr/bin/env node
/**
 * Lot de tickets tiré des documents d'un projet (tickets.mjs de ui-specs ou de requirements-doc) : résumé avant l'envoi,
 * puis inscription de chaque ticket créé. Le script n'appelle aucun outil de suivi : l'envoi se fait avec l'accès disponible (connecteur,
 * CLI ou API, references/outils.md).
 *
 * Usage : node lot.mjs <lot>
 *         node lot.mjs <lot> --record <id> --ticket <référence> [--ticket-url <url>]
 *
 *   <lot>       dossier du lot (celui de tickets.json), dossier ui/ d'un projet de specs (lot dans site/_tickets/), ou
 *               dossier requirements/ d'un cahier des charges (lot dans publish/_tickets/)
 *   (défaut)    résumé : projet, genre du lot, version des sources, puis une ligne par ticket (identifiant, genre,
 *               titre, fichier du corps, parent, dépendances, images, points ouverts bloquants, tickets déjà créés,
 *               envoyé ou à envoyer) et les notes
 *   --record    inscrit le ticket créé pour <id> là où le lot l'indique (feature.json → tickets, ou site.json pour le
 *               ticket d'identité), et le note envoyé dans le lot : un envoi interrompu reprend sans doublon
 */
import { existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { lotSummary, recordTicket } from './ticket-lot.mjs';

const USAGE = `Usage: node lot.mjs <lot>
       node lot.mjs <lot> --record <id> --ticket <reference> [--ticket-url <url>]
<lot>: the folder of tickets.json, the ui/ folder of a specs project (lot in site/_tickets/),
or the requirements/ folder of a requirements document (lot in publish/_tickets/).`;
const args = process.argv.slice(2);
const fail = (message, code = 1) => {
  console.error(message);
  process.exit(code);
};
const valueOf = (flag) => {
  const i = args.indexOf(flag);
  if (i < 0) return undefined;
  const value = args[i + 1];
  if (!value || value.startsWith('--')) fail(`${flag} needs a value.\n${USAGE}`, 2);
  return value;
};

const target = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null;
if (!target) fail(USAGE, 2);
const dir = [target, join(target, 'site', '_tickets'), join(target, 'publish', '_tickets')].find((d) => existsSync(join(d, 'tickets.json')));
if (!dir) fail(`No ticket lot in ${relative(process.cwd(), target) || '.'}: build one first (tickets.mjs of ui-specs or requirements-doc).`);

const id = valueOf('--record');
try {
  if (id === undefined) {
    console.log(lotSummary(dir));
  } else {
    const ref = valueOf('--ticket') ?? fail(`--record needs --ticket <reference> (the id or key the tool gave).\n${USAGE}`, 2);
    const file = recordTicket(dir, id, { ref, url: valueOf('--ticket-url') });
    console.log(`Recorded ${ref} for "${id}" in ${relative(process.cwd(), file)} → tickets: commit it with the project.`);
  }
} catch (e) {
  fail(e.message);
}
