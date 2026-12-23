# CONTEXTE · Orbe

Mémoire du projet de specs UI. À lire en premier à chaque reprise, à mettre à jour à la fin de chaque étape.
Moins de 200 lignes : renvoyer vers les sources plutôt que recopier. Dernière mise à jour : 18/12/2026.

## État

Projet d'exemple de specfirst (`examples/orbe/`) : sources seules, site construit en CI. Non publié en artifact.

- **Emplacement** : dossier `examples/orbe/` du dépôt `fpasquet/specfirst`
- **Publication** : site statique, construit par `scripts/build-example.mjs`

| Fonctionnalité | Sources | Écrans | Itération | Statut |
|---|---|---|---|---|
| Propositions et décision | `propositions.html` | écran représentatif (file des demandes) | — | Décision du 18/12/2026 |
| Demandes | `sources/demandes/` | E1–E2 | 1 | Validé |

- **Implémentation** : statut suivi dans `feature.json` → status (`site.json` → implementation) ; E1 livré, E2 en écart
- **Validation** : E1 et E2 validés le 18/12/2026 par Nora L. (responsable support), inscrits par `validate.mjs` dans `feature.json` → validation ; un écran modifié ensuite est à revalider

**Prochaine étape** : fonctionnalité « Réponses » (réponse au client et modèles de réponse), puis câblage du parcours « Traiter une demande » dans le prototype.

## Décisions

- 18/12/2026 · Proposition A : disposition « Pilotage », thème « Sobre » (`propositions.html#decision`, `tokens.css`)
- 18/12/2026 · La file s'ouvre sur « À traiter » (règle 1, E1)

## Hypothèses en cours

- Une seule équipe support ; pas de file séparée pour les comptes professionnels en V1 (point ouvert, E1)

## Identité et disposition

- **Thème** : « Sobre », dans `tokens.css` (clair, bleu `#2554c7`, Public Sans et JetBrains Mono, densité moyenne). Thème sombre : bloc `.dark` de `tokens.css` (mêmes tokens, autres couleurs ; classe `dark` sur la racine).
- **Classes des composants** : suites d'utilitaires du catalogue (`tailwind.md` §6 du skill `ui-specs`).
- **Disposition** : barre latérale à sections, indicateurs en tête de la file, tableau des demandes ; le détail s'ouvre en page.
- **Coquilles** (`sources/shared/shells.html`) : `tpl-shell-desktop` (barre latérale, zone principale), `tpl-shell-mobile` (en-tête, onglets du bas).
- **Polices** (`feature.json` → `fonts`) : Public Sans 400 à 700, JetBrains Mono 400 et 500

## Personas et fil rouge

- Inès B. : agente support, traite la file de l'équipe
- Exemple suivi : la demande #4821 de Camille Roux, qui n'a pas reçu son remboursement après un retour

## Faits du fil rouge (chaînes exactes)

- Identifiants : demande `#4821`, objet « Remboursement non reçu après retour », cliente « Camille Roux »
- Libellés : statuts « À traiter », « En cours », « En attente client », « Résolue »
- Chiffres de la file : « À traiter » 24 (+5 depuis hier), « En cours » 31, « En attente client » 9, délai de 1re réponse 2 h 10 (objectif 4 h)

## Inventaire (référence de numérotation)

| ID | Écran | États (ancres) | Fonctionnalité | Statut |
|---|---|---|---|---|
| E1 | Liste des demandes | `#e1` | demandes | Livré |
| E2 | Détail d'une demande | `#e2` | demandes | Écart : notes internes absentes de l'historique |

Nouveaux écrans : numéro libre suivant (E3) ou lettre pour un état (`E2b`).

## Conventions propres au projet

- Écrans modèles à copier : `020-e1.mdx` et ses maquettes `e1/desktop.html`, `e1/mobile.html` (liste avec indicateurs et onglets), `030-e2.mdx` et ses maquettes `e2/desktop.html`, `e2/mobile.html` (détail avec historique)
- Sources en MDX, sauf les maquettes : en-tête `000-header.mdx`, règles `010-regles.mdx`, points ouverts `040-ouverts.mdx`, journal `050-journal.mdx`

## Points ouverts (résumé)

- Confirmer avant de résoudre une demande ? · Support · E2
- File séparée pour les comptes professionnels ? · Produit · E1
