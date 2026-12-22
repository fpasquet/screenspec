# ui-audit

Skill pour agents IA (Claude Code, Cursor, Codex…) qui **audite l'UX et l'accessibilité d'une interface existante** : site en ligne, application en local, prototype ou specs construites. Il livre un rapport priorisé qu'une équipe peut reprendre tel quel.

## Ce que fait ce skill

1. **Cadre** l'audit : interface et accès, utilisateurs et usage dominant, objectif, une page par gabarit.
2. **Contrôle automatiquement** chaque page dans Chrome, aux formats de la cible : desktop (1440 × 900) et mobile (390 × 844, tactile) pour un site, mobile ou tablette pour une application mobile, desktop pour une application desktop : langue, titre, titres, images sans texte alternatif, champs sans étiquette, boutons sans nom, contraste du texte (WCAG AA, couleurs oklch comprises), parcours à la touche Tab (focus visible, masqué, piège), éléments cliquables hors d'atteinte du clavier, cibles tactiles, défilement horizontal, texte coupé, petits textes. Il capture chaque page, écran par écran.
3. **Relit les captures** avec une grille : usage, composition, accessibilité (WCAG 2.2 AA), mobile, états, contenu. Chaque mesure automatique sert de preuve, pas de verdict.
4. **Écrit le rapport** : synthèse, cinq priorités au plus, constats `AUD-NN` avec gravité (bloquant, majeur, mineur), effort, preuve et recommandation, points forts et ce qui n'a pas pu être vérifié.
5. **Publie** le rapport en page HTML (artifact, site ou un seul fichier), et **refait l'audit** après corrections : les contrôles indiquent ce qui est corrigé et ce qui est nouveau.

Les constats qui demandent de repenser un écran passent ensuite par [`ui-specs`](../ui-specs/README.md), ceux qui touchent à l'identité par [`ui-directions`](../ui-directions/README.md).

```text
<projet>/audit/
├── AUDIT.md        mémoire de l'audit
├── rapport.md      synthèse, priorités, constats, points forts, non vérifié
├── checks.md       résumé des contrôles automatiques
├── audit.json      détail des contrôles
└── captures/       <page>-desktop.png, <page>-mobile.png…
```

## Structure

```text
ui-audit/
├── SKILL.md                     workflow
├── references/
│   ├── grille-audit.md          gravité, constats, grille d'audit, tests à la main
│   ├── qualite-ui.md            principes de qualité UI et grille de revue (partagé)
│   └── emplacement.md           où vit le projet : application ou dépôt de specs (partagé)
├── templates/
│   ├── rapport.md               rapport d'audit
│   └── audit.md                 mémoire de l'audit
└── scripts/
    ├── audit.mjs                contrôles et captures dans Chrome, aux formats de la cible
    ├── render.mjs               page HTML du rapport
    └── extract-identity.mjs     identité d'un site ou d'un code (partagé)
```

Les fichiers marqués « partagé » sont des copies de `shared/`, à la racine du dépôt : c'est là qu'ils se modifient, avant `npm run sync`.

## Prérequis

- **Node.js 18+** pour les scripts (aucune dépendance).
- **Chrome ou Chromium** pour les contrôles et les captures (`CHROME_PATH` si le chemin n'est pas standard, `CHROME_ARGS=--no-sandbox` dans un conteneur). Sans navigateur, l'audit se fait sur des captures fournies, sans mesures.
- Une page derrière une connexion : cookie de session dans la variable `AUDIT_COOKIE`, jamais dans un fichier.

## Exemples de demandes

- « Fais un audit UX de notre espace client <https://exemple.fr/compte>, surtout sur mobile. »
- « Avant la mise en ligne, vérifie l'accessibilité de l'appli qui tourne sur localhost:3000. »
- « Les contrastes de notre site sont-ils conformes ? »
- « On a corrigé les points du dernier audit : refais-le et dis-moi ce qui reste. »
- « Audite le prototype avant les tests utilisateurs de jeudi. »

## Contrôles en CI

```bash
node skills/ui-audit/scripts/audit.mjs <site construit> --no-screenshots --strict
```

Le code de sortie vaut 1 s'il reste un défaut bloquant ; `checks.md` indique lesquels.

## Installation

```bash
npx skills add fpasquet/screenspec --skill ui-audit
```

Le README du dépôt décrit les autres modes (global, versions épinglées, CI, chat claude.ai).
