# Journal des versions

## 2.1.5 · 26/12/2026

- Copie commune à jour : `publication.md` (décisions **ADR** dans les changements du cahier des charges).

## 2.1.4 · 26/12/2026

- Références communes : une évolution porte ses specs puis son code dans la même PR, et la preview se déploie pour toute PR qui touche les specs.

## 2.1.3 · 25/12/2026

- Copie commune à jour : `publication.md` (lot de tickets d'évolution joint à chaque PR de specs).

## 2.1.2 · 25/12/2026

- Copie commune à jour : `publication.md` (identifiants du cahier des charges sans CA).

## 2.1.1 · 25/12/2026

- Références communes et commentaires des scripts partagés : ui-prototype, retiré, n'y est plus cité ; `pack.mjs` ne reconnaît plus un site construit à côté de `src/`.

## 2.1.0 · 24/12/2026

- **Brief du projet** au cadrage (étape 0, point 5) : le besoin se résume dans `<projet>/ui/sources/brief.mdx`, depuis `templates/brief.mdx` (modèle partagé avec ui-specs) ; les propositions servent ses utilisateurs et ses contraintes, et ce qu'il suppose devient une question de « À valider ». ui-specs le reprend et l'affiche sur l'accueil des specs.

## 2.0.0 · 24/12/2026

- `capture.mjs` (partagé) : retrait de `--lot`, l'ancien nom de `--feature` (avant ui-specs 3.0.0).

## 1.2.4 · 24/12/2026

- Le mot « brief » désigne le seul `sources/brief.mdx` des specs : la demande de la personne s'appelle « demande » (cadrage, `propositions.md`).
- `CONTEXTE.md` renvoie au brief des specs (`sources/brief.mdx`) au lieu de le recopier (`templates/contexte.md`).
- `publication.md` (partagé) précise que `developpements.md` est une référence de ui-specs.

## 1.2.3 · 23/12/2026

- README raccourci : ce que fait le skill, exemples, installation. L'usage des scripts est sur la page Scripts de la documentation, la liste des fichiers dans le dépôt.

## 1.2.2 · 23/12/2026

- Le dépôt `fpasquet/screenspec` devient `fpasquet/specfirst` : `npx skills add fpasquet/specfirst --skill ui-directions`. L'ancienne adresse redirige vers la nouvelle.

## 1.2.1 · 23/12/2026

- `requirements-doc` rejoint le dépôt : `claude-ai.md`, `emplacement.md` et `publication.md` ne le présentent plus comme le skill d'un autre dépôt.

## 1.2.0 · 23/12/2026

- `check-contrast.mjs` (copie de `shared/`) contrôle aussi les blocs de thème de `tokens.css` (`.dark`, `[data-theme="<nom>"]`), chacun sur les tokens du bloc `@theme`, et lit les couleurs `rgb()`, `hsl()` et `oklch()` en plus de l'hexadécimal. Le calcul vit dans le nouveau module partagé `contrast.mjs`.
- `tokens.md` (copie de `shared/`) : nouvelle section « 3. Thèmes », la convention d'un mode sombre ou d'un autre thème dans `tokens.css`. Le gabarit `tokens.css` la rappelle.

## 1.1.0 · 22/12/2026

- **Cible du produit** demandée au cadrage (site ou application web responsive, application mobile, application desktop) et notée dans `CONTEXTE.md`. Elle fixe les formats des propositions : desktop et mobile pour un site, le téléphone pour une application mobile (barre d'état, conventions iOS ou Android), la fenêtre pour une application desktop (barre de titre).
- `propositions.md` : options de disposition propres au mobile et au desktop, cadres et templates à retirer selon la cible, test de la vignette sur les captures mobiles d'une application mobile.
- `ui-specs` reprend la cible dans `sources/site.json` (`split.mjs --platform`).

## 1.0.11 · 22/12/2026

- Gabarit `contexte.md` (copie de `shared/`) : la cible du produit (site responsive, application mobile ou desktop) et les coquilles de ses formats.

## 1.0.10 · 21/12/2026

- `references/publication.md` (copie de `shared/`) : la vue des changements de `ui-specs` montre une maquette modifiée avant et après, côte à côte, les zones changées encadrées.

## 1.0.9 · 21/12/2026

- `extract-identity.mjs` lit la correspondance daisyUI ↔ tokens dans `scripts/daisyui-theme.mjs`, copie de `shared/` commune à tous les skills qui en ont besoin. Sortie inchangée.

## 1.0.8 · 21/12/2026

- `references/emplacement.md` (copie de `shared/`) : `design-system` est un skill de screenspec, qui lit le même format ; seul `requirements-doc` vient de `fpasquet/skills`. Commentaire de `extract-identity.mjs` dans le même sens.

## 1.0.7 · 21/12/2026

- **Fonctionnalités** (`ui-specs` 3.0.0) : la direction retenue prépare la première fonctionnalité des specs, plus le premier lot.
- **Copies de `shared/`** : `contexte.md` (tableau des fonctionnalités), `emplacement.md` (droits de lecture, sans chiffrage), `capture.mjs` (`--feature`, `--lot` en alias) et `bundle.mjs` (commentaires).

## 1.0.6 · 21/12/2026

- **Retours de relecture**, recopié de `shared/` : le bouton « Retours » des specs est retiré (`ui-specs` 2.0.0). Les retours passent par les commentaires de l'artifact ou de la PR, ou par écrit dans la conversation : `publication.md`, `emplacement.md` et `claude-ai.md` le disent.

## 1.0.5 · 21/12/2026

- **`publication.md`** : ne renvoie plus à la recette Google Cloud de la documentation, retirée. L'exemple Cloudflare Pages reste le seul décrit.

## 1.0.4 · 19/12/2026

- **Exemple Cloudflare de `publication.md`** : le workflow fait maintenant ce que dit le texte. Une étape « Cloudflare » vérifie les secrets (sans eux, avertissement, site construit sans déploiement ni commentaire de PR, CI verte : cas d'une PR depuis un fork) et crée le projet Pages au premier passage, avant que « Destination » ne lise son sous-domaine. Auparavant, la requête de « Destination » échouait sans secrets, et rien ne créait le projet.

## 1.0.3 · 19/12/2026

- **Relecture du français**, sens inchangé : `SKILL.md`, `README.md`, `propositions.md`, `identite-existante.md`, et les copies de `shared/` (`claude-ai.md`, `emplacement.md`, `publication.md`, `qualite-ui.md`, `tokens.md`, `templates/contexte.md`, commentaire de `prepare-publish.mjs`).

## 1.0.2 · 19/12/2026

- **`emplacement.md`** (copie de `shared/`) : le dossier `audit/` du skill `ui-audit` figure dans la structure d'un projet et dans le `.gitignore` (`specs/audit/site/`).

## 1.0.1 · 18/12/2026

- **Contraste des badges** de `propositions.html` (template 3.0.1) : mêmes couleurs que l'habillage des specs (`--doc-new` `#05674b`, `--doc-changed` `#924400`), au-dessus de 4,5:1 sur leur fond teinté. Une page déjà créée garde ses couleurs : les remplacer dans son bloc `:root` si elle doit encore servir.

## 1.0.0 · 18/12/2026

- **Première version stable**, installée depuis `fpasquet/screenspec` (`npx skills add fpasquet/screenspec --skill ui-directions ui-specs`) ; [documentation](https://fpasquet.github.io/screenspec/).
- **Site statique** : tant que les specs ne sont pas construites, `stage.mjs` du skill `ui-specs` publie `propositions.html` seul, au lieu d'attendre le premier build des specs (étape « Publier », `publication.md`).

## 0.1.0 · 18/12/2026

- **Premier skill extrait de `specs-ui` 3.15.0** (dépôt `fpasquet/skills`) : étapes 1A (trois propositions qui diffèrent par la disposition et le thème, combinables en direct) et 1B (reprise de l'identité d'un site ou d'un code existant). Produit `tokens.css`, `propositions.html` et la décision, que le skill `ui-specs` reprend.
- **`identite-existante.md`** reprend les sections 1 à 3 de `site-existant.md` (obtenir, extraire, traduire en tokens). La reproduction d'une page en E0 et les options d'intégration restent dans les specs.
- **Étape « Figer la décision »** à part : thème dans `tokens.css` avec contrastes revérifiés, disposition décrite dans `CONTEXTE.md`, encadré « Décision » dans `propositions.html`, jamais supprimé.
- **Publication** de `propositions.html` comme document isolé (`prepare-publish.mjs <fichier> <copie>`) tant que le site des specs n'existe pas.
- **Fichiers partagés** avec `ui-specs` : `capture.mjs`, `check-contrast.mjs`, `extract-identity.mjs`, `bundle.mjs`, `pack.mjs`, `prepare-publish.mjs`, les références `qualite-ui.md`, `tokens.md`, `claude-ai.md`, `emplacement.md`, `publication.md` et les gabarits `tokens.css`, `contexte.md` (copies de `shared/`).
