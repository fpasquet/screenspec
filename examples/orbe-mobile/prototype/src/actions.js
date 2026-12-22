/*
 * Actions métier du prototype. `this` désigne le store : this.data, this.notify(), this.go().
 * Chaque action est suivie d'une sauvegarde automatique. Une action par geste des parcours.
 */
window.PROTO_ACTIONS = {
  // « Résoudre » (E2) : la demande passe en Résolue, quitte la file « À traiter », retour à la liste
  resolve(id) {
    const request = this.data.requests.find((r) => r.id === id);
    if (!request) return;
    Object.assign(request, { status: 'resolved', assignee: this.data.user.name });
    this.notify(`Demande ${request.ref} résolue`);
    this.go('e1.html');
  },
};
