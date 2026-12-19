# Spécifier une fonctionnalité sur un site existant

À utiliser quand la nouvelle fonctionnalité s'ajoute à un produit qui existe déjà. L'identité vient du site, reprise par le skill `ui-directions` (`identite-existante.md`) : `tokens.css`, captures dans `<projet>/ui/captures/`. La question devient : où et comment la fonctionnalité s'intègre-t-elle dans ce qui existe ?

## 1. Caler la reproduction (écran E0)

Avant de dessiner quoi que ce soit de nouveau, reproduire une page existante en Tailwind, desktop et mobile : c'est l'écran **E0 · Existant**, badge « Existant ». Le placer dans les specs à côté de la capture réelle :

```html
<div class="grid gap-4 xl:grid-cols-2">
  <figure><figcaption class="mb-1.5 font-mono text-xs text-doc-muted">Capture du site · 13 oct. 2026</figcaption>
    <img src="captures/desktop.png" alt="Page Mon compte actuelle" class="rounded-xl border border-doc-line"></figure>
  <figure><figcaption class="mb-1.5 font-mono text-xs text-doc-muted">Reproduction Tailwind</figcaption> … cadre desktop … </figure>
</div>
```

La faire valider (« est-ce fidèle ? »). Les écarts relevés se corrigent dans les tokens ou les coquilles, pas seulement dans E0. Une fois validée, la reproduction fournit les coquilles (`tpl-shell-desktop`, `tpl-shell-mobile`) de tous les écrans suivants : en-tête, navigation, pied de page du vrai site.

Pour publier en artifact avec les captures, passer les images dans `files` (chemin publié = chemin relatif utilisé dans `src`).

## 2. Proposer l'intégration plutôt que l'identité

À la place des trois propositions (étape 1A du skill `ui-directions` : le thème est celui du site), quand l'emplacement de la fonctionnalité n'est pas évident, proposer **deux ou trois options d'intégration** sur un écran clé : nouvelle page dans la navigation, onglet dans une page existante, panneau latéral, modale, étape ajoutée à un parcours… Même identité, structure différente, avec pour chacune ses points forts, ses points de vigilance et l'effort de développement pressenti. Les présenter dans les specs comme des écrans `E2-A`, `E2-B`, `E2-C`, et garder l'option retenue sous le numéro définitif.

## 3. Dans les specs

- Badge par écran : **Existant** (reproduit pour contexte), **Modifié** (écran existant qui change), **Nouveau**.
- Pour un écran modifié, préciser dans la note ce qui change par rapport à l'existant, et entourer les zones modifiées avec une annotation.
- Les règles fonctionnelles distinguent ce qui existe déjà de ce que la fonctionnalité ajoute.
