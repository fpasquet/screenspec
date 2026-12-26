#!/usr/bin/env node
/**
 * Registre des apprentissages (LRN) : un fichier par piège découvert, bug résolu ou erreur d'un agent, dans
 * docs/learnings/ (references/registres.md). Se lance depuis la racine du dépôt.
 *
 * Usage : node learnings.mjs [<dossier>] [--strict] [--json]
 *         node learnings.mjs [<dossier>] --new "Titre" [--domain "Paiement"]
 *         node learnings.mjs [<dossier>] --repeat LRN-007
 *
 * <dossier> : docs/learnings par défaut.
 * Sans option : écrit l'index du README.md du dossier (entre ses marques, ou crée le fichier), signale les
 * incohérences du registre (nom de fichier, numéro en double, date, sections, gabarit, règle introuvable ou qui ne
 * cite pas l'apprentissage) et les apprentissages cités dans le dépôt (code, Markdown, fichiers de règles) :
 *   - un identifiant LRN qui n'existe pas (faute de frappe, apprentissage jamais écrit ou retiré) ;
 *   - un apprentissage revenu une deuxième fois (« Répétée le ») qui n'est pas encore devenu une règle.
 * Code de sortie 1 si le registre est incohérent ; avec --strict (CI), aussi pour une citation inconnue.
 *
 * --new "Titre" : crée LRN-NNN-<sujet>.md (numéro suivant) depuis templates/learning.md, daté du jour.
 * --repeat LRN-007 : la même erreur est revenue ; inscrit « Répétée le » à la date du jour. La règle qui s'impose
 * s'écrit ensuite dans le fichier de règles du dossier concerné, qui cite LRN-007, et le champ « Règle » le nomme.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEARNINGS_DIR, citations, formatDate, nextId, posix, readLearnings, registerProblems, repeatedWithoutRule, repoFiles, repoRoot, subject, writeLearningsIndex } from './registers.mjs';

const args = process.argv.slice(2);
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
const dir = resolve(args[0] && !args[0].startsWith('--') ? args[0] : LEARNINGS_DIR);
const shown = (path) => posix(relative(process.cwd(), path)) || '.';
const date = formatDate(new Date());

// ---------- --new : nouvel apprentissage ----------
if (args.includes('--new')) {
  const title = valueOf('--new')?.trim();
  if (!title || title.startsWith('--')) {
    console.error('Usage: node learnings.mjs [<dossier>] --new "Titre de l\'apprentissage" [--domain "Domaine"]');
    process.exit(2);
  }
  const id = nextId(readLearnings(dir));
  const file = join(dir, `${id}-${subject(title)}.md`);
  const template = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'templates', 'learning.md'), 'utf8');
  const domain = valueOf('--domain')?.trim();
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, template.replace('{{ID}}', id).replace('{{TITLE}}', title).replace('{{DATE}}', date).replace('{{DOMAIN}}', domain && !domain.startsWith('--') ? domain : '{{DOMAIN}}'));
  writeLearningsIndex(dir, readLearnings(dir));
  console.log(`Created ${shown(file)}: ${id}, dated ${date}. Fill in its sections; it goes in the pull request that found it.`);
  process.exit(0);
}

// ---------- --repeat : la même erreur est revenue ----------
if (args.includes('--repeat')) {
  const id = valueOf('--repeat')?.trim();
  const learning = readLearnings(dir).find((l) => l.id === id);
  if (!learning) {
    console.error(`Usage: node learnings.mjs [<dossier>] --repeat LRN-NNN   (${id ?? 'no id'} is not in ${shown(dir)})`);
    process.exit(2);
  }
  const file = join(dir, learning.file);
  const text = readFileSync(file, 'utf8');
  const line = `- **Répétée le** : ${date}`;
  const existing = /^[-*] +\*\*Répétée le\*\* *:.*$/m;
  const after = /^[-*] +\*\*Domaine\*\* *:.*$/m.test(text) ? /^([-*] +\*\*Domaine\*\* *:.*)$/m : /^([-*] +\*\*Date\*\* *:.*)$/m;
  writeFileSync(file, existing.test(text) ? text.replace(existing, line) : text.replace(after, `$1\n${line}`));
  writeLearningsIndex(dir, readLearnings(dir));
  console.log(`${id} repeated on ${date}.${learning.rule ? ` It is already a rule (${learning.rule}): check why it was not followed.` : ' It becomes a rule now: one line in the rules file of the folder concerned, citing ' + id + ', in a reviewed pull request; then name that file in its "Règle" field.'}`);
  process.exit(0);
}

// ---------- Registre ----------
if (!existsSync(dir)) {
  console.error(`No learnings register in ${shown(dir)}. Create the first one with --new "Titre".`);
  process.exit(2);
}
const root = repoRoot(dir) ?? process.cwd();
const learnings = readLearnings(dir);
const written = writeLearningsIndex(dir, learnings);
const { problems, notes, byId } = registerProblems(learnings, { root, where: posix(relative(root, dir)) });
const cited = citations(root, repoFiles(root), dir);
const unknown = [...cited].filter(([id]) => !byId.has(id)).map(([id, where]) => ({ id, where }));
const pending = repeatedWithoutRule(learnings);

if (args.includes('--json')) {
  console.log(JSON.stringify({ learnings: learnings.map(({ sections, ...l }) => l), problems, notes, citations: Object.fromEntries(cited), unknown, repeatedWithoutRule: pending.map((l) => l.id) }, null, 2));
} else {
  console.log(`Learnings in ${shown(dir)}: ${learnings.length}${written ? ', index written' : ''}. Cited in the repository: ${cited.size}${cited.size ? ` (${[...cited.keys()].sort().join(', ')})` : ''}.`);
  if (problems.length) {
    console.log(`\nRegister problems (${problems.length}):`);
    problems.forEach((p) => console.log(`  - ${p}`));
  }
  if (unknown.length) {
    console.log(`\nCited but not in the register (${unknown.length}):`);
    for (const u of unknown) console.log(`  - ${u.id} (${u.where.slice(0, 3).join(', ')}${u.where.length > 3 ? ', …' : ''})`);
  }
  if (pending.length) {
    console.log(`\nRepeated, not yet a rule (${pending.length}):`);
    for (const l of pending) console.log(`  - ${l.id} · ${l.title} (repeated on ${l.repeated}): write the rule, citing ${l.id}, then fill in its "Règle" field`);
  }
  for (const note of notes) console.log(`NOTE: ${note}`);
  if (!problems.length && !unknown.length && !pending.length) console.log('No problem found.');
}
process.exit(problems.length || (args.includes('--strict') && unknown.length) ? 1 : 0);
