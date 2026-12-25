# Audit · Orbe · maquettes des specs

Périmètre : maquettes de la fonctionnalité « Demandes », 2 écrans (E1 file des demandes, E2 détail), chaque état seul et à son format · desktop 1440 × 900 et mobile 390 × 844 · 25/12/2026

## Synthèse

Les maquettes sont lisibles et bien hiérarchisées : contrastes conformes partout, statuts toujours libellés, focus visible sur chaque élément atteint au clavier, et une version mobile repensée plutôt que réduite. Le défaut qui pèse le plus est le passage de la file au détail : une demande ne s'ouvre qu'à la souris ou au doigt, jamais au clavier, et le retour à la file est un simple paragraphe. Vient ensuite la priorité, l'information de tri principale de la file, donnée en desktop par une flèche sans libellé ni en-tête de colonne. Le reste tient à la structure du détail (aucun titre de niveau 1) et à des tailles en mobile (libellés de la barre d'onglets, hauteur de « Résoudre »). Tout se corrige dans les sources des maquettes en moins d'une journée, avant le test du parcours : les développeurs reprendront ensuite des balises justes.

| Gravité | Constats |
|---|---|
| **Bloquant** | 0 |
| **Majeur** | 2 |
| **Mineur** | 4 |

## Priorités

1. **AUD-01 · Une demande ne s'ouvre pas au clavier** (Majeur, effort S) : un lien sur l'objet de chaque demande, la ligne et la carte restant cliquables.
2. **AUD-02 · La priorité n'a pas de nom en desktop** (Majeur, effort S) : un en-tête « Priorité » et le libellé de chaque flèche, comme en mobile.
3. **AUD-05 · Le retour à la file n'est pas un lien** (Mineur, effort S) : un lien vers E1, que le clavier atteint.

## Constats

### AUD-01 · Une demande ne s'ouvre pas au clavier

**Majeur** · Accessibilité · WCAG 2.1.1 · E1 · desktop et mobile · Effort S

La ligne de la demande #4821 ouvre son détail au clic (`data-goto="e2"` sur le `<tr>`), sans lien ni bouton : la touche Tab ne s'y arrête jamais, et un lecteur d'écran ne l'annonce pas comme une action. Les cartes de la version mobile ont le même fonctionnement. C'est le geste principal de la file : une conseillère qui travaille au clavier ne pourrait rien traiter, et les développeurs reprendraient la balise telle quelle.

![E1, desktop : la ligne #4821 s'ouvre au clic, mais n'est pas atteinte à la touche Tab](captures/demandes-e1-desktop.png)

**Recommandation** : dans les sources d'E1 (état par défaut), mettre un lien sur l'objet de la demande (« Remboursement non reçu après retour »), dans la ligne comme dans la carte, et garder le clic sur toute la ligne pour la souris.

### AUD-02 · La priorité n'a pas de nom en desktop

**Majeur** · Usage et accessibilité · grille §3.3, WCAG 1.1.1 et 1.3.1 · E1 · desktop · Effort S

La première colonne de la file indique la priorité par une flèche rouge vers le haut, un tiret ou une flèche vers le bas. La colonne n'a pas d'en-tête, et les icônes n'ont pas de texte : il faut deviner le sens des flèches, et un lecteur d'écran ne lit rien. La version mobile écrit pourtant « Haute », « Normale », « Basse » : les deux versions ne disent pas la même chose de la même façon.

**Recommandation** : un en-tête de colonne « Priorité » (visible, ou réservé aux lecteurs d'écran si la place manque), et un libellé pour chaque icône (`aria-label` ou texte masqué « Priorité haute »), avec une infobulle au survol. Garder les mêmes mots qu'en mobile.

### AUD-03 · Les libellés de la barre d'onglets font 11 px

**Mineur** · Mobile · grille §6.4 · E1 · mobile · Effort S

« Accueil », « Demandes », « Clients » et « Réglages » sont écrits en 11 px, sous le minimum de 12 px de la grille : lisibles sur la capture, mais justes en plein soleil ou pour une vue fatiguée.

![E1, mobile : la barre d'onglets en bas d'écran](captures/demandes-e1-mobile.png)

**Recommandation** : passer les libellés à 12 px (`text-xs`) dans la coquille mobile ; la barre a la place.

### AUD-04 · « Résoudre » fait 40 px de haut en mobile

**Mineur** · Mobile · grille §6.3 · E2 · mobile · Effort S

Les boutons d'action (`h-control`, 40 px) passent le seuil de 24 px de WCAG 2.5.8, mais restent sous les 44 px recommandés pour le doigt. Le cas qui compte est « Résoudre », l'action principale du détail, tapée à chaque demande traitée.

![E2, mobile : « Résoudre » et la réponse en bas d'écran](captures/demandes-e2-mobile.png)

**Recommandation** : en mobile, une hauteur de contrôle de 44 px (token `--spacing-control` surchargé sous `md`), au moins pour « Résoudre » et le champ de réponse.

### AUD-05 · Le retour à la file n'est pas un lien

**Mineur** · Accessibilité · WCAG 2.1.1 · E2 · desktop · Effort S

« ← Demandes · #4821 », en haut du détail, ramène à la file au clic, mais c'est un paragraphe : le clavier ne l'atteint pas. La navigation latérale reste un autre chemin, plus loin dans l'ordre de tabulation.

![E2, desktop : le retour à la file au-dessus du titre](captures/demandes-e2-desktop.png)

**Recommandation** : un lien vers E1 (`<a>`), avec le même rendu.

### AUD-06 · Le détail n'a pas de titre de niveau 1

**Mineur** · Accessibilité · WCAG 1.3.1 et 2.4.6 · E2 · desktop et mobile · Effort S

L'objet de la demande, titre de l'écran, est un titre de niveau 3, et l'écran n'en a aucun de niveau 1 : un lecteur d'écran qui saute de titre en titre ne trouve pas où commence le contenu. E1, lui, a son « Demandes » en niveau 1.

**Recommandation** : l'objet de la demande en titre de niveau 1 (`<h1>`), avec les mêmes classes.

## Points forts

- **Contrastes** : aucun texte sous 4,5:1, badges de statut compris.
- **Statuts libellés** : « À traiter » est toujours écrit, jamais porté par la seule couleur.
- **Clavier** : chaque élément atteint par la touche Tab montre un focus visible, sans piège.
- **Mobile repensé** : cartes au lieu du tableau, barre d'onglets et bouton « + » dans la zone du pouce, « Résoudre » collé en bas du détail.
- **Indicateurs avec repère** : « 2 h 10, objectif 4 h », « +5 depuis hier » ; un chiffre seul ne dirait pas s'il est bon.

## Non vérifié

- Lecteur d'écran (VoiceOver, NVDA) et zoom à 200 %.
- États vide (file sans demande), de chargement et d'erreur : les specs ne les maquettent pas encore.
- Création d'une demande : l'écran n'est pas encore spécifié.

## Méthode

Contrôles automatiques (`audit.mjs` sur le site des specs : chaque état de `parcours.html`, seul et à son format ; résultats en annexe), relecture des captures avec la grille d'audit du skill `ui-audit` (usage, composition, accessibilité, mobile, états, contenu), lecture des sources des maquettes pour confirmer AUD-01, AUD-02, AUD-05 et AUD-06. Les identifiants `AUD-NN` ne changent pas d'un passage à l'autre.
