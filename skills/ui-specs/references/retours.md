# Retours de relecture

Ce document décrit le traitement des retours de relecture (étape 5 du `SKILL.md`), d'où qu'ils viennent :

- **commentaires de l'artifact** claude.ai : les lire avec les outils de commentaires de l'agent s'il en a, sinon la personne les colle dans la conversation ;
- **commentaires de la PR** de specs, sur les lignes des sources ou dans la conversation de la PR (`gh api repos/<dépôt>/pulls/<n>/comments` et `…/issues/<n>/comments`) ;
- **texte** collé dans la conversation : compte rendu de réunion, mail, notes.

Un retour désigne son objet par un identifiant (écran ou état : `E3`, `E3b` ; règle : `DEMA-01`), par la ligne commentée d'une source, ou par le texte visé. Pour les traiter :

1. **Ne lire que les retours**, puis les seuls fichiers sources qu'ils désignent ; jamais de relecture des pages construites. Un retour qui ne désigne rien de précis : demander où, plutôt que de chercher.
2. **Correction** claire et compatible avec les règles et décisions : l'appliquer dans la source. Correction ambiguë, ou qui contredit une règle, une décision de `CONTEXTE.md` ou un autre écran : la poser à la personne (outil de questions, choix fermés) plutôt que d'improviser.
3. **Question** : y répondre dans la conversation ; si elle appelle une décision, l'ajouter aux points ouverts de la fonctionnalité (et à `CONTEXTE.md`) avec une recommandation.
4. Une itération par série de retours : entrée au journal de la fonctionnalité qui résume les retours traités et leur auteur, reconstruire, capturer les écrans touchés (`--ids`), republier les pages modifiées.
5. **Répondre par un tableau** `Retour | Suite donnée | Écran` (corrigé, question posée, point ouvert, non retenu et pourquoi). Pour des commentaires d'artifact ou de PR, proposer d'y répondre et de les marquer résolus, avec l'accord de la personne.
6. **Validation** : un retour qui valide un écran (« E2 validé », case cochée dans le résumé de la PR) s'inscrit avec `validate.mjs`, au nom de la personne qui l'a donné, une fois ses corrections faites (`redaction-specs.md` §7). Un écran sans retour n'est pas validé pour autant : le demander.

Un retour sur un écran déjà livré (statut d'implémentation) suit la boucle de l'étape 7 : il change aussi le code, ou devient un écart.
