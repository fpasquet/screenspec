/**
 * Lecture du projet de specs (skill ui-specs), partagée par les scripts du skill : fonctionnalités et leurs écrans,
 * statuts d'implémentation, identifiants des règles, parties du brief.
 *
 * Specs découpées par fonctionnalités (format 2, ui-specs 3.0.0) : site.json → features, sources/<feature>/feature.json.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const STATUS_LABELS = { todo: 'À développer', doing: 'En cours', done: 'Livré', change: 'À faire évoluer', gap: 'Écart' };

/**
 * Parties du brief des specs (sources/brief.mdx) : le fichier qu'en écrit extract.mjs dans sources/generated/, et la
 * sous-partie de la présentation (10-presentation.md) qui l'inclut.
 */
export const BRIEF_PARTS = [
  { part: 'Contexte', file: 'brief-contexte.md', section: 'Contexte et enjeux' },
  { part: 'Objectifs', file: 'brief-objectifs.md', section: 'Objectifs' },
  { part: 'Périmètre', file: 'brief-perimetre.md', section: 'Périmètre' },
  { part: 'Contraintes', file: 'brief-contraintes.md', section: 'Contraintes' },
];

/** Fichier qui décrit une fonctionnalité : feature.json. */
export const featureFile = (dir) => [join(dir, 'feature.json')].find(existsSync) ?? null;

/** site.json et fonctionnalités (dans l'ordre du site) d'un projet de specs. */
export function readSpecs(specsDir) {
  const siteFile = join(specsDir, 'sources', 'site.json');
  const site = existsSync(siteFile) ? JSON.parse(readFileSync(siteFile, 'utf8')) : {};
  const groups = (site.features ?? [])
    .map((name) => ({ name, file: featureFile(join(specsDir, 'sources', name)) }))
    .filter(({ file }) => file)
    .map(({ name, file }) => {
      const feature = JSON.parse(readFileSync(file, 'utf8'));
      return { name, label: feature.label ?? name, screens: feature.screens ?? {}, status: feature.status ?? {} };
    });
  return { site, tracking: site.implementation === true, groups };
}

/** En-tête du fichier des critères d'acceptation d'une fonctionnalité (sources/features/<feature>-criteres.md). */
export const criteriaHead = (feature, note = '') =>
  `<!-- Critères d'acceptation de la fonctionnalité ${feature.label} : rédigés depuis generated/feature-${feature.name}.md (voir references/redacteur.md du skill).${note} -->\n\n#### Critères d'acceptation\n\n`;
/** Fichier des critères d'une fonctionnalité, à rédiger. */
export const criteriaTemplate = (feature) =>
  `${criteriaHead(feature)}{{Par état d'écran : 2 à 5 critères **CA-${feature.name.toUpperCase().slice(0, 4)}-xx**, « Étant donné … quand … alors … ».}}\n`;

/** Identifiants des règles d'une fonctionnalité, ceux qu'affichent les specs (mdx.mjs). */
export { ruleIds } from './mdx.mjs';
