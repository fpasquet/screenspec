# Tokens et chargement de Tailwind

<!-- Copie de shared/references/tokens.md : ne pas modifier ici, modifier la source puis lancer npm run sync. -->

Les maquettes sont écrites en Tailwind CSS v4, chargé dans le navigateur. Le but est double : itérer vite dans un seul fichier HTML, et livrer aux développeurs des classes qu'ils reprendront telles quelles. Une maquette dont les classes ne correspondent à rien dans le futur code perd la moitié de son intérêt.

Ce document sert aux propositions (skill `ui-directions`) comme aux specs (skill `ui-specs`) : le même vocabulaire de tokens passe des unes aux autres, puis dans le code.

## 1. Chargement

Dans le `<head>`, avec ces versions exactes (déjà présentes dans les templates) :

```html
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.1.13"></script>
<script src="https://cdn.jsdelivr.net/npm/lucide@0.469.0/dist/umd/lucide.min.js"></script>
<style type="text/tailwindcss">
  @theme { /* contenu de tokens.css, injecté par build.mjs */ }
</style>
```

- Les polices viennent de Google Fonts (`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?...">`), ou de la pile système si le produit n'en charge pas.
- Pas d'autre CDN, pas de CSS écrit à la main pour les maquettes. Seul l'habillage du document (`.anno`, `.next-step`, couleurs `doc-*`) a du CSS dédié, parce qu'il ne fait pas partie du produit.
- Ces contraintes respectent aussi les règles des artifacts claude.ai (scripts versionnés sur un CDN autorisé, mode sombre de l'habillage, navigation collante sous `env(safe-area-inset-top)`, pas de défilement horizontal de la page).

## 2. Vocabulaire des tokens

Toujours les mêmes noms, quelle que soit l'identité. Les maquettes n'utilisent **que** ces couleurs pour le produit : pas de `bg-blue-600` ni de `text-gray-500`. Si une couleur manque, ajouter un token plutôt que de coder une valeur en dur.

| Token | Classe | Rôle |
|---|---|---|
| `--color-canvas` | `bg-canvas` | Fond de l'application |
| `--color-surface` | `bg-surface` | Cartes, panneaux, barres |
| `--color-surface-alt` | `bg-surface-alt` | En-têtes de tableau, zones secondaires, survol |
| `--color-line` | `border-line` | Bordures et séparateurs |
| `--color-line-strong` | `border-line-strong` | Bordures de champs et boutons secondaires |
| `--color-ink` | `text-ink` | Texte principal |
| `--color-muted` | `text-muted` | Texte secondaire, libellés, placeholders |
| `--color-nav`, `nav-ink`, `nav-muted`, `nav-active` | `bg-nav`, `text-nav-ink`, `text-nav-muted`, `bg-nav-active` | Navigation principale : égale à `surface`, ou sombre / colorée selon l'identité |
| `--color-primary` (+ `-hover`, `-soft`) | `bg-primary`, `text-primary`, `bg-primary-soft` | Actions principales, liens, éléments actifs |
| `--color-on-primary` | `text-on-primary` | Texte posé sur `primary` |
| `--color-success` / `warning` / `danger` / `info` (+ `-soft`) | `bg-success-soft text-success`… | États ; `-soft` en fond, couleur pleine en texte |
| `--color-on-danger` | `text-on-danger` | Texte posé sur `danger` (bouton de suppression) |
| `--font-sans` / `display` / `mono` | `font-sans`, `font-display`, `font-mono` | Texte, titres, chiffres et références |
| `--radius-control` / `card` | `rounded-control`, `rounded-card` | Boutons et champs / cartes, modales |
| `--spacing-control` | `h-control` | Hauteur des boutons et champs |
| `--spacing-row` | `h-row` | Hauteur des lignes de tableau et de liste |
| `--shadow-card` / `overlay` | `shadow-card`, `shadow-overlay` | Relief des cartes / des éléments flottants |
| `--color-overlay` | `bg-overlay` | Voile sous les fenêtres modales (couleur semi-transparente) |

Les échelles Tailwind par défaut (espacements `p-4`, tailles `text-sm`, `size-4`…) restent utilisables : elles ne portent pas l'identité.

Seule exception aux tokens : l'habillage du document, qui ne fait pas partie du produit (couleurs `doc-*`, pastilles `anno`, contour de téléphone `ring-zinc-900`).

On peut ajouter des tokens propres au produit (`--color-accent`, `--color-highlight`…). Les noter dans `tokens.css` avec leur rôle.

## 3. Thèmes : mode sombre et autres

Un produit qui a un mode sombre, ou d'autres thèmes, les déclare dans `tokens.css`, après le bloc `@theme` : un bloc par thème, précédé d'un commentaire « Nom : rôle ».

```css
/* Sombre : pour les astreintes de nuit et les postes en mode sombre */
.dark {
  --color-canvas: #0f1318;
  --color-ink: #e7eaee;          /* texte principal */
  /* … */
}
```

- Le sélecteur dit comment le thème s'active : `.dark` (la classe `dark` sur `<html>` ou un ancêtre, la convention de Tailwind) ou `[data-theme="<nom>"]`. Un bloc ne déclare que des variables (et `color-scheme`).
- Un thème **redéfinit** des tokens du bloc `@theme`, sous les mêmes noms ; il n'en crée pas. Une valeur absente reprend celle du bloc `@theme`.
- Les classes ne changent pas d'un thème à l'autre : une maquette n'écrit jamais `dark:` pour une couleur, le token change seul.
- Une maquette montre un thème avec sa classe ou son attribut sur la racine du cadre : `<div data-frame="e1-mobile" class="dark …">`.
- Chaque paire texte / fond passe les contrastes dans chaque thème : `check-contrast.mjs` contrôle chaque bloc sur les tokens du bloc `@theme`.

`build.mjs` (skill `ui-specs`) joint ces blocs au thème de chaque page. La page d'identité et la référence design donnent les valeurs de chaque thème, un fichier DTCG par thème et les contrastes mesurés.
