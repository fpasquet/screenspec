---
title: Changer d'emplacement
description: Déplacer les specs d'un dépôt de specs vers l'application, ou l'inverse, avec leur historique.
---

<!-- Repris de depot-specs.md §8 (specs-ui 3.15.0, fpasquet/skills). Mise en forme du site : phase 4 de PLAN.md. -->


L'historique suit le projet dans les deux sens, avec `git subtree`. **Avant de commencer**, repérer les branches de l'origine qui modifient le dossier sans être fusionnées (`git log --oneline origin/main..<branche> -- <dossier>` pour chaque branche distante, ou les PR ouvertes) : les fusionner d'abord, ou les reporter après l'import en fusion à trois. L'historique se découpe depuis la branche principale à jour, nommée explicitement : sans elle, `git subtree split` découpe la branche checkoutée.

Dans les deux sens, après l'import : vérifier que les fichiers sont identiques à l'origine (`cmp` de chaque fichier avec `git show origin/main:<projet>/<chemin>`), puis reconstruire chaque livrable. Une version plus récente des skills change le gabarit de toutes les pages, que le site ne versionne pas, et peut régénérer des fichiers versionnés (extraction du cahier des charges, `requirements.md`) : les commiter à part, dans un commit qui nomme la version. Les artifacts gardent leur URL, puisque les `.published.json` et les URL des mémoires suivent.

### 8.1 D'un dépôt de specs vers l'application

```sh
# Dans le dépôt de specs : l'historique du projet sur une branche locale
git fetch && git subtree split --prefix=<projet> origin/main -b <projet>-history     # dépôt dédié : pas de --prefix, la branche principale suffit
# Dans l'application, sur la branche de la PR de specs (skill `ui-specs`, `developpements.md` §3)
git switch -c docs/specs-import origin/main
git subtree add --prefix=specs ../<dépôt de specs> <projet>-history
```

- **Un ancien dossier `specs/`** encore dans l'application (copie d'avant un premier déplacement) bloque `subtree add` : vérifier qu'il n'a rien de plus récent que le dépôt de specs (`git log -1 -- specs`, comparer), le retirer dans un commit de la même branche (`git rm -r specs`), puis importer.
- **Dans `specs/`**, sur la même branche :
  - `requirements.json` : retirer `export.to` et `code` (le code se trouve seul, `developpements.md` §4), ou les réécrire depuis `specs/requirements` si l'export reste (`../../docs/requirements`) ;
  - `site.json` → `assets` : vers le dossier public de l'application (`../../apps/web/public/assets`), et retirer de `specs/ui/assets/` les images copiées qui y sont déjà ;
  - le README du projet devient `specs/README.md` : commandes depuis la racine de l'application, adresses de lecture ;
  - les chemins cités dans les mémoires (`<projet>/ui` devient `specs/ui`), et `CONTEXTE.md` → emplacement et publication ;
  - les skills de screenspec et `requirements-doc` dans le `skills-lock.json` de l'application, aux versions épinglées par le dépôt de specs ; le `.gitignore` de `emplacement.md` §2.
- **Avant l'import, préparer l'application**, dans la même PR ou une PR qui précède : les lignes `specs/` du `.gitignore` (`emplacement.md` §2), et `specs/` dans l'ignore du formateur (`.prettierignore`). Sans cela, le contrôle de format de la CI échoue sur le HTML et le JSON des sources, et un hook pre-commit qui formate les fichiers indexés réécrit les sources des skills.
- **Garder l'historique, ou non.** Il ne survit qu'à une fusion par commit de fusion (merge commit) : un squash l'écrase. Le garder a aussi un coût :
  - la CI qui vérifie chaque message de commit de la PR (commitlint de la base à la tête) le fait aussi pour les commits importés, écrits sous d'autres règles : limiter la vérification à la première ascendance (first-parent) ;
  - les `(#n)` des sujets renvoient, dans l'application, à ses propres PR ;
  - des specs qui avaient déjà quitté cette application ramènent leurs anciens commits sous de nouveaux identifiants, en double dans `git log -- specs`.

  Sans historique, notamment quand le dépôt n'autorise que le squash, importer une copie dans un seul commit qui cite son origine : `git -C ../<dépôt de specs> archive origin/main <projet> | tar -x --strip-components=1 -C specs` (dépôt dédié : sans `<projet>` ni `--strip-components`). L'historique reste lisible dans le dépôt de specs.
