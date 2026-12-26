# Journal des versions

## 2.0.4 · 26/12/2026

- Une identité modifiée dans les specs se recopie dans la PR qui livre le code, sans PR de specs à part.

## 2.0.3 · 25/12/2026

- `setup.md` : la copie des tokens se contrôle avec les modèles de CI de l'application (`templates/ci/` du skill `ui-specs`).

## 2.0.2 · 25/12/2026

- Commentaires : la correspondance daisyUI est commune aux maquettes et à l'application (ui-prototype est retiré).

## 2.0.1 · 24/12/2026

- `scripts/design-reference.mjs` (copie de `shared/`) : l'extension DTCG des tokens de la référence design s'appelle `com.github.fpasquet.specfirst` (et non plus `com.github.fpasquet.screenspec`).

## 2.0.0 · 24/12/2026

- Plus de lecture de la disposition 3.0 à 3.6 de `specs-ui`, où la feuille d'entrée importait directement `specs/ui/tokens.css` : `scaffold.mjs` ne la reprend plus et `tokens.mjs` ne bascule plus cet import. La copie posée par `tokens.mjs --from` reste la seule voie ; une entrée qui n'importe pas encore la copie est signalée.

## 1.8.4 · 24/12/2026

- Les modèles des sous-agents sont nommés comme dans les autres skills (modèle intermédiaire, modèle rapide), quand l'agent permet de les choisir.

## 1.8.3 · 23/12/2026

- SKILL.md : le tableau des ressources ne répète plus les références de la table « À lire » ni les options des scripts, que donne leur en-tête ; les modules internes n'y figurent plus.

## 1.8.2 · 23/12/2026

- README raccourci : ce que fait le skill, exemples, installation. L'usage des scripts est sur la page Scripts de la documentation, la liste des fichiers dans le dépôt.

## 1.8.1 · 23/12/2026

- Le dépôt `fpasquet/screenspec` devient `fpasquet/specfirst` : `npx skills add fpasquet/specfirst --skill design-system`. L'ancienne adresse redirige vers la nouvelle.
- Référence design : `$schema` pointe vers le schéma du nouveau dépôt (relancer `reference.mjs`, sinon `--check` la dit en retard), et la clé d'extension DTCG `com.github.fpasquet.screenspec` ne change pas. Un système claude.ai porte la source `specfirst`.

## 1.8.0 · 23/12/2026

- **Référence design dans claude.ai** : `reference.mjs --claude-design-system <dossier>` écrit aussi la référence en système du type d'artifact « Design System » de claude.ai (module partagé `claude-design-system.mjs`) : tokens en listes avec leurs thèmes, `tokens.css` compilé, livre de marque avec les règles de la référence, aperçus des composants React par prop de variantes (feuilles et version de Tailwind de l'application, daisyUI le cas échéant), couverture, index en lecture seule. La publication est décrite dans `references/claude-design-system.md`.

## 1.7.0 · 23/12/2026

- **Thèmes dans la référence design** : `reference.mjs` lit les thèmes de la copie des tokens des specs (`.dark`, `[data-theme="<nom>"]`), puis le bloc `.dark` de `theme.css`, qui l'emporte. Il écrit un fichier DTCG par thème (`themes/<nom>.tokens.json`) et `tokens.resolver.json` (module resolver de DTCG 2025.10). `README.md` donne la valeur de chaque token dans chaque thème, et `index.html` a un sélecteur de thème.
- **Contrastes** : les paires texte / fond sont mesurées dans chaque thème, écrites dans `README.md` et `design-system.json`, et signalées quand une paire obligatoire passe sous le seuil WCAG.
- `tokens.mjs` : quand les tokens des specs apportent leurs thèmes, la copie les reprend et le bloc `.dark` de `theme.css` reste vide (message à la copie).

## 1.6.0 · 21/12/2026

