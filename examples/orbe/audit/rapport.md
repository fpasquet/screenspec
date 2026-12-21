# Audit · Orbe · prototype

Périmètre : prototype de la fonctionnalité « Demandes », 3 pages (accueil, E1 file des demandes, E2 détail) · desktop 1440 × 900 et mobile 390 × 844 · 19/12/2026

## Synthèse

L'interface est lisible et bien hiérarchisée : contrastes conformes partout, statuts toujours libellés, focus visible sur chaque élément atteint au clavier, et une version mobile repensée plutôt que réduite. Le défaut qui pèse le plus est le passage de la file au détail : une demande ne s'ouvre qu'à la souris ou au doigt, jamais au clavier. Vient ensuite la priorité, l'information de tri principale de la file, donnée en desktop par une flèche sans libellé ni en-tête de colonne. Le reste tient à des tailles en mobile (libellés de la barre d'onglets, hauteur des boutons). Tout se corrige en moins d'une journée, dans les specs puis dans le prototype.

| Gravité | Constats |
|---|---|
| **Bloquant** | 0 |
| **Majeur** | 2 |
| **Mineur** | 2 |

## Priorités

1. **AUD-01 · Une demande ne s'ouvre pas au clavier** (Majeur, effort S) : un lien sur l'objet de chaque demande, la ligne et la carte restant cliquables.
2. **AUD-02 · La priorité n'a pas de nom en desktop** (Majeur, effort S) : un en-tête « Priorité » et le libellé de chaque flèche, comme en mobile.
3. **AUD-03 · Les libellés de la barre d'onglets font 11 px** (Mineur, effort S) : 12 px au moins.

## Constats

### AUD-01 · Une demande ne s'ouvre pas au clavier

**Majeur** · Accessibilité · WCAG 2.1.1 · E1 · desktop et mobile · Effort S

La ligne de la demande #4821 ouvre son détail au clic (`@click` sur `<tr>`), sans lien ni bouton : la touche Tab ne s'y arrête jamais, et un lecteur d'écran ne l'annonce pas comme une action. Les cartes de la version mobile ont le même fonctionnement. C'est le geste principal de la file : sans lui, une conseillère qui travaille au clavier ne peut rien traiter.

![E1, desktop : la ligne #4821 s'ouvre au clic, mais n'est pas atteinte à la touche Tab](captures/e1-desktop.png)

**Recommandation** : mettre un lien sur l'objet de la demande (« Remboursement non reçu après retour » vers `e2.html?id=d-4821`), dans la ligne comme dans la carte, et garder le clic sur toute la ligne pour la souris. À reporter dans les specs (E1, état par défaut), puis dans le prototype.

### AUD-02 · La priorité n'a pas de nom en desktop

**Majeur** · Usage et accessibilité · grille §3.3, WCAG 1.1.1 et 1.3.1 · E1 · desktop · Effort S

La première colonne de la file indique la priorité par une flèche rouge vers le haut, un tiret ou une flèche vers le bas. La colonne n'a pas d'en-tête, et les icônes n'ont pas de texte : il faut deviner le sens des flèches, et un lecteur d'écran ne lit rien. La version mobile écrit pourtant « Haute », « Normale », « Basse » : les deux versions ne disent pas la même chose de la même façon.

**Recommandation** : un en-tête de colonne « Priorité » (visible, ou réservé aux lecteurs d'écran si la place manque), et un libellé pour chaque icône (`aria-label` ou texte masqué « Priorité haute »), avec une infobulle au survol. Garder les mêmes mots qu'en mobile.

### AUD-03 · Les libellés de la barre d'onglets font 11 px

**Mineur** · Mobile · grille §6.4 · E1 · mobile · Effort S

« Accueil », « Demandes », « Clients » et « Réglages » sont écrits en 11 px, sous le minimum de 12 px de la grille : lisibles sur la capture, mais justes en plein soleil ou pour une vue fatiguée.

![E1, mobile : la barre d'onglets en bas d'écran](captures/e1-mobile.png)

**Recommandation** : passer les libellés à 12 px (`text-xs`) ; la barre a la place.

### AUD-04 · Les boutons font 40 px de haut en mobile

**Mineur** · Mobile · grille §6.3 · E2, accueil du prototype · mobile · Effort S

Les boutons d'action (`h-control`, 40 px) passent le seuil de 24 px de WCAG 2.5.8, mais restent sous les 44 px recommandés pour le doigt. Le cas qui compte est « Résoudre », l'action principale du détail, tapée à chaque demande traitée.

![E2, mobile : « Résoudre » et la réponse en bas d'écran](captures/e2-mobile.png)

**Recommandation** : en mobile, une hauteur de contrôle de 44 px (token `--spacing-control` surchargé sous `md`), au moins pour « Résoudre » et le champ de réponse.

## Points forts

- **Contrastes** : aucun texte sous 4,5:1, badges de statut compris.
- **Statuts libellés** : « À traiter » est toujours écrit, jamais porté par la seule couleur.
- **Clavier** : chaque élément atteint par la touche Tab montre un focus visible, sans piège.
- **Mobile repensé** : cartes au lieu du tableau, barre d'onglets et bouton « + » dans la zone du pouce, « Résoudre » collé en bas du détail.
- **Indicateurs avec repère** : « 2 h 10, objectif 4 h », « +5 depuis hier » ; un chiffre seul ne dirait pas s'il est bon.

## Non vérifié

- Lecteur d'écran (VoiceOver, NVDA) et zoom à 200 %.
- États vide (file sans demande), de chargement et d'erreur : le prototype ne les simule pas encore.
- Création d'une demande : l'écran n'existe pas encore dans le prototype.
- Le panneau « Scénarios », habillage du prototype et non du produit, est hors périmètre.

## Méthode

Contrôles automatiques (`audit.mjs`, résultats en annexe), relecture des captures avec la grille d'audit du skill `ui-audit` (usage, composition, accessibilité, mobile, états, contenu), lecture des sources des pages pour confirmer AUD-01 et AUD-02. Les identifiants `AUD-NN` ne changent pas d'un passage à l'autre.
