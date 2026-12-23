/**
 * Diagrammes mermaid du cahier des charges (check.mjs) : type nommé en première ligne, et erreurs de syntaxe qui
 * empêchent le rendu, relevées sur mermaid 11 (page locale, artifact, export lu sur GitHub ou GitLab). Sans
 * dépendance : quelques règles sûres, pas un analyseur complet ; un coup d'œil au rendu reste utile.
 */
import { CODE_BLOCKS } from './assemble.mjs';

export const MERMAID_TYPES = [
  'flowchart', 'graph', 'sequenceDiagram', 'erDiagram', 'stateDiagram-v2', 'stateDiagram', 'classDiagram', 'gantt', 'pie',
  'journey', 'mindmap', 'timeline', 'quadrantChart', 'gitGraph', 'requirementDiagram', 'C4Context', 'C4Container',
  'C4Component', 'C4Dynamic', 'C4Deployment', 'sankey-beta', 'xychart-beta', 'block-beta', 'packet-beta', 'architecture-beta', 'kanban',
];

/** Diagrammes d'un document Markdown : { type, code, heading } (heading : titre de la section qui les contient). */
export function mermaidBlocks(markdown) {
  const blocks = [];
  let heading = '';
  for (const [index, part] of markdown.split(CODE_BLOCKS).entries()) {
    if (index % 2) {
      const [fence, ...rest] = part.split('\n');
      if (/^ {0,3}```mermaid\b/.test(fence)) {
        const code = rest.slice(0, -1).join('\n');
        blocks.push({ type: typeOf(code), code, heading });
      }
    } else {
      const titles = [...part.matchAll(/^#{2,4} (.+)$/gm)];
      if (titles.length) heading = titles.at(-1)[1].replace(/<[^>]+>/g, '').trim();
    }
  }
  return blocks;
}

// Lignes utiles : sans en-tête --- … ---, commentaires ni directives %% ; [numéro dans le bloc, texte]
function bodyLines(code) {
  const lines = code.split('\n').map((text, i) => [i + 1, text]);
  let start = 0;
  if (lines[0]?.[1].trim() === '---') {
    const end = lines.findIndex(([, text], i) => i > 0 && text.trim() === '---');
    start = end < 0 ? lines.length : end + 1;
  }
  return lines.slice(start).filter(([, text]) => text.trim() && !text.trim().startsWith('%%'));
}
const typeOf = (code) => bodyLines(code)[0]?.[1].trim().split(/\s+/)[0] ?? '';

// Libellés sans guillemets d'un flowchart : nœud [..] ou {..}, lien |..|
const FLOW_LABELS = [
  /(?<![[(])\[(?![[(/\\"])([^\]\n]*)\]/g,
  /(?<![{@])\{(?![{"])([^}\n]*)\}/g,
  /\|(?!")([^|\n]*)\|/g,
];
const STATE_ID = /^(\[\*\]|[\p{L}\p{N}_]+)$/u;
const ER_NAME = /^("[^"]+"|[A-Za-z_][\w-]*)$/;

/** Erreurs d'un diagramme : [{ line, message }], line comptée depuis la première ligne du bloc. */
export function lintMermaid(code) {
  const lines = bodyLines(code);
  const type = lines[0]?.[1].trim().split(/\s+/)[0] ?? '';
  if (!MERMAID_TYPES.includes(type)) return [{ line: lines[0]?.[0] ?? 1, message: `unknown diagram type "${type}" (flowchart, sequenceDiagram, erDiagram, stateDiagram-v2…)` }];
  const errors = [];
  const add = (line, message) => errors.push({ line, message });
  let entity = false;
  for (const [line, raw] of lines.slice(1)) {
    const text = raw.trim();
    if (type === 'flowchart' || type === 'graph') {
      for (const pattern of FLOW_LABELS) {
        for (const m of text.matchAll(pattern)) {
          if (/["()[\]]/.test(m[1])) add(line, `parentheses, brackets or quotes in an unquoted label "${m[1].trim()}": quote it, as in a["API (Node)"] or -->|"call (HTTPS)"|`);
        }
      }
    } else if (type.startsWith('stateDiagram')) {
      const transition = text.match(/^(.+?)\s*-->\s*([^:]+?)\s*(?::(.*))?$/);
      if (!transition) continue;
      for (const id of [transition[1], transition[2]]) {
        if (!STATE_ID.test(id)) add(line, `state id "${id}" with a space or a hyphen: write state "${id}" as ${id.replace(/[^\p{L}\p{N}]+(.)?/gu, (_, c) => (c ?? '').toUpperCase())}, then use the id`);
      }
      if (transition[3]?.includes(':')) add(line, `colon in the transition label "${transition[3].trim()}": only one colon per transition`);
    } else if (type === 'erDiagram') {
      if (entity) {
        if (text === '}') entity = false;
        else {
          const [kind, name] = text.split(/\s+/);
          for (const token of [kind, name].filter(Boolean)) if (!/^[A-Za-z_*][\w\-[\](),*]*$/.test(token)) add(line, `attribute "${token}" with an accent or a space: ASCII letters, digits and _ only`);
        }
        continue;
      }
      const block = text.match(/^("[^"]*"|\S+)\s*\{$/);
      if (block) {
        entity = true;
        if (!ER_NAME.test(block[1])) add(line, `entity "${block[1]}" with an accent or a space: write DEMANDE, PIECE_JOINTE, or quote it`);
        continue;
      }
      const relation = text.match(/^("[^"]*"|[^\s"]+)\s+\S*(?:--|\.\.)\S*\s+("[^"]*"|[^\s"]+)\s*:\s*(.*)$/);
      if (!relation) continue;
      for (const name of [relation[1], relation[2]]) if (!ER_NAME.test(name)) add(line, `entity "${name}" with an accent or a space: write DEMANDE, PIECE_JOINTE, or quote it`);
      const label = relation[3].trim();
      if (!/^("[^"]*"|[A-Za-z_][\w-]*)$/.test(label)) add(line, `relation label "${label}" with a space or an accent: quote it, as in : "a pour réponse"`);
    } else if (type === 'sequenceDiagram') {
      if (text.includes(';')) add(line, 'semicolon in a sequence diagram: it ends the statement, write a comma instead');
    }
  }
  return errors;
}
