import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { MDXComponents } from 'mdx/types';
import { GalerieLink, GaleriePreview } from './galerie';

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    GalerieLink,
    GaleriePreview,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
