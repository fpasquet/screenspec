// Copie de shared/scripts/ticket-lot.mjs : ne pas modifier ici, modifier la source puis lancer npm run sync.
/**
 * Lot de tickets (tickets.json, schéma tickets.schema.json) : lecture, résumé et inscription du ticket créé.
 *
 * Un skill qui tire des tickets de ses documents écrit le lot (tickets.mjs de ui-specs) ; le skill tickets l'envoie
 * dans l'outil de suivi, puis inscrit la référence donnée par l'outil à l'endroit que le lot indique pour ce ticket
 * (record : un fichier JSON du projet, tableau tickets), et la note aussi dans le lot (sent), pour reprendre un envoi
 * interrompu sans rien créer deux fois.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';

export const LOT_FORMAT = 1;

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
    if (t.existing.length) parts.push(`existing: ${t.existing.map((e) => e.ref).join(', ')}`);
    parts.push(t.sent ? `sent: ${t.sent.ref}` : 'to send');
    lines.push(`  ${parts.join(' · ')}`);
  }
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
