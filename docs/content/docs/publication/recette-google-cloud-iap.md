---
title: Recette · Google Cloud avec IAP
description: Servir le site des specs depuis un bucket privé, derrière Cloud Run et IAP, déployé par GitHub Actions ou Cloud Build.
---

<!-- Repris de hebergement.md §3 à §5 (specs-ui 3.15.0, fpasquet/skills). Mise en forme du site : phase 4 de PLAN.md. -->

Les commandes du site (`build.mjs`, `stage.mjs`) et les principes de la CI sont dans `publication.md` des skills de screenspec. Cette recette ne décrit que l'hébergement sur Google Cloud.

## 3. Google Cloud : bucket privé, Cloud Run et IAP

IAP ne protège pas un bucket servi directement : le site se sert depuis un service Cloud Run (image nginx) qui monte le bucket en lecture seule, et IAP s'active sur ce service. C'est le montage décrit par Google dans « [Enable IAP for Cloud Storage buckets](https://cloud.google.com/iap/docs/enabling-gcs-cloud-run) » : s'y reporter pour les commandes à jour, celles-ci donnent l'ordre des étapes.

```sh
# Une fois par projet : l'API d'IAP et son agent de service, qui n'existe pas avant d'être créé
gcloud services enable iap.googleapis.com
gcloud beta services identity create --service=iap.googleapis.com     # service-<numéro>@gcp-sa-iap.iam.gserviceaccount.com

# Bucket privé, un dossier par version : main/ pour le site principal, pr-<n>/ pour les previews
gcloud storage buckets create gs://<bucket> --location=europe-west1 --uniform-bucket-level-access --public-access-prevention

# Service nginx qui sert le bucket (montage en lecture seule), IAP activé, aucun accès non authentifié
gcloud beta run deploy specs --region=europe-west1 --image=nginx --port=80 --execution-environment=gen2 \
  --service-account=<compte du service> --min-instances=0 \
  --add-volume=name=site,type=cloud-storage,bucket=<bucket>,readonly=true,mount-options=implicit-dirs \
  --add-volume-mount=volume=site,mount-path=/usr/share/nginx/html \
  --no-allow-unauthenticated --iap

# L'agent d'IAP invoque le service ; les lecteurs : un groupe ou tout le domaine de l'organisation
gcloud run services add-iam-policy-binding specs --region=europe-west1 \
  --member=serviceAccount:service-<numéro>@gcp-sa-iap.iam.gserviceaccount.com --role=roles/run.invoker
gcloud beta iap web add-iam-policy-binding --region=europe-west1 --resource-type=cloud-run --service=specs \
  --member=domain:<domaine> --role=roles/iap.httpsResourceAccessor
```

- **Montage** : sans l'option `implicit-dirs`, les dossiers n'existent pas pour nginx (un bucket ne connaît que des objets) et `main/` répond 404. Le compte du service lit le bucket (`roles/storage.objectViewer`), et rien d'autre.
- **Racine** : un `index.html` à la racine du bucket redirige vers `main/` (`<meta http-equiv="refresh" content="0; url=main/">`), déposé avec le site principal.
- **Droits de qui déploie** (une personne, ou une chaîne de déploiement) : `roles/iap.admin` pour déclarer les lecteurs, et `roles/iam.serviceAccountUser` sur le compte du service, sans quoi la création échoue sur `iam.serviceaccounts.actAs`.
- **Terraform** : `google_cloud_run_v2_service` avec `iap_enabled = true` et `launch_stage = "BETA"`, le volume `gcs` (`mount_options = ["implicit-dirs"]`), `google_cloud_run_v2_service_iam_member` pour l'agent d'IAP, `google_iap_web_cloud_run_service_iam_member` pour les lecteurs, `google_cloud_run_domain_mapping` pour un domaine personnalisé. L'API et l'agent d'IAP se créent avant, à la main.
- **Adresse** : l'adresse `run.app` fonctionne derrière IAP dès le déploiement. Un domaine personnalisé (`specs.orbe.dev`) passe par le mappage de domaine de Cloud Run, sans coût fixe : IAP activé sur le service le suit. Après l'enregistrement DNS qu'indique le mappage, le certificat arrive en 15 à 60 minutes, pendant lesquelles l'adresse ne répond pas : attendre avant de conclure à un échec. Un équilibreur de charge, facturé en permanence, ne sert que là où le mappage n'est pas disponible.
- **Un seul site pour tous les livrables** : specs, cahier des charges et prototype s'assemblent par `stage.mjs` dans le même dossier de version ; un seul bucket, un seul service et un seul IAP les servent. Les réflexions (`<projet>/reflexions/`) restent dans le dépôt, en Markdown.
- **Previews** : une règle de cycle de vie du bucket supprime les objets de `pr-` après quelques semaines (`matchesPrefix`). Comme elle compte l'âge de chaque objet, une preview se **redépose en entier** à chaque push (supprimer le dossier, puis copier) : une synchronisation ne réécrirait pas les pages inchangées, qui disparaîtraient d'une PR encore active.
- Ailleurs, même principe : n'importe quel hébergement de fichiers derrière une authentification (S3 + CloudFront, GitHub Pages privé, serveur interne). Le skill ne crée aucune infrastructure.

## 4. CI : déployer le site et les previews (GitHub Actions)

Exemple pour des specs dans l'application (`<projet>` = `specs`) ; dans un dépôt de specs, remplacer `specs` par le dossier du projet et retirer `pr-scope.mjs`. Les skills s'installent aux versions de `skills-lock.json` (script `install-skills.mjs` du README de screenspec). L'authentification à Google Cloud passe par Workload Identity Federation : aucun secret de compte de service dans le dépôt.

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
  id-token: write        # Workload Identity Federation
  pull-requests: write   # commentaire de la preview
concurrency:
  group: specs-${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: true
jobs:
  specs:
    runs-on: ubuntu-latest
    env:
      BUCKET: gs://<bucket>
      SITE: https://<adresse du service>
      SKILLS: .claude/skills
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }   # les vues comparent avec la branche de base
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: node scripts/install-skills.mjs
      - id: scope                  # PR mélangée refusée ; seule une PR de specs a une preview
        if: github.event_name == 'pull_request'
        run: node $SKILLS/ui-specs/scripts/pr-scope.mjs specs --base origin/${{ github.base_ref }} --strict
      - id: build
        if: github.event_name == 'push' || steps.scope.outputs.scope == 'specs'
        run: |
          if [ "${{ github.event_name }}" = pull_request ]; then
            DEST=pr-${{ github.event.number }}; CHANGES="--changes origin/${{ github.base_ref }}"
          else
            DEST=main; CHANGES=""
          fi
          node $SKILLS/ui-specs/scripts/build.mjs specs/ui $CHANGES --status
          [ -d specs/requirements ] && node $SKILLS/requirements-doc/scripts/build.mjs specs/requirements $CHANGES
          node $SKILLS/ui-specs/scripts/stage.mjs specs "$RUNNER_TEMP/site" --url "$SITE/$DEST/" $CHANGES
          echo "dest=$DEST" >> "$GITHUB_OUTPUT"
      - if: steps.build.outcome == 'success'
        uses: google-github-actions/auth@v2
        with:
          workload_identity_provider: ${{ vars.GCP_WORKLOAD_IDENTITY_PROVIDER }}
          service_account: ${{ vars.GCP_SPECS_DEPLOYER }}
      - if: steps.build.outcome == 'success'
        uses: google-github-actions/setup-gcloud@v2
      - if: steps.build.outcome == 'success'
        run: |
          DEST="$BUCKET/${{ steps.build.outputs.dest }}"
          if [ "${{ github.event_name }}" = pull_request ]; then
            gcloud storage rm --recursive "$DEST" --quiet || true    # tout redéposer : la règle de cycle de vie compte depuis le dernier push
            gcloud storage rsync --recursive "$RUNNER_TEMP/site" "$DEST"
          else
            gcloud storage rsync --recursive --delete-unmatched-destination-objects "$RUNNER_TEMP/site" "$DEST"
            printf '<!doctype html><meta http-equiv="refresh" content="0; url=main/">' | gcloud storage cp - "$BUCKET/index.html"
          fi
      - if: steps.build.outcome == 'success' && github.event_name == 'pull_request'
        env: { GH_TOKEN: '${{ github.token }}' }
        run: |
          [ -f "$RUNNER_TEMP/site/changes.md" ] || exit 0
          { echo "Preview : $SITE/${{ steps.build.outputs.dest }}/"; echo; cat "$RUNNER_TEMP/site/changes.md"; } > "$RUNNER_TEMP/comment.md"
          gh pr comment ${{ github.event.number }} --body-file "$RUNNER_TEMP/comment.md" --edit-last --create-if-none
```

```yaml
# .github/workflows/specs-cleanup.yml : la preview disparaît avec la PR
name: Specs preview cleanup
on:
  pull_request:
    types: [closed]
    paths: ['specs/**']
permissions: { contents: read, id-token: write }
jobs:
  cleanup:
    runs-on: ubuntu-latest
    steps:
      - uses: google-github-actions/auth@v2
        with:
          workload_identity_provider: ${{ vars.GCP_WORKLOAD_IDENTITY_PROVIDER }}
          service_account: ${{ vars.GCP_SPECS_DEPLOYER }}
      - uses: google-github-actions/setup-gcloud@v2
      - run: gcloud storage rm --recursive "gs://<bucket>/pr-${{ github.event.number }}" || true
```

- Le compte de déploiement a `roles/storage.objectAdmin` sur le bucket, et rien d'autre.
- Une PR ouverte depuis un fork n'obtient pas de jeton d'identité : pas de preview, le reste de la CI passe.
- La PR de code empilée sur la PR de specs (`developpements.md` §3 du skill `ui-specs`) a pour base la branche de specs : `pr-scope.mjs` répond `code`, et elle n'a pas de preview de specs.
- Les sites construits ne se commitent jamais : la CI les reconstruit (quelques secondes).

## 5. CI : Cloud Build

Quand les déploiements de l'application passent déjà par Cloud Build, le site des specs peut y passer aussi : deux déclencheurs, un pipeline, un compte de service. Le pipeline reprend les étapes du §4 ; ce qui change :

| Déclencheur | Événement | Dépose |
|---|---|---|
| site principal | push sur la branche principale, fichiers `specs/**` et `skills-lock.json` | `main/`, et la redirection de la racine |
| preview | pull request, toute branche de base | `pr-<n>/`, la vue des changements, le commentaire |

- **Un déclencheur de pull request ne filtre pas sur les fichiers** : il tourne sur chaque PR, et le build décide avec `pr-scope.mjs` (portée `specs` : preview ; sinon arrêt sans erreur). Placer ce contrôle le plus tôt possible : une PR de code ne paie alors que l'installation des skills.
- **Le clone n'a qu'un commit**, sans branche de base : `pr-scope.mjs` et `--changes` n'ont rien à comparer. Le build récupère l'historique et la base (`git fetch --unshallow <dépôt> +refs/heads/<base>:refs/remotes/origin/<base>`), avec un jeton en lecture (`contents: read`) d'une application GitHub. Le jeton passe par des variables d'environnement (`GIT_CONFIG_COUNT`, `GIT_CONFIG_KEY_0=http.https://github.com/.extraHeader`, `GIT_CONFIG_VALUE_0=Authorization: Basic <base64 de x-access-token:jeton>`), jamais dans `.git/config` ni dans le journal. Ajouter `safe.directory` pour le dossier du build.
- **Substitutions** : `_PR_NUMBER` et `_BASE_BRANCH` n'existent que pour une PR ; `substitutionOption: ALLOW_LOOSE` laisse le même pipeline servir aux deux déclencheurs.
- **Commentaire** : Cloud Build n'a pas de jeton GitHub. L'application GitHub, avec `pull_requests: write`, crée ou met à jour un seul commentaire, retrouvé par un marqueur caché (`<!-- specs-preview -->`).
- **Fermeture d'une PR** : Cloud Build n'a pas d'événement pour elle ; la règle de cycle de vie (§3) efface seule la preview.
- **Compte de service du build** : `roles/storage.objectAdmin` sur le bucket, `roles/logging.logWriter`, l'accès au secret de l'application GitHub. Qui déclare les déclencheurs (Terraform, chaîne de déploiement) doit pouvoir agir en tant que ce compte (`roles/iam.serviceAccountUser`).
- Un premier dépôt du site principal se lance à la main après la création du déclencheur (`gcloud builds triggers run <déclencheur> --branch=main`).
