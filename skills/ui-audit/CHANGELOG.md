# Journal des versions

## 0.7.1 · 26/12/2026

- Un écart ou un statut de la recette de conformité se commite dans la PR qui livre l'écran.

## 0.7.0 · 25/12/2026

- Tests avec des utilisateurs : le skill prépare la séance et en dépouille les notes. Il fournit la référence `tests-utilisateurs.md` (supports, participants sous pseudonyme et consentement, tâches, animation, notes, SUS, synthèse, retour aux specs) et des modèles (protocole avec questionnaire SUS, grille `observations.csv`, `sus.csv`, synthèse `UT-NN`). `results.mjs` en tire la réussite par tâche (« 3/5 »), les temps et la facilité médians, les écrans où l'on bloque et le score SUS.

## 0.6.0 · 25/12/2026

- Parcours à blanc : `walk.mjs` fait essayer une tâche à un agent qui n'a pas lu les specs, un clic à la fois, sur le parcours cliquable des specs ou une application de recette (jamais la production). Il montre l'écran atteint (capture, éléments numérotés), dit si une action n'a rien changé et garde à part le journal des pas. Les constats vont dans le rapport, famille « Parcours », à vérifier avec des utilisateurs.

## 0.5.0 · 25/12/2026

- Recette de conformité, `conform.mjs` : chaque écran livré face à sa maquette des specs, au même format (cible de `sources/site.json`) ; planche côte à côte (maquette, application, différences en couleur), part de l'écran qui diffère, libellés de la maquette absents de l'application et inversement, nombres ignorés. Correspondances état → adresse en arguments ou dans `conformite.json`. Le client Chrome, commun à `audit.mjs` et `conform.mjs`, passe dans `chrome.mjs`.

## 0.4.0 · 25/12/2026

- Un site de specs (ui-specs) s'audite par ses maquettes : `audit.mjs <projet>/ui/site` prend chaque état de chaque `parcours.html`, seul et à son format (`?step=`), une page par état (`demandes-e2`, `demandes-e2-android`), et non plus les pages de documentation. Les contrôles du document et du clavier portent sur le premier format de l'état. Le prototype (ui-prototype, retiré) n'est plus cité ; l'exemple Orbe audite ses maquettes.

## 0.3.0 · 24/12/2026

- Un passage d'avant `--sizes` (`audit.json` sans `sizes`) n'est plus comparé au suivant : `checks.md` ne donne les corrections et les nouveautés que depuis un passage qui note ses formats.

## 0.2.3 · 23/12/2026

- README raccourci : ce que fait le skill, exemples, installation. L'usage des scripts est sur la page Scripts de la documentation, la liste des fichiers dans le dépôt.

## 0.2.2 · 23/12/2026

- Le dépôt `fpasquet/screenspec` devient `fpasquet/specfirst` : `npx skills add fpasquet/specfirst --skill ui-audit`. L'ancienne adresse redirige vers la nouvelle.

## 0.2.1 · 23/12/2026

- `requirements-doc` rejoint le dépôt : `emplacement.md` ne le présente plus comme le skill d'un autre dépôt.

## 0.2.0 · 22/12/2026

- **Cible du produit** : `audit.mjs --platform web|mobile|desktop` audite les formats de la cible (desktop et mobile pour un site, mobile seul pour une application mobile, desktop seul pour une application desktop), et `--sizes desktop,tablet,mobile` les choisit un par un, tablette (820 × 1180, tactile) comprise.
- Les contrôles du document, des noms accessibles et du clavier portent sur le premier format audité : une application mobile les a aussi. `audit.json` note la cible et les formats ; la comparaison avec le passage précédent ne porte que sur les formats audités les deux fois.
- `render.mjs` : captures tablette à leur taille dans la page du rapport.
- Grille §6 « Mobile et cible du produit » : conventions d'iOS et d'Android, zones sûres, taille du texte du système, hors ligne ; fenêtre, raccourcis et barre de titre d'une application desktop. Une application native s'audite sur des captures, ou sur sa version web.
- Gabarit `audit.md` : la cible et les formats audités.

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
