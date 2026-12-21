# Journal des versions

## 0.1.5 · 21/12/2026

- `extract-identity.mjs` lit la correspondance daisyUI ↔ tokens dans `scripts/daisyui-theme.mjs`, copie de `shared/` commune à tous les skills qui en ont besoin. Sortie inchangée.

## 0.1.4 · 21/12/2026

- `references/emplacement.md` (copie de `shared/`) : `design-system` est un skill de screenspec, qui lit le même format ; seul `requirements-doc` vient de `fpasquet/skills`. Commentaire de `extract-identity.mjs` dans le même sens.

## 0.1.3 · 21/12/2026

- **`emplacement.md`**, recopié de `shared/` : les droits de lecture ne parlent plus du chiffrage, que `requirements-doc` ne fait plus.

## 0.1.2 · 21/12/2026

- **Retours de relecture**, recopié de `shared/` : le bouton « Retours » des specs est retiré (`ui-specs` 2.0.0). Les retours passent par les commentaires de l'artifact ou de la PR, ou par écrit dans la conversation : `emplacement.md` le dit.

## 0.1.1 · 19/12/2026

- **Relecture du français**, sens inchangé : `SKILL.md`, `README.md`, `grille-audit.md`, gabarits `audit.md` et `rapport.md`, et les copies de `shared/` (`emplacement.md`, `qualite-ui.md`).
- **`templates/rapport.md`** : le constat d'exemple sur l'usage renvoie au §3 de la grille, et non au §2 (gravité).

## 0.1.0 · 19/12/2026

- **Première version.** Audit UX et accessibilité d'une interface existante (URL, application en local, dossier d'un site construit), rapport priorisé dans `<projet>/audit/`, mémoire `AUDIT.md`.
- **`audit.mjs`** : contrôles dans Chrome par le protocole DevTools, sans dépendance, en desktop 1440 × 900 et en mobile 390 × 844 (tactile) ; document, noms accessibles, contraste du texte (toutes notations de couleur), parcours au clavier, éléments cliquables hors d'atteinte du clavier, cibles tactiles (WCAG 2.5.8, exception d'espacement comprise), défilement horizontal, texte coupé, petits textes. Captures écran par écran, comparaison avec le passage précédent, `--strict` pour la CI, cookie de session par `AUDIT_COOKIE`.
- **`render.mjs`** : page HTML du rapport, contrôles en annexe, gravités en badges ; `--inline` pour un seul fichier.
- **`grille-audit.md`** : gravité et priorités, écriture des constats, grille (usage, composition, WCAG 2.2 AA, mobile, états, contenu) et tests à la main.
- Vérifié sur l'exemple Orbe : l'audit a relevé un bouton sans nom, une page sans h1, des badges à 4,1:1 et des liens trop serrés, corrigés dans `ui-specs`, `ui-directions` et `ui-prototype` 1.0.1.
