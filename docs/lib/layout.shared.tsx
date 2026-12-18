import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { appName, docsRoute, repoUrl } from './shared';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: appName,
    },
    links: [
      { text: 'Documentation', url: docsRoute, active: 'nested-url' },
      { text: 'Galerie', url: `${docsRoute}/galerie` },
    ],
    githubUrl: repoUrl,
  };
}
