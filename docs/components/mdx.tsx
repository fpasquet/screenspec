import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { MDXComponents } from 'mdx/types';
import { GalerieLink, GaleriePreview } from './galerie';
import { Mermaid } from './mermaid';
import { TicketLot, TicketPreview } from './tickets';

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    GalerieLink,
    GaleriePreview,
    Mermaid,
    TicketLot,
    TicketPreview,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
