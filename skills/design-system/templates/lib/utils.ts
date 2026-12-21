import { createCn } from 'cn/config';

/**
 * Fusionne les classes : conditions à la clsx, conflits à la tailwind-merge. Les noms propres aux tokens des échelles
 * sont déclarés ici, sinon `cn('text-compact', 'text-ink')` supprime la taille. Les composants importent cette
 * fonction, jamais `cn` du paquet lui-même (règle merge-config de l'audit).
 */
export const cn = createCn({
  extend: {
    theme: { text: [{{mergeText}}], spacing: [{{mergeSpacing}}] },
  },
});
