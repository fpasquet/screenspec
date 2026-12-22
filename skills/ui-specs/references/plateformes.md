# Cibles : site responsive, application mobile ou desktop

Les specs servent aussi bien un site ou une application web responsive qu'une application mobile (iOS, Android) ou desktop (macOS, Windows, Linux). La **cible du produit** fixe les formats de maquette, les coquilles et les sujets à couvrir. Les maquettes restent en HTML et Tailwind : elles valident le fonctionnement et le rendu, sans produire de code natif.

## Sommaire

1. Choisir la cible
2. Formats et tailles
3. iOS et Android : un design, des variantes
4. Coquilles
5. Sujets propres à chaque cible
6. Passation

## 1. Choisir la cible

La cible se décide au cadrage et se note dans `CONTEXTE.md`. Elle s'inscrit dans `sources/site.json` (`platform`) à la création de la première fonctionnalité :

```bash
node <skill>/scripts/split.mjs --new <feature> --root <projet>/ui --platform mobile
```

| `platform` | Produit | Formats permis |
|---|---|---|
| `web` (défaut) | Site ou application web responsive, application Electron ou Tauri | `desktop`, `tablet` (facultatif), `mobile` |
| `mobile` | Application iOS, Android (native, React Native, Flutter…) | `tablet` (facultatif), `mobile` |
| `desktop` | Application macOS, Windows, Linux | `desktop` : la fenêtre |

`split.mjs` ne reprend du gabarit que les cadres et les coquilles de la cible. `build.mjs` refuse une maquette d'un autre format, avec le fichier et la cible. Un produit qui a deux cibles (application mobile et back-office web) a deux projets de specs. Changer de cible en cours de route : modifier `platform` dans `site.json`, puis reprendre les maquettes que `build.mjs` signale.

## 2. Formats et tailles

Chaque format a son fichier et son `data-frame` : `e2/desktop.html` (`e2-desktop`), `e2/tablet.html` (`e2-tablet`), `e2/mobile.html` (`e2-mobile`). Dans la source, les cadres se citent dans cet ordre : desktop, tablette, mobile. Les cadres desktop et tablette occupent toute la largeur de la page ; les cadres mobiles se placent à côté des annotations.

| Format | Taille de départ | Remarques |
|---|---|---|
| Desktop | 1280 × 820 | Fenêtre d'une application desktop : sa taille par défaut ; la taille minimale en variante (`min-desktop.html`, `label="Taille minimale"`) quand la disposition change |
| Tablette | 820 × 1180 (portrait) | 1180 × 820 en paysage ; un seul des deux, sauf si la disposition change avec l'orientation |
| Mobile | 390 × 844 | Téléphone ; 412 × 915 pour un écran pensé d'abord pour Android |

La tablette n'est maquettée que si sa disposition diffère vraiment du desktop ou du mobile (liste et détail côte à côte, par exemple). Sinon, une phrase dans la note de l'état suffit : « Tablette : disposition mobile, sur deux colonnes ».

## 3. iOS et Android : un design, des variantes

Une application mobile a **un seul design**, avec ses tokens. Une variante n'existe que là où les conventions des deux systèmes diffèrent et où la différence compte pour l'équipe qui développe :

```mdx
<Frame src="e2/mobile.html" label="iOS" />

<Frame src="e2/android-mobile.html" label="Android" />
```

Différences qui justifient souvent une variante :

- **Retour** : chevron et titre de l'écran précédent, balayage depuis le bord (iOS) ; flèche dans la barre du haut, retour système (Android).
- **Navigation principale** : barre d'onglets en bas (iOS) ; barre de navigation Material, parfois un tiroir (Android).
- **Action principale** : bouton dans la barre du haut (iOS) ; bouton flottant (Android).
- **Feuilles et alertes** : feuille modale et alerte centrée (iOS) ; feuille du bas et boîte de dialogue Material (Android).
- **Sélecteurs** : roue de date, interrupteur, menu contextuel : composants du système, annotés comme tels (« sélecteur de date du système »).

La typographie et les couleurs restent celles du produit. Une variante par écran est un signal d'alerte : la différence se dit souvent mieux en une annotation.

## 4. Coquilles

Les coquilles de `sources/shared/shells.html` portent le cadre du système, que chaque écran reçoit sans le recopier (`tailwind.md` §4).

