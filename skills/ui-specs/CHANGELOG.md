# Journal des versions

## 7.9.0 · 26/12/2026

- Exemples des règles : sous une règle, des sous-puces « Étant donné …, quand …, alors … » (ou « Given …, when …, then … »), contrôlées au build, affichées sous la règle et reprises sous son critère dans le ticket parent (`redaction-specs.md` §2). Nouveau script `scenarios.mjs` : un fichier Gherkin `.feature` par fonctionnalité, un scénario par exemple, étiqueté par sa règle (`@RF-DEMA-01`). `trace.mjs` compte un scénario comme un test, et `--screen` dit combien de tests citent une règle pour combien d'exemples (`developpements.md` §4).

## 7.8.0 · 26/12/2026

- Les modèles de CI de l'application (`templates/ci/`) lancent `audit.mjs --strict` du skill `governance` quand il est installé : une constitution `AGENTS.md` au gabarit non rempli ou aux liens cassés, ou un apprentissage cité dans le code mais absent du registre, arrête la CI. `developpements.md` §4 à jour.

## 7.7.0 · 26/12/2026

- Les modèles de CI de l'application (`templates/ci/`) lancent `decisions.mjs --strict` du skill `requirements-doc` quand le cahier des charges a un registre de décisions : une décision citée dans le code mais inconnue, remplacée, abandonnée ou encore proposée arrête la CI. `developpements.md` §4 : une décision prise pendant les développements s'écrit dans ce registre, proposée, dans la PR qui l'applique. Copie commune à jour : `publication.md`.

## 7.6.0 · 26/12/2026

- Une évolution porte ses specs puis son code dans la même PR, avec ses statuts et ses écarts : plus de PR de specs et de PR de code empilées. `pr-scope.mjs` écrit `specs=true|false`, qui décide de la preview ; `--strict` reste pour une équipe qui sépare specs et code.

## 7.5.0 · 25/12/2026

- Le cadre seul du parcours (`parcours.html?step=e2-mobile`) suit les clics, d'adresse en adresse (`?goto=e3` pour une cible d'une autre fonctionnalité) : le parcours à blanc d'`ui-audit` s'y joue sans rien d'autre à l'écran.

## 7.4.0 · 25/12/2026

- Le build signale les écrans qu'aucun clic n'atteint depuis le premier écran de leur fonctionnalité (`WARNING: screens no click reaches …`) : le parcours cliquable ne les montrerait jamais. Le contrôle porte sur les écrans, pas sur les états, et seulement dans les fonctionnalités qui emploient `data-goto`.

## 7.3.1 · 25/12/2026

- `developpements.md` §2 : la recette de conformité du skill `ui-audit` (`conform.mjs`) repère les écarts entre les écrans livrés et leurs maquettes.

## 7.3.0 · 25/12/2026

