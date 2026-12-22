/*
 * État initial du prototype, tiré des faits du fil rouge (CONTEXTE.md des specs).
 * Collections d'objets métier, identifiants stables, valeurs exactes des specs.
 */
window.PROTO_DATA = {
  user: { name: 'Inès B.', initials: 'IB', team: 'Support' },
  requests: [
    { id: 'd-4821', ref: '#4821', subject: 'Remboursement non reçu après retour', customer: 'Camille Roux', status: 'todo', assignee: null },
    { id: 'd-4819', ref: '#4819', subject: "Impossible de modifier l'adresse de livraison", customer: 'Hugo Martin', status: 'todo', assignee: null },
  ],
};

/*
 * Situations de départ des scénarios (prototype.json → scenarios[].preset) : chaque preset modifie une
 * copie de l'état initial.
 */
window.PROTO_PRESETS = {
  // La demande #4821 vient d'être résolue depuis le téléphone
  'request-resolved': (data) => {
    const request = data.requests.find((r) => r.id === 'd-4821');
    if (request) Object.assign(request, { status: 'resolved', assignee: 'Inès B.' });
  },
};
