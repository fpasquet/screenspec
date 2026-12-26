# Publier : artifact claude.ai ou site statique

<!-- Copie de shared/references/publication.md : ne pas modifier ici, modifier la source puis lancer npm run sync. -->

Consignes communes aux skills de specfirst. Les livrables construits (propositions, specs avec leurs parcours cliquables, et le cahier des charges du skill `requirements-doc` s'il y en a un) sont des fichiers HTML statiques : ils se lisent dans un **artifact** claude.ai, sur un **site statique** déployé par la CI, ou les deux. Rien dans les sources ne dépend de l'un ou de l'autre.

## 1. Choisir

| | Artifact claude.ai | Site statique |
|---|---|---|
| Qui publie | l'agent, avec l'outil Artifact (`prepare-publish.mjs`) | la CI, à chaque fusion et pour chaque PR |
| Qui lit | les comptes claude.ai de l'organisation, ou un lien public | ceux que l'hébergement autorise : IAP, SSO, réseau interne, ou tout le monde (site public) |
| Revue d'une PR | non : une seule version en ligne | preview par PR, vue des changements, résumé en commentaire |
| Retours | commentaires de l'artifact | commentaires de la PR, sur les lignes des sources |
| Sans Claude | non | oui : n'importe quel agent, ou aucun |

Les deux peuvent se cumuler : un artifact pour le client, le site pour l'équipe. Le choix se note dans la mémoire du projet (`CONTEXTE.md` → « Publication »), et les adresses dans les fichiers de configuration :

- **artifact** : `sources/site.json` → `artifact`, `requirements.json` → `artifacts.requirements` ;
- **site statique** : `sources/site.json` → `url` (adresse du site des specs, par exemple `https://specs.orbe.dev/main/ui/`), `requirements.json` → `url`. Le cahier des charges et son export renvoient alors chaque écran à sa page sur le site, au lieu de l'artifact.

Sans outil Artifact (autre agent que Claude, CI), le site statique est la seule publication : l'agent construit, et la CI déploie au push.

## 2. Ce qui se construit et se déploie

| Usage | Commandes (depuis la racine du dépôt, `<projet>` = `specs` dans l'application) |
|---|---|
| Site principal (branche par défaut) | `build.mjs <projet>/ui --status`, `build.mjs <projet>/requirements` s'il existe, puis `stage.mjs` |
| Preview d'une PR qui touche les specs | `build.mjs <projet>/ui --changes origin/<base> --status`, `build.mjs <projet>/requirements --changes origin/<base>` s'il existe, puis `stage.mjs … --url <adresse de la preview> --changes origin/<base>` |
| Ce qui reste à développer | `build.mjs <projet>/ui --status` (défaut `gap,change,doing,todo` ; `--status gap` pour les seuls écarts) |

- **Vues de revue** (skill `ui-specs`, `build.mjs`) : `site/_changes/` montre seulement les états d'écran ajoutés, modifiés (maquette, composant partagé, statut), déplacés ou retirés, chacun avec sa version d'avant et la liste des textes retirés et ajoutés, puis les sections modifiées des index des fonctionnalités (règles, points ouverts, journal). Une maquette modifiée s'y montre avant et après, côte à côte, les zones changées encadrées. `site/_status/` montre les états non livrés, par statut. Ces vues renvoient au site complet, publié à côté d'elles, et ne sont jamais publiées dans l'artifact.
- **Changements du cahier des charges** (skill `requirements-doc`, `build.mjs --changes`) : `changes.html` et `changes.md`, identifiant par identifiant (RF, NF, ADR, RQ : ajouté, modifié avec avant et après, retiré), et le texte modifié hors identifiants.
- La comparaison part du point de départ de la branche (merge-base), comme le diff d'une PR, et inclut les modifications qui ne sont pas encore dans un commit : la vue se construit donc aussi en local, avant d'ouvrir la PR. La CI récupère tout l'historique (`fetch-depth: 0`).
- **`stage.mjs <projet> <out> [--url <adresse>] [--changes [<ref>]]`** (skill `ui-specs`) assemble ce qui est construit : `index.html` (livrables, dossiers, calculateurs et vues de revue), `ui/` (ou `ui/propositions.html` seul, tant que les specs ne sont pas construites), `requirements/index.html` et `requirements/changes.html`, `dossiers/` et `calculateurs/` (pages copiées avec un bandeau commun), et `changes.md`, résumé pour le commentaire de PR (liens absolus avec `--url` ; avec `--changes`, les dossiers et calculateurs ajoutés, modifiés ou retirés depuis le point de départ de la branche). Les fichiers de suivi (`.published.json`) n'y sont pas copiés.
- Les pages chargent Tailwind, les polices et les icônes depuis un CDN (jsdelivr, Google Fonts) : le navigateur du lecteur doit y accéder. Pour une lecture hors ligne, la version autonome (`bundle.mjs`) reste disponible.

## 3. CI : déployer le site et les previews

La CI construit les livrables et assemble le site à chaque push sur la branche principale (dossier `main`) et pour chaque PR qui touche les specs (preview `pr-<n>`), puis publie le résumé `changes.md` en commentaire de la PR. Elle y joint le lot de tickets d'évolution (`tickets.mjs --changes` du skill `ui-specs`), en artefact de la CI : le découpage en tickets se relit avec les specs, et le skill `tickets` l'envoie après la fusion. Elle récupère tout l'historique (`fetch-depth: 0`) : les vues de revue comparent avec la branche de base. Les sites construits ne sont jamais versionnés : la CI les reconstruit en quelques secondes.

- **Skills** : la CI les installe aux versions de `skills-lock.json` (script `install-skills.mjs`, README de specfirst).
- **Portée** (specs dans l'application) : `pr-scope.mjs` du skill `ui-specs` dit si la PR touche les specs (`specs=true`) ; seule une telle PR a une preview. Une évolution porte ses specs et son code dans la même PR (`developpements.md` §3 du skill `ui-specs`) ; une équipe qui les sépare ajoute `--strict`, qui refuse une PR mélangée. Dans un dépôt de specs, retirer cette étape.
- **Hébergement** : n'importe quel hébergement de fichiers statiques, derrière une authentification s'il le faut. L'exemple ci-dessous utilise Cloudflare Pages. Le skill ne crée aucune infrastructure.

### Cloudflare Pages

Un projet Cloudflare Pages reçoit le dossier de `stage.mjs` tel quel, sans serveur ni bucket. Le site est **public** par défaut ; pour en restreindre l'accès, activer Cloudflare Access (Zero Trust) sur le domaine personnalisé **et** sur `*.<projet>.pages.dev`, faute de quoi les previews restent ouvertes.

- **Un projet par site**, distinct de celui d'un éventuel site de documentation, avec `main` pour branche de production. Le déploiement avec `--branch=main` est le site principal ; celui d'une autre branche est une preview servie sur `<branche>.<sous-domaine>`, où `<sous-domaine>` vaut `<projet>.pages.dev`, ou un nom suffixé (`orbe-specs-a1b.pages.dev`) si le nom était déjà pris : le lire sur Cloudflare plutôt que de le supposer.
- **Deux secrets** dans le dépôt : un jeton d'API avec la permission « Account › Cloudflare Pages › Edit », et l'identifiant du compte. Le projet est créé au premier passage de la CI (`wrangler pages project create <projet> --production-branch=main`, qui répond ensuite « already exists »).
- **Domaine personnalisé** : à déclarer une seule fois, dans **Workers & Pages › <projet> › Custom domains**. Si la zone DNS est sur le même compte, Cloudflare propose de créer l'enregistrement.
- **Previews** : la branche `pr-<n>` est servie à l'adresse stable `pr-<n>.<sous-domaine>`, que le commentaire de la PR indique une fois pour toutes. Les déploiements restent dans l'historique du projet : rien à effacer à la fermeture de la PR.
- `wrangler` s'appelle avec `npx -y wrangler@<version exacte>` : inutile d'installer les dépendances du dépôt pour déployer.

Exemple pour des specs dans l'application (`<projet>` = `specs`) :

```yaml
# .github/workflows/specs.yml
name: Specs
on:
  pull_request:
  push:
    branches: [main]
    paths: ['specs/**']
permissions:
  contents: read
  pull-requests: write   # commentaire de la preview
concurrency:
  group: specs-${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: true
jobs:
  specs:
    runs-on: ubuntu-latest
    env:
      CLOUDFLARE_PAGES_PROJECT: orbe-specs
      SITE_URL: https://specs.orbe.dev
      SKILLS: .claude/skills
      WRANGLER: wrangler@4.164.0
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }   # les vues comparent avec la branche de base
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: node scripts/install-skills.mjs
      - id: scope                  # seule une PR qui touche les specs a une preview
        if: github.event_name == 'pull_request'
        run: node $SKILLS/ui-specs/scripts/pr-scope.mjs specs --base origin/${{ github.base_ref }}
      - name: Cloudflare           # secrets présents ? le projet se crée au premier passage
        id: cf
        if: github.event_name != 'pull_request' || steps.scope.outputs.specs == 'true'
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
        run: |
          if [ -z "$CLOUDFLARE_API_TOKEN" ] || [ -z "$CLOUDFLARE_ACCOUNT_ID" ]; then
            echo "::warning::Cloudflare secrets are missing: the site is built but not deployed."
            echo "ready=false" >> "$GITHUB_OUTPUT"; exit 0
          fi
          out=$(npx -y $WRANGLER pages project create "$CLOUDFLARE_PAGES_PROJECT" --production-branch=main 2>&1) \
            || grep -qiE 'already exists|8000002' <<< "$out" || { echo "$out"; exit 1; }
          echo "ready=true" >> "$GITHUB_OUTPUT"
      - name: Destination          # sans secrets, l'adresse du site principal sert aux liens du résumé
        id: dest
        if: steps.cf.outcome == 'success'
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
        run: |
          branch=main; url=$SITE_URL
          if [ "${{ github.event_name }}" = pull_request ]; then
            branch="pr-${{ github.event.number }}"
            if [ "${{ steps.cf.outputs.ready }}" = true ]; then
              subdomain=$(curl -fsS -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
                "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects/$CLOUDFLARE_PAGES_PROJECT" \
                | node -e 'let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => console.log(JSON.parse(s).result.subdomain))')
              url="https://$branch.$subdomain"
            fi
          fi
          echo "branch=$branch" >> "$GITHUB_OUTPUT"; echo "url=$url" >> "$GITHUB_OUTPUT"
      - id: build
        if: steps.dest.outcome == 'success'
        run: |
          CHANGES=""
          [ "${{ github.event_name }}" = pull_request ] && CHANGES="--changes origin/${{ github.base_ref }}"
          node $SKILLS/ui-specs/scripts/build.mjs specs/ui $CHANGES --status
          [ -d specs/requirements ] && node $SKILLS/requirements-doc/scripts/build.mjs specs/requirements $CHANGES
          node $SKILLS/ui-specs/scripts/stage.mjs specs "$RUNNER_TEMP/site" --url "${{ steps.dest.outputs.url }}/" $CHANGES
      - id: tickets                # lot d'évolution de la PR, à relire avec les specs
        if: steps.build.outcome == 'success' && github.event_name == 'pull_request'
        run: >-
          node $SKILLS/ui-specs/scripts/tickets.mjs specs/ui --changes origin/${{ github.base_ref }}
          --out "$RUNNER_TEMP/tickets" --url "${{ steps.dest.outputs.url }}/"
      - if: steps.tickets.outcome == 'success'
        uses: actions/upload-artifact@v4
        with: { name: tickets, path: '${{ runner.temp }}/tickets' }
      - if: steps.build.outcome == 'success' && steps.cf.outputs.ready == 'true'
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
        run: >-
          npx -y $WRANGLER pages deploy "$RUNNER_TEMP/site" --project-name="$CLOUDFLARE_PAGES_PROJECT"
          --branch="${{ steps.dest.outputs.branch }}" --commit-hash="${{ github.event.pull_request.head.sha || github.sha }}" --commit-dirty=true
      - if: steps.build.outcome == 'success' && steps.cf.outputs.ready == 'true' && github.event_name == 'pull_request'
        env: { GH_TOKEN: '${{ github.token }}' }
        run: |
          [ -f "$RUNNER_TEMP/site/changes.md" ] || exit 0
          { echo "Preview : ${{ steps.dest.outputs.url }}/"; echo; cat "$RUNNER_TEMP/site/changes.md"; } > "$RUNNER_TEMP/comment.md"
          lot="$RUNNER_TEMP/tickets/tickets.json"
          [ -f "$lot" ] && printf '\nTickets d’évolution : %s, dans l’artefact « tickets » de ce passage de la CI.\n' \
            "$(node -p 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).tickets.length' "$lot")" >> "$RUNNER_TEMP/comment.md"
          gh pr comment ${{ github.event.number }} --body-file "$RUNNER_TEMP/comment.md" --edit-last --create-if-none
```

- Le lot d'évolution renvoie chaque écran à la preview. Après la fusion, le skill `tickets` le tire à nouveau de la branche principale pour l'envoyer : l'artefact sert à la relecture, pas à l'envoi.
- Sans les secrets (PR depuis un fork), l'étape « Cloudflare » émet un avertissement : le site se construit, sans déploiement ni commentaire, et la CI passe.
- L'étape « Cloudflare » crée le projet Pages avant que « Destination » ne lise son sous-domaine, même au tout premier passage d'une PR ; ensuite, Cloudflare répond « already exists ».
