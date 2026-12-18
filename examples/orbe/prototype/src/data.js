/*
 * État initial du prototype, tiré des faits du fil rouge (CONTEXTE.md des specs).
 * Collections d'objets métier, identifiants stables, valeurs exactes des specs.
 */
window.PROTO_DATA = {
  user: { name: 'Inès B.', initials: 'IB', team: 'Support' },
  requests: [
    { id: 'd-4821', ref: '#4821', subject: 'Remboursement non reçu après retour', customer: 'Camille Roux', status: 'todo', assignee: null, updated: '12 min' },
    { id: 'd-4807', ref: '#4807', subject: 'Colis indiqué livré mais jamais reçu', customer: 'Thomas Girard', status: 'todo', assignee: 'Inès B.', updated: '1 h' },
    { id: 'd-4790', ref: '#4790', subject: 'Double prélèvement sur la carte bancaire', customer: 'Julie Perrin', status: 'todo', assignee: null, updated: '2 h' },
  ],
};

/*
 * Situations de départ des scénarios (prototype.json → scenarios[].preset) : chaque preset modifie une
 * copie de l'état initial.
 */
window.PROTO_PRESETS = {
  // La demande #4821 est prise en charge par Inès
  'request-assigned': (data) => {
    const request = data.requests.find((r) => r.id === 'd-4821');
    if (request && !request.assignee) Object.assign(request, { assignee: 'Inès B.', status: 'doing' });
  },
};
