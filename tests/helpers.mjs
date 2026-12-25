/**
 * Outils communs des tests (node --test, aucune dépendance) : lancer un script de skill, copier l'exemple dans un
 * dossier temporaire, valider un JSON par un schéma.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const EXAMPLE = join(ROOT, 'examples', 'orbe');

export const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
export const schema = (name) => readJson(join(ROOT, 'schemas', `${name}.schema.json`));

/** Lance un script (chemin relatif à la racine du dépôt) ; renvoie le code de sortie et la sortie complète. */
export function run(script, args = [], options = {}) {
  const result = spawnSync(process.execPath, [join(ROOT, script), ...args], { encoding: 'utf8', ...options });
  return { code: result.status, output: `${result.stdout ?? ''}${result.stderr ?? ''}` };
}

/** Lance git dans un dossier, avec une identité de test. */
export function git(cwd, ...args) {
  const result = spawnSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], { cwd, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`git ${args.join(' ')} : ${result.stderr}`);
  return result.stdout;
}

/** Dossier temporaire supprimé à la fin du test. */
export function tempDir(t, prefix = 'specfirst-test-') {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** Copie de l'exemple (sources seules) dans un dossier temporaire ; renvoie le dossier du projet. */
export function copyExample(t, name = 'orbe') {
  const project = join(tempDir(t), name);
  const skip = new Set(['site', '.check', '.build-tmp', 'node_modules']);
  cpSync(join(ROOT, 'examples', name), project, { recursive: true, filter: (src) => !skip.has(basename(src)) });
  return project;
}

/**
 * Validation JSON Schema réduite aux mots-clés employés par schemas/ : type, enum, required, properties,
 * additionalProperties, propertyNames, items, minItems, uniqueItems, minLength, pattern, oneOf, $ref (#/$defs/…, ou
 * <autre>.schema.json#/$defs/… pour une définition d'un autre schéma de schemas/).
 * Renvoie la liste des erreurs, vide si le document est valide.
 */
export function validate(root, value, path = '$', node = root) {
  const errors = [];
  const typeOf = (v) => (Array.isArray(v) ? 'array' : v === null ? 'null' : Number.isInteger(v) ? 'integer' : typeof v);
  const check = (s, v, path) => {
    if (s.$ref) {
      const [file, pointer] = s.$ref.split('#');
      const other = file ? schema(file.replace(/\.schema\.json$/, '')) : root;
      const target = pointer.replace(/^\//, '').split('/').reduce((node, key) => node[key], other);
      if (file) return errors.push(...validate(other, v, path, target));
      return check(target, v, path);
    }
    if (s.oneOf) {
      const matches = s.oneOf.filter((option) => collect(option, v, path).length === 0).length;
      if (matches !== 1) errors.push(`${path} : ${matches} variantes de oneOf correspondent (une attendue)`);
      return;
    }
    if (s.enum && !s.enum.includes(v)) errors.push(`${path} : ${JSON.stringify(v)} hors de ${JSON.stringify(s.enum)}`);
    if (s.type) {
      const type = typeOf(v);
      const ok = type === s.type || (s.type === 'number' && type === 'integer');
      if (!ok) return errors.push(`${path} : ${type} au lieu de ${s.type}`);
    }
    if (typeof v === 'string') {
      if (s.minLength !== undefined && v.length < s.minLength) errors.push(`${path} : chaîne trop courte`);
      if (s.pattern && !new RegExp(s.pattern, 'u').test(v)) errors.push(`${path} : ${JSON.stringify(v)} ne suit pas ${s.pattern}`);
    }
    if (Array.isArray(v)) {
      if (s.minItems !== undefined && v.length < s.minItems) errors.push(`${path} : moins de ${s.minItems} élément(s)`);
      if (s.uniqueItems && new Set(v.map((item) => JSON.stringify(item))).size !== v.length) errors.push(`${path} : éléments en double`);
      if (s.items) v.forEach((item, i) => check(s.items, item, `${path}[${i}]`));
    }
    if (typeOf(v) === 'object') {
      for (const key of s.required ?? []) if (!(key in v)) errors.push(`${path} : « ${key} » manquant`);
      for (const [key, item] of Object.entries(v)) {
        if (s.propertyNames?.pattern && !new RegExp(s.propertyNames.pattern, 'u').test(key)) errors.push(`${path} : clé « ${key} » ne suit pas ${s.propertyNames.pattern}`);
        if (s.properties?.[key]) check(s.properties[key], item, `${path}.${key}`);
        else if (s.additionalProperties === false) errors.push(`${path} : clé « ${key} » non prévue`);
        else if (typeof s.additionalProperties === 'object') check(s.additionalProperties, item, `${path}.${key}`);
      }
    }
  };
  const collect = (s, v, path) => {
    const before = errors.length;
    check(s, v, path);
    return errors.splice(before);
  };
  check(node, value, path);
  return errors;
}
