# Tests avec des utilisateurs

Le skill prépare la séance et en dépouille les notes. La séance, une personne de l'équipe la mène, avec de vraies personnes : un agent peut faire un parcours à blanc (SKILL, « Parcours à blanc »), pas un test utilisateur.

## 1. Quand et sur quoi

- **Avant de développer** : le parcours cliquable des specs (`<projet>/ui/site/<fonctionnalité>/parcours.html`, skill `ui-specs`), au format des participants (desktop, téléphone). Seul ce qui est maquetté se teste : choisir des tâches que le parcours permet de finir. Le build signale un écran qu'aucun clic n'atteint.
- **Pendant ou après** : l'application de recette, avec des comptes de test et des données fictives. Jamais la production.
- **Avant chaque séance**, un parcours à blanc corrige ce qui gênerait tout le monde et désigne ce qu'il faut observer de près.

## 2. Objectifs

Deux ou trois questions auxquelles la séance doit répondre, tirées des objectifs du brief (`brief.mdx`) et des points ouverts : « Les conseillers retrouvent-ils une demande sans la chercher ? ». Une question qu'aucune tâche ne permet d'observer sort du test.

## 3. Participants

- Des utilisateurs réels, ou des personnes qui leur ressemblent (métier, appareil, habitudes). Ni l'équipe, ni ses proches.
- Cinq par profil suffisent pour voir la plupart des difficultés importantes. Au-delà, une deuxième séance après corrections apprend davantage.
- **Consentement** avant la séance : objet du test, ce qui est noté, enregistrement éventuel, droit d'arrêter à tout moment. Le formulaire reste chez l'équipe, hors du dépôt.
- **Pseudonymes** (P1, P2…) partout : protocole, notes, synthèse. Ni nom, ni e-mail, ni enregistrement dans le dépôt. La table des correspondances, s'il en faut une, reste hors du dépôt et se détruit après la synthèse. `results.mjs` signale un participant qui n'est pas noté P1, P2…

## 4. Tâches

Trois à cinq, pour 30 à 45 minutes de séance. Pour chacune :

- **le scénario**, lu au participant : un contexte et un but, dans ses mots, sans les libellés de l'interface (« Camille Roux attend un remboursement : retrouvez sa demande et répondez-lui », pas « Ouvrez la demande #4821 ») ;
- **le départ** : l'écran ou l'adresse où elle commence ;
- **le critère de réussite**, que le participant ne connaît pas, et l'écran d'arrivée ;
- **une limite de temps**, au-delà de laquelle la tâche est un échec.

Même ordre pour tous, sauf si une tâche aide la suivante : alterner alors l'ordre d'un participant à l'autre.

## 5. Mener la séance

- **Accueil** : on teste l'interface, pas la personne ; il n'y a pas de mauvaise réponse ; penser à voix haute. Le texte à lire est dans le protocole.
- **Pendant une tâche**, ne pas aider, ne pas montrer, ne pas approuver. Relances neutres seulement : « Qu'attendez-vous ici ? », « Que feriez-vous maintenant ? ». À la limite de temps, noter l'échec et passer à la suite.
- **Après chaque tâche** : « De 1 (très difficile) à 7 (très facile), cette tâche était… ».
- **À la fin** : le questionnaire SUS, puis « Qu'est-ce qui vous a plu ? » et « Qu'est-ce qui vous a gêné ? ».
- Deux rôles quand c'est possible : l'animateur anime, l'observateur note.

## 6. Noter

`observations.csv`, une ligne par participant et par tâche :

| Colonne | Contenu |
|---|---|
| `participant` | P1, P2… |
| `tache` | T1, T2… comme dans le protocole |
| `resultat` | `réussite` : critère atteint sans aide ; `partielle` : atteint après un détour important ou une relance ; `échec` : abandon, limite de temps ou aide |
| `temps` | durée de la tâche, en secondes ou en `m:ss` |
| `facilite` | réponse de 1 à 7 après la tâche |
| `ecran` | où le participant a bloqué ou hésité (`e2`), toujours écrit de la même façon ; vide sinon |
| `observation` | ce qui s'est vu, sans l'interpréter : « cherche la réponse dans l'historique » |
| `citation` | mot pour mot, courte |

Une seconde observation sur la même tâche prend une ligne de plus, sans résultat. Le séparateur peut être la virgule ou le point-virgule (tableur en français).

`sus.csv`, une ligne par participant : `participant`, puis `q1` à `q10`, réponses de 1 (pas du tout d'accord) à 5 (tout à fait d'accord).

## 7. Questionnaire SUS

Le System Usability Scale de John Brooke : dix affirmations, dans le modèle de protocole (traduction de travail ; pour une étude publiée, préférer une traduction validée). `results.mjs` en tire un score sur 100 par participant. 68 est la moyenne usuelle, et au-delà de 80 l'utilisabilité perçue est très bonne. Sur un parcours de maquettes, le score juge un aperçu : le comparer d'une séance à l'autre plutôt qu'à un seuil.

## 8. Dépouiller et synthétiser

1. `node <skill>/scripts/results.mjs <projet>/audit/tests/<séance>` écrit `resultats.md` et `resultats.json` : par tâche, réussites, réussites partielles et échecs (« 3/5 »), temps médian des réussites, facilité médiane ; par écran, les participants qui y ont bloqué ou hésité et leurs observations ; le score SUS.
2. **La synthèse** (`synthese.md`, modèle `templates/synthese-test.md`) :
   - en bref, la réponse à chaque objectif ;
   - les constats `UT-NN`. Chacun a un titre qui énonce le problème, sa gravité (`grille-audit.md` §2), ses tâches, ses écrans et ses participants (« 3/5 »). Il dit ce qui a été observé, avec une citation, puis la recommandation ;
   - les points forts et les limites.
3. Les chiffres se lisent comme des tendances : « 3/5 », jamais « 60 % ». Une difficulté vue chez deux participants mérite un constat. Une difficulté vue chez un seul en mérite un s'il est bloquant.
4. Les identifiants `UT-NN` ne changent pas. Une deuxième séance continue la numérotation et dit, pour chaque constat déjà connu, s'il est résolu.

## 9. Revenir aux specs

Avec l'accord de la personne :

- un constat qui demande une décision devient un **point ouvert** de la fonctionnalité (`NNN-ouverts.mdx` : question, réponse recommandée, à trancher par, écrans) ;
- une correction décidée devient une **évolution des specs** (skill `ui-specs`), qui cite `UT-NN` dans son journal.

Les notes, les citations et les résultats restent dans `<projet>/audit/tests/`, jamais dans les specs.
