# CONTEXTE · {{Produit}}

Mémoire du projet de specs UI. À lire en premier à chaque reprise, à mettre à jour à la fin de chaque étape.
Moins de 200 lignes : renvoyer vers les sources plutôt que de recopier. Dernière mise à jour : {{JJ/MM/AAAA}}.

## État

Site construit dans `site/`, publié {{comme un seul artifact : URL | sur un site statique : URL | les deux}} (aussi dans `sources/site.json` → `artifact`, `url`).

- **Emplacement** : {{`specs/` de l'application <dépôt> (PR de specs, puis PR de code empilée) | dépôt de specs <dépôt>, dossier <projet>}}
- **Publication** : {{artifact | site statique, déployé par la CI (preview par PR) | les deux}}
- **Cible** : {{site ou application web responsive | application mobile (iOS, Android) | application desktop (macOS, Windows, Linux)}} (`sources/site.json` → `platform` ; formats et conventions : `plateformes.md` du skill `ui-specs`)
- **Brief** : `sources/brief.mdx` (contexte, objectifs, périmètre, contraintes), sur l'accueil du site : ne pas le recopier ici

| Fonctionnalité | Sources | Écrans | Itération | Statut |
|---|---|---|---|---|
| Propositions et décision | `propositions.html` | écran représentatif | — | Décision du {{date}} |
| {{nom}} | `sources/{{feature}}/` | E1–E3 | 1 | En relecture |

- **Implémentation** : {{pas commencée | statut suivi dans `feature.json` → status (`site.json` → implementation), dépôt de l'application : …}}

**Prochaine étape** : {{ce qui doit être fait ensuite, et par qui}}

## Décisions

- {{date}} · {{décision}} ({{où elle est reportée : règle, écran}})

## Hypothèses en cours

- {{hypothèse}} ({{écrans concernés}})

## Identité et disposition

- **Thème** : {{nom}}, dans `tokens.css` ({{luminosité, couleur principale, polices, densité}}).
- **Classes des composants** : {{suites d'utilitaires du catalogue (`tailwind.md` §6 du skill `ui-specs`) | daisyUI <version>, déclaré dans `sources/site.json` (`tailwind.md` §9)}}.
- **Disposition** : {{structure : navigation, organisation des écrans}} ; interactions : {{raccourcis, panneaux…}}.
- **Coquilles** (`sources/shared/shells.html`), celles des formats de la cible : `tpl-shell-desktop` ({{contenu}}), `tpl-shell-mobile` ({{contenu}}).
  - `data-nav` : {{liste des identifiants}}
  - `data-zone` : {{liste des zones retirables}}
- **Polices** (`feature.json` → `fonts`) : {{URL Google Fonts}}

## Personas et fil rouge

- {{Nom}} : {{rôle, droits}}
- Exemple suivi : {{projet, objets, identifiants, dates}}, à garder cohérent d'un écran à l'autre.

## Faits du fil rouge (chaînes exactes)

Tout ce qu'un écran doit reprendre à l'identique : un agent ne doit jamais avoir à chercher ces valeurs dans les sources.
- Identifiants : {{tickets, sessions, PR, commandes…}}
- Libellés et canaux : {{label, statut, canal Slack…}}
- Chronologie : {{qui fait quoi, quand (date, heure)}}
- Réglages : {{règles, limites, abonnements…}}

## Inventaire (référence de numérotation)

| ID | Écran | États (ancres) | Fonctionnalité | Statut |
|---|---|---|---|---|
| E1 | {{écran}} | `#e1a` {{état}}, `#e1b` {{état}} | {{feature}} | Fait (it. 1) |

Nouveaux écrans : prochain numéro libre, ou une lettre (`E5c`).

## Conventions propres au projet

- Écrans modèles à copier : {{fichier → ce qu'il montre (panneau, page à onglets, conversation…)}}
- Composants partagés (`sources/shared/components.html`) : {{tpl-… → rôle, slots}}
- {{motifs de calque, badges, vocabulaire technique repris}}

## Préférences


## Points ouverts (résumé)

- {{question}} · {{qui tranche}} · {{écrans}}
