// Copie de shared/scripts/ticket-lot.mjs : ne pas modifier ici, modifier la source puis lancer npm run sync.
/**
 * Lot de tickets (tickets.json, schéma tickets.schema.json) : lecture, résumé et inscription du ticket créé.
 *
 * Un skill qui tire des tickets de ses documents écrit le lot (tickets.mjs de ui-specs) ; le skill tickets l'envoie
 * dans l'outil de suivi, puis inscrit la référence donnée par l'outil à l'endroit que le lot indique pour ce ticket
 * (record : un fichier JSON du projet, tableau tickets), et la note aussi dans le lot (sent), pour reprendre un envoi
 * interrompu sans rien créer deux fois.
 *
 * Un ticket n'est prêt à prendre qu'une fois tranchés les points ouverts bloquants qui le visent : ceux des écrans qu'il
 * couvre, et ceux qui ne citent aucun écran pour un ticket de fonctionnalité. Un point est bloquant par défaut ; il ne
 * l'est pas quand sa réponse recommandée, qui peut se développer telle quelle, finit par « (non bloquant) ».
 *
 * Les vagues ordonnent les tickets à prendre (les parents, qui regroupent, à part) : la première n'attend aucun ticket
 * du lot, chacune des suivantes attend celles d'avant (depends). Les tickets d'une même vague se prennent en parallèle,
 * par plusieurs personnes ou agents.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';

export const LOT_FORMAT = 1;

/** Réponse recommandée d'un point ouvert qui n'empêche pas de développer : elle finit par « (non bloquant) ». */
export const NON_BLOCKING = /\(\s*non bloquant\s*\)\s*$/i;

/**
 * Points ouverts (lignes Question, Recommandé, À trancher par, Écrans) qui visent ces écrans ou états (e2 vise aussi
 * e2a, e2b) ; screens null : ceux dont la colonne Écrans ne cite aucun écran.
 */
