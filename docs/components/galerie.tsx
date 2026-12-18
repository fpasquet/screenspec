import { basePath } from '@/lib/shared';
import type { ReactNode } from 'react';

// La galerie (public/galerie/, construite par scripts/build-example.mjs) est faite de pages HTML autonomes :
// des liens ordinaires, préfixés à la main, et non des liens Next.js qui chercheraient une route.
const href = (path: string) => `${basePath}/galerie/${path}`;

export function GalerieLink({ path, children }: { path: string; children: ReactNode }) {
  return (
    <a href={href(path)} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

export function GaleriePreview({ path, title, height = 560 }: { path: string; title: string; height?: number }) {
  return (
    <figure className="not-prose my-6 overflow-hidden rounded-xl border bg-fd-card">
      <iframe src={href(path)} title={title} loading="lazy" className="w-full bg-white" style={{ height }} />
      <figcaption className="flex items-center justify-between gap-4 border-t px-4 py-2 text-sm text-fd-muted-foreground">
        <span>{title}</span>
        <a href={href(path)} target="_blank" rel="noreferrer" className="font-medium text-fd-primary">
          Ouvrir en plein écran ↗
        </a>
      </figcaption>
    </figure>
  );
}
