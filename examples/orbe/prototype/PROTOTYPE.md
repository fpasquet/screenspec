# PROTOTYPE · Orbe

Mémoire du prototype. À lire en premier à chaque reprise (avec `CONTEXTE.md` des specs), à mettre à jour à la fin de chaque étape. Moins de 150 lignes.

## État

- **Artifact** : non publié ; le prototype est construit avec l'exemple (`scripts/build-example.mjs`)
- **Specs de référence** : `../ui`, version du 18/12/2026
- **Prochaine étape** : câbler E2 (prise en charge, réponse au client), puis le parcours complet « Traiter une demande »

## Parcours couverts

| Parcours | Pages | Statut |
|---|---|---|
| Traiter une demande | e1 → e2 | en cours : e1 câblé (ouverture du détail), e2 en lecture |

Les autres écrans sont présents en lecture (maquettes des specs, sans comportement).

## Modèle de données (`src/data.js`)

- `user` : agente connectée (`Inès B.`)
- `requests` : `id` (`d-4821`), `ref` (`#4821`), `subject`, `customer`, `status` (`todo`, `doing`), `assignee`, `updated`

Presets : `request-assigned` → la demande #4821 est prise en charge par Inès

## Coquilles (`src/shells.html`)

- Navigation : `prototype.json` → `nav` (`demandes` → `e1.html`, relue le 18/12/2026)

## Actions (`src/actions.js`)

- `assign(id)` : prend en charge une demande (statut « En cours », agente connectée) ; servira au câblage d'E2

## Scénarios de test (`src/prototype.json`)

- Traiter une demande de remboursement · Inès, agente support · départ e1.html · 2 étapes (démo)

## Écarts avec les specs

- Aucun : E1 garde sa maquette ; seule la ligne #4821 (et sa carte mobile) mène au détail, et son assignation suit les données.

## À valider

- Aucune question en attente.
