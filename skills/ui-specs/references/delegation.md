# Répartir le travail entre modèles

Écrire ou modifier du HTML d'écran, appliquer une décision, extraire du texte : c'est de l'exécution, qui ne demande pas le modèle le plus capable. Quand l'agent permet de choisir le modèle d'un sous-agent (paramètre `model` de l'outil Agent dans Claude Code, par exemple), répartir ainsi :

| Rôle | Modèle | Tâches |
|---|---|---|
| Conception et décision | modèle principal de la session | Cadrage, inventaire, **fiches d'écran**, relecture des planches avec la grille de `qualite-ui.md`, dialogue et questions, `CONTEXTE.md`, publication |
| Rédaction | modèle intermédiaire (Sonnet chez Claude) | Écrire les fichiers d'écran d'une fonctionnalité à partir des fiches ; appliquer des retours ou des décisions dans les sources ; mutualiser un composant |
| Exécution mécanique | modèle rapide (Haiku chez Claude) | Lancer `build.mjs` et `capture.mjs` et rapporter les alertes ; corriger une pastille ou un lien signalé ; extraire en texte brut les points ouverts, journaux ou inventaires ; renommer en série |

**Pourquoi un modèle intermédiaire pour rédiger** : écrire un écran demande de composer une mise en page soignée et de rester fidèle à la fiche, au fil rouge et à la grille de qualité. Un modèle rapide y perd en finition et oblige à des allers-retours qui coûtent plus que l'écart de prix. Il reste le bon choix pour ce qui ne demande aucun jugement de mise en page : lancer les scripts, extraire, renommer, corriger une pastille ou un lien signalé.

**Fiche d'écran** : ce que le modèle principal transmet au rédacteur, en 10 à 20 lignes par écran. Elle contient l'ID et les ancres de chaque état, l'objectif et l'usage dominant, le point focal, le contenu exact (faits du fil rouge), les composants et l'écran modèle à reprendre, les annotations à écrire (règle, condition, renvoi), les liens Depuis / Ensuite, et la portée mobile. Plus la fiche est précise, moins le rédacteur a besoin de contexte, et plus il peut être léger.

Le rédacteur ne décide pas : face à une ambiguïté ou à un manque dans la fiche, il pose la question dans son compte rendu au lieu d'improviser. Le modèle principal relit toujours les planches avant de publier ; un défaut de conception revient au rédacteur avec une consigne précise.
