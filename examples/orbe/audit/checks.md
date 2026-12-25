# Contrôles automatiques

2 page(s), desktop (1440 × 900) et mobile (390 × 844), le 25/12/2026 (cible : site ou application web). Détail : `audit.json` ; captures : `captures/`, 1 écran(s) au plus par page et par taille.

## Bloquants (0)

Aucun.

## À revoir (5)

- **demandes-e1** (desktop) : 1 élément(s) cliquable(s) (curseur main) hors d'atteinte du clavier (WCAG 2.1.1) : tr.h-row.bg-primary-soft/50 « #4821 Remboursement non reçu après retourCamille R… »
- **demandes-e1** (mobile) : 4 texte(s) de moins de 12 px : a.flex.flex-col « Accueil » (11px), a.flex.flex-col « Demandes » (11px), a.flex.flex-col « Clients » (11px), a.flex.flex-col « Réglages » (11px)
- **demandes-e2** (desktop) : 0 h1 visible(s), un seul attendu
- **demandes-e2** (desktop) : 1 élément(s) cliquable(s) (curseur main) hors d'atteinte du clavier (WCAG 2.1.1) : p.flex.items-center « Demandes · #4821 »
- **demandes-e2** (mobile) : 1 cible(s) tactile(s) de moins de 44 × 44 px : button.next-step.flex « Résoudre » (366 × 40)

## Non vérifié automatiquement

- lecteur d'écran : annonces des messages, des erreurs et des changements d'état ;
- contraste des textes sur image ou dégradé, des icônes et des bordures de champs (WCAG 1.4.11) ;
- zoom à 200 % et espacement du texte (WCAG 1.4.4, 1.4.12) ;
- états qui n'apparaissent pas au chargement : vide, chargement, erreur, menus et fenêtres ouverts ;
- ordre du parcours au clavier : suit-il la lecture ? (`keyboard.order` dans `audit.json`)
