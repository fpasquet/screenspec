/**
 * Validation par écran : la personne qui valide un écran l'inscrit (validate.mjs) dans le feature.json de sa
 * fonctionnalité, avec l'empreinte de l'écran à ce moment :
 *
 *   "validation": { "e2": { "by": "Claire Martin", "date": "2026-12-20", "fingerprint": "3f9c…", "note": "atelier" } }
 *
 * L'empreinte couvre ce qui se valide : le texte de chaque état (titre, note, parcours, annotations, remarques) et ses
 * maquettes. Un changement de mise en forme de la source, de numéro de fichier ou de statut d'implémentation ne la
 * change pas. Si elle diffère, l'écran a changé depuis sa validation : il est à revalider.
 *
 * Le suivi s'affiche dès qu'une fonctionnalité inscrit une validation, ou dès le cadrage avec sources/site.json →
 * "validation": true : chaque page d'écran dit alors « Validé », « À valider » ou « À revalider ».
 */
import { createHash } from 'node:crypto';

export const VALIDATION = {
  validated: { label: 'Validé', color: 'doc-new' },
  changed: { label: 'À revalider', color: 'doc-changed' },
  pending: { label: 'À valider', color: 'doc-muted' },
};

/** Empreinte d'une page d'écran (page de compileSite) : texte et maquettes de ses états, 16 caractères hexadécimaux. */
export function fingerprintOf(page) {
  const parts = page.sections.map((s) => (s.mdx ? [s.id, [...s.mdx.texts], [...s.mdx.frames]] : [s.id, s.html.replace(/\s+/g, ' ').replace(/ data-source="[^"]*"/g, '')]));
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 16);
}

/** Le suivi est actif : site.json → "validation": true, ou une validation inscrite. */
export const validating = (site, features) => site.validation === true || features.some((f) => Object.keys(f.validation ?? {}).length > 0);

/** État de validation d'une page d'écran : { code, label, color, by, date, note, fingerprint (actuelle) }. */
export function validationOf(feature, page) {
  const fingerprint = fingerprintOf(page);
  const record = feature.validation?.[page.screen];
  const code = !record ? 'pending' : record.fingerprint === fingerprint ? 'validated' : 'changed';
  return { code, ...VALIDATION[code], by: record?.by ?? '', date: record?.date ?? '', note: record?.note ?? '', fingerprint };
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
/** Date ISO (2026-12-20) en français (20 déc. 2026) ; une autre forme reste telle quelle. */
export function frenchDate(iso) {
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${Number(m[3])}\u00a0${MONTHS[Number(m[2]) - 1]}\u00a0${m[1]}` : String(iso);
}

const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Qui a validé, et quand : « par Claire Martin le 20 déc. 2026 ». */
export const validatedBy = (v) => [v.by && `par ${v.by}`, v.date && `le ${frenchDate(v.date)}`].filter(Boolean).join(' ');

/** Ce qu'en dit le résumé d'une PR ou la sortie d'un script, en une ligne. */
export function validationText(v) {
  if (v.code === 'validated') return `validé ${validatedBy(v)}`.trim();
  if (v.code === 'changed') return `à revalider, modifié depuis sa validation ${validatedBy(v)}`.trim();
  return 'à valider';
}

export const validationBadge = (v) => `<span data-validation="${v.code}" class="rounded border border-${v.color}/40 px-1.5 py-0.5 font-doc text-xs font-semibold text-${v.color}">${v.label}</span>`;

/** Bandeau d'une page d'écran : son état de validation, qui l'a validé et quand. */
export function validationNote(v) {
  if (!v) return '';
  const detail =
    v.code === 'validated'
      ? `${esc(validatedBy(v))}${v.note ? ` · ${esc(v.note)}` : ''}`
      : v.code === 'changed'
        ? `modifié depuis sa validation ${esc(validatedBy(v))} : à relire, puis à valider de nouveau`
        : 'pas encore validé : à relire, puis à valider';
  return `<p data-validation="${v.code}" class="mb-6 max-w-[100ch] text-sm text-doc-muted">${validationBadge(v)} ${detail}</p>`;
}

/** Avancement d'une fonctionnalité : « 1 validé · 1 à revalider ». */
export function validationProgress(pages) {
  return Object.keys(VALIDATION)
    .map((code) => [code, pages.filter((p) => p.validation?.code === code).length])
    .filter(([, n]) => n)
    .map(([code, n]) => `${n} ${VALIDATION[code].label.toLowerCase()}`)
    .join(' · ');
}
