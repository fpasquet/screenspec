# Contrôles automatiques

3 page(s), desktop (1440 × 900) et mobile (390 × 844), le 19/12/2026. Détail : `audit.json` ; captures : `captures/`, 1 écran(s) au plus par page et par taille.

## Bloquants (0)

Aucun.

## À revoir (5)

- **index** (mobile) : 6 cible(s) tactile(s) de moins de 44 × 44 px : a.inline-flex.h-control « Explorer librement » (155 × 40), button.inline-flex.h-control « Réinitialiser les données » (193 × 40), button.mt-3.self-start « Commencer » (103 × 40), a.inline-block.py-1 « E1 Liste des demandes » (147 × 28), a.inline-block.py-1 « E2 Détail d'une demande » (158 × 28), button.flex.items-center « Scénarios » (40 × 69)
- **e1** (desktop) : 1 élément(s) cliquable(s) (curseur main) hors d'atteinte du clavier (WCAG 2.1.1) : tr.h-row.cursor-pointer « #4821 Remboursement non reçu après retourCamille R… »
- **e1** (mobile) : 1 cible(s) tactile(s) de moins de 44 × 44 px : button.flex.items-center « Scénarios » (40 × 69)
- **e1** (mobile) : 4 texte(s) de moins de 12 px : a.flex.flex-col « Accueil » (11px), a.flex.flex-col « Demandes » (11px), a.flex.flex-col « Clients » (11px), a.flex.flex-col « Réglages » (11px)
- **e2** (mobile) : 2 cible(s) tactile(s) de moins de 44 × 44 px : button.flex.h-control « Résoudre » (366 × 40), button.flex.items-center « Scénarios » (40 × 69)

## Non vérifié automatiquement

- lecteur d'écran : annonces des messages, des erreurs et des changements d'état ;
- contraste des textes sur image ou dégradé, des icônes et des bordures de champs (WCAG 1.4.11) ;
- zoom à 200 % et espacement du texte (WCAG 1.4.4, 1.4.12) ;
- états qui n'apparaissent pas au chargement : vide, chargement, erreur, menus et fenêtres ouverts ;
- ordre du parcours au clavier : suit-il la lecture ? (`keyboard.order` dans `audit.json`)
