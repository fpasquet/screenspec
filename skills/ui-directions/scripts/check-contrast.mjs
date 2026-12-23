#!/usr/bin/env node
// Copie de shared/scripts/check-contrast.mjs : ne pas modifier ici, modifier la source puis lancer npm run sync.
/**
 * Vérifie les contrastes WCAG des tokens d'identité visuelle.
 *
 * Usage : node check-contrast.mjs <file.css|file.html> [...]
 *
 * Lit les tokens --color-<nom> (bloc @theme de tokens.css ou des specs) et --t-<nom>
 * (blocs [data-product-theme] de propositions.html), groupés par bloc CSS. Un bloc de thème qui suit le bloc @theme
 * (.dark, [data-theme="<nom>"]) redéfinit une partie des tokens : il se contrôle sur les tokens du bloc @theme, ses
 * valeurs en plus. Couleurs lues : hexadécimal, rgb(), hsl(), oklch() ; une couleur transparente n'est pas mesurée.
 * Code de sortie 1 si une paire obligatoire échoue.
 *
 * Couleur d'état au sens de daisyUI (produit sous daisyUI : `--color-success` fond, `--color-success-content`
 * texte) : quand `<état>-content` existe, c'est lui qui est contrôlé comme texte, sur `<état>` et sur les fonds.
 */
import { readFileSync } from 'node:fs';
import { contrastRows } from './contrast.mjs';

// Sélecteur d'un bloc de thème : .dark, [data-theme="dark"], éventuellement précédé de :root ou html, en liste
const THEME_SELECTOR = /^(?:(?::root|html)?(?:\.[a-z][\w-]*|\[data-theme=(["']?)[\w-]+\1\])\s*,?\s*)+$/i;
const uncomment = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

function extractGroups(source) {
  const groups = [];
  let base = null;
  const block = /([^{}]*)\{([^{}]*)\}/g;
  let m;
  while ((m = block.exec(source))) {
    const selector = uncomment(m[1]).trim().split('\n').pop().trim() || '(block)';
    const own = {};
    for (const [, name, value] of uncomment(m[2]).matchAll(/--(?:color|t)-([a-z0-9-]+)\s*:\s*([^;]+);/g)) own[name] = value.trim();
    const theme = base && THEME_SELECTOR.test(selector) && Object.keys(own).length > 0;
    const tokens = theme ? { ...base, ...own } : own;
    if (/^@theme\b/.test(selector)) base = own;
    if (tokens.ink && (tokens.surface || tokens.canvas)) groups.push({ selector: theme ? `${selector} (on @theme)` : selector, tokens });
  }
  return groups;
}

let failures = 0;
const files = process.argv.slice(2);
if (!files.length) {
  console.error('Usage: node check-contrast.mjs <file.css|file.html> [...]');
  process.exit(2);
}
for (const file of files) {
  const groups = extractGroups(readFileSync(file, 'utf8'));
  if (!groups.length) console.log(`\n${file}: no token group found (--color-ink / --t-ink).`);
  for (const { selector, tokens } of groups) {
    console.log(`\n${file} · ${selector}`);
    for (const { text, background, min, required, ratio, pass } of contrastRows(tokens)) {
      if (ratio === null) continue;
      if (!pass && required) failures++;
      const status = pass ? 'ok    ' : required ? 'FAIL  ' : 'advice';
      console.log(`  ${status}  ${ratio.toFixed(2).padStart(5)} (min ${min})  ${text} on ${background}  ${tokens[text]} / ${tokens[background]}`);
    }
  }
}
console.log(failures ? `\n${failures} required pair(s) below the WCAG AA threshold.` : '\nAll required contrasts pass WCAG AA.');
process.exit(failures ? 1 : 0);
