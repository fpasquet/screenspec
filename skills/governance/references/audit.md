# Audit mensuel

Une fois par mois, trente minutes en équipe. L'audit garde la gouvernance vivante : des règles qui correspondent au code, des registres tenus, rien qui se contredise.

## 1. La partie automatique

```bash
node <skill>/scripts/audit.mjs
```

| Niveau | Ce qui est signalé |
|---|---|
| Problème | aucune constitution ; gabarit non rempli ou lien cassé dans un fichier de règles ; registre des apprentissages incohérent ; apprentissage cité mais inconnu |
| Signal d'alarme | constitution de plus de 150 lignes, règles d'un dossier de plus de 100 lignes ; pas de « Prêt » ou de « Terminé » ; `CLAUDE.md` qui ne renvoie pas à l'`AGENTS.md` voisin ; apprentissage répété sans règle ; registre sans nouvelle entrée depuis 60 jours (`--stale-days`) ; dernier audit il y a plus de 35 jours |
| Note | constitution de plus de 100 lignes, trous dans la numérotation, apprentissage sans « Où vérifier », registre ou guide encore absent |

`--strict` ne fait échouer la commande que sur un problème : la CI peut la lancer à chaque PR. Les signaux d'alarme se traitent à l'audit.

## 2. La partie relue

Ce qu'aucun script ne voit, et que l'agent prépare pour l'équipe :

1. **Règles périmées** : pour chaque règle, le code y correspond-il encore ? Une règle sur un dossier, une bibliothèque ou une commande qui n'existe plus se retire.
2. **Contradictions** : deux règles sur le même sujet, dans la constitution et un dossier, ou dans deux dossiers. Trancher dans une PR.
3. **Doublons d'outils** : une règle que le linter, les types ou la CI font déjà respecter se retire.
4. **Règles ignorées** : un apprentissage devenu règle qui revient encore (`Répétée le` récent) ; la reformuler ou la confier à un outil.
5. **Apprentissages devenus faux** : les relire depuis l'index, domaine par domaine ; les élaguer (`registres.md` §4).
6. **Registres muets** : s'il n'y a eu ni apprentissage ni décision depuis deux mois alors que les PR continuent, les PR ne les écrivent plus. En parler.

Présenter le tout en un tableau : constat, fichier, proposition. Rien ne se modifie sans l'accord de l'équipe ; les changements passent par une PR relue.

## 3. Clore l'audit

`audit.mjs --record` inscrit la date du jour dans « Dernier audit » de `docs/gouvernance.md`, commitée avec la PR de l'audit.

## 4. Signaux d'alarme et remèdes

| Signal | Remède |
|---|---|
| Constitution de plus de 150 lignes | Déplacer les règles d'un dossier dans son `AGENTS.md`, retirer ce qu'un outil fait respecter |
| La même correction donnée deux fois | Règle des deux erreurs (`registres.md` §3) |
| Registres muets depuis deux mois | Rappeler à la relecture des PR de vérifier leurs entrées |
| Un agent ignore une règle répétée | La reformuler, ou la confier à un outil (hook, linter, test) |
| Deux règles se contredisent | PR pour trancher |
| `CLAUDE.md` et `AGENTS.md` divergent | Un seul fichier de règles ; l'autre devient un lien |
