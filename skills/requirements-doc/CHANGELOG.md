# Journal des versions

## 9.0.1 · 26/12/2026

- Les exemples d'une règle (« Étant donné … », skill `ui-specs`) suivent la règle en sous-puces dans le cahier des charges, sans se mêler à son texte ; le parseur MDX partagé les lit.

## 9.0.0 · 26/12/2026

- Décisions d'architecture **ADR** : un fichier par décision dans `decisions/` (`ADR-003-<sujet>.md`, modèle `templates/decision.md`), proposée, acceptée, remplacée ou abandonnée, jamais supprimée. Elles remplacent les décisions **DT-xx** rédigées en 6.7 : `check.mjs` signale les identifiants `DT-` restants, à reprendre au même numéro (`references/decisions.md` §6).
- `build.mjs` écrit l'index du registre (`sources/generated/decisions.md`) que la partie 6.7 inclut : un tableau des statuts, puis chaque décision entière. Le gabarit de `60-architecture.md` l'inclut ; un cahier des charges existant ajoute `<!-- include: generated/decisions.md -->` sous 6.7.
- `decisions.mjs` : `--new "Titre"` crée la décision suivante, au statut « proposée » ; sans option, il contrôle le registre (nom et numéro, statut, date, remplacement, sections, gabarit) et signale les décisions citées dans le code mais inconnues, remplacées, abandonnées ou encore proposées. `--strict` pour la CI. `check.mjs` contrôle aussi le registre.
- Pastilles, légende, recherche, `build.mjs --changes` (une décision remplacée ou abandonnée compte comme retirée) et README de l'export passent de DT à ADR. `REQUIREMENTS.md` ne recopie plus les décisions. Nouvelle référence `references/decisions.md` ; `architecture.md`, `plan.md` et `dossiers.md` à jour.

## 8.0.2 · 26/12/2026

- Les changements du cahier des charges passent par la PR de l'évolution, avant son code, et non plus par une PR de specs à part.

## 8.0.1 · 25/12/2026

- Les modèles de CI de l'application (`templates/ci/` du skill `ui-specs`) lancent `export.mjs --verify`. Copie commune à jour : `publication.md` (lot de tickets d'évolution joint à chaque PR de specs).

## 8.0.0 · 25/12/2026

- Partie technique seulement : les specs restent la référence fonctionnelle. Plus de critères d'acceptation **CA** : ni `sources/features/<feature>-criteres.md`, ni rédacteur (`references/redacteur.md`). La partie 3 inclut seulement l'extraction des specs (règles, écrans, statuts).
- `tickets.mjs` retiré : les tickets viennent des specs (`tickets.mjs` du skill `ui-specs`), et les exigences et décisions sont des conditions de « terminé ».
- `trace.mjs` retiré : la couverture des règles se mesure sur les specs, avec `trace.mjs` du skill `ui-specs`. Dans la CI de l'application, `export.mjs --verify <dossier>` signale un fichier de l'export modifié à la main ou supprimé. `export.json` n'a plus de clé `screens`.
- `check.mjs`, `changes.mjs`, la page HTML (pastilles, légende, recherche) et le README de l'export ne connaissent plus que RF, NF, DT et RQ.
- `regroup.mjs` ne range plus que `30-specs.md` et le titre. Sur un cahier des charges 7.x, il retire de `30-specs.md` les inclusions des critères ; `sources/features/` peut ensuite se supprimer.

## 7.0.1 · 25/12/2026

- `mdx.mjs` (copie commune) numérote les règles comme le site des specs (`ruleIds`), que `specs.mjs` reprend : un seul calcul des identifiants RF.

## 7.0.0 · 25/12/2026

- Retrait de ui-prototype : `init.mjs` n'a plus d'option `--prototype`, `requirements.json` plus de clé `prototype` (une clé restante est ignorée), la page de titre et le README de l'export plus de ligne « Prototype », et `trace.mjs` n'écarte plus son dossier. Références communes à jour.

## 6.1.1 · 24/12/2026

- `scripts/ticket-lot.mjs` (copie de `shared/`) : le résumé du lot donne les vagues ; le lot de ce skill ne change pas.

## 6.1.0 · 24/12/2026

- Le lot de tickets rappelle, en tête du ticket visé et dans `tickets.json` (`blocking`), les points ouverts bloquants des specs qui visent ses écrans (le parent s'ils n'en citent aucun) : un point sans « (non bloquant) » à la fin de sa réponse recommandée. `NOT READY` les annonce : le ticket n'est pas prêt à prendre avant qu'ils soient tranchés dans les specs.

