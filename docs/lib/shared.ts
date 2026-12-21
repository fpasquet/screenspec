export const appName = 'screenspec';
export const appDescription =
  "Skills d'agents pour concevoir une interface avant de la développer : directions, specs UI maquettées, prototype cliquable, puis design system de l'application.";
export const docsRoute = '/docs';

export const gitConfig = {
  user: 'fpasquet',
  repo: 'screenspec',
  branch: 'main',
};
export const repoUrl = `https://github.com/${gitConfig.user}/${gitConfig.repo}`;

// Préfixe de chemin (next.config.mjs) : à ajouter aux adresses que Next.js ne préfixe pas lui-même
// (fichiers de public/, requêtes du navigateur)
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
// Adresse publique du site, pour les liens absolus de llms.txt et les métadonnées (vide en local)
export const siteUrl = process.env.DOCS_SITE_URL ?? '';

/** Lien vers un fichier du dépôt sur GitHub. */
export const githubFile = (path: string) => `${repoUrl}/blob/${gitConfig.branch}/${path}`;
