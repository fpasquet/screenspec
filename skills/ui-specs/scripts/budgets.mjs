/**
 * Budgets des specs : la taille au-delà de laquelle un écran ou une fonctionnalité se relit, se valide et se teste mal.
 * Une spec plus longue n'est pas fausse, mais elle se valide en bloc et donne des tickets trop longs : le build le
 * signale (BUDGET), et dit comment la découper. Le résumé d'une PR (--changes) rappelle les dépassements des écrans
 * qu'elle touche.
 *
 * Valeurs par défaut ci-dessous ; sources/site.json → budgets les change une à une ({ "annotations": 8 }), null retire
 * un budget, et "budgets": false les retire tous. Ne compte que les sources MDX (états d'écran, règles, points ouverts).
 */

export const BUDGETS = {
  annotations: 6, // annotations d'un état d'écran
  annotationWords: 50, // mots d'une annotation
  noteWords: 60, // mots de la note d'un état (son objectif)
  states: 4, // états d'un écran
  screenWords: 400, // mots d'une page d'écran, tous ses états : quelques minutes de relecture
  screens: 6, // écrans d'une fonctionnalité
  rules: 8, // règles fonctionnelles d'une fonctionnalité
  openPoints: 6, // points ouverts d'une fonctionnalité
};

// Lecture à voix basse, pour donner un ordre de grandeur (mots par minute)
const READING_SPEED = 200;

export const words = (text) => (String(text).replace(/<[^>]+>|\]\([^)]*\)/g, ' ').match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;

/** Budgets du projet : ceux par défaut, changés par site.json → budgets. Rend { budgets, invalid } (clés inconnues ou valeurs non entières). */
export function budgetsOf(site) {
  if (site.budgets === false) return { budgets: {}, invalid: [] };
  const custom = site.budgets ?? {};
  const invalid = Object.entries(custom)
    .filter(([key, value]) => !(key in BUDGETS) || !(value === null || (Number.isInteger(value) && value > 0)))
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`);
  const budgets = { ...BUDGETS };
  for (const [key, value] of Object.entries(custom)) if (key in BUDGETS && (value === null || (Number.isInteger(value) && value > 0))) budgets[key] = value;
  for (const key of Object.keys(budgets)) if (budgets[key] === null) delete budgets[key];
  return { budgets, invalid };
}

/** Texte d'un état d'écran : titre, note, parcours, annotations, remarques. */
const stateText = (doc) => [doc.data.title, ...doc.intro, doc.data.from ?? '', doc.data.next ?? '', ...doc.annotations.map((a) => a.text), ...doc.notes].join(' ');

/** Dépassements qui concernent ce qu'une PR change : les écrans touchés, et toute la fonctionnalité si elle change. */
export const touchedBudgets = (over, feature, screens) => over.filter((b) => b.feature === feature && (b.screen ? screens.includes(b.screen) : true));

/**
 * Dépassements des budgets, fonctionnalité par fonctionnalité (features de compileSite, dont les sections MDX portent
 * leur source lue : doc). Chacun : { feature, screen (null pour la fonctionnalité), key, value, budget, message (sortie
 * du build), label (en français, pour le résumé d'une PR) }.
 */
export function checkBudgets(features, budgets) {
  const over = [];
  const minutes = (n) => Math.max(1, Math.round(n / READING_SPEED));
  // where : écran ou état (E2, E2 · annotation 3), ou partie de la fonctionnalité ; null : la fonctionnalité
  const add = ({ feature, screen = null, where = null, key, value, advice, en, fr }) => {
    if (budgets[key] === undefined || value <= budgets[key]) return;
    const budget = budgets[key];
    over.push({
      feature: feature.name,
      screen,
      key,
      value,
      budget,
      message: `${feature.name}${where ? `/${where.en}` : ''}: ${en(value)} (budget ${budget}): ${advice}`,
      label: `${where?.fr ? `${where.fr} · ` : ''}${fr(value)} (budget ${budget})`,
    });
  };
  for (const feature of features) {
    for (const page of feature.pages) {
      const states = page.sections.filter((s) => s.doc);
      const screen = page.screen;
      for (const { doc } of states) {
        const id = doc.data.id;
        const state = { en: id, fr: id.toUpperCase() };
        add({ feature, screen, where: state, key: 'annotations', value: doc.annotations.length, advice: `split the state (${id.toUpperCase()}a, ${id.toUpperCase()}b), or move what several screens share into the rules`, en: (n) => `${n} annotations`, fr: (n) => `${n} annotations` });
        for (const a of doc.annotations)
          add({ feature, screen, where: { en: `${id} annotation ${a.n}`, fr: `${id.toUpperCase()} · annotation ${a.n}` }, key: 'annotationWords', value: words(a.text), advice: 'one behaviour per annotation, the detail in another one', en: (n) => `${n} words`, fr: (n) => `${n} mots` });
        add({ feature, screen, where: state, key: 'noteWords', value: words(doc.intro.join(' ')), advice: 'keep the goal of the screen, move the detail into annotations', en: (n) => `note of ${n} words`, fr: (n) => `note de ${n} mots` });
      }
      const where = { en: screen, fr: screen.toUpperCase() };
      add({ feature, screen, where, key: 'states', value: page.sections.length, advice: 'make a state that changes the screen a screen of its own', en: (n) => `${n} states`, fr: (n) => `${n} états` });
      const total = states.reduce((sum, s) => sum + words(stateText(s.doc)), 0);
      add({ feature, screen, where, key: 'screenWords', value: total, advice: 'split the screen, or move the detail into the rules', en: (n) => `${n} words, about ${minutes(n)} min to read`, fr: (n) => `${n} mots, environ ${minutes(n)} min de lecture` });
    }
    const index = (kind) => feature.sections.find((s) => s.id === kind && s.doc)?.doc;
    add({ feature, key: 'screens', value: feature.pages.length, advice: 'split the feature (regroup.mjs), so that each part is validated on its own', en: (n) => `${n} screens`, fr: (n) => `${n} écrans` });
    add({ feature, where: { en: 'regles', fr: '' }, key: 'rules', value: index('regles')?.rules.length ?? 0, advice: 'keep the rules that apply to several screens, the others in their screen annotations', en: (n) => `${n} rules`, fr: (n) => `${n} règles` });
    add({ feature, where: { en: 'ouverts', fr: '' }, key: 'openPoints', value: index('ouverts')?.rows.length ?? 0, advice: 'settle some of them before the review', en: (n) => `${n} open points`, fr: (n) => `${n} points ouverts` });
  }
  return over;
}
