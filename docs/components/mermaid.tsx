'use client';

import { Suspense, use, useId, useSyncExternalStore } from 'react';

// Schémas Mermaid des pages : les blocs ```mermaid deviennent <Mermaid chart="…" /> (remarkMdxMermaid, lib/source.ts).
// Rendu dans le navigateur, au thème du site ; le texte du schéma s'affiche tel quel s'il ne se rend pas.
export function Mermaid({ chart }: { chart: string }) {
  // false sur le serveur et pendant l'hydratation : l'export statique ne contient que le texte de repli
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  if (!isClient) return <Source chart={chart} />;
  return (
    <Suspense fallback={<Source chart={chart} />}>
      <Diagram chart={chart} />
    </Suspense>
  );
}

function Source({ chart }: { chart: string }) {
  return (
    <pre className="my-6 overflow-x-auto rounded-lg border bg-fd-card p-4 text-sm text-fd-muted-foreground">{chart}</pre>
  );
}

const cache = new Map<string, Promise<unknown>>();

function cached<T>(key: string, create: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, create());
  return cache.get(key) as Promise<T>;
}

function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['class'] });
  return () => observer.disconnect();
}

function Diagram({ chart }: { chart: string }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const theme = useSyncExternalStore<'dark' | 'default'>(
    subscribeTheme,
    () => (document.documentElement.classList.contains('dark') ? 'dark' : 'default'),
    () => 'default',
  );
  const { default: mermaid } = use(cached('mermaid', () => import('mermaid')));
  // La police du site, pour que Mermaid mesure les libellés comme ils s'affichent ; une erreur de syntaxe rejette
  // le rendu (texte de repli) au lieu de dessiner son image d'erreur
  const fontFamily = getComputedStyle(document.body).fontFamily;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    suppressErrorRendering: true,
    fontFamily,
    theme,
    flowchart: { wrappingWidth: 280 },
  });
  const svg = use(
    cached(`${theme}:${chart}`, () =>
      mermaid.render(`mermaid-${id}-${theme}`, chart).then(
        (result) => result.svg,
        () => null,
      ),
    ),
  );
  if (!svg) return <Source chart={chart} />;
  return <div className="my-6 flex justify-center overflow-x-auto [&_svg]:max-w-full" dangerouslySetInnerHTML={{ __html: svg }} />;
}
