#!/usr/bin/env node
/**
 * Dépouille un test avec des utilisateurs : réussite par tâche, écrans où l'on bloque, score SUS.
 *
 * Usage : node results.mjs <dossier de la séance> [--out <dossier>]
 *
 *   <dossier>          dossier de la séance (<projet>/audit/tests/<séance>/), qui contient observations.csv et,
 *                      si le questionnaire a été passé, sus.csv (modèles dans templates/)
 *   --out <dossier>    où écrire resultats.md et resultats.json (défaut : le dossier de la séance)
 *
 * observations.csv : une ligne par participant et par tâche, colonnes participant, tache, resultat (réussite,
 * partielle, échec), temps (secondes ou m:ss), facilite (1 à 7, question posée après la tâche), ecran (où le
 * participant a bloqué ou hésité : e2, demandes/e2), observation, citation. Une ligne de plus pour une tâche déjà
 * notée ajoute une observation sans recompter la tâche.
 * sus.csv : participant, q1 à q10, réponses de 1 (pas du tout d'accord) à 5 (tout à fait d'accord).
 *
 * Séparateur virgule ou point-virgule, en-têtes avec ou sans accents. Les participants sont des pseudonymes (P1,
 * P2…) : un autre nom est signalé. Cinq participants donnent des tendances, pas des statistiques : les taux
 * s'écrivent « 3/5 ». Erreur de données : sortie 2, avec le fichier et la ligne. Node 18+, aucune dépendance.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';

const args = process.argv.slice(2);
const USAGE = 'Usage: node results.mjs <session folder> [--out <dir>]   (the folder must contain observations.csv)';
const fail = (message) => {
  console.error(message);
  process.exit(2);
};
const dir = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null;
if (!dir || !existsSync(join(dir, 'observations.csv'))) fail(USAGE);
const outIndex = args.indexOf('--out');
const outDir = outIndex > -1 ? resolve(args[outIndex + 1] ?? fail(USAGE)) : dir;
for (const a of args.slice(1)) if (a.startsWith('--') && a !== '--out') fail(`Unknown option ${a}.\n${USAGE}`);

// ---------- Lecture des CSV ----------
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function readCsv(file) {
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/, 1)[0];
  const sep = (firstLine.match(/;/g) ?? []).length > (firstLine.match(/,/g) ?? []).length ? ';' : ',';
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let line = 1;
  let rowLine = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') quoted = false;
      else {
        if (c === '\n') line++;
        field += c;
      }
    } else if (c === '"' && field === '') quoted = true;
    else if (c === sep) row.push(field), (field = '');
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((f) => f.trim())) rows.push({ cells: row, line: rowLine });
      (row = []), (field = ''), line++, (rowLine = line);
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim())) rows.push({ cells: row, line: rowLine });
  if (!rows.length) return [];
  const header = rows[0].cells.map(plain);
  return rows.slice(1).map(({ cells, line: at }) => ({ line: at, ...Object.fromEntries(header.map((h, k) => [h, (cells[k] ?? '').trim()])) }));
}

const where = (file, line) => `${relative(process.cwd(), file)}:${line}`;
const RESULTS = { reussite: 'success', reussi: 'success', partielle: 'partial', partiel: 'partial', echec: 'failure' };
const seconds = (value, at) => {
  if (!value) return null;
  const m = value.match(/^(?:(\d+):)?(\d+)$/);
  if (!m) fail(`${at}: temps "${value}" not understood (seconds, or m:ss).`);
  return Number(m[1] ?? 0) * 60 + Number(m[2]);
};

const obsFile = join(dir, 'observations.csv');
const observations = readCsv(obsFile);
if (!observations.length) fail(`${relative(process.cwd(), obsFile)} has no row.`);
for (const col of ['participant', 'tache', 'resultat']) if (!(col in observations[0])) fail(`${relative(process.cwd(), obsFile)}: column "${col}" missing (template: templates/observations.csv).`);
const warnings = [];
const pseudonym = (p, at) => {
  if (!/^P\d+$/i.test(p)) warnings.push(`${at}: participant "${p}" is not a pseudonym (P1, P2…): keep names out of the notes.`);
  return p.toUpperCase();
};

// Une tâche se compte une fois par participant : sa première ligne qui porte un résultat
const attempts = new Map(); // tâche → participant → { result, time, ease }
const notes = [];
for (const row of observations) {
  const at = where(obsFile, row.line);
  if (!row.participant || !row.tache) fail(`${at}: participant and tache are required.`);
  const participant = pseudonym(row.participant, at);
  const task = row.tache.toUpperCase();
  if (!attempts.has(task)) attempts.set(task, new Map());
  const byTask = attempts.get(task);
  if (row.resultat) {
    const result = RESULTS[plain(row.resultat)];
    if (!result) fail(`${at}: resultat "${row.resultat}" not understood (réussite, partielle or échec).`);
    const ease = row.facilite ? Number(row.facilite) : null;
    if (ease !== null && !(Number.isInteger(ease) && ease >= 1 && ease <= 7)) fail(`${at}: facilite "${row.facilite}" must be 1 to 7.`);
    if (byTask.has(participant)) warnings.push(`${at}: ${participant} already has a result for ${task}: this row only adds an observation.`);
    else byTask.set(participant, { result, time: seconds(row.temps, at), ease });
  }
  // Une note sur une ligne : un retour à la ligne dans une cellule ne casse pas la liste du rapport
  const oneLine = (v) => (v ?? '').replace(/\s+/g, ' ').trim();
  if (row.ecran || row.observation || row.citation) notes.push({ participant, task, screen: row.ecran ? row.ecran.toLowerCase() : null, observation: oneLine(row.observation), quote: oneLine(row.citation) });
}

const susFile = join(dir, 'sus.csv');
const sus = new Map();
if (existsSync(susFile)) {
  for (const row of readCsv(susFile)) {
    const at = where(susFile, row.line);
    const answers = Array.from({ length: 10 }, (_, k) => Number(row[`q${k + 1}`]));
    if (answers.some((a) => !(Number.isInteger(a) && a >= 1 && a <= 5))) fail(`${at}: q1 to q10 must each be 1 to 5.`);
    // Questions impaires (positives) : réponse - 1 ; paires (négatives) : 5 - réponse ; total × 2,5
    const score = answers.reduce((sum, a, k) => sum + (k % 2 === 0 ? a - 1 : 5 - a), 0) * 2.5;
    sus.set(pseudonym(row.participant ?? '', at), score);
  }
}

// ---------- Calculs ----------
const median = (values) => {
  const v = values.filter((x) => x !== null).sort((a, b) => a - b);
  if (!v.length) return null;
  return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
};
const byId = (a, b) => a.localeCompare(b, 'fr', { numeric: true });
const participants = [...new Set([...[...attempts.values()].flatMap((m) => [...m.keys()]), ...notes.map((n) => n.participant), ...sus.keys()])].sort(byId);
const tasks = [...attempts.entries()].sort(([a], [b]) => byId(a, b)).map(([id, byParticipant]) => {
  const list = [...byParticipant.values()];
  const count = (r) => list.filter((x) => x.result === r).length;
  return {
    id,
    tested: list.length,
    success: count('success'),
    partial: count('partial'),
    failure: count('failure'),
    medianTime: median(list.filter((x) => x.result === 'success').map((x) => x.time)),
    medianEase: median(list.map((x) => x.ease)),
  };
});
const screens = [...new Set(notes.filter((n) => n.screen).map((n) => n.screen))].map((screen) => {
  const here = notes.filter((n) => n.screen === screen);
  return { screen, participants: [...new Set(here.map((n) => n.participant))].sort(byId), tasks: [...new Set(here.map((n) => n.task))].sort(byId), notes: here };
}).sort((a, b) => b.participants.length - a.participants.length || byId(a.screen, b.screen));
const susScores = [...sus.values()];
const susMean = susScores.length ? susScores.reduce((a, b) => a + b, 0) / susScores.length : null;

// ---------- Écriture ----------
const n = participants.length;
const num = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace('.', ','));
const duration = (s) => (s === null ? '–' : s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')}`);
const ofAll = (k, total) => `${k}/${total}`;
const quote = (note) => `${note.participant} · ${note.task}${note.screen ? ` · ${note.screen.toUpperCase()}` : ''} : ${note.observation || '(sans observation)'}${note.quote ? ` « ${note.quote} »` : ''}`;
const susReading = (m) => (m >= 80 ? 'très bon' : m >= 68 ? 'au-dessus de la moyenne usuelle (68)' : m >= 51 ? 'sous la moyenne usuelle (68)' : 'mauvais');

const md = [
  `# Résultats · ${basename(dir)}`,
  '',
  `${n} participant${n > 1 ? 's' : ''} (${participants.join(', ')}) · ${tasks.length} tâche${tasks.length > 1 ? 's' : ''}${susMean === null ? '' : ` · SUS ${num(susMean)}`}`,
  '',
  `Avec si peu de participants, ces chiffres donnent des tendances, pas des statistiques : lire « 3/5 », jamais un pourcentage. Ce qui compte, ce sont les difficultés observées et leur répétition.`,
  '',
  '## Par tâche',
  '',
  '| Tâche | Réussite | Partielle | Échec | Temps médian des réussites | Facilité médiane (1 à 7) |',
  '|---|---|---|---|---|---|',
  ...tasks.map((t) => `| ${t.id} | ${ofAll(t.success, t.tested)} | ${ofAll(t.partial, t.tested)} | ${ofAll(t.failure, t.tested)} | ${duration(t.medianTime)} | ${t.medianEase === null ? '–' : num(t.medianEase)} |`),
  '',
  '## Par écran',
  '',
  ...(screens.length
    ? [
        'Les écrans où des participants ont bloqué ou hésité, du plus cité au moins cité.',
        '',
        '| Écran | Participants | Tâches |',
        '|---|---|---|',
        ...screens.map((s) => `| ${s.screen.toUpperCase()} | ${ofAll(s.participants.length, n)} (${s.participants.join(', ')}) | ${s.tasks.join(', ')} |`),
        '',
        ...screens.flatMap((s) => [`### ${s.screen.toUpperCase()}`, '', ...s.notes.map((note) => `- ${quote(note)}`), '']),
      ]
    : ['Aucun écran noté dans la colonne « ecran ».', '']),
  ...(notes.some((note) => !note.screen) ? ['## Autres observations', '', ...notes.filter((note) => !note.screen).map((note) => `- ${quote(note)}`), ''] : []),
  ...(susMean === null
    ? []
    : [
        '## Questionnaire SUS',
        '',
        '| Participant | Score |',
        '|---|---|',
        ...[...sus.entries()].sort(([a], [b]) => byId(a, b)).map(([p, s]) => `| ${p} | ${num(s)} |`),
        '',
        `Moyenne ${num(susMean)}, médiane ${num(median(susScores))} sur 100 : ${susReading(susMean)}. Le score se compare d'une version à l'autre du même produit, mieux qu'à un seuil.`,
        '',
      ]),
].join('\n');

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'resultats.md'), md);
writeFileSync(join(outDir, 'resultats.json'), `${JSON.stringify({ participants, tasks, screens: screens.map(({ notes: list, ...s }) => ({ ...s, notes: list.length })), sus: susMean === null ? null : { scores: Object.fromEntries(sus), mean: susMean, median: median(susScores) } }, null, 2)}\n`);
for (const w of warnings) console.log(`WARNING: ${w}`);
console.log(`${n} participant(s), ${tasks.length} task(s)${susMean === null ? '' : `, SUS ${num(susMean)}`}: ${relative(process.cwd(), join(outDir, 'resultats.md'))}`);
for (const t of tasks) console.log(`  ${t.id}: ${t.success}/${t.tested} success, ${t.partial} partial, ${t.failure} failure`);
if (screens.length) console.log(`  Most cited screen: ${screens[0].screen.toUpperCase()} (${screens[0].participants.length}/${n})`);
