# Modèles de repli

Structures à employer **seulement quand l'équipe n'a aucun modèle** pour ce type de ticket, ni dans l'outil ni dans le dépôt (`outils.md`). Un modèle de l'équipe, même succinct, passe toujours devant. Ne lire que la section du type.

Les titres de section suivent la langue de l'équipe. Une section sans contenu se retire, sauf les critères d'acceptation. Ce qui n'est pas connu s'écrit « inconnu » : ni version, ni fréquence, ni cause inventées.

## Sommaire

1. Bug
2. Tâche technique
3. Fonctionnalité
4. Signalement de faille (privé)

## 1. Bug

Un comportement constaté qui s'écarte de l'attendu. Titre : le symptôme, là où il se voit (« L'export CSV des demandes est vide quand un filtre est actif »), pas la cause supposée.

```markdown
## Constat
Ce qui se passe, en une ou deux phrases.

## Étapes pour reproduire
1. Depuis un état connu : compte ou rôle, données, adresse.
2. …

## Attendu

## Obtenu

## Environnement
Version ou commit, environnement (production, recette, local), navigateur ou système, rôle concerné.

## Fréquence et impact
Toujours ou parfois ; qui est touché ; contournement s'il y en a un.

## Traces
Erreurs, extraits de journaux, captures, nettoyés : ni secret, ni donnée personnelle.

## Critères d'acceptation
- [ ] Les étapes ci-dessus donnent le résultat attendu.
- [ ] Un test reproduit le cas et passe.
```

Un bug qui ne se reproduit pas le dit dans « Étapes pour reproduire », avec ce qui a été essayé. Une faille de sécurité n'est pas un bug ordinaire : section « Faille de sécurité » de `SKILL.md`.

## 2. Tâche technique

Un travail dont le but n'est pas un changement visible : refactorisation, mise à jour de dépendance, outillage, CI, performance, dette. Titre : l'action et sa cible (« Passer la bibliothèque de dates en version 4 »).

```markdown
## Contexte
Pourquoi maintenant : dette, fin de support, incident, mesure.

## Proposition
Ce qui change, et ce qui ne change pas.

## Impact
Parties du code, équipes ou utilisateurs touchés ; changement visible ou non ; migration de données.

## Risques et retour arrière
Ce qui peut casser, et comment revenir en arrière.

## Vérification
Comment savoir que c'est fait sans régression : tests, contrôles, mesure avant et après.

## Critères d'acceptation
- [ ] …
```

Selon la nature de la tâche :

- **dette** : une section « Coût de ne rien faire » après le contexte ;
- **performance** : la mesure actuelle, la cible chiffrée et la façon de mesurer, dans « Vérification » ;
- **mise à jour de dépendance** : versions de départ et d'arrivée, et changements cassants relevés dans son journal des versions.

## 3. Fonctionnalité

Un besoin nouveau, ou l'évolution d'un comportement existant, hors des specs : les écrans spécifiés viennent du lot d'`ui-specs` ou de `requirements-doc`, pas de ce modèle. Titre : le besoin, du point de vue de l'utilisateur (« Filtrer les demandes par conseiller »).

```markdown
## Besoin
Qui, quoi, pour quoi, en une phrase (« En tant que…, je veux…, afin de… » si l'équipe l'emploie).

## Règles
Règles fonctionnelles, cas limites, droits.

## Hors périmètre
Ce que ce ticket ne fait pas.

## Maquettes ou specs
Lien vers l'écran, s'il existe.

## Critères d'acceptation
- [ ] …
```

## 4. Signalement de faille (privé)

Le corps du signalement envoyé par le canal privé (section « Faille de sécurité » de `SKILL.md`), jamais celui d'un ticket public. Titre : la faille en quelques mots, sans charge utile.

```markdown
## Composant et versions touchées

## Impact
Ce qu'un attaquant obtient (lecture, écriture, exécution, élévation de droits), et sur quelles données.

## Conditions
Authentifié ou non, rôle requis, configuration nécessaire.

## Reproduction
Le plus petit chemin qui montre la faille.

## Gravité proposée
Faible, moyenne, haute ou critique, ou score CVSS si l'équipe l'emploie, avec la raison.

## Correctif ou contournement envisagé
```
