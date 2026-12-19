# Retours de relecture

Ce document décrit le bouton « Retours » des pages de specs et le traitement d'un export de retours (étape 5 du `SKILL.md`).

Chaque page du site porte un bouton **« Retours »** (habillage du document, absent des captures et de l'impression). La personne qui relit passe en mode « Annoter », clique sur l'endroit d'une maquette ou d'un texte (règle, annotation, point ouvert) et écrit une **correction à faire** ou une **question**. Chaque retour est repéré à l'endroit cliqué (R1, R2…), conservé uniquement dans son navigateur, puis exporté en Markdown et collé dans la conversation : « Copier l'export », « Afficher l'export » (grande fenêtre de lecture, avec copie et sélection du texte quand le presse-papiers est refusé) et, hors artifact, « Télécharger » (une page publiée dans un artifact ne peut pas déclencher de téléchargement). L'export regroupe les retours par état d'écran et cite pour chacun le fichier source (`sources/<lot>/NNN-<id>.html`, inscrit par `build.mjs` dans chaque section), le cadre (`e4c-desktop`), la position dans le cadre et le texte visé.

Pour traiter un export :

1. **Ne lire que l'export**, puis les seuls fichiers sources qu'il cite. Repérer l'élément par le texte cité, le cadre et la position (en % de la largeur et de la hauteur du cadre) ; jamais de relecture des pages construites.
2. **Correction** claire et compatible avec les règles et décisions : l'appliquer dans la source. Correction ambiguë, ou qui contredit une règle, une décision de `CONTEXTE.md` ou un autre écran : la poser à la personne (outil de questions, choix fermés) plutôt que d'improviser.
3. **Question** : y répondre dans la conversation ; si elle appelle une décision, l'ajouter aux points ouverts du lot (et à `CONTEXTE.md`) avec une recommandation.
4. Une itération par série de retours : entrée au journal du lot qui cite les retours traités (« R1, R3 : … »), reconstruire, capturer les écrans touchés (`--ids`), republier les pages modifiées.
5. **Répondre par un tableau** `Retour | Suite donnée | Écran` (corrigé, question posée, point ouvert, non retenu et pourquoi). La personne marque ensuite les retours comme « traités » dans le panneau, ou les efface.

Les retours restent dans le navigateur de chaque personne : plusieurs relecteurs exportent chacun les leurs (le nom saisi les signe). Un retour sur un écran déjà livré (statut d'implémentation) suit la boucle de l'étape 7 : il change aussi le code, ou devient un écart.
