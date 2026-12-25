# Test utilisateur · Nom du produit · Fonctionnalité

12/03/2027 · sur place ou en visio · animation : prénom, observation : prénom · support : parcours cliquable des specs (desktop) ou application de recette

## Objectifs

1. Question à laquelle la séance doit répondre, tirée du brief : « Les conseillers retrouvent-ils une demande sans la chercher ? »
2. …

## Participants

| Participant | Profil | Appareil | Habitudes |
|---|---|---|---|
| P1 | Conseillère, trois ans dans le service | ordinateur | traite des demandes tous les jours |
| P2 | … | … | … |

Recrutement : comment, par qui. Consentement recueilli avant la séance et gardé hors du dépôt. Aucun nom ici : seulement P1, P2…

## Accueil (à lire)

« Merci de votre participation. Nous testons une nouvelle interface, pas vous : il n'y a pas de mauvaise réponse, et ce qui vous gêne nous intéresse le plus. Dites à voix haute ce que vous cherchez, ce que vous pensez et ce qui vous surprend. Pendant les tâches, je ne pourrai pas vous aider. Certains éléments ne réagiront pas : c'est une maquette. Vous pouvez arrêter à tout moment. »

## Tâches

| Tâche | Scénario (à lire) | Départ | Réussie si | Arrivée | Limite |
|---|---|---|---|---|---|
| T1 | « Camille Roux attend un remboursement : retrouvez sa demande et répondez-lui. » | E1 | une réponse est écrite dans la demande de Camille Roux | E2 | 4 min |
| T2 | … | … | … | … | … |

Après chaque tâche : « De 1 (très difficile) à 7 (très facile), cette tâche était… »

## Fin de séance

Questionnaire, réponses de 1 (pas du tout d'accord) à 5 (tout à fait d'accord), dans cet ordre (System Usability Scale de John Brooke, traduction de travail) :

1. Je pense que j'aimerais utiliser ce produit fréquemment.
2. J'ai trouvé ce produit inutilement complexe.
3. J'ai trouvé ce produit facile à utiliser.
4. Je pense que j'aurais besoin de l'aide d'un technicien pour pouvoir utiliser ce produit.
5. J'ai trouvé que les différentes fonctions de ce produit étaient bien intégrées.
6. J'ai trouvé qu'il y avait trop d'incohérences dans ce produit.
7. J'imagine que la plupart des gens apprendraient très vite à utiliser ce produit.
8. J'ai trouvé ce produit très lourd à utiliser.
9. Je me suis senti très en confiance en utilisant ce produit.
10. J'ai dû apprendre beaucoup de choses avant de pouvoir utiliser ce produit.

Puis : « Qu'est-ce qui vous a plu ? », « Qu'est-ce qui vous a gêné ? ».

## Notes

Pendant la séance, dans `observations.csv` (une ligne par participant et par tâche) et `sus.csv` (une ligne par participant). Ensuite, `results.mjs` en tire `resultats.md`.
