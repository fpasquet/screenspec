# PROTOTYPE · Orbe mobile

Mémoire du prototype. À lire en premier à chaque reprise (avec `CONTEXTE.md` des specs), à mettre à jour à la fin de chaque étape. Moins de 150 lignes.

## État

- **Artifact** : non publié ; le prototype est construit avec l'exemple (`scripts/build-example.mjs`)
- **Specs de référence** : `../ui`, version du 22/12/2026
- **Cible** : application mobile (specs : `sources/site.json` → `platform`) ; sur un écran large, chaque écran s'affiche dans un téléphone
- **Prochaine étape** : l'onglet « Infos » de E2 et « Prendre », une fois l'état `E2b` spécifié

## Parcours couverts

| Parcours | Pages | Statut |
|---|---|---|
| Répondre depuis le téléphone | e1 → e2 → e1 | câblé : ouverture du détail, retour, « Résoudre » |

## Modèle de données (`src/data.js`)

- `user` : agente connectée (`Inès B.`)
- `requests` : `id` (`d-4821`), `ref` (`#4821`), `subject`, `customer`, `status` (`todo`, `resolved`), `assignee`

Presets : `request-resolved` → la demande #4821 est résolue

## Coquilles (`src/shells.html`)

- Navigation : `prototype.json` → `nav` (`demandes` → `e1.html`)

## Actions (`src/actions.js`)

- `resolve(id)` : la demande passe en Résolue, quitte la file, retour à la liste avec un message

## Scénarios de test (`src/prototype.json`)

- Résoudre une demande depuis le téléphone · Inès, d'astreinte · départ e1.html · 3 étapes

## Écarts avec les specs

- La variante Android de E2 s'affiche par `?state=e2-android` ; le prototype ne choisit pas le système.

## À valider

- Aucune question en attente.