## 6.0.0 · 24/12/2026

- Retrait de la reprise des dossiers d'avant la 2.0 : `cdc.json` (et `artifacts.cdc`) n'est plus lu, seul `requirements.json` l'est (`extract.mjs` refuse un dossier qui ne l'a pas), et les specs ne se cherchent plus dans `../specs-ui` (disposition 1.x) : `requirements.json` → `specs`, sinon `../ui`.
- SKILL.md : un projet à l'ancienne disposition (`cdc.json`) se réorganise toujours avec `migrate-layout.mjs` de `specs-ui` 3.15.0, sans plus de lecture de `cdc.json` en attendant.

## 5.1.1 · 24/12/2026

- Les modèles des sous-agents sont nommés comme dans les autres skills (modèle intermédiaire, modèle rapide), quand l'agent permet de les choisir (SKILL.md, `plan.md`).
- `publication.md` (partagé) précise que `developpements.md` est une référence de ui-specs.

## 5.1.0 · 24/12/2026

- **Brief des specs** dans la présentation : `extract.mjs` écrit une source par partie du brief (`sources/brief.mdx` des specs, ui-specs 5.2.0) dans `generated/brief-contexte.md`, `brief-objectifs.md`, `brief-perimetre.md` et `brief-contraintes.md`, et `init.mjs` les inclut en 1.2 à 1.5 de `10-presentation.md`. Le cahier des charges suit ainsi le brief : une partie retirée des specs manque au build, qui le signale.
- Nouvelle sous-partie « 1.5 Contraintes » ; « Documents de référence » et « Glossaire » deviennent 1.6 et 1.7.
- Cadrage : le brief se lit avec `CONTEXTE.md`, et seules les contraintes qu'il ne donne pas se demandent.

## 5.0.3 · 24/12/2026

- `mdx.mjs` (copie de `shared/`) lit aussi le brief des specs (`sources/brief.mdx`).

## 5.0.2 · 23/12/2026

- SKILL.md : les contrôles de `check.mjs`, le contenu et les chemins de l'export et les options de `tickets.mjs --changes` tiennent en une phrase chacun ; le détail est dans l'en-tête des scripts.

## 5.0.1 · 23/12/2026

- README raccourci : ce que fait le skill, exemples, installation. L'usage des scripts est sur la page Scripts de la documentation, la liste des fichiers dans le dépôt.

## 5.0.0 · 23/12/2026

- Retrait de la lecture de la validation par écran (4.8.0) : `ui-specs` ne la suit plus, l'approbation de la PR des specs en tient lieu. L'inventaire perd sa colonne « Validation », les écrans leur mention, et `extract.mjs`, `check.mjs` et `tickets.mjs` leur note ; `scripts/validation.mjs` disparaît.
- Retrait de la reprise des anciens formats : `regroup.mjs` ne met plus au format de la 4.0.0 un cahier des charges en lots (dossier `lots/`, partie 9 archivée), `check.mjs` ne note plus cette partie, l'assemblage ne lit plus `generated/lot-<nom>.md`, et la lecture des specs ne prend plus `site.json` → `lots` ni `lot.json`. Un tel cahier des charges se reprend avec requirements-doc 4.x.

## 4.8.0 · 23/12/2026

- **Validation des écrans** : quand les specs la suivent (`validate.mjs` du skill `ui-specs`), `extract.mjs` lit la validation de chaque écran dans son `feature.json` et calcule son empreinte comme les specs, avec `scripts/validation.mjs` (copie de `shared/`). L'inventaire gagne une colonne « Validation », et chaque écran de la partie fonctionnelle une mention sous son titre : validé par qui et quand, à revalider (modifié depuis sa validation) ou à valider. Le ticket d'un écran la reprend.
- `extract.mjs`, `check.mjs` et `tickets.mjs` notent les écrans pas encore validés : leurs critères et leurs tickets peuvent encore changer.
- `extract.mjs` range les sources d'une fonctionnalité dans l'ordre du build des specs, nom après numéro.

## 4.7.0 · 23/12/2026