- **Référence design** : `reference.mjs` écrit `<app>/design-system/`, le design system en fichiers ouverts que toute personne, tout agent et tout outil lisent sans connaître ces conventions. Même format que la référence des specs (`ui-specs` 4.3.0) :
  - `README.md`, point d'entrée : règles d'usage (tokens par leurs classes, composants à importer, classes sémantiques hors React, daisyUI le cas échéant), tokens par groupe, composants ;
  - `tokens.json` au format DTCG 2025.10 ;
  - une fiche par composant de `<ui>` : import, variantes CVA et leurs classes, classes sémantiques de sa feuille, équivalent HTML ; une fiche par famille de `classes/` ;
  - `design-system.json`, l'index (schéma `design-system.schema.json`).
- `index.html` : la même référence en page autonome, avec un aperçu de chaque variante, compilé dans le navigateur par Tailwind (et daisyUI) à partir des feuilles de l'application. Générée, elle ne se commite pas.
- `--check --strict` en CI : la référence commitée suit le code.
- Nouveau module `design-reference.mjs`, copie de `shared/`.

## 1.5.0 · 21/12/2026

- **`cn` vient toujours de la fonction du projet** (`aliases.utils` de `components.json`, `@/lib/utils` par défaut), configurée avec les tokens des échelles. Le paquet `cn` de shadcn reste le moteur : `createCn` de `cn/config` (vérifié avec la 0.4.0) prend le même objet `{ extend }` que `extendTailwindMerge`. Importé directement (`import { cn } from "cn"`), il ne connaît pas les tokens et supprime `text-compact` devant `text-ink` : un projet qui suivait les versions recommandées avait donc toujours l'erreur `merge-config`.
  - `scaffold.mjs` écrit la fonction si elle manque (`templates/lib/utils.ts`), avec les noms des tokens. Une fonction en place est gardée, et les noms qui lui manquent sont signalés. Le paquet `cn` n'est demandé que pour une fonction qui s'en sert.
  - `rehome.mjs` réécrit toujours l'import du paquet vers la fonction du projet, même quand le paquet est installé.
  - `merge-config` accepte `createCn`, et signale un composant qui importe `cn` du paquet, ou une fonction réduite à `export { cn } from "cn"`.
  - Les composants modèles (`templates/ui/button*`) et les conventions importent la fonction du projet.

## 1.4.2 · 21/12/2026

- Thème daisyUI relié aux tokens tiré de `scripts/daisyui-theme.mjs`, copie de `shared/` commune avec `ui-specs`, `ui-prototype`, `ui-directions` et `ui-audit` : `scaffold.mjs` en écrit la section daisyUI de `theme.css` et en lit l'inverse pour pré-remplir les tokens depuis un thème en place. Fichiers posés identiques à la 1.4.1, vérifié avec et sans thème daisyUI existant.

## 1.4.1 · 21/12/2026

- **Audit d'un socle neuf sans erreur**, avec ou sans specs (vérifié sur les specs d'Orbe, `tests/design-system.test.mjs`) :
  - la remise à zéro d'une échelle (`--spacing-*: initial`) se lit hors des commentaires. Celui de `theme.css` qui l'explique faisait croire à une échelle restreinte quand les tokens viennent de specs qui ne la restreignent pas : les pages Storybook des tokens et `overlay.css` sortaient alors de l'échelle (`off-scale`), à tort. `rehome.mjs` lit l'échelle de la même façon ;
  - `merge-config` ne s'applique qu'à un projet qui a une fonction `cn` ou tailwind-merge : avant la CLI de shadcn, rien ne fusionne encore les classes ;
  - un nom de skill cité par les conventions (« skill `ui-specs` ») n'est plus pris pour une classe (`doc-unknown-name`) ;
  - la page Classes du gabarit documente `overlay` et `popup`, que le socle pose (`undocumented-class`).
- `unrestricted-scale` sur une copie des tokens des specs indique de restreindre l'échelle dans les specs, puis de recopier, et non dans la copie.
- Conventions : la copie des tokens ne dit plus « dépôt de specs », les specs pouvant vivre dans l'application.

