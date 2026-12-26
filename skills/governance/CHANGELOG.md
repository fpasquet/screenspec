# Journal des versions

## 0.1.1 · 26/12/2026

- La définition de terminé (gabarit de la constitution et `constitution.md` §3) s'appuie sur `verify.mjs --strict` du skill `tickets` pour les tests affaiblis et les erreurs masquées, et demande une relecture des specs face au code dans un contexte neuf.

## 0.1.0 · 26/12/2026

- Premier skill de gouvernance : constitution `AGENTS.md` (gabarit `templates/constitution.md`), règles des dossiers, `CLAUDE.md` en lien ; définitions de prêt et de terminé reliées aux identifiants des specs et à leurs contrôles (`trace.mjs`, `decisions.mjs`, `status.mjs`).
- Registre des apprentissages, un fichier par entrée (`docs/learnings/LRN-NNN-<sujet>.md`, gabarit `templates/learning.md`). `learnings.mjs` : `--new`, `--repeat` (règle des deux erreurs), index dans le `README.md` du dossier, contrôle du registre et des citations ; `--strict` pour la CI.
- `audit.mjs` : partie automatique de l'audit mensuel (problèmes, signaux d'alarme, notes) ; `--record` date l'audit dans `docs/gouvernance.md` (gabarit `templates/gouvernance.md`).
