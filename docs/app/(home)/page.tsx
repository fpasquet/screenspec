import Link from 'next/link';
import { appDescription, docsRoute, repoUrl } from '@/lib/shared';

const skills = [
  {
    name: 'ui-directions',
    step: '1.',
    title: "Choisir l'identité",
    text: "Trois propositions qui diffèrent par la disposition et par le thème, à comparer sur le même écran, à choisir ou combiner. Ou l'identité reprise d'un site existant.",
  },
  {
    name: 'ui-specs',
    step: '2.',
    title: 'Maquetter et spécifier',
    text: 'Écrans desktop et mobile annotés, parcours, règles, points ouverts et journal, publiés comme un petit site, puis suivis pendant les développements.',
  },
  {
    name: 'ui-prototype',
    step: '3.',
    title: 'Prototyper',
    text: 'Un prototype tiré des specs, en HTML, Tailwind et Alpine.js, avec des données simulées et des scénarios guidés pour les tests utilisateurs et les démos.',
  },
  {
    name: 'requirements-doc',
    step: '4.',
    title: 'Rédiger le cahier des charges',
    text: "Critères d'acceptation tirés des règles des specs, exigences non fonctionnelles, architecture et stack validées, export vers l'application et traçabilité par les tests.",
  },
  {
    name: 'tickets',
    step: '5.',
    title: 'Créer et suivre les tickets',
    text: "Les tickets des specs dans l'outil de l'équipe (GitHub, GitLab, Jira, Linear, Trello…), avec captures et critères d'acceptation, puis leur prise, leur livraison et leur tri.",
  },
  {
    name: 'design-system',
    step: "Dans l'application",
    title: 'Passer au code',
    text: 'Les tokens des specs copiés avec leur provenance, des classes sémantiques, des composants shadcn/ui ou daisyUI et Storybook, dans une application React.',
  },
  {
    name: 'ui-audit',
    step: 'Une fois en ligne',
    title: 'Auditer',
    text: "Contrôles d'accessibilité en desktop et en mobile, captures relues avec une grille, rapport priorisé ; refait après corrections pour indiquer ce qui a changé.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-16 px-6 py-16 md:py-24">
      <section className="flex flex-col gap-6">
        <p className="text-sm font-medium text-fd-primary">Skills d'agents · Agent Skills</p>
        <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Concevoir une interface avant de la développer</h1>
        <p className="max-w-2xl text-lg text-fd-muted-foreground">{appDescription}</p>
        <div className="flex flex-wrap gap-3">
          <Link href={docsRoute} className="rounded-lg bg-fd-primary px-4 py-2 font-medium text-fd-primary-foreground">
            Lire la documentation
          </Link>
          <Link href={`${docsRoute}/galerie`} className="rounded-lg border px-4 py-2 font-medium">
            Voir l'exemple
          </Link>
          <a href={repoUrl} className="rounded-lg border px-4 py-2 font-medium">
            GitHub
          </a>
        </div>
        <pre className="w-fit max-w-full overflow-x-auto rounded-lg border bg-fd-card px-4 py-3 text-sm">
          <code>npx skills add fpasquet/specfirst</code>
        </pre>
      </section>

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {skills.map((skill) => (
          <Link
            key={skill.name}
            href={`${docsRoute}/skills/${skill.name}`}
            className="flex flex-col gap-2 rounded-xl border bg-fd-card p-5 transition-colors hover:bg-fd-accent"
          >
            <span className="text-sm text-fd-muted-foreground">
              {skill.step} <code>{skill.name}</code>
            </span>
            <span className="font-semibold">{skill.title}</span>
            <span className="text-sm text-fd-muted-foreground">{skill.text}</span>
          </Link>
        ))}
      </section>

      <section className="flex flex-col gap-3 text-fd-muted-foreground">
        <h2 className="text-xl font-semibold text-fd-foreground">Des fichiers, pas une plateforme</h2>
        <p className="max-w-3xl">
          Tout vit dans un dossier du dépôt : texte des specs en MDX, maquettes en HTML et Tailwind, mémoire de projet
          courte, sites construits en quelques secondes. Les livrables se lisent dans un artifact claude.ai ou sur un site statique déployé par la
          CI, avec une preview et la vue des seuls changements pour chaque PR. Les skills suivent la spécification Agent
          Skills : Claude Code, Cursor, Codex et les autres agents de code les utilisent.
        </p>
      </section>
    </main>
  );
}
