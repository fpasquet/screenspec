/**
 * Configuration du dossier du cahier des charges, partagée par les scripts du skill.
 *
 * requirements.json : { "title", "output", "specs", "prototype", "code", "artifacts": { "specs", "prototype", "requirements" } }
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const CONFIG_FILE = 'requirements.json';

export function configPath(root) {
  if (existsSync(join(root, CONFIG_FILE))) return join(root, CONFIG_FILE);
  return null;
}

export function loadConfig(root) {
  const path = configPath(root);
  const config = path ? JSON.parse(readFileSync(path, 'utf8')) : {};
  config.artifacts ??= {};
  config.artifacts.requirements ??= '';
  return config;
}

// Specs : chemin de la configuration, sinon ../ui
export function specsDirOf(root, config) {
  return resolve(root, config.specs || '../ui');
}
