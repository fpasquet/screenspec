# ui-specs

Skill pour agents IA (Claude Code, Cursor, Codex…) qui produit des **spécifications UI maquettées en HTML + Tailwind CSS** pour un site responsive, une application mobile (iOS, Android) ou une application desktop (macOS, Windows, Linux) : écrans annotés, parcours, règles fonctionnelles, points ouverts et journal des itérations, pour valider le fonctionnement et le rendu d'une application avant de la développer.

## Ce que fait ce skill

1. **Cadre** le projet : où vivent les specs (dans l'application ou dans un dépôt de specs), comment elles se lisent (artifact claude.ai, site statique), d'où vient l'identité, quelle est la cible (site responsive, application mobile ou desktop).
2. **Part d'une identité** : celle choisie avec le skill [`ui-directions`](../ui-directions/README.md) (trois propositions, ou reprise d'un site existant), une charte fournie, ou un produit existant reproduit en écran « E0 · Existant ».
3. **Inventorie** les écrans et les parcours, par fonctionnalités, et les fait valider avant de dessiner.
4. **Rédige les specs** en sources par écran (`<projet>/ui/sources/`) : le texte en MDX, chaque maquette dans son fichier HTML, pour une relecture et des diffs qui ne mélangent pas les deux. `build.mjs` en construit un site multi-pages (une page par écran). Chaque écran a ses maquettes dans les formats de la cible : desktop (1280 × 820) et mobile (390 × 844) pour un site responsive, avec une tablette si besoin ; téléphone, avec des variantes iOS et Android là où leurs conventions diffèrent, pour une application mobile ; fenêtre pour une application desktop. Il a aussi une note, le flux (Depuis / Ensuite) et des annotations numérotées. S'y ajoutent les règles fonctionnelles, les parcours, les points ouverts et le journal des itérations.
5. **Itère** sur les retours, sans toucher aux écrans déjà validés. Les retours arrivent par les commentaires de l'artifact ou de la PR, ou par écrit dans la conversation ; l'agent ne relit que les sources qu'ils désignent. **Chaque écran se valide seul** : la validation s'inscrit au nom de la personne qui l'a donnée, et un écran modifié ensuite redevient « À revalider » sur le site, dans la PR et dans les tickets.
6. **Livre une référence design** avec le site (`site/design-system/`) : l'identité et les composants en fichiers ouverts, tokens au format DTCG compris, qu'une personne, un outil ou un agent lit sans connaître ces specs.
7. **Publie** le site comme un seul artifact claude.ai multi-pages (une mise à jour ne republie que les pages modifiées), ou sur un **site statique** que la CI déploie, avec une preview par PR. Dans le chat claude.ai, le site devient un seul fichier HTML autonome.
8. **Se relit par ses changements** : la vue des changements d'une branche ne montre que les états d'écran ajoutés, modifiés ou retirés, chacun avec sa version d'avant, et un résumé pour la PR. Le build signale aussi un état, un écran ou une fonctionnalité qui dépassent leur budget (annotations, mots, états, écrans, règles), trop longs pour se valider et se tester d'un coup, et dit comment les découper.
9. **Prépare les tickets** pour n'importe quel outil de suivi (GitHub, GitLab, Jira, Linear, Trello…) : un lot neutre, avec un ticket parent par fonctionnalité et un ticket court par écran, dans l'ordre du parcours : un corps en Markdown, les captures de l'écran et les critères d'acceptation tirés des annotations et des règles. Quand une spec change, le lot ne décrit que ce qui change, avec les maquettes avant et après, et rappelle le ticket déjà créé. Le skill `tickets` l'envoie dans l'outil de l'équipe.
10. **Suit l'implémentation** : chaque écran porte son statut (À développer, En cours, À faire évoluer, Livré, Écart) ; un écart se tranche, puis se reporte dans les specs. Une vue ne montre que ce qui reste à développer et les écarts.

La mémoire du projet, `<projet>/ui/CONTEXTE.md`, permet de reprendre le travail sans relire les specs : les agents lisent et modifient de petits fichiers plutôt que des documents de 300 Ko.

Les tokens (`tokens.css`, bloc `@theme` Tailwind v4) et les classes des maquettes sont repris tels quels pendant les développements. Pour un produit sous daisyUI, déclaré dans `sources/site.json`, les maquettes emploient ses classes (`btn btn-primary`), réglées par un thème qui pointe vers les tokens, comme dans l'application.

```text
orbe-app/specs/        dans l'application : <projet> vaut specs
├── ui/                specs (ce skill) et propositions (ui-directions)
└── prototype/         prototype (skill ui-prototype)

orbe-specs/            dépôt de specs dédié : <projet> vaut .
├── ui/, prototype/
└── requirements/      cahier des charges (skill requirements-doc)
```

## Structure

