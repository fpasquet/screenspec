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

type Ticket = { id: string; title: string; kind: string; scope: string; screens: string[]; file: string; attachments: string[]; parent?: string; depends?: string[]; blocking?: string[] };
type Lot = { tickets: Ticket[]; source?: string };

const lotDir = (lot: string) => join(process.cwd(), 'public', 'galerie', lot);
const readLot = (lot: string): Lot | null => {
  const index = join(lotDir(lot), 'tickets.json');
  return existsSync(index) ? JSON.parse(readFileSync(index, 'utf8')) : null;
};
const Missing = () => (
  <p className="rounded-xl border border-dashed p-4 text-sm text-fd-muted-foreground">
    Ticket absent : la galerie n&apos;est pas construite (<code>npm run gallery</code>).
  </p>
);
// Nom court d'un ticket du lot : son écran (E2) ou sa fonctionnalité
const short = (tickets: Ticket[], id: string) => {
  const t = tickets.find((x) => x.id === id);
  return t?.scope === 'screen' ? t.screens[0].toUpperCase() : (t?.id ?? id);
};

const KINDS: Record<string, Record<string, string>> = {
  'ui-specs': { new: 'Nouvelles specs', change: 'Évolution', identity: 'Identité', components: 'Composants' },
  'requirements-doc': { new: 'Cahier des charges', change: 'Évolution du cahier des charges' },
};

// Vague de chaque ticket à prendre, comme lotWaves (shared/scripts/ticket-lot.mjs) : la première n'attend aucun ticket
// du lot, chacune des suivantes attend celles d'avant ; les parents, qui regroupent, n'en ont pas
function wavesOf(tickets: Ticket[]) {
  const parents = new Set(tickets.map((t) => t.parent).filter(Boolean));
  const left = tickets.filter((t) => !parents.has(t.id));
  const inLot = new Set(left.map((t) => t.id));
  const wave = new Map<string, number>();
  for (let n = 1; left.length; n++) {
    const ready = left.filter((t) => (t.depends ?? []).every((d) => (wave.get(d) ?? n) < n || !inLot.has(d)));
    if (!ready.length) break;
    for (const t of ready) {
      wave.set(t.id, n);
      left.splice(left.indexOf(t), 1);
    }
  }
  return wave;
}

const plural = (count: number, words: string) => (count > 1 ? words.replace(/\S+/g, (word) => `${word}s`) : words);

// Fichier statique de la galerie, sans dimensions connues : une image ordinaire, pas next/image
const Image = ({ alt, ...props }: ComponentProps<'img'>) => (
  <img alt={alt ?? ''} loading="lazy" className="rounded-lg border" {...props} />
);

export function TicketPreview({ lot, id, height = 640 }: { lot: string; id?: string; height?: number | 'full' }) {
  const dir = lotDir(lot);
  const data = readLot(lot);
  if (!data) return <Missing />;
  const { tickets, source = 'ui-specs' } = data;
  const ticket = tickets.find((t) => t.id === (id ?? tickets[0]?.id));
  if (!ticket) throw new Error(`TicketPreview: no ticket ${id ?? ''} in public/galerie/${lot}/tickets.json`);
  const files = `${basePath}/galerie/${lot}`;
  const body = readFileSync(join(dir, ticket.file), 'utf8')
    .replace(/^(#{2,5}) /gm, '#$1 ')
    .replace(/\]\(images\//g, `](${files}/images/`);
  const children = tickets.filter((t) => t.parent === ticket.id).length;
  const wave = wavesOf(tickets).get(ticket.id);
  const meta = [
    KINDS[source]?.[ticket.kind] ?? ticket.kind,
    wave ? `Vague ${wave}` : null,
    ticket.screens.length ? `${plural(ticket.screens.length, 'Écran')} ${ticket.screens.map((s) => s.toUpperCase()).join(', ')}` : null,
    children ? `Parent de ${children} ${plural(children, 'ticket')}` : null,
    ticket.parent ? `Sous-ticket de ${ticket.parent}` : null,
    ticket.depends?.length ? `Bloqué par ${ticket.depends.map((d) => short(tickets, d)).join(', ')}` : null,
    ticket.blocking?.length ? `Pas prêt : ${ticket.blocking.length} ${plural(ticket.blocking.length, 'point ouvert bloquant')}` : null,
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

// Découpage d'un lot : chaque parent et ses tickets d'écran, dans l'ordre d'envoi, avec la vague et ce qui bloque chacun
export function TicketLot({ lot }: { lot: string }) {
  const data = readLot(lot);
  if (!data) return <Missing />;
  const { tickets } = data;
  const top = tickets.filter((t) => !t.parent);
  const waves = wavesOf(tickets);
  const Line = ({ ticket }: { ticket: Ticket }) => (
    <span className="flex flex-wrap items-baseline gap-x-2">
      {waves.has(ticket.id) ? <span className="rounded-full border px-1.5 text-xs text-fd-muted-foreground">vague {waves.get(ticket.id)}</span> : null}
      <code className="text-xs">{ticket.file}</code>
      <span>{ticket.title}</span>
      {ticket.depends?.length ? (
        <span className="text-xs text-fd-muted-foreground">après {ticket.depends.map((d) => short(tickets, d)).join(', ')}</span>
      ) : null}
      {ticket.blocking?.length ? <span className="text-xs text-fd-muted-foreground">pas prêt : point ouvert à trancher</span> : null}
    </span>
  );
  return (
    <ol className="not-prose my-6 space-y-2 rounded-xl border bg-fd-card px-5 py-4 text-sm">
      {top.map((ticket) => {
        const children = tickets.filter((t) => t.parent === ticket.id);
        return (
          <li key={ticket.id}>
            <Line ticket={ticket} />
            {children.length ? (
              <ol className="mt-2 space-y-2 border-l pl-4">
                {children.map((child) => (
                  <li key={child.id}>
                    <Line ticket={child} />
                  </li>
                ))}
              </ol>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
