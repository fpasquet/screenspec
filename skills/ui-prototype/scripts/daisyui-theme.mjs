// Copie de shared/scripts/daisyui-theme.mjs : ne pas modifier ici, modifier la source puis lancer npm run sync.
/**
 * Correspondance entre le thème daisyUI et les tokens, seule source pour les skills qui en ont besoin :
 *
 *   DAISYUI_THEME   thème daisyUI relié aux tokens : maquettes (ui-specs), prototype (ui-prototype) et application
 *                   (theme.css posé par design-system) rendent ainsi les mêmes composants
 *   DAISYUI_TOKENS  lecture inverse, pour reprendre l'identité d'un site sous daisyUI (extract-identity.mjs de
 *                   ui-directions et ui-audit) : variable du thème → token qui reçoit sa valeur
 *
 * Module sans effet, importé par les scripts des skills ; tests/daisyui-theme.test.mjs vérifie que les deux tables
 * s'accordent.
 */

/**
 * Thème daisyUI relié aux tokens : [variable, valeur, usage]. `primary`, `success`, `warning` et `info` sont déjà des
 * tokens et ne sont pas redéclarés (une variable qui pointe vers elle-même n'a plus de valeur). Les couleurs de contenu
 * des états reprennent la surface : leur contraste est celui du texte d'état sur la surface, en clair comme en sombre.
 */
export const DAISYUI_THEME = [
  ['--color-base-100', 'var(--color-surface)', 'cartes, champs, menus'],
  ['--color-base-200', 'var(--color-surface-alt)', 'fond des boutons neutres, zones secondaires'],
  ['--color-base-300', 'var(--color-line)', 'bordures'],
  ['--color-base-content', 'var(--color-ink)'],
  ['--color-primary-content', 'var(--color-on-primary)'],
  ['--color-secondary', 'var(--color-surface-alt)', 'comme le secondary de shadcn'],
  ['--color-secondary-content', 'var(--color-ink)'],
  ['--color-accent', 'var(--color-surface-alt)', "comme l'accent de shadcn : survol, sélection discrète"],
  ['--color-accent-content', 'var(--color-ink)'],
  ['--color-neutral', 'var(--color-ink)', 'infobulles, élément actif des menus'],
  ['--color-neutral-content', 'var(--color-surface)'],
  ['--color-info-content', 'var(--color-surface)'],
  ['--color-success-content', 'var(--color-surface)'],
  ['--color-warning-content', 'var(--color-surface)'],
  ['--color-error', 'var(--color-danger)'],
  ['--color-error-content', 'var(--color-on-danger)'],
  ['--radius-selector', 'var(--radius-control)', 'cases, interrupteurs, badges'],
  ['--radius-field', 'var(--radius-control)', 'boutons, champs, onglets'],
  ['--radius-box', 'var(--radius-card)', 'cartes, fenêtres, alertes'],
  ['--size-selector', '0.25rem'],
  ['--size-field', 'calc(var(--spacing-control) / 10)', 'btn et input : 10 × size-field = h-control'],
  ['--border', '1px'],
  ['--depth', '0', "1 : ombre et relief sur les contrôles, hors des tokens d'ombre"],
  ['--noise', '0'],
];

/**
 * Lecture inverse : [variable du thème daisyUI d'un site, token qui reçoit sa valeur]. Les couleurs d'état de daisyUI
 * sont des fonds (btn-success, avec success-content), le token est une couleur de texte sur surface : à vérifier
 * (check-contrast.mjs), le fond clair allant dans <état>-soft. secondary, accent et neutral n'ont pas de token à eux :
 * DAISYUI_THEME leur donne une surface par défaut, mais la couleur d'un site reste à trancher.
 */
export const DAISYUI_TOKENS = [
  ['--color-base-100', 'surface'], ['--color-base-200', 'surface-alt'], ['--color-base-300', 'line'], ['--color-base-content', 'ink'],
  ['--color-primary', 'primary'], ['--color-primary-content', 'on-primary'],
  ['--color-success', 'success (text on surface: check AA)'], ['--color-warning', 'warning (text on surface: check AA)'],
  ['--color-info', 'info (text on surface: check AA)'], ['--color-error', 'danger (text on surface: check AA)'], ['--color-error-content', 'on-danger'],
  ['--color-secondary', '(no token: secondary of the product, to decide)'], ['--color-accent', '(no token: accent, to decide)'], ['--color-neutral', '(no token: neutral, to decide)'],
  ['--radius-field', 'radius-control'], ['--radius-box', 'radius-card'], ['--radius-selector', '(badges, checkboxes)'],
  ['--size-field', 'spacing-control (× 10)'], ['--border', '(border width)'],
];

/** Variable du token que désigne une entrée de DAISYUI_TOKENS (`surface` → `--color-surface`), ou null s'il n'y en a pas. */
export function daisyuiTokenVariable(label) {
  const token = label.match(/^[a-z][\w-]*/)?.[0];
  if (!token) return null;
  return /^(radius|spacing)-/.test(token) ? `--${token}` : `--color-${token}`;
}
