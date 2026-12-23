import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ComponentProps } from 'react';
import { Markdown } from 'fumadocs-core/content/md';
import { remarkGfm } from 'fumadocs-core/mdx-plugins/remark-gfm';
import { basePath } from '@/lib/shared';

// Lots de tickets de l'exemple, que la galerie écrit dans public/galerie/ (scripts/example-tickets.mjs) : lus au build et
// rendus comme un outil de suivi affiche un ticket, titre et corps Markdown, sans rien y changer d'autre que les titres
// (descendus d'un niveau) et l'adresse des images. Le lot vient des specs (ui-specs) ou du cahier des charges
// (requirements-doc : tickets.json → source)

type Ticket = { id: string; title: string; kind: string; screens: string[]; file: string; attachments: string[] };

const KINDS: Record<string, Record<string, string>> = {
  'ui-specs': { new: 'Nouvelles specs', change: 'Évolution', identity: 'Identité' },
  'requirements-doc': { new: 'Cahier des charges', change: 'Évolution du cahier des charges' },
};

const plural = (count: number, words: string) => (count > 1 ? words.replace(/\S+/g, (word) => `${word}s`) : words);

// Fichier statique de la galerie, sans dimensions connues : une image ordinaire, pas next/image
const Image = ({ alt, ...props }: ComponentProps<'img'>) => (
  <img alt={alt ?? ''} loading="lazy" className="rounded-lg border" {...props} />
);

export function TicketPreview({ lot, id, height = 640 }: { lot: string; id?: string; height?: number | 'full' }) {
  const dir = join(process.cwd(), 'public', 'galerie', lot);
  const index = join(dir, 'tickets.json');
  if (!existsSync(index)) {
    return (
      <p className="rounded-xl border border-dashed p-4 text-sm text-fd-muted-foreground">
        Ticket absent : la galerie n&apos;est pas construite (<code>npm run gallery</code>).
      </p>
    );
  }
  const { tickets, source = 'ui-specs' }: { tickets: Ticket[]; source?: string } = JSON.parse(readFileSync(index, 'utf8'));
  const ticket = tickets.find((t) => t.id === (id ?? tickets[0]?.id));
  if (!ticket) throw new Error(`TicketPreview: no ticket ${id ?? ''} in public/galerie/${lot}/tickets.json`);
  const files = `${basePath}/galerie/${lot}`;
  const body = readFileSync(join(dir, ticket.file), 'utf8')
    .replace(/^(#{2,5}) /gm, '#$1 ')
    .replace(/\]\(images\//g, `](${files}/images/`);
  const meta = [
    KINDS[source]?.[ticket.kind] ?? ticket.kind,
    ticket.screens.length ? `${plural(ticket.screens.length, 'Écran')} ${ticket.screens.map((s) => s.toUpperCase()).join(', ')}` : null,
    ticket.attachments.length ? `${ticket.attachments.length} ${plural(ticket.attachments.length, 'capture jointe')}` : null,
  ].filter(Boolean);

  return (
    <figure className="my-6 overflow-hidden rounded-xl border bg-fd-card">
      <header className="not-prose border-b px-5 py-4">
        <div className="flex flex-wrap gap-2 text-xs">
          {meta.map((item) => (
            <span key={item} className="rounded-full border bg-fd-background px-2 py-0.5 text-fd-muted-foreground">
              {item}
            </span>
          ))}
        </div>
        <p className="mt-2 text-lg font-semibold">{ticket.title}</p>
      </header>
      <div className="overflow-y-auto px-5" style={height === 'full' ? undefined : { maxHeight: height }}>
        <Markdown remarkPlugins={[remarkGfm]} components={{ img: Image }}>
          {body}
        </Markdown>
      </div>
      <figcaption className="not-prose flex items-center justify-between gap-4 border-t px-4 py-2 text-sm text-fd-muted-foreground">
        <span>
          {source} · tickets.mjs · <code>{ticket.file}</code>
        </span>
        <a href={`${files}/${ticket.file}`} target="_blank" rel="noreferrer" className="font-medium text-fd-primary">
          Fichier Markdown ↗
        </a>
      </figcaption>
    </figure>
  );
}
