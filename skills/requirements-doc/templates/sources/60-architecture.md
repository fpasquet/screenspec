## 6. Architecture

### 6.1 Vue d'ensemble

{{Diagramme de contexte (mermaid) : utilisateurs, application, services externes ; puis 1 paragraphe.}}

### 6.2 Composants

{{Diagramme des conteneurs (front, API, workers, base, files…) et rôle de chacun.}}

### 6.3 Flux principaux

{{2 à 4 diagrammes de séquence pour les flux qui structurent l'architecture.}}

### 6.4 Modèle de données et cycles de vie

{{Entités et relations (mermaid erDiagram), tirées des objets des specs ; règles d'intégrité importantes.}}

{{Pour chaque objet dont les règles RF décrivent des statuts : diagramme d'états (mermaid stateDiagram-v2), chaque transition avec sa règle ou son écran. Sans objet à statuts, retirer ce paragraphe.}}

### 6.5 Intégrations externes

| Service | Usage | Mode (API, webhook, OAuth…) | Points d'attention |
|---|---|---|---|
| {{service}} | {{…}} | {{…}} | {{…}} |

### 6.6 Sécurité applicative

{{Authentification, autorisations, isolement des organisations, secrets, journalisation des actions sensibles.}}

### 6.7 Décisions d'architecture

<!-- Une décision par fichier dans decisions/ (decisions.mjs --new) : le build les reprend ici, ne rien rédiger sous ce titre. -->
<!-- include: generated/decisions.md -->
