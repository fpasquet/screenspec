# Audit · Nom du produit

Périmètre : espace client (site responsive), 6 pages · desktop 1440 × 900 et mobile 390 × 844 · 12/03/2027

## Synthèse

En trois à cinq phrases : ce que l'interface fait bien, les trois problèmes qui coûtent le plus aux utilisateurs, et l'effort pour les corriger. Écrire pour quelqu'un qui ne lira que ce paragraphe.

| Gravité | Constats |
|---|---|
| **Bloquant** | 2 |
| **Majeur** | 4 |
| **Mineur** | 5 |

## Priorités

1. **AUD-01 · Le paiement est impossible au clavier** (Bloquant, effort S) : une phrase sur l'effet et la correction.
2. **AUD-04 · Les erreurs de saisie ne disent pas quoi corriger** (Majeur, effort M) : …
3. **AUD-02 · …**

## Constats

### AUD-01 · Le paiement est impossible au clavier

**Bloquant** · Accessibilité · WCAG 2.1.1 · Panier, paiement · desktop · Effort S

Ce qu'on voit, où, et ce que cela empêche. Une mesure quand il y en a une (« contraste 2,3:1 au lieu de 4,5:1 »).

![Paiement, desktop : le bouton « Payer » n'est pas atteint à la touche Tab](captures/paiement-desktop.png)

**Recommandation** : la correction, assez précise pour être estimée et reprise dans un ticket.

### AUD-02 · Titre court qui énonce le problème

**Majeur** · Usage · grille §3 · Accueil · mobile · Effort M

…

## Points forts

- Ce qui marche et doit survivre à une refonte (avec une capture si besoin).

## Non vérifié

- Ce que cet audit n'a pas pu voir : pages derrière une connexion, lecteur d'écran, états d'erreur non reproduits…

## Méthode

Contrôles automatiques (`audit.mjs`, résultats en annexe), relecture des captures avec la grille d'audit (usage, composition, accessibilité, mobile, états, contenu), [tests à la main](#non-verifie) quand ils ont été faits. Les identifiants `AUD-NN` ne changent pas d'un passage à l'autre.
