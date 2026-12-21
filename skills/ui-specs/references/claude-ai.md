# Travailler dans le chat claude.ai

<!-- Copie de shared/references/claude-ai.md : ne pas modifier ici, modifier la source puis lancer npm run sync. -->

Consignes communes aux skills de screenspec (`ui-directions`, `ui-specs`, `ui-prototype`), et à `requirements-doc` du dépôt `fpasquet/skills`, quand ils tournent dans le chat claude.ai plutôt que dans Claude Code. Le reste de chaque `SKILL.md` s'applique tel quel ; seuls changent la reprise d'un projet, la publication, les contrôles en navigateur et l'accès au réseau.

## 1. Reconnaître l'environnement

On est dans le chat claude.ai quand l'outil Artifact de Claude Code (paramètres `file_path` et `files`) n'existe pas et que le bac à sable d'exécution de code est disponible : dossier `/mnt/user-data/` (fichiers joints dans `uploads/`, livrables dans `outputs/`), skills sous `/mnt/skills/`. Vérifier avec `ls /mnt/user-data /mnt/skills/*/` plutôt que de le supposer.

Trois différences déterminent tout le reste :

- **le disque ne dure pas** : chaque conversation repart d'un bac à sable vide ;
- **un artifact ne contient qu'un fichier**, sans publication incrémentale ni URL stable à mettre à jour ;
- **le réseau est filtré** (par défaut, gestionnaires de paquets seulement) et **Chrome n'est pas installé**.

`<skill>` désigne le dossier du skill en cours (par exemple `/mnt/skills/user/ui-specs`) : chaque skill de screenspec a sa copie de `pack.mjs` et de `bundle.mjs`. Pour le cahier des charges, prendre celles de `ui-specs`.

## 2. Reprendre un projet : l'archive `specs.zip`

L'archive du dossier du projet (`<projet>/`, comme dans le dépôt : `emplacement.md`) tient lieu de dépôt git d'une conversation à l'autre. Elle garde le nom du dossier ; un projet d'un dépôt de specs s'archive de la même façon pour être repris dans le chat.

- **Début de conversation** : si la personne joint `specs.zip`, la restaurer dans un dossier de travail, puis lire la mémoire du skill (`CONTEXTE.md`, `PROTOTYPE.md` ou `REQUIREMENTS.md`) comme d'habitude :

  ```sh
  node <skill>/scripts/pack.mjs --extract /mnt/user-data/uploads/specs.zip .
  ```

  Si le projet est déjà commencé et qu'aucune archive n'est jointe, la demander avant tout travail, plutôt que de repartir de zéro.
- **Fin de chaque étape qui modifie le projet** : refaire l'archive, la livrer, et rappeler à la personne de la télécharger et de la joindre à la prochaine conversation.

  ```sh
  node <skill>/scripts/pack.mjs <projet> /mnt/user-data/outputs/specs.zip
  ```

  L'archive exclut ce qui se reconstruit (sites construits, `node_modules/`, `publish/`) : après restauration, relancer `build.mjs` avant de publier.

## 3. Publier : une version autonome en un seul fichier

`prepare-publish.mjs` et l'outil Artifact multi-pages ne servent pas ici. Construire comme d'habitude, puis `bundle.mjs` produit un fichier HTML unique, qui intègre les pages, les scripts (Tailwind, Lucide, Alpine, Mermaid) et les images, et s'ouvre sans réseau, hormis pour les polices web :

| Livrable | Commande |
|---|---|
| Specs | `node <skill>/scripts/bundle.mjs <projet>/ui/site /mnt/user-data/outputs/specs-<produit>.html` |
| Prototype | `node <skill>/scripts/bundle.mjs <projet>/prototype/site /mnt/user-data/outputs/prototype-<produit>.html` |
| Cahier des charges | `node <ui-specs>/scripts/bundle.mjs <projet>/requirements/requirements.html /mnt/user-data/outputs/cahier-des-charges-<produit>.html`, plus `requirements.md` copié dans `outputs/` |

- Présenter le fichier à la personne : elle l'ouvre dans l'aperçu de claude.ai, le télécharge, l'ouvre dans un navigateur ou le joint à un message. Chaque page garde ses liens, ses ancres (`#e3b`) et, pour le prototype, ses données d'une page à l'autre.
- Une nouvelle version remplace le fichier entier : il n'y a ni `.published.json` à confirmer, ni URL à noter. Garder dans la mémoire du projet les URL des artifacts déjà publiés depuis Claude Code : elles resserviront si le projet y revient.
- Les observations du prototype restent dans le navigateur de chaque lecteur : la personne copie l'export et le colle dans le chat. Les retours sur les specs s'écrivent dans le chat, en citant l'écran.
- Au premier appel, `bundle.mjs` télécharge les scripts depuis le CDN, en repassant par curl si besoin, sinon depuis le registre npm (autorisé par défaut), puis les garde en cache pour la conversation.

## 4. Vérifier sans navigateur

Sans Chrome, `capture.mjs` fait les contrôles statiques (version du template, blocs `data-use` sans template) et indique ce qu'il n'a pas vérifié : icônes, contenu coupé, pastilles, planches. **Le dire à la personne**, sans prétendre avoir relu le rendu. `check.mjs` (prototype) a besoin d'un navigateur.

Pour disposer de Chrome, la personne ajoute `storage.googleapis.com` aux domaines autorisés (Paramètres → Capacités → Exécution de code → Domaines supplémentaires autorisés), puis dans une nouvelle conversation :

```sh
npx @puppeteer/browsers install chrome-headless-shell@stable --path /tmp/chrome
export CHROME_PATH="$(ls /tmp/chrome/chrome-headless-shell/*/chrome-headless-shell-linux64/chrome-headless-shell)"
export CHROME_ARGS=--no-sandbox   # le conteneur n'offre pas le bac à sable de Chrome
```

`capture.mjs` vérifie que Chrome démarre et revient aux contrôles statiques s'il échoue, avec le message d'erreur. S'il manque des bibliothèques système, le dire et s'en tenir aux contrôles statiques.

## 5. Réseau

- **npm** : autorisé par défaut. `npm install` dans `<projet>/prototype/` installe Tailwind, compilé au build.
- **Site existant** (étape 1B de `ui-directions`) : `extract-identity.mjs` télécharge le site, ce que le filtre bloque par défaut. Proposer à la personne soit d'ajouter le domaine du site aux domaines autorisés, soit de joindre des captures d'écran et la feuille de style du site. Le script repasse par curl quand `fetch` échoue, car curl suit le proxy du bac à sable.
- Une commande bloquée par le filtre échoue souvent avec une erreur 403 ou un échec de résolution DNS : ne pas réessayer en boucle, mais indiquer quel domaine manque.
