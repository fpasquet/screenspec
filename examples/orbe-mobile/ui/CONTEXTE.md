# CONTEXTE · Orbe mobile

Mémoire du projet de specs UI. À lire en premier à chaque reprise, à mettre à jour à la fin de chaque étape.
Moins de 200 lignes : renvoyer vers les sources plutôt que de recopier. Dernière mise à jour : 22/12/2026.

## État

Projet d'exemple de specfirst (`examples/orbe-mobile/`) : sources seules, site construit en CI. Non publié en artifact.

- **Emplacement** : dossier `examples/orbe-mobile/` du dépôt `fpasquet/specfirst`
- **Publication** : site statique, construit par `scripts/build-example.mjs`
- **Cible** : application mobile (iOS, Android) (`sources/site.json` → `platform` ; formats et conventions : `plateformes.md` du skill `ui-specs`)
- **Brief** : `sources/brief.mdx` (contexte, objectifs, périmètre, contraintes), sur l'accueil du site

| Fonctionnalité | Sources | Écrans | Itération | Statut |
|---|---|---|---|---|
| Demandes | `sources/demandes/` | E1–E2 | 1 | En relecture |

- **Implémentation** : pas commencée

**Prochaine étape** : trancher les points ouverts (déverrouillage biométrique, tablette en V1), puis l'onglet « Infos » de E2 en état à part (`E2b`).

## Décisions

- 22/12/2026 · Même identité que l'outil web d'Orbe (`tokens.css` repris de `examples/orbe/ui/`, proposition A, thème « Sobre »)
- 22/12/2026 · Un seul design pour iOS et Android ; variante Android pour E2 seulement (retour, onglets, bouton flottant)

## Hypothèses en cours

- Les agents utilisent l'application en astreinte et en déplacement, pas pour traiter toute la file (E1, E2)

## Identité et disposition

- **Thème** : « Sobre », dans `tokens.css` (clair, bleu `#2554c7`, Public Sans et JetBrains Mono, densité moyenne). Thème sombre : bloc `.dark` de `tokens.css` (mêmes tokens, autres couleurs ; classe `dark` sur la racine).
- **Classes des composants** : suites d'utilitaires du catalogue (`tailwind.md` §6 du skill `ui-specs`).
- **Disposition** : barre d'onglets en bas (Demandes, Clients, Alertes, Réglages), grand titre, détail en écran poussé ; sur tablette, liste et détail côte à côte.
- **Coquilles** (`sources/shared/shells.html`), celles des formats de la cible : `tpl-shell-mobile` (barre d'état, grand titre, onglets, indicateur d'accueil), `tpl-shell-tablet` (barre d'état, contenu en deux colonnes, onglets).
  - `data-nav` : demandes, clients, alertes, reglages
  - `data-zone` : action (bouton « + » du grand titre)
- **Éléments du système** (`sources/shared/components.html`) : barre d'état et indicateur d'accueil (iOS), barre d'état et barre de gestes (Android).
- **Polices** (`feature.json` → `fonts`) : Public Sans 400 à 700, JetBrains Mono 400 et 500

## Personas et fil rouge

- Inès B. : agente support, d'astreinte le week-end
- Exemple suivi : la demande #4821 de Camille Roux, qui n'a pas reçu son remboursement après un retour

## Faits du fil rouge (chaînes exactes)

- Identifiants : demande `#4821`, objet « Remboursement non reçu après retour », cliente « Camille Roux »
- Libellés : statuts « À traiter », « En cours », « En attente client », « Résolue » ; geste « Prendre »
- Chiffres de la file : « À traiter » 24, « En cours » 31, « En attente » 9 ; mise à jour à 9:38

## Inventaire (référence de numérotation)

| ID | Écran | États (ancres) | Formats | Statut |
|---|---|---|---|---|
| E1 | Liste des demandes | `#e1` | tablette, mobile | En relecture |
| E2 | Détail d'une demande | `#e2` | mobile (iOS, Android) | En relecture |

## Conventions propres au projet

- Écrans modèles : `020-e1.mdx` (tablette et mobile), `030-e2.mdx` (variante Android, `e2/android-mobile.html`)
- Un écran poussé s'écrit en entier (sans coquille), avec `data-use="status-bar"` et `data-use="home-indicator"`

## Points ouverts (résumé)

- Déverrouiller par Face ID ou empreinte ? · Sécurité
- Tablette dès la V1 ? · Produit · E1
