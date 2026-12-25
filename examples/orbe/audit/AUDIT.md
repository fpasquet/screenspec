# AUDIT.md · Orbe

Mémoire de l'audit, lue en premier à chaque reprise. Le détail est dans `rapport.md` et `checks.md`.

## Cadrage

- **Interface** : maquettes des specs de la fonctionnalité « Demandes » (`examples/orbe/ui/site`, construit par `npm run example`), chaque état seul et à son format, comme dans le parcours cliquable
- **Accès** : fichiers locaux, sans connexion
- **Utilisateurs et usage dominant** : conseillères du support, au bureau (desktop) et en déplacement (mobile) ; trier la file et traiter une demande
- **Objectif** : relecture avant le test du parcours « Traiter une demande » avec deux conseillères
- **Pages** : E1 file des demandes, E2 détail d'une demande, en desktop et en mobile
- **Hors périmètre** : pages de documentation des specs (annotations, règles, journal), états pas encore maquettés

## Contrôles automatiques

- Dernier passage : 25/12/2026 · 0 bloquant · 5 à revoir
- Commande : `node skills/ui-audit/scripts/audit.mjs examples/orbe/ui/site --out examples/orbe/audit --screens 1`
- Faux positifs écartés : aucun

## Constats

| ID | Titre | Gravité | Statut |
|---|---|---|---|
| AUD-01 | Une demande ne s'ouvre pas au clavier | Majeur | à corriger |
| AUD-02 | La priorité n'a pas de nom en desktop | Majeur | à corriger |
| AUD-03 | Les libellés de la barre d'onglets font 11 px | Mineur | à corriger |
| AUD-04 | « Résoudre » fait 40 px de haut en mobile | Mineur | à corriger |
| AUD-05 | Le retour à la file n'est pas un lien | Mineur | à corriger |
| AUD-06 | Le détail n'a pas de titre de niveau 1 | Mineur | à corriger |

## Décisions

- 25/12/2026 : l'audit porte sur les maquettes des specs, état par état. Les constats restent ouverts dans l'exemple, pour que la galerie montre un audit et sa suite ; leur correction passera par les sources d'E1, d'E2, de la coquille mobile et par les tokens.

## Publication

- Galerie de la documentation : `audit/index.html` (`render.mjs`, à chaque déploiement)

## Prochaine étape

- Reporter AUD-01, AUD-02 et AUD-05 dans les sources d'E1 et d'E2, reconstruire, puis refaire l'audit avant le test du parcours.