```text
ui-specs/
├── SKILL.md                     workflow
├── references/
│   ├── redaction-specs.md       inventaire, anatomie d'un écran, états, itérations
│   ├── tailwind.md              cadres, annotations, catalogue de composants, images, daisyUI
│   ├── plateformes.md           application mobile ou desktop : formats, iOS et Android, coquilles, sujets propres
│   ├── site-existant.md         écran E0, options d'intégration, badges
│   ├── developpements.md        statuts, écarts, PR de specs et PR de code, passage aux développements
│   ├── tickets.md               produire un lot de tickets, l'envoyer sans le skill tickets
│   ├── retours.md               traiter les retours de relecture
│   ├── regroupement.md          réorganiser les fonctionnalités, reprendre un projet en lots
│   ├── delegation.md            répartir le travail entre modèles, fiche d'écran
│   ├── tokens.md                chargement et vocabulaire des tokens (partagé)
│   ├── qualite-ui.md            principes de qualité UI et grille de revue (partagé)
│   ├── emplacement.md           où vivent les specs : application ou dépôt de specs (partagé)
│   ├── publication.md           artifact ou site statique, vues de revue, CI et previews (partagé)
│   ├── claude-ai.md             chat claude.ai : archive du projet, version autonome (partagé)
│   └── claude-design-system.md  référence design publiée dans claude.ai, type « Design System » (partagé)
├── templates/
│   ├── specs.html               document de specs (deux écrans d'exemple)
│   ├── tokens.css               identité du produit (partagé)
│   └── contexte.md              mémoire du projet (partagé)
└── scripts/
    ├── build.mjs                construit le site depuis ses sources ; vues --changes et --status
    ├── site.mjs, views.mjs      modules du build : compilation du site et de la page d'identité, vues de revue
    ├── budgets.mjs              budgets des specs : ce qui est trop long pour se relire et se valider d'un coup
    ├── validate.mjs             validation par écran : liste, inscription, contrôle en CI
    ├── validation.mjs           empreinte et état de validation d'un écran (partagé)
    ├── frame-diff.mjs           zones changées d'une maquette, encadrées dans la vue des changements
    ├── design-reference.mjs     référence design : tokens DTCG et composants, lisibles par tout agent (partagé)
    ├── claude-design-system.mjs la même référence en système du type « Design System » de claude.ai (partagé)
    ├── mdx.mjs                  lecture et rendu des sources MDX (partagé)
    ├── typography.mjs           typographie française
    ├── daisyui.mjs              daisyUI dans les pages (partagé)
    ├── split.mjs                crée une fonctionnalité
    ├── regroup.mjs              réorganise les fonctionnalités, identifiants inchangés
    ├── to-mdx.mjs               convertit en MDX un projet d'avant la 4.0.0, pages inchangées
    ├── stage.mjs                assemble les livrables d'un projet en un site statique
    ├── tickets.mjs              lot de tickets tiré des specs (nouvelles ou modifiées), pour tout outil de suivi
    ├── pr-scope.mjs             specs dans l'application : la branche touche-t-elle les specs, le code, les deux ?
    ├── capture.mjs              contrôles et captures (partagé)
    ├── check-contrast.mjs       contrôle WCAG AA des tokens, thème par thème (partagé)
    ├── contrast.mjs             contrastes WCAG des paires texte / fond (partagé)
    ├── prepare-publish.mjs      pages à publier dans l'artifact (partagé)
    ├── bundle.mjs               version autonome en un seul fichier HTML (partagé)
    ├── ticket-lot.mjs           lecture et inscription d'un lot de tickets (partagé avec tickets)
    └── pack.mjs                 archive le projet en .zip et le restaure (partagé)
```

Les fichiers marqués « partagé » sont des copies de `shared/`, à la racine du dépôt, communes à plusieurs skills : c'est là qu'ils se modifient, avant `npm run sync`.

## Prérequis

- **Node.js 18+** pour les scripts (aucune dépendance).
- **Chrome ou Chromium** (facultatif) pour la vérification du rendu. Chemin personnalisé : variable `CHROME_PATH` ; options supplémentaires : `CHROME_ARGS` (`--no-sandbox` dans un conteneur).
- Navigateur avec accès à `cdn.jsdelivr.net` et Google Fonts pour afficher les maquettes (Tailwind et Lucide sont chargés depuis le CDN). La version autonome (`bundle.mjs`) s'ouvre sans réseau.

## Exemples de demandes

- « L'identité est validée : maquette la fonctionnalité Abonnements, la liste et la fiche abonné. »
- « Voici notre charte (bleu #003b71, police Marianne) : maquette le parcours de dépôt de dossier, desktop et mobile. »
- « Ajoute une page "Mes alertes" à notre espace client, dans le style du site. »
- « Maquette l'application mobile de suivi des livraisons, pour iOS et Android. »
- « Sur E3, remplace la modale par un panneau latéral et ajoute un filtre par auteur. »
- « Traite les commentaires laissés sur la PR de specs. »
- « E5 est livré, E6 est en cours ; sur E3 le code n'affiche pas Codex, note l'écart. »
- « Ouvre la PR de specs pour le nouvel écran d'export, puis la PR de code par-dessus. »
- « Montre-moi seulement ce qui a changé dans les specs sur cette branche. »
- « Prépare le lot de tickets des écrans modifiés sur cette branche. »

## Installation

```bash
npx skills add fpasquet/specfirst --skill ui-directions ui-specs
```

Le README du dépôt décrit les autres modes (global, versions épinglées, CI, chat claude.ai).
