# Rédiger les specs UI

Le document de specs sert deux publics. Le métier y valide le fonctionnement, les développeurs y trouvent ce qu'il faut construire. Chaque écran doit donc répondre à trois questions : à quoi il sert, d'où on y arrive et où on va ensuite, et quelles règles le gouvernent.

## Sommaire

1. Inventaire avant maquettes
2. Structure du document
3. Anatomie d'un écran
4. États à couvrir
5. Écrire les textes
6. Budgets
7. Itérer

## 1. Inventaire avant maquettes

**Le brief d'abord.** Le besoin compris au cadrage se résume dans `sources/brief.mdx`, depuis `templates/brief.mdx` (le skill `ui-directions` l'écrit à son cadrage : le relire et le compléter) : `## Contexte` (le produit, ses utilisateurs, le problème résolu), `## Objectifs` (ce qui doit être vrai à la livraison, vérifiable), `## Périmètre` (« - **Inclus** : … », « - **Exclus** : … ») et `## Contraintes` (délai, hébergement, conformité, outils existants), s'il y en a. Une page, moins de 250 mots : le détail va dans les écrans et les règles. Ce qui n'est pas tranché devient une hypothèse ou un point ouvert, pas une phrase vague du brief. L'accueil du site l'affiche ; le tenir à jour quand le périmètre ou les objectifs changent.

Avant de dessiner, proposer dans la conversation la liste des écrans et des parcours, puis la faire valider. Corriger une ligne de tableau coûte moins cher que de refaire une maquette.

```
| ID  | Écran                         | Objectif                              | États distincts            |
|-----|-------------------------------|---------------------------------------|----------------------------|
| E1  | Liste des demandes            | Prioriser la file du jour             | vide (E1a), standard (E1b) |
| E2  | Détail d'une demande          | Répondre et qualifier                 | standard, brouillon        |
| E3  | Nouvelle demande (téléphone)  | Saisir une demande reçue par appel    | formulaire, erreurs        |

Parcours : Traiter une demande : E1 → E2 → E1 · Saisir un appel : E1 → E3 → E2
Règles fonctionnelles connues : …
Questions avant de commencer : (2 ou 3 au maximum)
```

Pour les règles et les cas limites, demander ce qui manque vraiment (volumes, droits, cas d'erreur métier). Pour le reste, faire des hypothèses explicites : les lister sous l'inventaire, puis les reporter dans les annotations et les points ouverts du document à l'étape 3.

**L'inventaire validé fait référence** pour la numérotation et le découpage : le relire (section « À valider » des propositions, ou début du premier document) avant chaque nouvelle fonctionnalité, et ne jamais le reconstituer de mémoire. Un écran ajouté en cours de route prend une lettre (`E5c`) ou le numéro libre suivant, et l'inventaire est mis à jour.

**Demande en plusieurs fonctionnalités.** Quand la demande couvre plusieurs fonctionnalités (connexion, projets, sessions…), regrouper les écrans par fonctionnalité ou espace du produit, sans ordre de livraison (SKILL.md, étape 2) :

- un dossier de sources par fonctionnalité (`<projet>/ui/sources/connexion/`, `<projet>/ui/sources/sessions/`…), toutes avec le même `tokens.css` et les mêmes coquilles ;
- une numérotation **unique pour tout le projet** (E1 à E16 répartis entre les fonctionnalités), pour qu'un « E12 » cité dans un ticket ou une conversation ne soit jamais ambigu ;
- un lien « Depuis / Ensuite » vers un écran d'une autre fonctionnalité s'écrit comme les autres (`#e12`) : `build.mjs` le fait pointer vers la bonne page, et l'accueil du site relie les fonctionnalités ;
- l'inventaire présente les fonctionnalités comme des intertitres du tableau.

## 2. Structure du document

Celle de `templates/specs.html`, dans cet ordre :

1. **En-tête** : produit, titre de la fonctionnalité, badge d'itération et date, identité utilisée (lien `#identite`, qui mène à la page d'identité), contexte en deux ou trois phrases avec un **exemple fil rouge** (un cas concret suivi d'écran en écran : la demande #4821, l'article « … », le client « … »).
2. **Règles fonctionnelles** : encadré de règles courtes, chacune avec son point clé en gras. Uniquement les règles qui structurent l'interface (unicité, droits, limites, statuts, synchronisme). Citer les références (tickets, documents) quand la personne en donne. Le site numérote chaque règle par sa place (`RF-DEMA-01`), et les tests du code citent ce numéro : une nouvelle règle va à la fin de la liste, une règle abandonnée reste, marquée « Retirée ».

   **Exemples d'une règle**, facultatifs : quand une règle a des cas qui se discutent (statut, droit, limite, calcul), un à trois exemples en sous-puces, sous son texte, chacun d'une phrase « Étant donné …, quand …, alors … » (« Given …, when …, then … » pour des specs en anglais). Un exemple dit une situation, une action et un résultat visible, sans élément de code :

   ```markdown
   - **Une demande a un seul statut** : à traiter, en cours, en attente client, résolue. Seule une demande résolue peut être rouverte.
     - Étant donné une demande résolue, quand l'agent la rouvre, alors elle repasse « En cours ».
   ```

   Le métier les valide avec la règle ; les tickets les reprennent sous son critère, et `scenarios.mjs` en tire des scénarios Gherkin (`developpements.md` §4). Une règle évidente n'en a pas besoin.
