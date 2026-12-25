# Grille d'audit

La grille de revue de `qualite-ui.md` §9, élargie à l'usage, à l'accessibilité (WCAG 2.2 niveau AA), au mobile, aux états et au contenu. Elle sert à relire les captures et à écrire chaque constat. Les critères marqués **(auto)** sont mesurés par `audit.mjs` : partir de `checks.md` et ne les rechercher à l'œil que pour confirmer ou illustrer.

## 1. Écrire un constat

Un constat indique **ce qui gêne qui, où, et comment le corriger**. Il tient en un titre et quatre lignes :

- **titre** : le problème vu de l'utilisateur, pas la règle (« On ne sait pas si la commande est passée », plutôt que « Absence de message de confirmation ») ;
- **gravité** (§2), **famille** (usage, composition, accessibilité, mobile, états, contenu ; conformité aux specs pour la recette de conformité, parcours pour le parcours à blanc), **critère** (section de cette grille ou numéro WCAG), **pages et tailles**, **effort** (S : moins d'une journée, M : quelques jours, L : au-delà ou à concevoir) ;
- **preuve** : une capture (`captures/<page>-<taille>.png`), une mesure (contraste, taille de cible), ou le résultat d'un test (« le focus disparaît après le deuxième champ ») ;
- **recommandation** : la correction, assez précise pour être estimée et reprise dans un ticket. Proposer une piste de conception, sans maquette, quand la correction n'est pas évidente.

Un même défaut sur plusieurs pages fait **un** constat qui liste les pages. Un défaut du gabarit commun (en-tête, navigation) se signale une fois, sur le gabarit.

Identifiants : `AUD-01`, `AUD-02`… dans l'ordre d'écriture, jamais renumérotés. Au passage suivant, un constat corrigé garde son identifiant avec le statut « corrigé ».

## 2. Gravité

| Gravité | Définition | Exemples |
|---|---|---|
| **Bloquant** | Une tâche principale échoue pour une partie des utilisateurs, ou un critère WCAG A ou AA mesurable n'est pas tenu | Formulaire impossible à valider au clavier, texte à 2,5:1, page qui défile horizontalement sur téléphone |
| **Majeur** | La tâche aboutit, mais au prix d'erreurs, d'hésitations ou de détours fréquents | Erreur de saisie sans explication, action principale introuvable sur mobile, statut d'une commande illisible |
| **Mineur** | Gêne ponctuelle, incohérence ou finition | Deux libellés pour la même action, alignements, icônes de tailles différentes |

En cas de doute entre deux niveaux, la **fréquence** tranche : un défaut sur le parcours principal monte d'un cran, un défaut sur une page rarement vue en descend d'un. Un bloquant automatique de `checks.md` reste bloquant, sauf faux positif vérifié (le préciser dans le constat).

**Priorités** : les bloquants d'abord, puis les majeurs à effort S, puis le reste selon le rapport gravité / effort. Cinq priorités au plus en tête du rapport.

## 3. Usage

1. **Point focal** : sait-on en deux secondes ce que la page permet et ce qui compte ?
2. **Usage dominant** : la disposition sert-elle ce que les utilisateurs viennent faire le plus souvent, ou un gabarit par défaut ?
3. **État du système** : après une action, voit-on ce qui s'est passé (enregistré, envoyé, en cours) ? Les statuts sont-ils libellés ?
4. **Langage** : les mots sont-ils ceux des utilisateurs, pas ceux de la base de données ou de l'organisation interne ?
5. **Contrôle** : peut-on annuler, revenir, fermer, sans perdre son travail ? Les actions destructrices demandent-elles une confirmation proportionnée ?
6. **Cohérence** : une même action a-t-elle le même nom, la même place et le même style partout ?
7. **Prévention des erreurs** : formats attendus annoncés, valeurs par défaut sensées, choix plutôt que saisie libre quand c'est possible ?
8. **Reconnaissance** : les options sont-elles visibles plutôt qu'à mémoriser (filtres actifs affichés, historique, suggestions) ?
9. **Efficacité** : les utilisateurs fréquents ont-ils des raccourcis (actions groupées, recherche, clavier) ?
10. **Messages d'erreur** : indiquent-ils ce qui ne va pas et comment corriger, près du champ concerné ?

## 4. Composition visuelle

`qualite-ui.md` §9, points 3 à 7 et 9 : **hiérarchie** (trois niveaux typographiques nets), **composition** (alignements, pas de zone morte, pas de texte important tronqué), **structure** (pas d'empilement de cartes identiques), **couleur** (primaire réservée aux actions, états cohérents), **détails** (icônes, compteurs, horodatages), **défauts techniques** (débordement, passage à la ligne non voulu, icône manquante). Pour juger, s'appuyer sur `qualite-ui.md` §1 à §7.

Identité : quand le rapport doit parler de cohérence visuelle (trop de gris, de rayons, de tailles de texte), `extract-identity.mjs` donne les valeurs réellement employées et leur fréquence. Citer les chiffres plutôt qu'une impression.

## 5. Accessibilité (WCAG 2.2, niveau AA)

### Perceptible

- 1.1.1 Images porteuses de sens avec un texte alternatif, images décoratives ignorées **(auto : `alt` absent)**.
- 1.3.1 Structure : titres, listes, tableaux et étiquettes de champs dans le code, pas seulement à l'écran **(auto : champs sans étiquette, sauts de niveau de titre)**.
- 1.4.1 L'information ne passe pas par la couleur seule (statut, erreur, lien dans un texte).
- 1.4.3 Contraste du texte : 4,5:1, 3:1 au-delà de 24 px ou 18,66 px en gras **(auto, sauf texte sur image ou dégradé)**.
- 1.4.4 et 1.4.10 Zoom à 200 % sans perte, pas de défilement horizontal à 320 px de large **(auto : défilement horizontal en mobile)**.
- 1.4.11 Contraste de 3:1 pour les bordures de champs, les icônes seules et les indicateurs de focus.
- 1.4.12 Le texte supporte un espacement augmenté sans être coupé.

### Utilisable

- 2.1.1 et 2.1.2 Tout se fait au clavier, sans piège **(auto : parcours à la touche Tab, éléments cliquables hors d'atteinte du clavier)**.
- 2.4.2 Titre de page qui indique où l'on est **(auto : `<title>` absent ; sa pertinence se juge à l'œil)**.
- 2.4.3 Ordre du focus qui suit la lecture (`keyboard.order` dans `audit.json`).
- 2.4.4 Intitulé des liens compréhensible avec son contexte (pas de « cliquez ici » répété).
- 2.4.7 et 2.4.11 Focus visible et non masqué par un élément collé **(auto, heuristique : à confirmer sur capture)**.
- 2.5.8 Cibles d'au moins 24 × 24 px ou assez espacées **(auto, en mobile)**.

### Compréhensible

- 3.1.1 Langue de la page déclarée **(auto)**.
- 3.2.1 et 3.2.2 Pas de changement de contexte inattendu au focus ou à la saisie.
- 3.3.1 à 3.3.3 Erreurs identifiées en texte, étiquettes visibles, suggestion de correction **(auto : champ étiqueté par son seul texte indicatif)**.

### Robuste

- 4.1.2 Nom, rôle et état des composants : boutons d'icône nommés, cases et onglets annoncés **(auto : boutons et liens sans nom)**.
- 4.1.3 Messages d'état annoncés sans déplacer le focus (enregistré, 3 résultats).

Ce que les contrôles automatiques ne voient pas se teste à la main quand c'est possible (§8), et va sinon dans « Non vérifié ». Un audit de conformité (RGAA, déclaration d'accessibilité) demande en plus un test au lecteur d'écran et l'examen de tous les critères : le préciser si la demande s'en approche.

## 6. Mobile et cible du produit

1. **Repensé ou réduit ?** Un tableau qui défile horizontalement, un panneau latéral écrasé ou une navigation de bureau tassée signalent une version réduite (`qualite-ui.md` §8).
2. **Zone du pouce** : action principale et navigation atteignables en bas de l'écran ?
3. **Cibles** : 44 × 44 px pour les actions fréquentes **(auto : moins de 24 px bloquant, moins de 44 px à revoir)**.
4. **Texte** : 16 px dans les champs (en dessous, iOS zoome à la saisie), 14 px au moins pour le texte courant **(auto : moins de 12 px)**.
5. **Saisie** : clavier adapté (`type="email"`, `inputmode="numeric"`), remplissage automatique (`autocomplete`).
6. **Survol** : aucune information ni action accessible seulement au survol.

**Application mobile** (iOS, Android) :

1. **Conventions de la plateforme** : retour (geste, bouton système d'Android), barre d'onglets ou navigation en bas, feuilles et dialogues natifs ; une interface commune aux deux systèmes reste cohérente sur chacun.
2. **Zones sûres** : rien sous la barre d'état, l'encoche ou l'indicateur d'accueil.
3. **Taille du texte du système** (Dynamic Type, police d'Android) : l'écran tient à 200 % sans texte coupé.
4. **Hors ligne et lenteur** : ce qui s'affiche sans réseau, et pendant une synchronisation.

**Application desktop** (macOS, Windows, Linux) :

1. **Fenêtre** : l'écran tient à la taille minimale de la fenêtre sans défilement horizontal, et profite d'une grande fenêtre.
2. **Clavier** : raccourcis des actions fréquentes, conventions du système (⌘ sur macOS, Ctrl sur Windows), menus ou palette de commandes.
3. **Barre de titre** : boutons de la fenêtre à la place attendue, zone de déplacement libre.

## 7. États

Les captures montrent l'état au chargement. Chercher les autres, sur la page ou en les provoquant quand c'est sans risque (recherche sans résultat, champ vide validé) :

- **vide** : premier usage, liste filtrée sans résultat ; la page indique-t-elle quoi faire ?
- **chargement** : retour immédiat, squelette plutôt que page blanche, bouton désactivé pendant l'envoi ;
- **erreur** : de saisie, de serveur, de connexion ; le message aide-t-il à repartir ?
- **succès** : confirmation visible, et la suite proposée ;
- **contenu extrême** : titre long, nombre élevé, valeur manquante, nom avec accents ;
- **droits** : action interdite expliquée plutôt que masquée sans raison.

Un état qu'on n'a pas pu voir va dans « Non vérifié », pas dans les constats.

## 8. Tests à la main

Courts, à faire soi-même dans le navigateur quand c'est possible, ou à proposer à la personne (cinq minutes par parcours) :

1. **Clavier** : refaire le parcours principal sans souris ; noter où le focus se perd ou devient invisible.
2. **Zoom** : 200 % dans le navigateur, puis une fenêtre de 320 px de large ; rien ne doit être coupé ni superposé.
3. **Erreurs** : valider un formulaire vide, puis avec une valeur fausse.
4. **Lecteur d'écran** (si la demande touche à la conformité) : VoiceOver ou NVDA, titres et formulaire du parcours principal.

## 9. Contenu

- Libellés d'action en verbes (« Enregistrer l'adresse », pas « OK ») ; une même action, un même mot.
- Dates, nombres et montants au format français (« 12 mars 2027 », « 1 250,00 € »).
- Textes d'aide là où l'on hésite, pas en tête de page.
- Ton constant ; pas de jargon interne ni de code d'erreur brut.
