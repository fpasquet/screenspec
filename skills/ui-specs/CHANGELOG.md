# Journal des versions

## 1.0.0 · 18/12/2026

- **Première version stable**, installée depuis `fpasquet/screenspec` (`npx skills add fpasquet/screenspec --skill ui-directions ui-specs`). Le format des projets est décrit par les schémas JSON du dépôt (format 1) et vérifié par ses tests sur l'exemple Orbe ; [documentation](https://fpasquet.github.io/screenspec/).
- **`stage.mjs`** publie `ui/propositions.html` seul tant que les specs ne sont pas construites : un site statique montre les propositions dès l'étape du skill `ui-directions`, puis le site des specs prend le relais à son premier build.
- **`publication.md`** (copie de `shared/`) le dit.

## 0.1.0 · 18/12/2026

- **Reprise de `specs-ui` 3.15.0** (dépôt `fpasquet/skills`), sous le nom `ui-specs`. Le format des projets ne change pas : `<projet>/ui/`, `sources/site.json`, `lot.json`, `tokens.css`, `site/.published.json`, attributs `data-rf`, statuts, clé des retours dans le navigateur. Un projet de `specs-ui` se reprend tel quel ; à son premier build, toutes les pages changent d'une ligne (le commentaire d'en-tête nomme `ui-specs`), et la publication suivante les renvoie toutes une fois. Vérifié sur un projet de test : les deux builds ne diffèrent que par ce commentaire.
- **Identité et propositions sorties du skill** : les trois propositions (disposition + thème) et la reprise de l'identité d'un site existant passent au skill `ui-directions`, qui crée `tokens.css`, `propositions.html` et `CONTEXTE.md`. Ce skill commence à l'inventaire des écrans quand l'identité existe.
- **Fichiers partagés** : `capture.mjs`, `check-contrast.mjs`, `daisyui.mjs`, `bundle.mjs`, `pack.mjs`, `prepare-publish.mjs`, les références `qualite-ui.md`, `tokens.md`, `claude-ai.md`, `emplacement.md`, `publication.md` et les gabarits `tokens.css`, `contexte.md` sont des copies de `shared/`, communes aux skills de screenspec.
- **Références redécoupées** : `depot-specs.md` et `hebergement.md` deviennent `emplacement.md` (où vivent les specs), `publication.md` (artifact ou site statique, CI, exemple Cloudflare Pages) et `developpements.md` (statuts, écarts, PR de specs et PR de code, passage aux développements). Le vocabulaire des tokens quitte `tailwind.md` pour `tokens.md`. La répartition du travail entre modèles va dans `delegation.md`. La recette Google Cloud et IAP et le changement d'emplacement d'un projet passent dans la documentation du dépôt.
- **`split.mjs`** ne fait plus que créer un lot (`--new <lot> --root <projet>/ui`) : le découpage d'un document 1.x en sources est retiré, comme `upgrade.mjs`, `recover.mjs` et `migrate-layout.mjs`, qui restent dans `specs-ui` (`fpasquet/skills`).
- **Retirés** : l'option Design System pour Claude Design (et ses gabarits), les réflexions, dossiers et calculateurs dans les consignes. `stage.mjs` assemble toujours les dossiers, les calculateurs et le cahier des charges s'ils existent.
- **`daisyui.mjs`** : cache dans `~/.cache/screenspec/daisyui/`, avec repli sur l'ancien cache de `specs-ui`.