- **Une seule PR possible** pour l'épinglage des skills, la préparation et l'import : le contrôle de portée (`pr-scope.mjs --strict`) n'arrive qu'avec la PR de code qui suit, et cette PR mêlée est la dernière.
- **PR de code qui suit** (skill `ui-specs`, `developpements.md` §3) : CI (`trace.mjs specs/requirements --strict` à la place de `docs/requirements` si l'export disparaît, `pr-scope.mjs`, preview), `AGENTS.md` (skill `ui-specs`, `developpements.md` §3), copie des tokens reposée depuis `specs/ui` (`tokens.mjs` de `design-system` 1.2.2 ou plus récent : mêmes tokens, nouvelle provenance), et `git rm -r docs/requirements` si l'export disparaît, avec l'accord de la personne.
- **Dans le dépôt de specs**, après la fusion et avec l'accord de la personne : retirer le dossier du projet (`git rm -r <projet>`), et noter dans l'index du dépôt où il vit désormais. Puis supprimer la branche `<projet>-history`.
- **Lots → fonctionnalités** : un produit qui arrive dans son application est souvent déjà livré. Le regroupement (`regroup.mjs` de `ui-specs`, puis de `requirements-doc`) se fait **dans une PR de specs à part**, après l'import : sa vue des changements ne montre que des déplacements, et les identifiants ne changent pas.

### 8.2 De l'application vers un dépôt de specs

```sh
# Dans le dépôt de l'application : l'historique de specs/ (de origin/main) sur une branche locale
git fetch && git subtree split --prefix=specs origin/main -b specs-history
# Dépôt dédié, neuf et vide : les livrables à sa racine, avec leur historique
git pull ../<app> specs-history
# Ou dépôt partagé, qui a déjà au moins un commit : le projet dans son dossier
git subtree add --prefix=<projet> ../<app> specs-history
```

Dans un dépôt partagé, `git log -- <projet>` s'arrête au commit d'import : l'historique d'avant se lit avec `git log <commit d'import>^2` ou `git blame`. Une branche non fusionnée se reporte en fusion à trois, puis se commite en citant la branche ou la PR :

```sh
git -C ../<app> diff --full-index origin/main...<branche> -- specs | git apply -3 -p2 --directory=<projet>
```

Sans `--directory` dans un dépôt dédié. Puis, dans cet ordre :

1. **Dans le dépôt de specs** : reconstruire et contrôler ; corriger les chemins qui sortaient de `specs/` (`site.json` → `assets` vers le clone de l'application ou images copiées dans `<projet>/ui/assets/`, `emplacement.md` §3 ; `requirements.json` → `code`) ; réécrire le README du projet ; relire les chemins des mémoires ; ajouter le projet à l'index du dépôt, commiter, puis **pousser**, avec l'accord de la personne.
2. **Dans l'application, sur une branche, une seule PR** : l'export (`export.mjs <projet>/requirements --to ../<app>/docs/requirements`, depuis le dépôt de specs, qui note `export.to` : commiter ce changement dans le dépôt de specs) ; la copie des tokens (`tokens.mjs <app> --from <projet>/ui`) ; le renvoi dans `AGENTS.md` (`emplacement.md` §3) et `trace.mjs docs/requirements --strict` dans la CI ; retirer ce qui ne servait qu'aux specs (scripts `specs:*`, étapes de CI, skills de la chaîne dans `skills-lock.json` sauf `requirements-doc` si la CI trace l'export, et `design-system`) ; `git rm -r specs` et les lignes `specs/…` du `.gitignore`, seulement une fois le dépôt de specs poussé et avec l'accord de la personne.
3. Après la fusion, supprimer la branche locale `specs-history`.