export const openRowsFor = (rows, screens) =>
  (rows ?? []).filter((r) => (screens ? screens.some((id) => new RegExp(`#${id}(?![0-9])`, 'i').test(r.at(-1) ?? '')) : !/#e\d+/i.test(r.at(-1) ?? '')));

/**
 * Points ouverts bloquants d'un ticket : ceux de ses écrans pour un ticket d'écran, ceux sans écran pour un parent, les
 * deux pour un ticket seul (toute une fonctionnalité, ou une partie à l'évolution).
 */
export function blockingRows(rows, { scope, role, screens }) {
  const own = scope === 'screen' ? openRowsFor(rows, screens) : role === 'parent' ? openRowsFor(rows, null) : [...openRowsFor(rows, screens), ...openRowsFor(rows, null)];
  return own.filter((r) => !NON_BLOCKING.test(r[1] ?? ''));
}

/**
 * Encadré en tête du corps d'un ticket visé par des points ouverts bloquants (CommonMark) ; inline : Markdown en ligne
 * d'une cellule (liens rendus absolus ou réduits à leur texte). Vide sans point bloquant.
 */
export function blockingLines(rows, inline = (text) => text) {
  if (!rows.length) return [];
  const n = rows.length;
  return [
    `> **${n > 1 ? `${n} points ouverts bloquants` : 'Point ouvert bloquant'}** : à trancher dans les specs avant de prendre ce ticket.`,
    '>',
    ...rows.map((r) => `> - ${inline(r[0])}${r[2] && r[2] !== '—' ? ` (à trancher par ${inline(r[2])})` : ''}`),
    '',
  ];
}

/**
 * Vagues du lot : identifiants des tickets à prendre, par vague, dans l'ordre du lot. Un parent (ticket que d'autres
 * désignent par parent) n'y figure pas ; une dépendance hors du lot (déjà créée, ou d'un autre lot) n'attend rien.
 * cycle : tickets qu'aucune vague ne peut prendre, parce que leurs dépendances se bouclent.
 */
export function lotWaves(tickets) {
  const parents = new Set(tickets.map((t) => t.parent).filter(Boolean));
  const left = new Map(tickets.filter((t) => !parents.has(t.id)).map((t) => [t.id, t.depends ?? []]));
  const inLot = new Set(left.keys());
  const done = new Set();
  const waves = [];
  while (left.size) {
    const wave = [...left].filter(([, deps]) => deps.every((d) => done.has(d) || !inLot.has(d))).map(([id]) => id);
    if (!wave.length) break;
    for (const id of wave) {
      left.delete(id);
      done.add(id);
    }
    waves.push(wave);
  }
  return { waves, cycle: [...left.keys()] };
}

/** Index du lot ; une erreur dit pourquoi il ne se lit pas. */
export function readLot(dir) {
  const file = join(dir, 'tickets.json');
  if (!existsSync(file)) throw new Error(`No ticket lot in ${dir} (no tickets.json).`);
  const index = JSON.parse(readFileSync(file, 'utf8'));
  if (index.format !== LOT_FORMAT) throw new Error(`Unknown lot format ${index.format} in ${file} (this script reads format ${LOT_FORMAT}).`);
  return index;
}

/** Résumé du lot en quelques lignes, à lire avant les corps des tickets. */
export function lotSummary(dir) {
  const index = readLot(dir);
  const base = index.base ? ` since ${index.base.ref} (${index.base.commit})` : '';
  const version = index.commit ? `commit ${index.commit}${index.dirty ? ', uncommitted changes' : ''}` : 'outside git';
  const sent = index.tickets.filter((t) => t.sent).length;
  const lines = [
    `${index.project} · ${index.kind === 'changes' ? `changes${base}` : index.source === 'requirements-doc' ? 'new requirements' : 'new specs'} · ${version} · ${index.tickets.length} ticket(s)${sent ? `, ${sent} sent` : ''}${index.images ? '' : ', no images'}`,
  ];
  for (const t of index.tickets) {
    const parts = [t.id, t.kind, t.title, t.file];
    if (t.parent) parts.push(`parent: ${t.parent}`);
    if (t.depends?.length) parts.push(`after: ${t.depends.join(', ')}`);
    if (t.attachments.length) parts.push(`${t.attachments.length} image(s)`);
    if (t.blocking?.length) parts.push(`not ready: ${t.blocking.length} blocking open point(s)`);
    if (t.existing.length) parts.push(`existing: ${t.existing.map((e) => e.ref).join(', ')}`);
    parts.push(t.sent ? `sent: ${t.sent.ref}` : 'to send');
    lines.push(`  ${parts.join(' · ')}`);
  }
  // Vagues : tickets à prendre en parallèle, une vague après l'autre
  const { waves, cycle } = lotWaves(index.tickets);
  const notReady = new Set(index.tickets.filter((t) => t.blocking?.length).map((t) => t.id));
  for (const [i, wave] of waves.entries()) lines.push(`  wave ${i + 1}: ${wave.map((id) => (notReady.has(id) ? `${id} (not ready)` : id)).join(', ')}`);
  if (cycle.length) lines.push(`  WARNING: dependency cycle, no wave can take ${cycle.join(', ')}: fix their depends.`);
  for (const note of index.notes) lines.push(`  note: ${note}`);
  return lines.join('\n');
}

/**
 * Inscrit le ticket créé pour <id> : dans le fichier JSON du projet que désigne record (tableau tickets, la même
 * référence remplacée), puis dans le lot (sent). Rend le chemin du fichier du projet.
 */
export function recordTicket(dir, id, { ref, url } = {}) {
  if (!ref) throw new Error('A ticket reference is needed (the id or key the tool gave).');
  const index = readLot(dir);
  const entry = index.tickets.find((t) => t.id === id);
  if (!entry) throw new Error(`No ticket "${id}" in the lot (lot: ${index.tickets.map((t) => t.id).join(', ') || 'empty'}).`);
  if (!index.root || !entry.record) throw new Error('The lot does not say where to record its tickets (written by an older version): build it again.');
  const root = resolve(dir, index.root);
  const file = resolve(root, entry.record.file);
  // Uniquement un fichier JSON du projet, qui existe déjà
  const inside = relative(root, file);
  if (!file.endsWith('.json') || !inside || inside.startsWith('..') || isAbsolute(inside)) {
    throw new Error(`The lot records "${id}" outside its project (${entry.record.file}).`);
  }
  if (!existsSync(file)) throw new Error(`No ${entry.record.file} in the project ${root}: is the lot from this project?`);
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const item = { ref, ...(url ? { url } : {}), ...(entry.record.item ?? {}), ...(index.commit ? { commit: index.commit } : {}) };
  data.tickets = [...(data.tickets ?? []).filter((t) => t.ref !== ref), item];
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  entry.sent = { ref, ...(url ? { url } : {}) };
  writeFileSync(join(dir, 'tickets.json'), `${JSON.stringify(index, null, 2)}\n`);
  return file;
}