3. **Parcours** : une ligne par parcours, écrans en pastilles cliquables reliées par des flèches. Le site ajoute au bout de chaque ligne un lien « Parcourir » vers le parcours cliquable, qui suit les `data-goto` des maquettes (`tailwind.md` §5).
4. **Navigation collante** : un lien par écran, puis Points ouverts et Journal.
5. **Écrans**, dans l'ordre du parcours principal.
6. **Points ouverts** : un tableau à quatre colonnes, dans cet ordre : question, réponse recommandée (appliquée dans les maquettes en attendant la décision, « — » s'il n'y en a pas), qui tranche, écrans concernés. Pas de colonne de numéro : l'extraction du cahier des charges lit les colonnes par leur en-tête. Un point **bloque** par défaut les écrans qu'il cite (le ticket de la fonctionnalité s'il n'en cite aucun) : leurs tickets ne sont pas prêts tant qu'il n'est pas tranché (`tickets.md` §2). Quand la réponse recommandée peut se développer telle quelle et s'ajuster ensuite, la finir par « (non bloquant) » : « Non en V1, un filtre suffit (non bloquant) ». Un point sans réponse recommandée bloque toujours.
7. **Journal des itérations**.

L'identité visuelle n'est pas une section d'une fonctionnalité : `build.mjs` génère `site/identite.html` depuis `tokens.css`, une page pour tout le site. Chaque token y est rangé sous le commentaire de groupe qui le précède (`/* Surfaces */`), avec son commentaire d'usage en fin de ligne, puis viennent les composants de base (boutons, champ, pastilles). Un commentaire d'usage court sur chaque token rend la page utile. La même identité donne la référence design `site/design-system/`, où chaque composant partagé (`<template id="tpl-…">` de `sources/shared/`) a sa fiche : le commentaire qui le précède la nomme et la décrit (`<!-- Coquille mobile : barre du haut + barre d'onglets en bas -->`).

## 3. Anatomie d'un écran

Un état d'écran est une source MDX, `sources/<feature>/NNN-<id>.mdx`, et ses maquettes, `<id>/desktop.html` et `<id>/mobile.html` (format : en-tête de `scripts/mdx.mjs`) :

```
frontmatter      : id (e3b) · title qui décrit l'état (« Nouvelle demande : erreurs de saisie ») · badge Nouveau / Modifié / Existant
                   from : Depuis … (liens) · next : Ensuite … (liens, avec l'action qui y mène)
note             : 1 à 3 phrases. Ce que voit l'utilisateur et pourquoi l'écran est conçu ainsi.
<Frame desktop>  : e3b/desktop.html, cadre 1280 × 820
<Frame mobile>   : e3b/mobile.html, cadre 390 × 844, à gauche des annotations
## Annotations   : liste numérotée, un numéro par pastille de la maquette, + paragraphe « **Mobile** : … » si le mobile diffère
```

**Variantes de disposition** : quand l'organisation d'un écran fait débat, le maquetter en deux ou trois variantes `E5-A`, `E5-B`, `E5-C`, un état chacune (`040-e5-a.mdx`, `050-e5-b.mdx`…), avec une note « À choisir si » et ses points de vigilance. Après le choix, la variante retenue reprend le numéro `E5` (source et dossier de maquettes renommés), les autres disparaissent, et le journal note la décision.

**Identifiants** : `E1`, `E2`… dans l'ordre du parcours. Un état distinct du même écran prend une lettre (`E3a` formulaire vide, `E3b` formulaire avec erreurs). Les identifiants sont stables : un écran ajouté entre E2 et E3 devient `E2c`, on ne renumérote jamais (les tickets et les échanges y font référence). Un écran supprimé disparaît du document et le journal le mentionne.

**Annotations** : chacune explique un comportement ou une décision, pas ce qui se voit déjà. Bonnes candidates : règle de gestion, condition d'activation d'un bouton, provenance d'une donnée, validation et message d'erreur, différence avec l'existant, ce qui reste à valider (« **À valider avec** … »), ce qui est hors périmètre. Une annotation peut citer un ticket ou un document de référence (PROJ-142), jamais un élément de code (voir « Specs fonctionnelles, sans code »).

**Fond d'un calque** : un panneau ou une modale posés sur un autre écran montre le même instant que ce fond. Choisir l'objet du calque d'après l'état visible derrière (si S-1042 est « en attente » sur le tableau, le panneau « en cours » montre une autre session), ou préparer une variante du fond.

**Inventaire à plusieurs dimensions** (« liste globale et onglet de projet × standard, vide ») : choisir les maquettes de sorte que chaque contexte et chaque état apparaissent au moins une fois, annoter les combinaisons non maquettées, et noter la répartition dans le journal.

**Dates** : la date d'une itération (en-tête, journal) est celle du jour où elle est rédigée ; les dates du fil rouge (heures des messages, création des tickets) restent celles fixées dans `CONTEXTE.md`, même si le travail s'étale sur plusieurs jours.

**Données** : réalistes, cohérentes d'un écran à l'autre (l'exemple fil rouge garde le même nom, les mêmes chiffres, la même date), couvrant les cas gênants : texte long, valeur vide, nombre élevé, accents.

## 4. États à couvrir

Parcourir cette liste pour chaque écran. Tous ne méritent pas une maquette, mais chacun doit être dessiné ou mentionné dans une annotation :

- **Premier usage / vide** : expliquer et proposer l'action, jamais une liste vide sans explication.
- **Standard** : le cas le plus fréquent, avec des données réalistes.
- **Chargement** et **traitement long** (asynchrone : statut, pas de fausse barre de progression si la durée est inconnue).
- **Erreurs** : validation de formulaire, erreur serveur, droits insuffisants, élément introuvable.
- **Limites** : beaucoup de données (pagination, troncature), très peu, valeurs extrêmes.
- **Confirmation et retour** : toast, redirection, action d'annulation.
- **Désactivé** : quand et pourquoi une action est indisponible.

**Plusieurs cadres pour un même état** (une variante qui ne mérite pas un état à part, par exemple GitHub Issues et Jira) : un cadre par variante dans la même source, chacun avec sa légende : `<Frame src="e4c/desktop.html" label="GitHub Issues" />`, puis `<Frame src="e4c/jira-desktop.html" label="Jira" />`, dont l'élément racine porte `data-frame="e4c-jira-desktop"`. Les cadres desktop viennent avant les cadres mobiles.

**Mobile simplifié** (quand la personne l'a accepté pour les écrans de configuration) : une maquette mobile de l'état principal, puis une annotation par état qui n'est pas maquetté. Ajouter un paragraphe « Mobile : » qui indique ce qu'on peut faire sur téléphone (consulter, revérifier, révoquer…) et ce qui renvoie vers l'ordinateur (saisir un jeton, créer un projet), avec la maquette du message de renvoi s'il existe.

Un état qui change l'écran de façon importante devient un écran à lui seul (`E2a`, `E2b`). Un détail (message d'erreur sous un champ) tient dans une annotation.

## 5. Écrire les textes

- Français courant, phrases courtes, voix active. Les libellés de l'interface sont de vrais libellés : ce sont eux que les développeurs recopieront.
- Typographie française : guillemets « … », espace insécable avant `: ; ? !`, apostrophe typographique (’) si le produit l'utilise, nombres au format français (1 234,50 €, 13 oct. 2026, 14:32).
- Boutons : un verbe à l'infinitif qui dit ce qui va se passer (« Envoyer la réponse », pas « Valider »). L'action principale est unique par écran.
- Messages d'erreur : ce qui s'est passé, puis quoi faire (« Le numéro de commande doit comporter 8 chiffres, par exemple 30055210. »).
- Dans les notes et annotations, pas de jargon de conception (« affordance », « above the fold ») : écrire pour le métier.

## 6. Budgets

Une spec longue se valide en bloc et donne des tickets longs : la personne relit tout, approuve vite, et les écarts passent. `build.mjs` signale ce qui dépasse ces budgets (lignes `BUDGET`), avec la façon de découper :

| Budget | Défaut | Pour rester dessous |
| --- | --- | --- |
| Annotations d'un état (`annotations`) | 6 | découper l'état (`E2a`, `E2b`), ou reporter dans les règles ce que plusieurs écrans partagent |
| Mots d'une annotation (`annotationWords`) | 50 | un comportement par annotation |
| Mots de la note d'un état (`noteWords`) | 60 | garder l'objectif de l'écran, le détail dans les annotations |
| États d'un écran (`states`) | 4 | un état qui change l'écran devient un écran à lui seul (§4) |
| Mots d'une page d'écran, tous ses états (`screenWords`) | 400 | environ 2 minutes de lecture : découper l'écran, ou reporter le détail dans les règles |
| Écrans d'une fonctionnalité (`screens`) | 6 | découper la fonctionnalité (`regroup.mjs`), chaque partie se valide seule |
| Règles d'une fonctionnalité (`rules`) | 8 | garder les règles qui valent pour plusieurs écrans, les autres dans les annotations de leur écran |
| Points ouverts d'une fonctionnalité (`openPoints`) | 6 | en trancher avant la revue |

Un dépassement n'est pas une erreur : le dire à la personne et proposer le découpage, sans l'imposer. Le résumé d'une PR (`--changes`) rappelle les dépassements des écrans qu'elle touche. Un projet change un budget dans `sources/site.json` → `budgets` (`{ "annotations": 8 }`), en retire un avec `null` et les retire tous avec `false`.

## 7. Itérer

Chaque retour de la personne (« E3 : ajoute un filtre par auteur », « on ne veut plus de modale ») suit ce cycle :

1. Modifier **seulement** les sources des écrans concernés (`sources/<feature>/NNN-<id>.mdx` pour le texte, `<id>/desktop.html` ou `<id>/mobile.html` pour une maquette), plus celles que le changement touche (parcours, liens « Depuis / Ensuite », règles), puis reconstruire avec `build.mjs`. Ne pas réécrire le reste : la personne a déjà validé ces écrans et ne doit pas tout relire, et relire tout le document coûte cher.
2. Incrémenter le badge d'itération, mettre à jour la date.
3. Ajouter une entrée en tête du journal : ce qui a changé, écran par écran, avec des liens.
4. Mettre à jour les points ouverts : retirer ceux qui sont tranchés (et reporter la décision dans la règle ou l'annotation concernée), ajouter les nouveaux.
5. Vérifier le rendu (`capture.mjs --sheet --ids` avec les écrans touchés), republier au même endroit.
6. Mettre à jour `CONTEXTE.md` (état, décisions, points ouverts, prochaine étape).
7. Résumer en quelques lignes dans la conversation ce qui a changé, et poser les questions encore ouvertes.

**Évolution transverse** (un besoin qui touche plusieurs fonctionnalités, ajouté en cours de route : marketplace, rôles, facturation…) : ne pas le loger seulement dans une fonctionnalité. Procéder ainsi :

1. **Analyse d'impact**, présentée avant de produire : écrans existants qui changent (coquille, écrans touchés), par fonctionnalité, nouveaux écrans, règles nouvelles ou modifiées.
2. **Décisions fermées** posées avec l'outil de questions (niveaux, partage, sécurité, ordre), réponses reportées dans les règles.
3. **Inventaire révisé** dans `CONTEXTE.md` (ID, titre, ancres, document) et dans la section « À valider » des propositions (« révision n », date), nouveaux écrans aux numéros libres suivants. L'écrire **avant** de produire, surtout si plusieurs agents travaillent en parallèle : c'est leur table commune. Un lien vers un écran à plusieurs états pointe sur l'ancre du premier état (`#e7a`).
   Profiter du changement pour factoriser ce qui se répète dans les écrans touchés (barre d'onglets recopiée, fond de calque recopié au lieu d'un `data-backdrop`).
4. **Production** : la fonctionnalité qui porte le cœur de l'évolution d'abord, puis les autres fonctionnalités touchées (nouvelle itération si un écran change, maintenance si seule la coquille change).

**Demande qui s'appuie sur une bibliothèque ou une documentation** (package, API, SDK) : lire cette documentation avant de concevoir, pour comprendre les concepts et leurs limites, puis les traduire en **vocabulaire fonctionnel**. Ce que la bibliothèque ne couvre pas (niveaux, versions, partage…) devient des décisions explicites, pas des suppositions silencieuses. La bibliothèque elle-même n'apparaît jamais dans les specs : ni son nom, ni ses fonctions, ni sa notation. Elle sert d'inspiration, pas de contenu.

**Specs fonctionnelles, sans code.** Les specs décrivent ce que l'utilisateur voit et fait, et les règles de gestion. Elles ne contiennent :

- aucun nom de bibliothèque, de fonction, de classe ou de champ d'API ;
- aucune notation technique (`type:nom`, `requires`, syntaxe JSON, codes d'erreur internes) ;
- aucune consigne d'implémentation.

Un concept technique se dit avec les mots de l'interface : « dépend de l'outil playwright-run » et non `requires: tool:playwright-run` ; « empreinte de configuration » et non `fingerprint` ; « si l'élément n'est pas pris en charge par le harness : avertir ou bloquer » et non `onUnsupported`. Ce que l'interface affiche réellement à l'utilisateur reste tel quel (une commande à copier dans un parcours guidé, un nom de branche, un nom de secret) : c'est du contenu d'écran, pas une mention de code. Les classes Tailwind du balisage ne sont pas concernées : elles servent la maquette, pas le texte.

**Retouche de maintenance** d'une fonctionnalité déjà validée (liens vers une nouvelle fonctionnalité, coquille corrigée, faute de frappe, mise à niveau du template) : pas de nouvelle itération, mais une entrée « Maintenance · date » dans le journal qui indique ce qui a été modifié. Toute modification d'un écran ou d'une règle reste une itération.

Une décision qui touche l'identité (couleur, police, rayon) s'applique dans `tokens.css`, puis les documents sont reconstruits ; jamais par une classe isolée dans un écran.

**Badges d'écran** : ils indiquent l'état par rapport au produit en service, pas l'itération. Nouveau = n'existe pas encore dans le produit (tous les écrans d'un produit à créer) ; Modifié = écran existant qui change ; Existant = reproduit pour contexte. Ce qui a changé d'une itération à l'autre se lit dans le journal.
