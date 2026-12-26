import { llms, loader } from 'fumadocs-core/source';
import { basePath, docsRoute, siteUrl } from './shared';
import { defineDocs } from 'fumadocs-mdx/macro';
import { applyMdxPreset } from 'fumadocs-mdx/config';
import { remarkMdxMermaid } from 'fumadocs-core/mdx-plugins';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { z } from 'zod';

const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    // source : fichier du dépôt dont la page est tirée (pages générées par scripts/generate-pages.mjs)
    schema: pageSchema.extend({ source: z.string().optional() }),
    // Options par défaut, sauf les blocs de code dans un langage inconnu de Shiki (gitignore…) : du texte brut,
    // plutôt qu'un build qui échoue sur un README de skill
    mdxOptions: applyMdxPreset({
      // Blocs ```mermaid rendus en schémas (components/mermaid.tsx)
      remarkPlugins: [remarkMdxMermaid],
      // Thème clair à contraste renforcé : le rouge de github-light tombe à 4:1 sur le fond des blocs de code
      rehypeCodeOptions: { fallbackLanguage: 'text', themes: { light: 'github-light-high-contrast', dark: 'github-dark' } },
    }),
  },
  meta: {
    schema: metaSchema,
  },
});

export const source = loader(docs.toFumadocsSource(), {
  baseUrl: docsRoute,
  plugins: [],
});

export const docsLlms = llms(source, {
  renderPage: async (page) => `# ${page.data.title} (${siteUrl}${page.url})

${await page.data.getText('processed')}`,
  // Liens vers les pages Markdown (/llms.mdx/…), absolus sur le site déployé
  renderUrl: (item) => `${siteUrl || basePath}${/^\/.*\.(md|txt)$/.test(item.url) ? `/llms.mdx${item.url}` : item.url}`,
});