## 1.4.0 · 21/12/2026

- **Rejoint `fpasquet/screenspec`**, à côté de `ui-directions`, `ui-specs` et `ui-prototype`, dont il lit le format (`tokens.css`, `sources/site.json` → `daisyui`) : il s'installe avec `npx skills add fpasquet/screenspec --skill design-system`. Les scripts, les gabarits et la copie des tokens ne changent pas : une application équipée avec la 1.3.1 se reprend telle quelle, seule la source de l'installation change (`skills-lock.json`).
- `license: MIT` dans le frontmatter, comme les autres skills du dépôt ; renvois vers `ui-specs` sans nom de dépôt.

## 1.3.1 · 19/12/2026

- **Relecture du français**, sens inchangé : `SKILL.md`, README, références, gabarits (conventions, mémoire, pages MDX, commentaires des feuilles) et commentaires des scripts. « Pointé sur » devient « qui pointe vers » ou « relié à », « thèmes intégrés coupés » devient « désactivés », « ce que daisyUI n'a pas » devient « ne fournit pas », et les phrases télégraphiques sont complétées. Le README précise que les specs de `ui-specs` vivent dans l'application ou dans un dépôt à part.

## 1.3.0 · 19/12/2026

- **Specs de `screenspec`** : `specs-ui` quitte ce dépôt pour [`fpasquet/screenspec`](https://github.com/fpasquet/screenspec), sous le nom `ui-specs`. Les renvois suivent (tokens, contrastes avec `check-contrast.mjs`, daisyUI) ; le format des specs et le vocabulaire des tokens ne changent pas. L'en-tête d'une nouvelle copie des tokens nomme `ui-specs` : une copie existante reste à jour, `tokens.mjs` ne compare que la source et l'empreinte.

## 1.2.2 · 03/12/2026

- **`tokens.mjs`, specs déplacées** : quand les specs changent de place (dépôt de specs vers `specs/` de l'application, ou l'inverse), les tokens sont les mêmes mais la provenance change. La copie est maintenant réécrite avec sa nouvelle provenance, au lieu de « déjà à jour, rien d'écrit », même avec `--force`.

## 1.2.1 · 01/12/2026

- Documentation : les specs peuvent vivre dans `specs/` de l'application (`specs-ui` 3.11.0) aussi bien que dans un dépôt de specs. Dans les deux cas, l'application garde une copie des tokens (`tokens.mjs`) : un changement d'identité passe par la PR de specs, puis la copie par la PR de code. Un import direct de `specs/ui/tokens.css` n'est plus présenté comme une ancienne disposition, mais comme un raccourci qui mêle les deux PR.

## 1.2.0 · 07/11/2026

- **daisyUI 5** : ses classes peuvent devenir les classes sémantiques du design system, réglées par les tokens
  (`references/daisyui.md`). Mode repéré seul (`@plugin "daisyui"` dans une feuille ; le paquet installé seul ne le
  change pas et n'active pas les règles `daisyui-*`), déclaré par les specs (`site.json` → `daisyui`, lu par
  `scaffold.mjs --specs`, qui installe leur version), ou choisi par `scaffold.mjs --classes daisyui`. Éprouvé sur une
  application Vite qui utilisait daisyUI avec ses thèmes, et sur une application Next.js en monorepo dont le design
  system à classes du projet passe à daisyUI (Storybook 10, histoires rendues dans Chromium, accessibilité bloquante,
  lint) :
  - passage des classes du projet à daisyUI (`daisyui.md`) : classe homonyme d'un même composant réécrite sur
    daisyUI, d'un autre composant renommée (`toggle`, bouton bascule contre interrupteur), variantes renommées
    (`btn-danger` → `btn-error`) ;
  - thème daisyUI `app` pointé sur les tokens dans `theme.css` (`--color-base-100` sur `surface`, `--radius-field` sur
    `radius-control`, `--size-field` tiré de `--spacing-control`), à côté des variables de shadcn ; `primary`,
    `success`, `warning` et `info` restent les tokens eux-mêmes ; mode sombre par le bloc `.dark`, que daisyUI suit ;
  - thèmes intégrés coupés (`@plugin "daisyui" { themes: false; }`, ajouté à la feuille d'entrée) : ils sont dans la
    couche `base`, qui l'emporte sur les tokens, et `dark` s'appliquait dès que le système était en sombre ;
  - `scaffold.mjs` pré-remplit les tokens avec le thème en place (thème intégré, recouvert par celui du projet ;
    oklch converti en hexadécimal), sans les couleurs d'état d'un thème intégré, qui sont des fonds ;
  - cascade : daisyUI range ses classes dans la couche des utilitaires, sa règle de base dans la sous-couche
    `daisyui.l1.l2.l3`. Un réglage du projet s'écrit dans cette sous-couche, d'où les modificateurs (`btn-sm`) et le
    JSX l'emportent encore. Une règle de `@layer components` sur une classe de daisyUI ne s'applique pas ;
    `@utility btn`, que propose la documentation de daisyUI, écrase `btn-circle` et parfois le JSX
    (`btn font-bold` restait en medium) ;
  - `--border` est l'épaisseur des bordures chez daisyUI : en mode daisyUI, le thème de shadcn ne le déclare pas. Sa
    couleur (`var(--color-line)`, hors couche) l'emporterait sur le thème daisyUI : `btn` passerait à 3px, `input`,
    `checkbox` et `card-border` perdraient leur bordure. `--color-border` pointe sur le token dans `@theme inline`, que
    `retoken.mjs` lit aussi (`border-border` → `border-line`) ;
  - audit : ligne `daisyui` dans l'en-tête, et règles `daisyui-builtin-theme`, `daisyui-theme-value` (valeur propre
    ou token redéclaré), `daisyui-theme-missing` (variable sans valeur), `daisyui-border` (couleur sous le nom
    `--border`) et `daisyui-layer` (règle hors de la sous-couche de base, nom lu dans la version installée) ; les
    classes de daisyUI sont connues des contrôles de la documentation ; `data-theme` est permis dans les sélecteurs ;
  - `rehome.mjs` refuse une classe qui reprend un nom de daisyUI (`card`, `card-title`), signale l'équivalent de
    daisyUI d'un composant de shadcn (`dialog` → `modal`) et laisse ses classes dans le JSX ;
  - `retoken.mjs` réécrit les couleurs et rayons de daisyUI avec les tokens (`bg-base-100` → `bg-surface`,
    `rounded-box` → `rounded-card`) ;
  - gabarits à sections par bibliothèque de classes (`if:own`, `if:daisyui`) : conventions, mémoire, pages de
    documentation, thème, feuille des classes ; modèle `templates/ui/button-daisyui/` (CVA → `btn`, `btn-error`,
    `btn-square`) ; `versions.json` avec daisyUI 5.7.50.
- `hardcoded-color` voit aussi une couleur en dur dans une variable dont le nom a des chiffres (`--color-base-100`).
- `scaffold.mjs` ne prend plus la dépendance `storybook` pour le script du même nom.
- `scaffold.mjs --specs` signale les tokens que lisent les feuilles du socle et qui manquent à la copie des specs
  (`--color-overlay` de `classes/overlay.css`, absent des specs jusqu'à `specs-ui` 3.8.0) : le build échouait sur
  `bg-overlay`, sans dire quoi ajouter aux specs.

## 1.1.0 · 07/11/2026

- **Tokens des specs copiés, plus importés** : les specs du skill `specs-ui` vivent dans un dépôt de specs, à part, et l'application ne peut plus importer leur `tokens.css`. Elle en garde une copie, précédée d'un commentaire de provenance (dépôt, chemin, empreinte), qu'on ne modifie jamais à la main.
  - `tokens.mjs` pose et recopie la copie (`--from <projet>/ui`), liste les tokens ajoutés et retirés, et refuse sans `--force` de remplacer un fichier qui n'est pas une copie ou une copie modifiée à la main. `--check` dit si la copie est en retard sur les specs ou modifiée (`--strict` en CI). L'empreinte ignore les espaces et les guillemets, qu'un formateur peut changer.
  - Une feuille d'entrée qui importait encore les tokens des specs (`specs/ui/tokens.css`, ancienne disposition) importe la copie. Les notes du script donnent les chemins depuis l'application ; `SKILL.md` dit depuis où se lisent `<app>` et `--from`, et où se note le chemin du dépôt de specs.
  - `scaffold.mjs --specs <projet>/ui` pose la copie dans `<styles>/tokens.css` et note sa provenance dans la mémoire ; `--tokens` vers un fichier hors du dépôt est refusé.
  - L'audit affiche la provenance de la copie et signale une copie modifiée (`tokens-copy-edited`).
  - Ancienne disposition (`specs/ui/tokens.css` dans le dépôt de l'application, sans copie) : toujours importé tel quel, avec une note pour passer à la copie.

## 1.0.0 · 27/10/2026

- Première version, tirée du design system d'un projet Next.js : tokens en source unique, thème shadcn/ui pointé sur les tokens, classes sémantiques posées par les variantes CVA, un dossier par composant, pas d'attribut `data-slot`, Storybook documenté avec accessibilité bloquante, lint des classes Tailwind.
- Trois modes : créer à partir de l'existant, maintenir, migrer (shadcn/ui d'origine, Tailwind v3, CSS Modules, Sass, styled-components, bibliothèques de composants).
- **`audit.mjs`** : état des lieux en lecture seule, compteurs par règle, `--json` et `--strict`.
- **`scaffold.mjs`** : pose le socle sans rien écraser (tokens, thème, classes, Storybook, vitest, ESLint, conventions, mémoire) et affiche les dépendances à installer.
- **`rehome.mjs`** : range un composant ajouté par la CLI de shadcn (un fichier par sous-composant, `index.ts`), retire les `data-*`, remplace les utilitaires par des classes sémantiques et écrit un premier jet de sa feuille.
- Éprouvée aussi sur un monorepo dont les composants vivent dans un paquet partagé, que plusieurs applications consomment :
  - les alias au nom du paquet et les `@import` de paquet sont repérés ;
  - `rehome.mjs` met à jour les `exports` du paquet et signale le code qui ciblait les `data-slot` retirés ;
  - `scaffold.mjs` sait poser les tokens d'un thème shadcn écrit dans la feuille d'entrée, et suit le catalogue pnpm ;
  - l'audit signale `bg-muted` (`muted-background`) ;
  - Storybook rend le JSX même sous `"jsx": "preserve"`, et ses histoires passent dès le premier lancement en CI ;
  - `scaffold.mjs` propose une cible `make storybook` quand le dépôt a un `Makefile` ;
  - `rehome.mjs` lit toutes les chaînes d'un `cn(…)`, garde les marqueurs `group` et `peer` dans le JSX et traduit
    `group-*`, `peer-*`, les propriétés arbitraires, `translate-*`, marges et rayons arbitraires, `calc()` imbriqués ;
    il signale la classe d'une partie visée par la feuille mais posée nulle part ;
  - l'audit accepte les attributs que Radix pose sans équivalent ARIA (`data-side`, `data-placeholder`) et ne compte
    comme classe définie que le sujet d'un sélecteur ;
  - `rehome.mjs` traite les `className={`…`}` et écrit les déclarations avant l'`@apply`, pour qu'un variant
    (`sm:max-w-lg`) les remplace ;
  - gabarit `classes/overlay.css` (`overlay`, `popup`) et token `overlay`, communs aux calques de Radix ;
  - le `viteFinal` du gabarit filtre les avertissements « use client » au build de Storybook ;
  - `rehome.mjs` réécrit les couleurs, ombres et rayons de shadcn avec les tokens, d'après la correspondance de
    `theme.css` ; il ne prend plus les constantes en majuscules pour des composants, réexporte les types avec
    `type` et ignore le contenu des chaînes pour garder un import ;
  - `rehome.mjs` traduit aussi `in-*`, `has-data-[…]`, les ancêtres arbitraires (`[[data-side=left]_&]`), les
    pixels vers l'échelle (`w-[2px]` → `w-0.5`), cible par sa classe la variante qu'un parent posait en `data-variant`
    et fusionne deux conditions sur le même pair ;
  - `rehome.mjs` range un sous-dossier de registre (imports relatifs réécrits d'un niveau), transforme les classes
    conditionnelles de `cn(…)` (`variant === 'grid' && […]`, `isListening && '…'`) en classes de modificateur, laisse
    dans le JSX les marqueurs que le lint du projet déclare (`toaster`, `not-prose`), exporte toujours les types et
    garde `X.displayName` avec son composant ;
  - `retoken.mjs` : réécrit les classes de shadcn d'une application avec les tokens, sans toucher aux noms qui sont
    aussi des tokens (`muted`) ;
  - `rehome.mjs --keep-classes` découpe un fichier d'application à plusieurs composants (sur place s'il est déjà
    dans son dossier, `index.ts` limité à l'API d'origine), nomme les parties d'après leur rôle (`h4` → `-title`)
    et signale celles qui restent nommées d'après leur balise ;
  - l'audit accepte `--allow-data` pour l'attribut d'une bibliothèque sans classe stable ; le fragment ESLint lint
    les constantes de classes ; variante `can-hover:` dans le thème.
  - promotion de composants de l'application dans le design system : `rehome.mjs` laisse dans le JSX les classes
    que les feuilles du projet définissent déjà (`field-trigger`), ne pose la classe racine que sur le `cn(…)` qui
    transmet `className`, traite `disabled && …` et signale les ternaires de classes.
  - formulaires sur le `Field` de shadcn, avec un contexte qui relie libellé, aide et erreur au contrôle
    (`references/components.md`) ; l'audit vérifie que le tsconfig résout les alias de `components.json`
    (`shadcn-alias`) ; `rehome.mjs` ajoute l'entrée `exports` d'un nouveau composant, vise par sa classe la partie
    d'un groupe nommé (`group/field`), traduit `[&>[data-slot=…]]` et `has-data-[…]`, réécrit `bg-muted` en
    fond du thème, et signale les `data-*` restés dans le JSX et les dépendances que la CLI a réécrites à plat.
  - Storybook : histoires de `UI` par catégorie en anglais (`UI/Forms/Field`), ordre dans le `storySort` du gabarit ;
    bouton icône à la hauteur des contrôles quand `h-control` diffère de celle de shadcn.
  - audit de la documentation : classes et tokens cités en exemple qui n'existent pas (`doc-unknown-name`), texte du
    gabarit laissé à compléter (`doc-placeholder`) ; gabarit des conventions sans chemin du skill à la place d'une
    commande, avec des exemples que le skill produit lui-même (`overlay.css`, `input`, `field-error`).
- Éprouvée aussi sur un blog Vite rendu côté serveur, au design system maison (Atomic design, tokens nommés d'après la
  palette, échelles nommées, Storybook 7), sur Base UI :
  - **échelles restreintes** : les noms de Tailwind (`p-4`, `text-sm`), chaque famille remise à zéro dans les tokens
    puis seuls les pas retenus redéclarés ; pas d'échelle nommée (`p-m`) ni de token qui change selon l'écran
    (`references/tokens.md`) ; la page Tokens liste chaque échelle avec sa classe, un aperçu, sa valeur en rem et en
    pixels ; l'audit signale les pas hors de l'échelle (`off-scale`), les tokens redéfinis à un point de rupture
    (`responsive-token`) et les échelles non restreintes (`unrestricted-scale`) ; `rehome.mjs` met en TODO les
    classes de shadcn qui en sortent ;
  - **Base UI** : style `base-*` de `components.json` repéré, gabarits (conventions, pages, calques) écrits avec
    `render`, `data-open` et `data-closed` ; `rehome.mjs` traduit les variantes de `shadcn/tailwind.css`
    (`data-open:`, `data-horizontal:`, `data-checked:`) et réimporte `cn` depuis la fonction du projet ;
  - **`cn`** : tailwind-merge prenait une taille de texte des tokens pour une couleur (`cn('text-compact',
    'text-ink')` supprimait la taille) ; `references/setup.md` donne la configuration, l'audit la vérifie
    (`merge-config`) ;
  - repérage d'une feuille d'entrée hors des emplacements habituels (`src/styles.css` qui importe la feuille de
    Tailwind) et de tokens rangés dans `theme.css` ; `scaffold.mjs` voit les `@import` d'une feuille importée, ne
    double plus l'import du thème et propose `@base-ui/react` plutôt que `radix-ui` ;
  - l'audit signale une couleur en dur dans une variable locale d'un composant, ignore les noms de paquets cités par
    la documentation, lit le titre d'une histoire dans son meta (pas la prop `title` d'un composant), compte les
    histoires dont l'accessibilité ne bloque pas (`a11y-todo`) et ne demande pas de documenter les classes du HTML
    externe ;
  - migration : accessibilité en `todo` histoire par histoire, jamais globale (vitest n'affiche rien) ; montée de
    Storybook 7, vitest 1 et Vite 5 (`references/migration.md`) ; fragment ESLint avec `externalClasses`, sans lint
    des classes dans les tests ; `rehome.mjs` importe les feuilles dans l'ordre alphabétique ; `--spacing` redéclaré
    hors de `@theme` pour les animations de `tw-animate-css`.
  - recette du blog lancé : les composants actuels de shadcn reçoivent la `ref` en prop (React 19) et la perdent en
    React 18 (règle `react18-ref`, `forwardRef` documenté) ; points de rupture écrits en dur dans les feuilles
    (`breakpoint-literal`) ; donnée exportée par un fichier d'histoires et affichée comme une histoire
    (`story-export`) ; paramètres de Storybook 7 ignorés par la version 10 (`defaultViewport`) ;
  - page Tokens : tokens en `@theme static` (sinon un pas inutilisé s'affiche vide), aperçu de texte borné, colonne
    Sombre seulement avec un mode sombre ; classes génériques importées avant les feuilles des composants ;
  - l'audit ignore les fichiers que le lint ignore (icônes générées), connaît les utilitaires `@utility`, ne demande pas
    les classes des blocs partagés sur la page Classes et trouve `cn` sans `components.json` ; le fragment ESLint lint
    aussi les constantes de classes en camelCase (`menuClassName`) ; `rehome.mjs --keep-classes` range dans son propre
    fichier une table qui cite plusieurs composants (`mdxComponents`), au lieu d'un import circulaire.
- Échelle restreinte appliquée aussi au monorepo du premier essai (pas utilisés gardés, pas rares arrondis après
  comparaison des captures) :
  - la fonction `--spacing(8)` de Tailwind demande la variable `--spacing` du thème, retirée par la remise à zéro :
    build cassé ; `rehome.mjs` écrit `var(--spacing-8)` et l'audit signale l'appel (`off-scale`) ;
  - `rounded` sans suffixe disparaît avec `--radius-*: initial` : signalé comme hors de l'échelle ;
  - tailwind-merge 2, écrit pour Tailwind v3, signalé (`merge-config`), qui ne s'applique plus à une application
    consommatrice d'un paquet du design system.
