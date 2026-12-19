import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

// Préfixe de chemin, pour un hébergement sous un sous-chemin ; vide en local comme sur Cloudflare Pages (racine du domaine)
const basePath = process.env.DOCS_BASE_PATH ?? '';

/** @type {import('next').NextConfig} */
const config = {
  output: 'export',
  basePath,
  // Une page par dossier (docs/index.html) : Cloudflare Pages et la plupart des hébergements statiques servent /docs/
  // ainsi, alors que docs.html à côté d'un dossier docs/ donnerait une 404
  trailingSlash: true,
  // Lu par le client : recherche statique, liens vers la galerie et vers les pages Markdown
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  images: { unoptimized: true },
  // Le dépôt a son propre package-lock.json à la racine : le site se construit depuis docs/ seul
  turbopack: { root: import.meta.dirname },
  reactStrictMode: true,
};

export default withMDX(config);
