# AUDIT.md · Orbe

Mémoire de l'audit, lue en premier à chaque reprise. Le détail est dans `rapport.md` et `checks.md`.

## Cadrage

- **Interface** : prototype de la fonctionnalité « Demandes » (`examples/orbe/prototype/site`, construit par `npm run example`)
- **Accès** : fichiers locaux, sans connexion
- **Utilisateurs et usage dominant** : conseillères du support, au bureau (desktop) et en déplacement (mobile) ; trier la file et traiter une demande
- **Objectif** : relecture avant les tests utilisateurs du prototype
- **Pages** : accueil du prototype, E1 file des demandes, E2 détail d'une demande
- **Hors périmètre** : panneau « Scénarios » (habillage du prototype), specs construites (documents de travail)

## Contrôles automatiques

- Dernier passage : 19/12/2026 · 0 bloquant · 5 à revoir
- Commande : `node skills/ui-audit/scripts/audit.mjs examples/orbe/prototype/site --out examples/orbe/audit --screens 1`
- Faux positifs écartés : cibles de moins de 44 px du panneau « Scénarios » et des boutons de l'accueil du prototype (habillage)

## Constats

| ID | Titre | Gravité | Statut |
|---|---|---|---|
| AUD-01 | Une demande ne s'ouvre pas au clavier | Majeur | à corriger |
| AUD-02 | La priorité n'a pas de nom en desktop | Majeur | à corriger |
| AUD-03 | Les libellés de la barre d'onglets font 11 px | Mineur | à corriger |
| AUD-04 | Les boutons font 40 px de haut en mobile | Mineur | à corriger |

## Décisions

- 19/12/2026 : les constats restent ouverts dans l'exemple, pour que la galerie montre un audit et sa suite ; leur correction passera par les specs (E1, coquille mobile, tokens), puis par le prototype.

## Publication

- Galerie de la documentation : `audit/index.html` (`render.mjs`, à chaque déploiement)

## Prochaine étape

- Reporter AUD-01 et AUD-02 dans les specs d'E1, puis refaire l'audit après la reprise du prototype.