- **Un ticket par écran, sous un parent** : par défaut, `tickets.mjs` donne pour chaque fonctionnalité un ticket parent (règles RF, écrans dans l'ordre où les prendre, critères qui ne visent pas un seul écran, exigences, décisions et risques liés) et un ticket court par écran : statut d'implémentation, objectif, accès pour le tester (« Pour tester : depuis E1… »), critères qui le citent ou se rangent sous son sous-titre, à cocher, et règles de l'écran. Sans critère qui le cite, ses règles servent de critères, avec une note. Une fonctionnalité d'un seul écran tient en un ticket ; `--by feature` garde un ticket par fonctionnalité.
- **Dépendances** : un ticket d'écran a son parent (`parent`) et dépend (`depends`) des écrans qui y mènent (Depuis, Ensuite) et le précèdent. Les tickets rappelés (`existing`) suivent la portée du ticket et donnent leurs écrans (`screens`).
- **Évolution** : un ticket par écran dont les critères ou le texte changent, sous un parent quand la fonctionnalité en a plusieurs ou que ses règles changent. Un critère ajouté n'est plus répété dans « Ce qui change » : il est à vérifier plus bas.
- `references/redacteur.md` : un seul écran par critère, ou aucun pour un critère de toute la fonctionnalité.
- `scripts/ticket-lot.mjs` (copie de `shared/`) : le résumé du lot montre le parent et les dépendances de chaque ticket.

## 4.6.0 · 23/12/2026

- Ticket d'évolution (`tickets.mjs --changes`) : il ne liste plus que les exigences, décisions et risques liés aux changements, sous « Exigences, décisions et risques liés aux changements » : ceux qui citent une règle ou un critère ajoutés, modifiés ou retirés, ceux que ces règles et critères citent, ou ceux que cite une ligne de texte modifiée. Le ticket d'une fonctionnalité neuve garde toutes les exigences de la fonctionnalité.

## 4.5.1 · 23/12/2026

- Lot de tickets : le lien d'un écran vers les specs n'est plus doublé quand leur site a une adresse, puisque le chapitre du cahier des charges le porte déjà.

## 4.5.0 · 23/12/2026

- **Lot de tickets** (`scripts/tickets.mjs`) : un ticket par fonctionnalité, pour n'importe quel outil de suivi. Le corps reprend le chapitre du cahier des charges (règles, écrans, statut), coche les critères d'acceptation et liste les exigences, décisions et risques qui citent ses règles ou ses critères. Les exigences non fonctionnelles et les décisions techniques ne font pas de ticket.
- `--changes [<ref>]` : un ticket par fonctionnalité qui change, avec seulement ce qui change et les critères à vérifier ; les exigences, décisions et risques modifiés sont notés. `--url` rend les renvois absolus.
- Le lot a le format de celui de `ui-specs` (`ticket-lot.mjs`, recopié de `shared/`) : le skill `tickets` l'envoie, et chaque ticket créé s'inscrit dans les specs (`feature.json` → `tickets`), registre commun aux deux lots.
- `export.mjs` et `tickets.mjs` lisent les chapitres des fonctionnalités de la même façon (`featureChapters` dans `assemble.mjs`).

## 4.4.0 · 23/12/2026

- **Diagrammes de la partie technique** (`architecture.md` §7) : un tableau dit quel diagramme mermaid dessiner, dans quelle partie et pour montrer quoi. Deux s'ajoutent : le **cycle de vie** de chaque objet à statuts (`stateDiagram-v2`, chaque transition avec sa règle ou son écran) et le **pipeline** de CI/CD ; le diagramme réseau devient celui du déploiement. Gabarits : « 6.4 Modèle de données et cycles de vie », « 8.3 Topologie, réseau et déploiement », diagramme du pipeline en 8.5.
- **`check.mjs` relève les diagrammes que mermaid ne sait pas rendre** (`scripts/diagrams.mjs`) : type inconnu, libellé sans guillemets qui contient des parenthèses, des crochets ou des guillemets, identifiant d'état avec un espace ou un tiret, entité ou attribut accentué, libellé de relation sans guillemets, point-virgule dans un diagramme de séquence. Chaque erreur donne le titre de la section et la ligne du diagramme. Les règles ont été vérifiées sur mermaid 11.4.1, celui de la page locale. Le résumé compte les diagrammes par type.

## 4.3.1 · 23/12/2026

- Le dépôt `fpasquet/screenspec` devient `fpasquet/specfirst` : `npx skills add fpasquet/specfirst --skill requirements-doc`. L'ancienne adresse redirige vers la nouvelle.

## 4.3.0 · 23/12/2026

- **Rejoint le dépôt `fpasquet/screenspec`**, avec les skills dont il lit les projets : `npx skills add fpasquet/screenspec --skill requirements-doc`. Le format des specs n'est plus un contrat entre deux dépôts : `scripts/mdx.mjs` est une copie de `shared/`, tenue à jour à chaque changement du format.
- `references/emplacement.md`, `references/publication.md` et `references/claude-ai.md` sont recopiés dans le skill, qui ne renvoie plus à ceux de `ui-specs`.
- `license: MIT` dans le frontmatter.

## 4.2.0 · 22/12/2026

- **Cible du produit** (`ui-specs` 4.5.0, `site.json` → `platform`) : `extract.mjs` l'écrit en tête de `inventaire.md`, avec ses formats de maquette (site ou application web responsive, application mobile, application desktop). Une cible inconnue arrête l'extraction.
- Un état qui a une maquette tablette ou des variantes (Jira, iOS et Android…) les liste dans `feature-<nom>.md` (« Maquettes : mobile « iOS », mobile (android) »).
- `scripts/mdx.mjs`, recopié de `fpasquet/screenspec` : format tablette (`<id>/tablet.html`) et formats permis par la cible.
- `architecture.md` : la cible oriente l'architecture et la stack (application native ou multiplateforme, distribution, hors ligne), et une application native reprend les tokens par `tokens.json` (DTCG). Gabarit `40-interface.md` : « 4.4 Cible et formats ».

## 4.1.1 · 21/12/2026

- `scripts/mdx.mjs`, recopié de `fpasquet/screenspec` (`ui-specs` 4.2.0) : en-tête à jour (seules les sections libres s'écrivent encore en HTML ; le statut d'implémentation vit dans `feature.json`) et message dédié quand `status` ou `note` figure dans le frontmatter d'un état, déjà refusé. L'extraction ne change pas.

## 4.1.0 · 21/12/2026

- **Variantes des specs MDX** (`ui-specs` 3.3.0) : `scripts/mdx.mjs`, recopié de `fpasquet/screenspec`, lit un état à plusieurs cadres de la même taille (`<Frame src="e4c/jira-desktop.html" label="Jira" />`), que la version précédente refusait (« unknown component »). L'extraction ne lit que le texte : rien ne change pour les états sans variante.
- Une variante de disposition s'affiche comme dans les specs, en capitales après le tiret : `E5-A` (au lieu de `E5-a`) ; son ancre `#e5-a` ne change pas. Vérifié sur l'exemple Orbe avec un cadre Jira et un état E2-A : seuls l'inventaire et la fiche de E2-A changent.

## 4.0.0 · 21/12/2026

- **Fonctionnalités uniquement** (rupture, suit `ui-specs` 3.0.0) : les specs se découpent par fonctionnalités, le cahier des charges aussi. Les scripts lisent `site.json` → `features` et `feature.json`, et encore `lots` et `lot.json` d'un projet de specs plus ancien ; la clé `grouping` n'a plus d'effet. Le préfixe « Lot N · » d'un ancien libellé est retiré.
- **Ni chiffrage ni planning** : la partie 9 disparaît (`90-lots.md`, `90-evolutions.md`, `90-evolutions-sans-estimation.md`, `references/estimations.md`), ainsi que `generated/a-livrer.md`, les hypothèses d'estimation de `REQUIREMENTS.md` et la clé `requirements.json` → `estimates`. Les risques et les annexes deviennent les parties 9 et 10.
- **Nouveaux chemins** : `sources/features/<feature>-criteres.md` (au lieu de `sources/lots/<groupe>-criteres.md`), `generated/feature-<feature>.md` (au lieu de `generated/lot-<groupe>.md`), `features/<feature>.md` dans l'export (au lieu de `lots/<lot>.md`). L'extraction supprime les fichiers générés qu'elle n'écrit plus.
- **Ancien cahier des charges toujours lu** : l'inclusion `generated/lot-<nom>.md` lit le nouveau fichier, `trace.mjs` reconnaît les anciens chemins (sources et export), et `check.mjs` note une ancienne partie 9 sans la compter comme un problème. `regroup.mjs` le met au nouveau format : critères dans `features/`, `90-*.md` dans `archive/`, risques et annexes renumérotés (idempotent), titre en fonctionnalités. Vérifié sur l'exemple Orbe, cahier des charges créé avec la 3.2.0 : aucun identifiant changé.
- **`check.mjs`** : plus de contrôle des lots, des évolutions ni des fourchettes ; il signale une fonctionnalité des specs sans chapitre dans la partie 3.
- **`trace.mjs`** : colonne « Fonctionnalité » ; la sortie `--json` nomme `features` ce qui s'appelait `lots`. **`export.mjs`** : `export.json` n'a plus de `grouping`, le README de l'export ne parle plus de chiffrage, et un dossier vidé par l'export (l'ancien `lots/`) est supprimé.
- **Description du skill** mise à jour (fonctionnalités, sans chiffrage ni planning) : relancer à la main les évaluations de déclenchement.
- **`scripts/mdx.mjs`**, recopié de `fpasquet/screenspec` : commentaires seulement.

## 3.2.0 · 19/12/2026

- **En-tête et sections d'index des specs en MDX** (`ui-specs` 1.2.0, essai) : `extract.mjs` lit aussi `000-header.mdx`, `NNN-regles.mdx` (identifiant d'une règle en tête de sa puce : « - `CONN-03` … », repris en RF-CONN-03), `NNN-ouverts.mdx` et `NNN-journal.mdx`, grâce à la nouvelle copie de `scripts/mdx.mjs` (`fpasquet/screenspec`). Vérifié sur l'exemple Orbe, ces sections en HTML puis en MDX : fichiers générés identiques. La version précédente refusait ces sources (« unknown key "kicker" »).
- **Frontmatter MDX** : une valeur qui commence par « # », ou qui contient un deux-points suivi d'une espace, doit être entre guillemets, comme l'exige YAML ; l'extraction s'arrête sinon, avec le fichier et la ligne.

## 3.1.1 · 19/12/2026

- **Relecture du français**, sens inchangé : `SKILL.md`, README, références (plan, rédacteur, architecture, estimations, dossiers) et commentaires des scripts. Formulations télégraphiques ou calquées de l'anglais réécrites (« commiter » → « versionner », « dire » → « indiquer » ou « signaler »…). Deux textes produits suivent : `changes.md` écrit « y compris les modifications pas encore dans un commit », et l'avertissement d'identifiant disparu « le marquer comme retiré ».

## 3.1.0 · 19/12/2026

- **Sources MDX des specs** (`ui-specs` 1.1.0, essai) : `extract.mjs` lit aussi un état d'écran écrit `NNN-<id>.mdx`, avec ses maquettes dans `<id>/desktop.html` et `<id>/mobile.html`. Il le rend comme le build des specs, avec `scripts/mdx.mjs` copié de `fpasquet/screenspec` qui définit le format, puis le lit comme une source HTML : l'extraction ne dépend pas du format. Vérifié sur l'exemple Orbe, E2 en HTML puis en MDX : fichiers générés identiques. Un écart au format arrête l'extraction avec le fichier et la ligne.

## 3.0.0 · 19/12/2026

- **Specs de `screenspec`** : `specs-ui` et `prototype-ui` quittent ce dépôt pour [`fpasquet/screenspec`](https://github.com/fpasquet/screenspec), sous les noms `ui-specs` et `ui-prototype`. Le format des projets ne change pas, ni les scripts : seuls les renvois changent. `depot-specs.md` devient `emplacement.md` (et `developpements.md` §3 pour les PR de specs et de code), `hebergement.md` devient `publication.md`, et `claude-ai.md`, `regroup.mjs` et `stage.mjs` se lisent dans `ui-specs`. À installer avec `npx skills add fpasquet/screenspec --skill ui-specs`.
- **Réflexions, dossiers et calculateurs** : repris de l'étape 5 de `specs-ui`, avec `references/dossiers.md`. Une réflexion prépare une décision (DT, annexe ou évolution des specs), un dossier explique un sujet lu dans le code et cite les identifiants qu'il éclaire, un calculateur chiffre les coûts ou les volumes. `stage.mjs` de `ui-specs` les publie toujours sur le site statique.
- **Ancienne disposition** : `migrate-layout.mjs` n'existe plus que dans `specs-ui` 3.15.0, à installer à une version épinglée de ce dépôt (README).

## 2.7.0 · 03/12/2026

- **Évolutions sans estimation** : `requirements.json` → `"estimates": false`, pour un produit livré dont le cahier des charges ne sert plus à chiffrer. La partie 9 s'appelle « Évolutions » : objectif, périmètre, dépendances, où en est chaque évolution (issue, PR de code), critères de fin, sans estimation, synthèse des charges, hypothèses ni planning. `check.mjs` ne réclame plus de fourchette mais vérifie toujours que chaque écran à livrer est cité ; `regroup.mjs` pose le gabarit `90-evolutions-sans-estimation.md`. Méthode : `references/estimations.md`.

## 2.6.1 · 03/12/2026

- **`trace.mjs`, fichiers ignorés par git** : les tests générés depuis les scénarios (dossier ignoré par git) répétaient les citations de leurs sources, et un identifiant retiré y survivait jusqu'à la génération suivante, signalé à tort comme encore cité. Les fichiers que git ignore ne sont plus analysés ; hors d'un dépôt git, rien ne change.

## 2.6.0 · 01/12/2026

- **Changements sur une branche** : `build.mjs --changes [<ref>]` écrit aussi `changes.md` et `changes.html`, ce qui a changé dans le cahier des charges depuis le point de départ de la branche (défaut : la branche par défaut du dépôt), modifications non commitées comprises. Identifiant par identifiant (RF, CA, NF, DT, RQ, dans les listes, les paragraphes et les tableaux) : ajouté, modifié (avant et après, mots changés surlignés dans la page), retiré, restauré ou supprimé (signalé : un identifiant ne disparaît jamais), puis le texte modifié hors identifiants, par section. Pour la revue d'une PR de specs et pour savoir ce qu'il reste à développer ; `stage.mjs` du skill `specs-ui` les reprend dans le site statique et le commentaire de PR. Le build simple reste identique octet pour octet ; la page HTML est produite par un module commun, `page.mjs`, et l'assemblage par `assembleSources`.
- **Specs dans l'application** : avec `specs/requirements` dans le dépôt de l'application, l'export devient facultatif. `trace.mjs` analyse ce dépôt même quand `export.to` est renseigné, et `export.mjs` accepte une destination dans le même dépôt, hors de `specs/`. La doc décrit le cahier des charges dans la PR de specs, l'export et la traçabilité dans la PR de code.
- **Site statique** : `requirements.json` → `url` (adresse du cahier des charges déployé) et `site.json` → `url` des specs remplacent l'artifact dans les liens : l'extraction renvoie chaque écran à sa page sur le site, l'index de l'export cite le site, et `prepare-publish.mjs --check` ne réclame pas d'artifact.

## 2.5.0 · 27/11/2026

- **Specs découpées par fonctionnalités** (`site.json` → `"grouping": "features"`, `specs-ui` 3.10.0) : les libellés suivent (« fonctionnalité par fonctionnalité » en partie 3, colonne « Fonctionnalité » de l'inventaire, des points ouverts, de la couverture et du README de l'export), et `export.json` note le découpage pour `trace.mjs`.
- **Partie 9 « Évolutions et estimations »** pour un produit existant découpé par fonctionnalités (`90-evolutions.md`) : seulement ce qui reste à livrer, regroupé en évolutions chiffrées, sans lot « Socle ». Rien à livrer : pas de partie 9, ni à la création ni au contrôle. `extract.mjs` écrit `generated/a-livrer.md` (états « À développer », « En cours », « À faire évoluer », « Écart »). `check.mjs` signale les écrans à livrer absents des évolutions et une partie 9 encore découpée en lots. Méthode : `references/estimations.md`.
- **`regroup.mjs`** : range le cahier des charges sur les nouveaux groupes des specs après `regroup.mjs` de `specs-ui`. Les critères suivent leur écran, sans renumérotation, et leur nombre est vérifié avant d'écrire. `30-specs.md` et le titre suivent les groupes. Par fonctionnalités, `90-lots.md` va dans `archive/` et `90-evolutions.md` le remplace s'il reste des écrans à livrer. Éprouvé sur un cahier des charges réel de 531 critères : identifiants RF et CA identiques avant et après, contrôle sans problème, export qui remplace les fichiers des anciens lots.
- **Identifiants des règles stables** : une règle marquée `data-rf="CONN-03"` dans les specs garde `RF-CONN-03` quel que soit son groupe ; les autres sont numérotées comme avant, en sautant les numéros pris.
- Nouveau critère d'un groupe regroupé : préfixe du groupe, numéro suivant pour ce préfixe (`references/redacteur.md`).

## 2.4.3 · 20/11/2026

- **La construction de la page HTML ne boucle plus** sur une ligne qui commence par `|` sans ouvrir de tableau (pas de ligne de séparation à la suite) : le rendu n'avançait plus et ajoutait des paragraphes vides jusqu'à saturer la mémoire de Node. La ligne s'affiche désormais en paragraphe.
- **Usage des tokens** (`identite.md`) : seul le commentaire écrit sur la ligne d'un token le décrit. Le titre de section de la ligne suivante (`/* Surfaces */`) n'est plus attribué au token précédent, et un commentaire sur plusieurs lignes tient dans une seule cellule au lieu de casser le tableau, ce qui déclenchait la boucle ci-dessus.

## 2.4.2 · 08/11/2026

- **Trois accents graves dans une phrase** ne tronquent plus le document. L'assemblage, l'export et le contrôle prenaient ```…``` pour un bloc de code où qu'il soit : une annotation des specs qui en citait un s'appariait avec le bloc suivant, et tout ce qui se trouvait entre les deux perdait ses ancres (parties « manquantes », liens cassés). Seule une clôture en début de ligne ouvre désormais un bloc.
- `extract.mjs` échappe ces accents graves (\`\`\`), que la page HTML affiche tels quels ; `check.mjs` signale ceux qui restent au milieu d'une ligne.

## 2.4.1 · 08/11/2026

- **Statut « À faire évoluer »** des specs (`change`, specs-ui 3.9.0) repris à l'extraction de l'inventaire.

## 2.4.0 · 07/11/2026

- **Dépôt de specs** : le cahier des charges vit avec les specs et le prototype dans un dépôt séparé du code de l'application (`references/depot-specs.md` du skill `specs-ui`). `<projet>` désigne le dossier du projet dans ce dépôt ; l'ancienne disposition (`specs/` dans l'application) fonctionne toujours.
- **`export.mjs`** : exporte vers le dépôt de l'application la partie utile au code, en Markdown généré. Il produit un fichier par partie, `lots/<lot>.md` par lot, un `README.md` (version, artifacts, écrans, identifiants) et un `export.json` (source, version, statut des écrans, empreintes).
  - Par défaut, les parties 10 à 80 ; le titre, les lots chiffrés, le planning, les risques et les annexes restent internes (`requirements.json` → `export.parts`).
  - `<!-- export:skip -->` … `<!-- /export:skip -->` garde un passage interne, comme les coûts de 8.10 du gabarit ; le script signale ce qui ressemble encore à un coût ou à une charge.
  - Les liens internes sont réécrits vers le bon fichier. Rien n'est réécrit quand rien n'a changé, et seuls les fichiers d'un export précédent sont supprimés. `--check` dit si l'application est en retard, et affiche les notes de l'export sans rien écrire.
  - Sont refusés, sauf `--force` : un dossier qui ne vient pas d'un export, et une destination hors d'un dépôt git de l'application (clone absent) ou dans un dépôt qui contient aussi les specs. L'étape 6 dit la base des chemins : `--to` depuis le dossier courant, `export.to` depuis le dossier du cahier des charges.
- **Décisions techniques et ADR** : les décisions DT restent dans un seul fichier de l'export (`architecture.md`). Les ADR que l'équipe écrit pendant les développements vivent dans l'application, hors du dossier de l'export ; un ADR qui remplace une DT se reporte dans le cahier des charges, qui marque la DT « Remplacée par ADR-… ». Le `README.md` de l'export le rappelle.
- **`trace.mjs`** :
  - lit aussi un export : la CI de l'application trace ses tests sans le dépôt de specs, avec les statuts d'écran de l'export, et signale un fichier de l'export modifié à la main (`--strict`) ;
  - depuis le dépôt de specs, analyse le dépôt git de l'export (`export.to`), même avant le premier export. Sans clone de l'application, ou sans `export.to` hors de l'ancienne disposition, il le dit et n'analyse rien, au lieu de remonter jusqu'à un dépôt sans rapport (dépôt parent, dépôt de specs lui-même) ;
  - compte à part les critères retirés (« 5 acceptance criteria (1 retired, not counted) »), comme `check.mjs`.
- `assemble.mjs` : inclusions, ancres et ordre des sources, partagés par `build.mjs` et `export.mjs` (le document construit ne change pas).

## 2.3.0 · 17/10/2026

- **Chat claude.ai** : `SKILL.md` renvoie à `references/claude-ai.md` du skill `specs-ui`. La page se publie en version autonome (`bundle.mjs`, Mermaid intégré, sans réseau), avec le Markdown à côté, et le projet se garde dans une archive d'une conversation à l'autre.

## 2.2.0 · 15/10/2026

- **Page HTML hors du dépôt par défaut** : on versionne les sources, le Markdown construit (`requirements.md`, `sources/generated/`) et `.published.json`, plus `requirements.html`, qui se reconstruit et se lit dans l'artifact publié.

## 2.1.0 · 14/10/2026

- **`extract.mjs`** lit les colonnes des points ouverts par leur en-tête (Question, Recommandé, À trancher par, Écrans ; une colonne « # » est ignorée) au lieu de prendre les trois premières cellules : un tableau avec une colonne de plus décalait toutes les valeurs. `generated/points-ouverts.md` gagne la colonne « Recommandé ». Sans en-tête, l'ancien ordre est gardé.

## 2.0.0 · 14/10/2026

- **Disposition `specs/` et noms anglais** (rupture) :
  - le cahier des charges vit dans `specs/requirements` ;
  - `cdc.json` devient `requirements.json` (`artifacts.cdc` → `artifacts.requirements`) et `CDC.md` devient `REQUIREMENTS.md` ;
  - le document est produit dans `requirements.md` et `requirements.html`.

  Les scripts lisent encore un ancien `cdc.json` ; `migrate-layout.mjs` du skill `specs-ui` renomme tout.
- **`trace.mjs`** : traçabilité entre critères d'acceptation (et RF, NF) et code. Il donne, par lot, les critères testés, seulement référencés ou non couverts, les identifiants cités dans le code mais définis nulle part, et les écrans livrés dont des critères ne sont pas testés. `--write` produit `generated/couverture.md`.
- **`prepare-publish.mjs`** : suivi de la publication (`.published.json`, `--confirm`, `--check`).
- **Statut d'implémentation** des écrans repris dans l'inventaire et les lots extraits.
- **Identifiants stables** : jamais renumérotés, un critère abandonné reste barré et « Retiré ». Consigne ajoutée pour les rédacteurs, et texte barré (`~~…~~`) rendu dans la page HTML.
- Section « Maintenir pendant les développements ».

## 1.1.0 · 14/10/2026

- **Page HTML pour l'artifact**, à la place du Markdown brut, peu lisible dans l'artifact. Le Markdown reste produit (fichier local et boutons de copie).
  - La conversion se fait au build et sans dépendance (`render.mjs`) : la page est complète dès le chargement, et les diagrammes `mermaid` sont rendus par l'artifact.
  - Contenu de la page (`templates/page.html`) :
    - sommaire latéral qui suit la lecture ;
    - recherche par identifiant ou écran (« CA-SESS-12 », « E13a ») ;
    - pastilles RF / CA / NF / DT / RQ, renvois cliquables vers les définitions ;
    - « Copier le Markdown » pour le document entier ou une partie ;
    - thème clair et sombre aux couleurs du produit, mobile.
  - Deux fichiers HTML : complet pour le local (diagrammes rendus par mermaid), sans enveloppe pour l'outil Artifact (`cdc/publish/`).
- Nom du document tiré du produit (`cdc.json` → `output`).
- Ancres en ASCII (les liens d'artifact ne transmettent que des ancres simples).
- `check.mjs` signale aussi les identifiants cités sans définition, et calcule les ancres comme le build.

## 1.0.0 · 14/10/2026

Première version.

- Extraction des specs (skill specs-ui 2.1 et plus) en Markdown :
  - inventaire des écrans ;
  - par lot, règles RF numérotées, écrans et états, parcours, règles d'écran et portée mobile ;
  - points ouverts ;
  - tokens.
- Une source par partie, avec gabarits ; assemblage par inclusions, ancres explicites et sommaire.
- Architecture déduite des besoins des specs, proposée en options, décisions DT validées. Stack et infrastructure détaillées : hébergement, environnements, réseau, CI/CD, IaC, observabilité, sauvegardes, sécurité, coûts.
- Découpage avec lot 0 « Socle », estimations en fourchettes, hypothèses et planning.
- Critères d'acceptation par lot, rédigés par des sous-agents depuis l'extraction.
- `check.mjs` :
  - parties manquantes, gabarits non remplis, liens cassés ;
  - lots sans fourchette, écrans non couverts ;
  - diagrammes non refermés, identifiants en double.
- Publication en artifact Markdown.