- `status.mjs` : où en est le projet, fonctionnalité par fonctionnalité (écrans et statuts, points ouverts bloquants, tickets, règles testées), puis la prochaine étape ; `--set e2=done` écrit le statut d'un écran ou d'un état dans `feature.json` (note exigée pour un écart, statuts des états retirés quand l'écran est livré).
- `trace.mjs --screen e2` : les règles qui citent ces écrans, chacune avec sa couverture ; avec `--strict`, une règle de ces écrans sans test fait échouer la commande (fin de ticket). En `--json`, les remarques passent sur la sortie d'erreur et le rapport donne le code tracé (`code`).

## 7.2.0 · 25/12/2026

- Modèles de CI de l'application, `templates/ci/app.github.yml` (GitHub Actions) et `templates/ci/app.gitlab-ci.yml` (GitLab) : `trace.mjs --strict`, puis `export.mjs --verify` s'il y a un export du cahier des charges et `tokens.mjs --check --strict` si le skill `design-system` est installé ; specs dans l'application ou dans un dépôt à part. La CI des specs (`publication.md`) joint à chaque PR son lot de tickets d'évolution, en artefact, et en donne le nombre dans son commentaire.

## 7.1.1 · 25/12/2026

- `developpements.md` : l'export du cahier des charges se vérifie avec `export.mjs --verify` du skill `requirements-doc`, et le cahier des charges n'a plus de critères à ajuster. Copies communes à jour (`ticket-lot.mjs` sans lot du cahier des charges, `publication.md`).

## 7.1.0 · 25/12/2026

- **Règles citables** : le site affiche l'identifiant de chaque règle (`RF-DEMA-01`, tiré de sa place, ou de `data-rf` après un regroupement), et les tickets le reprennent devant chaque règle. **Traçabilité** : `trace.mjs <projet>/ui` donne, par fonctionnalité, les règles testées, seulement référencées ou non couvertes par le code ; il signale les identifiants inconnus ou retirés et, avec le statut d'implémentation, les règles livrées sans test (`--strict` pour la CI). Specs dans l'application : tout son dépôt est tracé ; depuis un dépôt de specs, `--code` (`developpements.md` §4).

## 7.0.0 · 25/12/2026

- Retrait de ui-prototype : le parcours cliquable (`parcours.html`, 6.4.0) le remplace, sans troisième rendu des écrans à tenir à jour. `stage.mjs` n'assemble plus `prototype/` ; les références communes, `developpements.md`, `regroupement.md` et `SKILL.md` ne le citent plus, et la description reprend ses déclencheurs (prototype ou maquette cliquable, démo, test utilisateur).
- Gabarit 4.4.0 : `parcours.html?step=e2-mobile` montre ce cadre seul, en taille réelle, sans pastilles : la vue que le skill `ui-audit` contrôle, état par état (`tailwind.md` §5).

## 6.4.0 · 25/12/2026

- **Parcours cliquable** : `build.mjs` construit pour chaque fonctionnalité `site/<fonctionnalité>/parcours.html`, qui montre ses maquettes une à une en plein écran, sans pastilles ni anneau, pour un test utilisateur ou une démo. Un élément de maquette porte la cible de son clic (`data-goto="e2"` ou `"e2b"`, aussi dans une coquille) ; le clic garde le format (desktop, mobile), et un clic à côté montre les zones cliquables. Le parcours s'ouvre depuis la navigation de la fonctionnalité, le bout de chaque parcours de l'en-tête et le titre de chaque état (« ▶ Parcourir »). Le build signale un `data-goto` sans maquette. Gabarit 4.3.0 ; exemples Orbe et Orbe mobile câblés (`tailwind.md` §5).

## 6.3.1 · 24/12/2026

- `tokens.json` de la référence design : l'extension DTCG de chaque token s'appelle `com.github.fpasquet.specfirst` (et non plus `com.github.fpasquet.screenspec`, l'ancien nom du dépôt). Un outil qui lit la variable CSS d'un token par cette clé doit suivre.

## 6.3.0 · 24/12/2026

- **Ticket des composants** : `tickets.mjs --components` ajoute en tête du lot un ticket `composants` tiré de la référence design, pour une application à construire : les composants de base (bouton, champ, pastille d'état) et les templates partagés de `sources/shared/`, avec leurs variantes, emplacements, les écrans qui les emploient et une capture de chacun, et un critère d'acceptation par composant. Les tickets à prendre en dépendent ; à l'évolution, il ne garde que les composants qui changent, après le ticket `identite`. Il s'inscrit dans `site.json` avec son sujet (`topic`), que le ticket d'identité reçoit aussi. Le résumé du lot (`lot.mjs` du skill `tickets`) donne les vagues.

## 6.2.0 · 24/12/2026

- Tickets prêts seulement sans point ouvert bloquant. Un point bloque les tickets des écrans qu'il cite (le ticket de la fonctionnalité s'il n'en cite aucun), sauf si sa réponse recommandée finit par « (non bloquant) » (`redaction-specs.md`, `developpements.md` §5). `tickets.mjs` le rappelle en tête du corps du ticket visé, le note dans le lot (`blocking`) et l'annonce (`NOT READY`) ; `tickets.md` dit que le ticket s'envoie sans passer au statut « prêt ». Les points ouverts d'un ticket d'écran incluent ceux qui citent l'écran lui-même (`#e2`) et non plus seulement l'un de ses états. Exemples Orbe : le point sur les comptes professionnels est non bloquant.

## 6.1.0 · 24/12/2026

- `stage.mjs` ne tient les specs pour commencées qu'avec `sources/site.json` : le brief seul (`sources/brief.mdx`, écrit par ui-directions avant les specs) ne fait plus signaler « specs not built » à côté des propositions.
- Le brief peut venir de ui-directions, qui l'écrit à son cadrage : le cadrage et `redaction-specs.md` disent de le relire et de le compléter, sans le réécrire. `templates/brief.mdx` est désormais une copie de `shared/`.

## 6.0.0 · 24/12/2026

- `capture.mjs` (partagé) : retrait de `--lot`, l'ancien nom de `--feature` (avant la 3.0.0). `daisyui.mjs` (partagé) ne relit plus les feuilles de daisyUI des anciens caches (`~/.cache/screenspec`, `~/.cache/specs-ui`) : elles se retéléchargent une fois.
- `build.mjs --changes` et `tickets.mjs --changes` ne lisent plus une référence aux sources HTML (d'avant la 4.0.0) : elle est refusée, avec le renvoi à ui-specs 4.x.
- Une ancienne annexe d'identité (`NNN-identite.html`) n'est plus écartée ni signalée par `build.mjs` et `regroup.mjs` : c'est une section libre comme une autre, à supprimer. Les liens `#identite` mènent toujours à `identite.html`.
- Schémas `site.json` et `feature.json` : le format 1 (`lots`, `lot.json`) y est dit refusé, et non plus « encore lu ».

## 5.3.0 · 24/12/2026

- `build.mjs` signale un projet sans brief (`NOTE: no project brief`) ; en reprise, le skill propose d'écrire `sources/brief.mdx` à partir de `CONTEXTE.md` et des fonctionnalités, pour que les projets d'avant le brief le reçoivent aussi.

## 5.2.1 · 24/12/2026

- Le mot « brief » désigne le seul `sources/brief.mdx` : la demande de la personne s'appelle « demande » (cadrage, `redaction-specs.md`).
- `CONTEXTE.md` renvoie au brief (`sources/brief.mdx`) au lieu de le recopier (`templates/contexte.md`, exemples Orbe).
- La description et l'introduction citent le brief du projet et les changements à venir de l'accueil, pour que le skill se charge sur ces demandes (deux cas ajoutés aux évaluations de déclenchement).
- `publication.md` (partagé) précise que `developpements.md` est une référence de ui-specs.

## 5.2.0 · 24/12/2026

- **Brief du projet** : `sources/brief.mdx` (facultatif, modèle `templates/brief.mdx`) résume le besoin en une page, en parties `## Contexte`, `## Objectifs`, `## Périmètre` (inclus, exclu) et `## Contraintes`. L'accueil du site l'affiche avant les changements à venir ; un lien vers un écran (`[E2](#e2)`) mène à sa page. `mdx.mjs` le lit et refuse une partie inconnue, hors d'ordre ou vide, et un `{{…}}` laissé par le modèle.
- La vue des changements (`--changes`) signale un brief ajouté, retiré ou modifié, en nommant les parties qui changent.
- SKILL.md (étapes 0 et 5) et `redaction-specs.md` §1 disent quand l'écrire et le tenir à jour ; Orbe et Orbe mobile ont le leur.

## 5.1.0 · 24/12/2026

- **Changements à venir** sur l'accueil du site : par fonctionnalité, les écrans pas encore livrés avec leur statut et leur note (écart, évolution), les états à développer d'un écran qui évolue, le ticket de chaque écran (`feature.json` → `tickets`) et la dernière entrée du journal des specs. Une fonctionnalité entièrement nouvelle tient sur une ligne. Sans statut d'implémentation, la section reprend les états marqués « Nouveau » ou « Modifié ». Rien à venir : pas de section.
- `developpements.md` §1 la décrit, et rappelle de poser les badges avec soin sur un produit existant. Inscrire un ticket change désormais l'accueil (`tickets.md` §4), aucune autre page.

## 5.0.2 · 23/12/2026

- SKILL.md plus court : les scripts renvoient à leur en-tête plutôt qu'à un tableau qui répétait leurs options, et la description du build et de `site/` est resserrée. Corrigé : un projet d'avant la 3.0.0 (lots) n'est plus construit depuis la 5.0.0. `developpements.md` : la section « Ordre et suivi », qui répétait les §2 et §3, est retirée.

## 5.0.1 · 23/12/2026

- README raccourci : ce que fait le skill, exemples, installation. L'usage des scripts est sur la page Scripts de la documentation, la liste des fichiers dans le dépôt.

## 5.0.0 · 23/12/2026

- Retrait de la validation par écran (4.11.0) : l'approbation de la PR des specs dit déjà qui a validé quoi, et la vue des changements quels écrans revoir. `validate.mjs` et `validation.mjs` disparaissent, avec le champ `validation` de `feature.json` et de `site.json`, les badges, le bandeau, l'avancement et les notes du build, du résumé de PR et des tickets. Les budgets restent.
- Retrait des migrations depuis les anciens formats : `to-mdx.mjs` (sources HTML d'avant la 4.0.0) et la reprise des projets découpés en lots (d'avant la 3.0.0) par `build.mjs`, `split.mjs` et `regroup.mjs`. Un tel projet est refusé, avec un renvoi vers ui-specs 4.x pour le convertir.

## 4.11.1 · 23/12/2026

- `scripts/validation.mjs` devient une copie de `shared/`, pour que le skill `requirements-doc` calcule la même empreinte d'écran ; le badge, le bandeau et l'avancement de la validation passent dans `site.mjs`. Aucun changement pour le site ni pour les empreintes déjà inscrites.

## 4.11.0 · 23/12/2026

- **Validation par écran** : `validate.mjs <projet>/ui <feature>/<écran> --by "<nom>"` inscrit la validation d'un écran dans le `feature.json` de sa fonctionnalité (`validation` : qui, quand, empreinte du texte et des maquettes). Sans écran, il liste ce qui est validé, à valider ou à revalider ; `--check` échoue s'il en reste, pour la CI.
- Un écran modifié depuis sa validation redevient « À revalider », sans rien d'autre à faire. Une retouche de forme (mise en page de la source, numéro de fichier, statut d'implémentation) ne change pas son empreinte.
- **Sur le site** : chaque page d'écran dit « Validé » (par qui, quand), « À valider » ou « À revalider » ; l'index de la fonctionnalité et l'accueil donnent l'avancement. Le suivi s'affiche à la première validation inscrite, ou dès le cadrage avec `sources/site.json` → `validation: true`.
- **Build** : une note liste les écrans à valider et à revalider ; une validation d'écran retiré est signalée.
- **Revue d'une PR** : le résumé `--changes` donne une case à cocher par écran touché à revalider, et la vue des changements leur badge.
- **Tickets** : `tickets.mjs` signale les écrans pas encore validés, dont les tickets peuvent encore changer.
- `to-mdx.mjs` compare les sites sans le suivi de validation : l'empreinte se calcule sur les sources MDX.
- Références : `redaction-specs.md` §7 (valider écran par écran), `retours.md`, `developpements.md` §6 (avant les développements, étape de CI facultative).
- Exemple Orbe : E1 et E2 validés.

## 4.10.0 · 23/12/2026

- **Budgets des specs** : `build.mjs` signale (lignes `BUDGET`) un état, un écran ou une fonctionnalité trop longs pour se relire, se valider et se tester d'un coup, et dit comment les découper : annotations d'un état (6), mots d'une annotation (50) et de la note d'un état (60), états d'un écran (4), mots d'une page d'écran (400, environ 2 minutes de lecture), écrans (6), règles (8) et points ouverts (6) d'une fonctionnalité.
- `sources/site.json` → `budgets` change un budget (`{ "annotations": 8 }`), en retire un (`null`) ou les retire tous (`false`) ; une clé inconnue est signalée.
- Le résumé d'une PR (`--changes`, `summary.md` et l'accueil de la vue) rappelle les budgets dépassés par les écrans qu'elle touche.
- `redaction-specs.md` §6 : les budgets, et comment rester dessous.

## 4.9.0 · 23/12/2026

- **Un ticket par écran, sous un parent** : par défaut, `tickets.mjs` donne pour chaque fonctionnalité un ticket parent (objectif, écrans dans l'ordre où les prendre, règles fonctionnelles, points ouverts sans écran) et un ticket par écran, sous-ticket du parent. Une fonctionnalité d'un seul écran tient en un ticket. `--by feature` garde un ticket par fonctionnalité ; `--by screen` n'a plus lieu d'être.
- **Des tickets allégés**, qui se lisent, se valident et se testent seuls : un ticket d'écran donne sa page et sa source MDX, l'objectif de l'écran (premier paragraphe de sa note), comment l'atteindre pour le tester (« Pour tester : depuis E1… »), ses captures, ses critères d'acceptation et ses points ouverts. Le parcours, les paragraphes suivants et la suite (« Ensuite ») restent dans les specs.
- **Dépendances** : `tickets.json` donne le parent de chaque ticket d'écran (`parent`) et les tickets qui le bloquent (`depends`) : les écrans de la fonctionnalité qui y mènent et le précèdent, et le ticket `identite` dans une évolution. Le lot est dans l'ordre d'envoi.
- **Évolution** : un ticket par écran modifié, sous un parent quand la fonctionnalité en a plusieurs ou que ses règles, ses points ouverts ou son en-tête changent ; le parent résume ce qui change.
- Le lot rappelle à chaque ticket ceux de sa portée (`existing`) : au parent, ceux de la fonctionnalité ; à un ticket d'écran, ceux de cet écran. Un ticket rappelé donne ses écrans (`screens`) s'il ne couvre pas toute la fonctionnalité.
- `scripts/ticket-lot.mjs` (copie de `shared/`) : le résumé du lot montre le parent et les dépendances de chaque ticket.

## 4.8.1 · 23/12/2026

- `ticket-lot.mjs` (copie de `shared/`) : le résumé d'un lot tiré du cahier des charges (skill `requirements-doc`) dit « new requirements ».

## 4.8.0 · 23/12/2026

- **Le skill `tickets` envoie le lot** : `tickets.md` ne décrit plus que la production du lot, ce qu'il contient et l'inscription du ticket créé ; l'envoi dans l'outil (accès, conventions, doublons, pièces jointes, specs qui évoluent) passe au skill `tickets`, du même dépôt. Sans lui, le lot reste le livrable.
- **Le lot dit où inscrire chaque ticket** : `tickets.json` donne le dossier du projet (`root`) et, par ticket, le fichier et les valeurs à inscrire (`record`). `--record` passe par `scripts/ticket-lot.mjs`, partagé avec le skill `tickets`, et note le ticket envoyé dans le lot (`sent`), pour reprendre un envoi interrompu sans doublon.
- La description ne présente plus l'envoi des tickets, qui revient au skill `tickets`.

## 4.7.2 · 23/12/2026

- Le dépôt `fpasquet/screenspec` devient `fpasquet/specfirst` : `npx skills add fpasquet/specfirst --skill ui-specs`. L'ancienne adresse redirige vers la nouvelle.
- Référence design : `$schema` pointe vers le schéma du nouveau dépôt, et la clé d'extension DTCG `com.github.fpasquet.screenspec` ne change pas. Un système claude.ai porte la source `specfirst`. daisyUI : le cache passe dans `~/.cache/specfirst/`, et l'ancien `~/.cache/screenspec/` est relu.

## 4.7.1 · 23/12/2026

- `requirements-doc` rejoint le dépôt : `claude-ai.md`, `emplacement.md`, `publication.md` et `developpements.md`, comme le README, `stage.mjs` et `regroup.mjs`, ne le présentent plus comme le skill d'un autre dépôt.

## 4.7.0 · 23/12/2026

- **Référence design dans claude.ai** : `build.mjs --claude-design-system <dossier>` écrit aussi la référence en système du type d'artifact « Design System » de claude.ai (nouveau module partagé `claude-design-system.mjs`) : tokens en listes avec leurs thèmes, `tokens.css` compilé, livre de marque, une fiche et un aperçu par composant, couverture, index en lecture seule (le système suit le code). Un token que la page ne lit pas est listé dans « Non synchronisé ». La publication, première et suivantes, est décrite dans `claude-design-system.md`.
- `design-reference.mjs` expose ses règles d'usage, ses contrastes et ses aperçus de composants (`ruleLines`, `contrastLines`, `componentSamples`) ; la référence écrite ne change pas.

## 4.6.0 · 23/12/2026

- **Thèmes** : un mode sombre ou un autre thème se déclare dans `tokens.css`, après `@theme`, en bloc `.dark` ou `[data-theme="<nom>"]` qui redéfinit des tokens sous les mêmes noms, précédé d'un commentaire « Sombre : rôle » (`tokens.md` §3). `build.mjs` joint ces blocs au thème de chaque page : une maquette montre un thème avec sa classe sur la racine du cadre.
- `identite.html` donne la valeur de chaque token dans chaque thème (aperçu côte à côte), une section « Thèmes » (rôle, activation, composants de base rendus dans le thème) et une section « Contrastes ».
- **Référence design** : un fichier DTCG par thème (`themes/<nom>.tokens.json`, seulement les valeurs redéfinies) et `tokens.resolver.json`, qui les assemble selon le module resolver de DTCG 2025.10. `README.md` gagne une colonne par thème dans les tables de tokens, une section « Thèmes » et une section « Contrastes » ; `design-system.json` les liste (`themes`, `resolver`, `contrast`).
- **Contrastes** : les rapports WCAG 2.2 des paires texte / fond sont mesurés dans chaque thème (nouveau module partagé `contrast.mjs`), écrits dans la référence et signalés par `build.mjs` quand une paire obligatoire passe sous le seuil. `check-contrast.mjs` contrôle chaque bloc de thème sur les tokens du bloc `@theme`, et lit les couleurs `rgb()`, `hsl()` et `oklch()` en plus de l'hexadécimal.
- `tickets.mjs --changes` : un changement de valeur dans un thème donne aussi le ticket `identite` (« `--color-muted (sombre)` »).

## 4.5.0 · 22/12/2026

- **Cible du produit** : `sources/site.json` → `platform` vaut `web` (site ou application web responsive, par défaut), `mobile` (application iOS, Android) ou `desktop` (application macOS, Windows, Linux). Elle dit les formats de maquette permis : `build.mjs` refuse une maquette d'un autre format, avec le fichier et la cible.
- **Format tablette** : `<id>/tablet.html` (`data-frame="e2-tablet"`), cité entre desktop et mobile, rendu sur toute la largeur avec sa légende (« Tablette · 820 × 1180 »). `mdx.mjs` (copie de `shared/`) vérifie l'ordre desktop, tablette, mobile ; `to-mdx.mjs` retrouve le cadre ; la vue des changements et les tickets le nomment « maquette tablette ».
- `split.mjs --platform` inscrit la cible à la création de `site.json` et ne reprend du gabarit que les cadres et les coquilles de ses formats. Le cadre mobile de E2 du gabarit porte la pastille 4 : une application mobile garde toutes les annotations.
- Nouvelle référence `plateformes.md` : choix de la cible, formats et tailles, un design pour iOS et Android avec des variantes là où leurs conventions diffèrent, coquilles (barre d'état, barre de titre d'une fenêtre), sujets propres à une application mobile ou desktop, tokens d'une application native par `tokens.json`.
- Cadrage : la cible se demande et se note dans `CONTEXTE.md` (gabarit partagé).

## 4.4.0 · 22/12/2026

- **Tickets tirés des specs, pour n'importe quel outil de suivi** : `tickets.mjs` écrit un lot neutre dans `site/_tickets/`, que l'agent envoie ensuite avec l'accès disponible (connecteur, CLI, API). Le skill ne contient aucun code propre à un outil. Le lot contient :
  - par ticket, son corps en Markdown standard (`<id>.md`) : contexte, parcours, états d'écran avec leurs captures, annotations et règles en critères d'acceptation, points ouverts ;
  - les captures de chaque cadre (`images/`), rendues comme les pages du site ;
  - l'index `tickets.json` (schéma `tickets.schema.json`).
- `--changes [<ref>]` : un ticket par fonctionnalité touchée depuis la branche de base, qui ne décrit que ce qui change : textes avant et après, maquettes avant et après avec les zones changées encadrées, critères à revoir. Un changement de `tokens.css` donne un ticket `identite`, avec la table des tokens modifiés. Un changement de statut d'implémentation ne donne aucun ticket.
- `--by screen` : un ticket par écran. `--url` (ou `site.json` → `url`) rend absolus les liens vers les écrans.
- `--record <id> --ticket <référence>` inscrit le ticket créé dans `feature.json` → `tickets` (`site.json` pour l'identité). Un lot suivant le rappelle (`existing`), pour compléter ce ticket plutôt que d'en créer un doublon.
- Nouvelle référence `tickets.md` : choix de l'outil et de l'accès, conventions de la cible, envoi avec l'accord de la personne, pièces jointes selon ce que l'outil permet (lien vers le site publié pour les issues GitHub), suivi des specs qui évoluent.
- `stage.mjs` ne déploie pas le lot avec le site.

## 4.3.1 · 21/12/2026

- `design-reference.mjs` (copie de `shared/`) : l'index de la référence design donne le genre de chaque composant (`kind` : `base`, `template`), et le module sert aussi au skill `design-system`, qui décrit les composants React de l'application.

## 4.3.0 · 21/12/2026

- **Référence design** : `build.mjs` écrit `site/design-system/`, l'identité et les composants en fichiers ouverts, lisibles par toute personne et tout agent sans connaître screenspec ni Claude. `README.md` est le point d'entrée (règles d'usage des classes Tailwind, tokens par groupe, composants), `tokens.json` suit le format DTCG 2025.10 (W3C Design Tokens Community Group), `components/<id>.md` décrit chaque composant (variantes ou emplacements, balisage) et `design-system.json` en est l'index (schéma `design-system.schema.json`). Le site déployé et l'artifact la publient avec les pages.
- Nouveau module `design-reference.mjs` (copie de `shared/`), qui se lance aussi seul : `node design-reference.mjs <tokens.css> <dossier>`. Un token que DTCG ne sait pas dire (`calc()`, unité `em`, modificateur `--`) est écarté et listé ; les mêmes sources donnent les mêmes fichiers.
- Composants : ceux de base que les tokens permettent (bouton, champ, pastille d'état), puis les `<template id="tpl-…">` de `sources/shared/`, nommés par le commentaire qui les précède (« Coquille mobile : … »).
- `identite.html` affiche les composants de base de la référence et la lie. Le champ de saisie est un vrai `<input>`.

## 4.2.0 · 21/12/2026

- **Le statut d'implémentation reste dans `feature.json`** : il suit le code, pas la conception. Le mettre à jour ne touche aucune source d'écran, si bien que le diff des specs reste celui de la conception et que les empreintes du prototype ne bougent pas. `mdx.mjs` (copie de `shared/`) refuse `status` et `note` dans le frontmatter d'un état et renvoie à `feature.json`.
- `build.mjs` signale un statut qui ne nomme plus aucun écran ni état (renommé ou retiré).
- Schéma `feature.schema.json` : un statut peut porter sur une variante (`"e5-a": "todo"`).
- `references/developpements.md` : pourquoi le statut vit dans `feature.json`.

## 4.1.0 · 21/12/2026

- **Maquette modifiée, avant et après** : dans la vue des changements (`build.mjs --changes`), chaque cadre modifié d'un état s'affiche dans ses deux versions, côte à côte, réduit à la largeur d'une colonne, les zones changées encadrées (en rouge avant, en vert après). Le nouveau module `frame-diff.mjs` compare les deux cadres balise par balise, sans navigateur ; espaces et commentaires ne comptent pas. La relecture d'une PR qui retouche une maquette va droit à l'endroit du changement.
- **Gabarit 4.2.0** : règle `[data-diff]` qui encadre ces zones. Reconstruire les pages pour que `capture.mjs` ne les signale pas.
- `references/publication.md` (copie de `shared/`) : la vue des changements montre les maquettes modifiées avant et après.

## 4.0.0 · 21/12/2026

- **Sources HTML abandonnées** (rupture) : les états d'écran, l'en-tête et les sections d'index (règles, points ouverts, journal) s'écrivent en MDX. `build.mjs` refuse leurs sources HTML, les liste et renvoie à **`to-mdx.mjs <projet>/ui`**, qui convertit le projet sans changer aucune page. Seules les sections libres (écarts…) restent en HTML. **Migration** : lancer `to-mdx.mjs`, réécrire à la main les sections qu'il garde en HTML et que le build refuse, reconstruire. Faire la conversion dans une PR à part.
- `--changes` lit encore les sources HTML de la référence : la PR de conversion ne montre aucun état modifié, et une PR qui suit la conversion se compare à une base encore en HTML.
- `regroup.mjs` ne lit que les sources MDX (il demande la conversion sinon) et réécrit toujours en MDX l'en-tête et les sections d'index des groupes ; rien n'est écrit si l'un d'eux sortait du format. Un projet d'avant la 3.0.0, découpé en lots, se convertit d'abord.
- `to-mdx.mjs` signale les sections restées en HTML que le build refuse.
- `SKILL.md`, `regroupement.md`, `README.md` et les en-têtes de `build.mjs`, `site.mjs` et `mdx.mjs` (copie de `shared/`) décrivent un format MDX unique.

## 3.3.0 · 21/12/2026

- **Plusieurs cadres de la même taille dans un état MDX** (variante propre à une intégration) : `<Frame src="e4c/jira-desktop.html" label="Jira" />`, maquette dans `<id>/<variante>-desktop.html` (ou `-mobile.html`), élément racine `data-frame="e4c-jira-desktop"`. La légende du cadre devient « Desktop · Jira · 1280 × 820 » ; sans `label`, la variante y prend son nom. Les cadres desktop viennent avant les cadres mobiles, empilés dans la colonne de gauche à côté des annotations.
- **Variantes de disposition** (E5-A, E5-B) : un état MDX chacune (`040-e5-a.mdx`), avec sa note « À choisir si ». L'identifiant s'affiche en capitales après le tiret : `E5-A`.
- `to-mdx.mjs` convertit aussi un état HTML à variantes : chaque cadre sous sa légende, la variante tirée de son `data-frame`. Vérifié par un aller-retour : l'état remis en HTML revient au même MDX et aux mêmes maquettes.
- `--changes` nomme le cadre d'une variante : « maquette desktop (jira) ».
- `redaction-specs.md` et `SKILL.md` : variantes en MDX ; seules les sections libres s'écrivent encore en HTML.

## 3.2.0 · 21/12/2026

- **Les nouvelles sources s'écrivent en MDX** : fin de l'essai. `split.mjs` découpe le gabarit de la première fonctionnalité en sources MDX (en-tête, règles, états avec leurs maquettes dans `<id>/desktop.html` et `<id>/mobile.html`, points ouverts, journal) ; le site construit est celui de l'ancien découpage HTML. Le squelette d'une fonctionnalité suivante est en MDX lui aussi. Une section sans format MDX (section libre, pied de page) reste en HTML.
- `regroup.mjs` écrit en MDX l'en-tête et les sections d'index de chaque groupe quand ils rentrent dans le format, même venus d'une source HTML ; sinon ils restent en HTML, signalé seulement quand l'origine était en MDX.
- `SKILL.md`, `redaction-specs.md` (anatomie d'un écran, itérations) et `README.md` décrivent les sources MDX ; un état à plusieurs maquettes par taille (variantes) s'écrit encore en HTML. L'en-tête de `build.mjs` présente le MDX comme le format des sources.
- Gabarit : la section des règles reçoit l'ancre `#regles`, comme son rendu MDX.
- Hors du skill : schéma JSON du frontmatter (`schemas/mdx.schema.json`) et page « Sources MDX » de la documentation.

## 3.1.0 · 21/12/2026

- **`to-mdx.mjs`** passe les sources HTML d'un projet en MDX : chaque état d'écran devient `NNN-<id>.mdx`, avec ses maquettes dans `<id>/desktop.html` et `<id>/mobile.html`, et l'en-tête et les sections d'index (règles, points ouverts, journal) leur `.mdx`. Il n'écrit rien si le site reconstruit diffère. Les attributs `data-source`, les commentaires hors des maquettes et les blancs entre balises ne comptent pas. Une section libre, un état à plusieurs maquettes ou un balisage hors du gabarit restent en HTML, et le script le dit. Vérifié sur l'exemple Orbe remis en HTML, qui revient au MDX actuel, et sur le gabarit découpé par `split.mjs`.
- `mdx.mjs` (copie de `shared/`) : `htmlStateToMdx` tire la source MDX et les maquettes du HTML d'un état ; `stringifyMdx` écrit aussi les états ; `htmlToMdx` accepte une section de règles sans `id` (celle du gabarit), qui reçoit l'ancre `#regles`.
- Exemple Orbe : la valeur `from` de E1 perd ses guillemets, facultatifs en YAML, comme l'écrit le script.

## 3.0.2 · 21/12/2026

- `daisyui.mjs` tire le thème daisyUI relié aux tokens de `scripts/daisyui-theme.mjs`, copie de `shared/` commune avec `design-system` : les maquettes et l'application déclarent le même thème. Pages construites inchangées.

## 3.0.1 · 21/12/2026

- Renvois vers `design-system` sans nom de dépôt, le skill rejoignant screenspec : `SKILL.md`, `developpements.md`, `tailwind.md` et `emplacement.md` (copie de `shared/`). Seul `requirements-doc` vient encore de `fpasquet/skills`.

## 3.0.0 · 21/12/2026

- **Specs découpées par fonctionnalités uniquement** (rupture) : le découpage en lots disparaît. Le format des projets passe en version 2 : `sources/site.json` liste les fonctionnalités dans `features`, et chacune est décrite par `sources/<feature>/feature.json`. La clé `grouping` est retirée, et les titres du site parlent de fonctionnalités.
- **Projets d'avant la 3.0.0 toujours lus** : `site.json` → `lots`, `lot.json` et `grouping` sont encore acceptés par `build.mjs`, `split.mjs` et `capture.mjs`, et `build.mjs` affiche une note qui dit quoi renommer. Les pages construites ne changent pas d'adresse.
- **`regroup.mjs` reprend un ancien projet** : il écrit `features` et `feature.json`, retire le préfixe « Lot N · » des libellés et signale les textes qui parlent encore de lots. `regroupement.md` devient « Réorganiser les fonctionnalités ».
- **`split.mjs --new <feature>`** écrit `feature.json` ; **`capture.mjs --feature`** remplace `--lot`, gardé comme alias.
- **Mémoire de projet** : le tableau de `CONTEXTE.md` liste les fonctionnalités, sans ligne « Découpage ».
- **Cahier des charges** : `developpements.md` suit `requirements-doc`, qui ne chiffre ni ne planifie plus. Le site statique décrit le cahier des charges sans « estimations ».
- **Références** recopiées de `shared/` : `emplacement.md` (droits de lecture, sans chiffrage), `capture.mjs`, `bundle.mjs` et `mdx.mjs` (commentaires).

## 2.1.0 · 21/12/2026

- **Page d'identité générée** : `build.mjs` écrit `site/identite.html` depuis `tokens.css`, une page pour tout le site au lieu d'une annexe recopiée dans chaque lot. Chaque token est rangé sous le commentaire de groupe qui le précède (`/* Surfaces */`), avec son aperçu (couleur, police, rayon, ombre, espacement), sa valeur et son commentaire d'usage ; suivent les composants de base (boutons, champ, pastilles). L'accueil et la navigation y mènent.
- **Liens `#identite`** des sources (pastille de l'en-tête) réécrits vers `identite.html`.
- **Ancienne annexe** (`NNN-identite.html` dans un lot) : ignorée par le build, avec une note qui liste les fichiers à supprimer. `split.mjs` ne la copie plus dans un nouveau lot, `regroup.mjs` ne la reprend plus et le signale.
- **Gabarit 4.1.0** sans section « Annexe · Identité visuelle » ni lien « Identité » dans la navigation ; la pastille de l'en-tête dit « voir l'identité ».
- `redaction-specs.md` : la structure du document n'a plus d'annexe ; un commentaire d'usage court sur chaque token rend la page d'identité utile.
- L'exemple Orbe n'a plus d'annexe.

## 2.0.0 · 21/12/2026

- **Bouton « Retours » retiré** des pages de specs (gabarit 4.0.0) : panneau, mode « Annoter », repères R1, R2…, export Markdown et stockage dans le navigateur. Les retours passent par les outils de lecture déjà en place : commentaires de l'artifact, commentaires de la PR sur les lignes des sources, ou texte dans la conversation. Les retours encore enregistrés dans un navigateur ne sont plus accessibles depuis les pages : les exporter avant de reconstruire.
- **`retours.md`** décrit le traitement des retours quelle que soit leur source ; la méthode ne change pas (ne lire que les sources désignées, une itération par série, réponse en tableau).
- **`<meta name="specs-ui-site">`** n'est plus écrit : seul le bouton le lisait.
- `publication.md`, `emplacement.md` et `claude-ai.md`, recopiés de `shared/`, ne citent plus le bouton.

## 1.2.1 · 21/12/2026

- **README** : la section « Reprendre un projet de `specs-ui` » est retirée. Le format des projets ne change pas.
- **`publication.md`** : ne renvoie plus à la recette Google Cloud de la documentation, retirée. L'exemple Cloudflare Pages reste le seul décrit.

## 1.2.0 · 19/12/2026

- **En-tête et sections d'index en MDX (essai)** : `000-header.mdx`, `NNN-regles.mdx`, `NNN-ouverts.mdx` et `NNN-journal.mdx`, rendus comme le HTML du gabarit (format dans l'en-tête de `scripts/mdx.mjs`). L'identifiant d'une règle (`data-rf`) ouvre sa puce, entre accents graves. L'annexe d'identité reste en HTML. L'exemple Orbe est converti.
- **`--changes`** : une section d'index en MDX se compare règle par règle, point ouvert par point ouvert, entrée par entrée. Une section d'index se reconnaît à son genre, lu dans le nom du fichier, plutôt qu'à son ancre : une ancre qui change donne « Modifié », et non plus « Retiré » puis « Ajouté ». Les liens « Avant » et « Après » visent l'ancre de chaque version.
- **`regroup.mjs`** : lit l'en-tête et les sections d'index en MDX, et les réécrit en MDX dans les nouveaux groupes. Ce qui ne rentre plus dans le format (texte libre venu d'un lot en HTML…) reste en HTML, avec un avertissement.
- **Frontmatter MDX** : une valeur qui commence par « # », ou qui contient un deux-points suivi d'une espace (« Interface : proposition A »), s'écrit entre guillemets, comme l'exige YAML. Elle était acceptée sans, alors qu'un outil YAML la refuse ou la lit autrement.

## 1.1.3 · 19/12/2026

- **Premier état d'un lot écrit en MDX** : il garde l'espacement du gabarit (`mt-10`, au lieu du `mt-16` des états suivants), comme une source HTML. Passer cet état de HTML à MDX ne change plus le site, `data-source` mis à part.

## 1.1.2 · 19/12/2026

- **Exemple Cloudflare de `publication.md`** : le workflow fait maintenant ce que dit le texte. Une étape « Cloudflare » vérifie les secrets (sans eux, avertissement, site construit sans déploiement ni commentaire de PR, CI verte : cas d'une PR depuis un fork) et crée le projet Pages au premier passage, avant que « Destination » ne lise son sous-domaine. Auparavant, la requête de « Destination » échouait sans secrets, et rien ne créait le projet.

## 1.1.1 · 19/12/2026

- **Relecture du français**, sens inchangé : `SKILL.md`, `README.md`, `redaction-specs.md`, `tailwind.md`, `developpements.md` (liste « Ordre » réparée), `delegation.md`, `retours.md`, `regroupement.md`, `site-existant.md`, commentaires de `build.mjs`, `regroup.mjs` et `stage.mjs`, et les copies de `shared/` (`claude-ai.md`, `emplacement.md`, `publication.md`, `qualite-ui.md`, `tokens.md`, `templates/contexte.md`, `prepare-publish.mjs`).

## 1.1.0 · 19/12/2026

- **Sources MDX (essai)** : un état d'écran peut s'écrire `NNN-<id>.mdx` (frontmatter, note, `<Frame src="…" />`, liste « Annotations ») avec ses maquettes à part dans `<id>/desktop.html` et `<id>/mobile.html`. Le build rend la même section qu'une source HTML : passer un état d'un format à l'autre ne change rien au site, sinon `data-source`. Le format est un sous-ensemble strict, lu sans dépendance par `scripts/mdx.mjs` (copie de `shared/`) ; un écart (composant inconnu, clé inconnue, annotation hors d'ordre, pastille sans annotation, cadre mal nommé) arrête le build avec le fichier et la ligne.
- **`--changes`** nomme ce qui change dans un état MDX (« annotation 3 · maquette mobile », « titre », « parcours ») au lieu de « maquette ou texte ». Les textes se comparent par champ : un texte retouché s'affiche avant et après, mots retirés et ajoutés surlignés, même quand une annotation insérée plus haut l'a renuméroté.
- **`regroup.mjs`** déplace aussi les sources MDX et les dossiers de leurs maquettes.
- Dans l'exemple Orbe, E2 passe en MDX ; les autres états restent en HTML.

## 1.0.2 · 19/12/2026

- **`emplacement.md`** (copie de `shared/`) : le dossier `audit/` du skill `ui-audit` figure dans la structure d'un projet et dans le `.gitignore` (`specs/audit/site/`).

## 1.0.1 · 18/12/2026

- **Contraste des badges d'écran** dans l'habillage clair (template 3.1.5) : `--doc-new` passe à `#05674b` et `--doc-changed` à `#924400`. Sur leur fond teinté, « Nouveau » et « Livré » tombaient à 4,1:1 et « Modifié » à 4,3:1, sous le seuil AA de 4,5:1 ; ils passent au-dessus de 4,9:1. Relevé par un audit d'accessibilité de l'exemple Orbe. Au build suivant, toutes les pages changent (couleurs et version du template).

## 1.0.0 · 18/12/2026

- **Première version stable**, installée depuis `fpasquet/screenspec` (`npx skills add fpasquet/screenspec --skill ui-directions ui-specs`). Le format des projets est décrit par les schémas JSON du dépôt (format 1) et vérifié par ses tests sur l'exemple Orbe ; [documentation](https://fpasquet.github.io/screenspec/).
- **`stage.mjs`** publie `ui/propositions.html` seul tant que les specs ne sont pas construites : un site statique montre les propositions dès l'étape du skill `ui-directions`, puis le site des specs prend le relais à son premier build.
- **`publication.md`** (copie de `shared/`) le dit.

## 0.1.0 · 18/12/2026

- **Reprise de `specs-ui` 3.15.0** (dépôt `fpasquet/skills`), sous le nom `ui-specs`. Le format des projets ne change pas : `<projet>/ui/`, `sources/site.json`, `lot.json`, `tokens.css`, `site/.published.json`, attributs `data-rf`, statuts, clé des retours dans le navigateur. Un projet de `specs-ui` se reprend tel quel ; à son premier build, toutes les pages changent d'une ligne (le commentaire d'en-tête nomme `ui-specs`), et la publication suivante les renvoie toutes une fois. Vérifié sur un projet de test : les deux builds ne diffèrent que par ce commentaire.
- **Identité et propositions sorties du skill** : les trois propositions (disposition + thème) et la reprise de l'identité d'un site existant passent au skill `ui-directions`, qui crée `tokens.css`, `propositions.html` et `CONTEXTE.md`. Ce skill commence à l'inventaire des écrans quand l'identité existe.
- **Fichiers partagés** : `capture.mjs`, `check-contrast.mjs`, `daisyui.mjs`, `bundle.mjs`, `pack.mjs`, `prepare-publish.mjs`, les références `qualite-ui.md`, `tokens.md`, `claude-ai.md`, `emplacement.md`, `publication.md` et les gabarits `tokens.css`, `contexte.md` sont des copies de `shared/`, communes aux skills de screenspec.
- **Références redécoupées** : `depot-specs.md` et `hebergement.md` deviennent `emplacement.md` (où vivent les specs), `publication.md` (artifact ou site statique, CI, exemple Cloudflare Pages) et `developpements.md` (statuts, écarts, PR de specs et PR de code, passage aux développements). Le vocabulaire des tokens quitte `tailwind.md` pour `tokens.md`. La répartition du travail entre modèles va dans `delegation.md`. La recette Google Cloud et IAP et le changement d'emplacement d'un projet passent dans la documentation du dépôt.
- **`split.mjs`** ne fait plus que créer un lot (`--new <lot> --root <projet>/ui`) : le découpage d'un document 1.x en sources est retiré, comme `upgrade.mjs`, `recover.mjs` et `migrate-layout.mjs`, qui restent dans `specs-ui` (`fpasquet/skills`).
- **Retirés** : l'option Design System pour Claude Design (et ses gabarits), les réflexions, dossiers et calculateurs dans les consignes. `stage.mjs` assemble toujours les dossiers, les calculateurs et le cahier des charges s'ils existent.
- **`daisyui.mjs`** : cache dans `~/.cache/screenspec/daisyui/`, avec repli sur l'ancien cache de `specs-ui`.
