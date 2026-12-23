# Publier la référence design dans claude.ai

<!-- Copie de shared/references/claude-design-system.md : ne pas modifier ici, modifier la source puis lancer npm run sync. -->

Facultatif : seulement quand la personne le demande. La référence design (`design-system/`) reste la source que tout agent lit. Le système publié en est une copie, au format du type d'artifact « Design System » de claude.ai : une page où se lisent les tokens de chaque thème, les fiches et les aperçus des composants, sous une couverture. La personne la partage depuis claude.ai.

## 1. Produire les fichiers

| Skill | Commande |
|---|---|
| `ui-specs` | `node <skill>/scripts/build.mjs <projet>/ui --claude-design-system <dossier>` |
| `design-system` | `node <skill>/scripts/reference.mjs <app> --claude-design-system <dossier>` |

`<dossier>` est un dossier de travail hors du dépôt, jamais `site/` (déployé) ni la référence elle-même. La commande réécrit `<dossier>/project/` en entier :

| Fichier | Contenu |
|---|---|
| `design-system.json` | index du type : titre, marqueur, `"editing": "code"` (la page se lit sans se modifier), dernier changement |
| `tokens.json` | tokens en listes, couleurs et ombres par thème, avec leur note d'usage |
| `tokens.css` | les mêmes tokens compilés, un bloc `[data-theme]` par thème |
| `README.md` | livre de marque : règles d'usage, thèmes, typographie, icônes, contrastes, composants |
| `components/<Nom>/` | fiche (`README.md`) et aperçu (`preview.html`, Tailwind CSS v4 du CDN) |
| `components/Cover/preview.html` | couverture : la palette en blocs, un motif tiré des échelles, le nom |

Les noms restent ceux des variables CSS du produit (`color-primary` donne `--color-primary`) : les classes des fiches valent dans le système comme dans le code. Un thème s'y active par `data-theme` sur `<html>`, et non par sa classe (`.dark`) ; le livre de marque donne les deux.

## 2. Première publication

1. Créer l'artifact **une seule fois**, depuis le type « Design System », avec le nom du produit pour titre : outil Artifact de Claude Code (URL du type), ou `create_from_type` d'un serveur d'artifacts. Noter son URL dans la mémoire du projet (`CONTEXTE.md`, `DESIGN-SYSTEM.md`) : une mise à jour la reprend, jamais un nouvel artifact.
2. Publier chaque fichier de `<dossier>/project/` au chemin `project/<chemin>`. L'index `project/design-system.json` part dans le **dernier** appel : avec un outil qui prend une liste de fichiers, plusieurs appels, l'index à la fin. Rien à téléverser : les polices web viennent de Google Fonts.
3. Donner le lien à la personne : l'artifact naît privé, elle choisit avec qui le partager.

## 3. Mettre à jour

1. Lire l'index publié (`project/design-system.json`) et l'écrire dans `<dossier>/project/design-system.json` avant la commande : il garde ses clés (titre, groupes de ressources, marqueur) et seul son dernier changement est remplacé.
2. Relancer la commande, puis publier comme au 2, sur la version courante de l'artifact.
3. Comparer la liste des fichiers de l'artifact avec `<dossier>/project/`, puis retirer les dossiers `project/components/<Nom>/` que la commande n'écrit plus. Ne jamais retirer ce que la page produit (`project/api/`, `project/manifest.json`) ni ce que la personne y a déposé (`project/assets/`, `project/fonts/`).

## 4. Limites

- Un token que la page ne lit pas (`calc()`, `color-mix()`, espacement redéfini par un thème, animation) est écarté et listé dans la section « Non synchronisé » du livre de marque. La référence et le code le gardent.
- Un composant React s'y montre par ses classes, un aperçu par prop de variantes, sans son code. Une famille de classes n'a que sa fiche.
- La page refuse toute modification. Si la personne retire `"editing": "code"` de l'index pour éditer dans claude.ai, la synchronisation suivante remplacera ses changements : le lui dire avant de relancer.
