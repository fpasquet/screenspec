# Cycle de livraison d'un ticket

Préparer avant de coder, vérifier avant la revue, relire les specs face au code dans un contexte neuf, puis tirer les leçons de la revue. Chaque étape s'appuie sur ce que le dépôt déclare : la constitution (`AGENTS.md`, sections « Prêt » et « Terminé », skill `governance`), les specs (`ui-specs`), le registre des décisions (`requirements-doc`) et celui des apprentissages (`governance`). Ce qui manque au dépôt se saute, sans l'inventer.

## 1. Préparer

Après les vérifications de « Prendre un ticket » (SKILL.md), et avant d'écrire du code :

1. **La définition de prêt** de la constitution, si elle existe : chaque condition vérifiée, ou nommée comme manquante.
2. **Les specs du ticket** : pour chaque écran, sa source MDX (`<projet>/ui/sources/<feature>/NNN-<écran>.mdx`) avec ses règles `RF-…`, ses états et ses annotations ; le ticket n'en est qu'un résumé. Rien d'autre des specs.
3. **Les décisions** qu'il cite ou que ses écrans appliquent (`ADR-…`) : leur fichier dans `<projet>/requirements/decisions/`. Une décision encore proposée bloque : la signaler.
4. **Les apprentissages de son domaine** : l'index de `docs/learnings/README.md`, puis les seuls apprentissages du domaine ou des fichiers en jeu.
5. **Les questions, avant le plan.** Lister en une fois ce que les specs et le ticket laissent ouvert : un état dont le contenu manque, une règle ambiguë, un cas limite non décrit, un écart entre le ticket et les specs. Chaque question propose une réponse par défaut. Les poser à la personne, ou, pour une question de produit, aux personnes qui tiennent les specs. Ne pas trancher soi-même ce qui relève des specs.
6. **Le plan**, une fois les réponses connues : fichiers touchés et leurs dépendances, un test par règle (écrit d'abord, et qui échoue), cas limites, décision à proposer s'il y en a une. Attendre l'accord (« go ») avant d'écrire du code.

Une réponse qui change les specs s'y reporte dans la même PR (skill `ui-specs`, `developpements.md` §2 et §3).

## 2. Développer

Les critères forment la liste de travail. Un test par règle, écrit avant le code, qui cite l'identifiant de la règle dans son nom (`RF-DEMA-03 · rouvre une demande résolue`). Une règle qui a des exemples (« Étant donné …, quand …, alors … ») a un test par exemple ; si l'équipe écrit ses tests d'acceptation en Gherkin, `scenarios.mjs` du skill `ui-specs` en tire les scénarios, étiquetés par la règle. Une décision prise en codant s'écrit proposée dans le registre (`decisions.mjs --new`) ; un piège découvert, en apprentissage (`learnings.mjs --new`), dans la même PR.

## 3. Vérifier

Avant la revue, dans cet ordre :

1. **Les contrôles du dépôt** : la commande de la constitution (« Terminé »), sinon celle de `CONTRIBUTING.md`, d'un Makefile ou du `package.json`.
2. **Ce que les changements affaiblissent** : `node <skill>/scripts/verify.mjs` signale, ligne par ligne, un test désactivé ou isolé, un test supprimé, un fichier de test qui perd des assertions, une erreur de type ou de lint masquée, une erreur avalée, un `TODO` ajouté. Chaque ligne se corrige, ou se justifie dans la PR (un test supprimé avec la règle qu'il couvrait, un `@ts-expect-error` avec le ticket qui le retirera).
3. **Les registres**, s'ils existent :
   - `trace.mjs <projet>/ui --screen <écrans> --strict` (`ui-specs`) : chaque règle des écrans du ticket a un test qui la cite ;
   - `decisions.mjs <projet>/requirements --strict` (`requirements-doc`) : le code ne suit aucune décision proposée, remplacée ou abandonnée ;
   - `learnings.mjs --strict` (`governance`) : aucun apprentissage cité n'est inconnu.
4. **La définition de terminé**, condition par condition : remplie (où), ou non remplie (pourquoi).

## 4. Relire les specs face au code, dans un contexte neuf

L'agent qui a écrit le code le relit avec ses propres hypothèses. La relecture se fait donc dans un contexte qui ne les connaît pas : un sous-agent si l'agent en lance, sinon une nouvelle session.

Lui donner seulement :

- le ticket ;
- les sources MDX de ses écrans (règles, états, annotations) et les captures du ticket ;
- le diff de la branche (`git diff <base>...HEAD`) ;
- la consigne ci-dessous.

> Tu relis une implémentation face à ses specs. Pour chaque règle `RF-…` et chaque état des écrans fournis, dis s'il est implémenté, où (fichier et ligne), et quel test le prouve. Signale ce qui manque, ce qui diffère des specs (libellé, condition, cas limite) et ce que le code fait sans que les specs le décrivent. Ne propose pas de correctif. Réponds par un tableau : règle ou état, verdict (conforme, partiel, absent, différent, hors specs), preuve, remarque.

Reprendre son tableau sans le réécrire. Chaque écart se corrige dans le code, ou se tranche avec la personne puis s'inscrit dans les specs. Proposer ensuite le statut de chaque écran : `done` s'il est conforme, `change` s'il reste des états à développer, `gap` avec une note pour un écart accepté (`status.mjs`, skill `ui-specs`). L'agent propose ; la personne décide.

## 5. Rétro, après la revue

Quand une personne a relu la PR, ses remarques disent ce que la vérification n'a pas vu. La rétro en tire des propositions, sans rien appliquer.

1. **Lire les remarques de la revue** : commentaires et fils de la PR, avec l'accès de l'outil (`outils.md`). Garder celles qui ont donné lieu à une correction.
2. **Pour chacune**, chercher pourquoi la préparation ou la vérification ne l'a pas vue :
   - une règle ambiguë ou absente des specs ;
   - un apprentissage qui existait mais n'a pas été lu, ou qui n'existait pas ;
   - un contrôle qui aurait pu la voir (test, linter, `verify.mjs`, `trace.mjs`) ;
   - une règle de la constitution ignorée ou manquante.
3. **Proposer**, en un tableau (remarque, cause, proposition) :
   - un apprentissage (`learnings.mjs --new`), si le piège peut revenir ;
   - la règle des deux erreurs, si l'apprentissage existait déjà (`learnings.mjs --repeat`, skill `governance`) ;
   - un contrôle automatique, plutôt qu'une règle écrite, quand c'est possible ;
   - une précision des specs, pour une règle ambiguë (skill `ui-specs`).
4. **Vérifier chaque affirmation** sur sa source (commentaire, ligne du diff, règle) avant de la proposer : une rétro qui se trompe de cause ajoute une règle inutile.

La personne choisit ce qui s'applique ; chaque changement passe par sa propre PR, relue.