**Application mobile** : barre d'état en haut, indicateur d'accueil en bas, et rien de cliquable sous l'une ou l'autre (zones sûres). La coquille `tpl-shell-mobile` du gabarit y ajoute sa barre du haut et sa barre d'onglets.

```html
<!-- Barre d'état -->
<div class="flex h-[47px] shrink-0 items-end justify-between px-7 pb-1.5 text-[15px] font-semibold text-ink">
  <span>9:41</span>
  <span class="flex items-center gap-1.5"><i data-lucide="signal" class="size-4"></i><i data-lucide="wifi" class="size-4"></i><i data-lucide="battery-full" class="size-5"></i></span>
</div>
<!-- Indicateur d'accueil -->
<div class="grid h-[34px] shrink-0 place-items-center"><span class="h-[5px] w-[134px] rounded-full bg-ink"></span></div>
```

**Application desktop** : barre de titre de la fenêtre, avec les commandes du système. Sur macOS, elles sont à gauche et le menu de l'application est dans la barre des menus du système, hors de la fenêtre ; sur Windows et Linux, elles sont à droite.

```html
<!-- Barre de titre (macOS) -->
<div class="flex h-[38px] shrink-0 items-center gap-2 border-b border-line bg-surface-alt px-3">
  <span class="size-3 rounded-full bg-[#ff5f57]"></span><span class="size-3 rounded-full bg-[#febc2e]"></span><span class="size-3 rounded-full bg-[#28c840]"></span>
  <span class="flex-1 text-center text-xs font-medium text-muted">Orbe — Demandes</span>
</div>
<!-- Commandes de fenêtre (Windows, Linux), à droite de la barre de titre -->
<span class="ml-auto flex"><i data-lucide="minus" class="size-4"></i><i data-lucide="square" class="ml-4 size-3.5"></i><i data-lucide="x" class="ml-4 size-4"></i></span>
```

Les couleurs des commandes macOS sont celles du système, pas du produit : ces valeurs arbitraires ne deviennent pas des tokens. Une seule fenêtre pour les trois systèmes ; une variante par système seulement si la disposition change (`windows-desktop.html`).

## 5. Sujets propres à chaque cible

À couvrir à l'inventaire (`redaction-specs.md` §1), en états d'écran ou en règles fonctionnelles. Une liste à parcourir, pas à remplir en entier.

**Application mobile** :

- navigation : onglets, pile d'écrans, feuilles modales ; ce que fait le retour sur chaque écran ;
- gestes (balayer une ligne, tirer pour actualiser, appui long), toujours avec une action visible qui fait la même chose ;
- cibles tactiles d'au moins 44 pt (iOS) et 48 dp (Android) ;
- clavier à l'écran : type de clavier (e-mail, numérique), champ actif toujours visible, action de la touche Entrée ;
- permissions (notifications, appareil photo, position) : demandées au moment où elles servent, avec l'état d'un refus ;
- hors ligne et synchronisation : ce qui reste consultable, ce qui attend le réseau, les conflits ;
- notifications : contenu, écran ouvert au toucher ;
- premier lancement, connexion, mise à jour obligatoire ;
- taille de texte du système, mode sombre, orientation.

**Application desktop** :

- fenêtres : taille minimale, redimensionnement, plusieurs fenêtres, état retrouvé à la réouverture ;
- menus de l'application et menus contextuels : une règle par menu, avec ses commandes ;
- raccourcis clavier : une règle par groupe (« **Raccourcis de la liste** : ↑ et ↓ changent de demande, Entrée l'ouvre, ⌘⌫ l'archive »), avec ⌘ sur macOS et Ctrl ailleurs ;
- survol, infobulles, sélection multiple (Maj, ⌘ ou Ctrl), glisser-déposer ;
- fichiers locaux : ouvrir, enregistrer, dialogues du système ;
- icône dans la barre des menus ou la zone de notification, notifications du système, lancement au démarrage, mises à jour.

## 6. Passation

- **Site ou application web**, Electron ou Tauri compris : les développements reprennent `tokens.css` et les classes des maquettes (skill `design-system` pour une application React et Tailwind).
- **Application native** (SwiftUI, Jetpack Compose, Flutter, React Native…) : les tokens passent par `site/design-system/tokens.json`, au format DTCG, qu'un outil comme Style Dictionary convertit pour chaque plateforme. Les maquettes et leurs annotations décrivent l'écran ; les classes Tailwind ne se recopient pas.
