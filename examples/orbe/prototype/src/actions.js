/*
 * Actions métier du prototype. `this` désigne le store : this.data, this.notify(), this.go().
 * Chaque action est suivie d'une sauvegarde automatique. Une action par geste des parcours.
 */
window.PROTO_ACTIONS = {
  // Prendre en charge une demande : elle passe « En cours » et revient à l'agent connecté
  assign(id) {
    const request = this.data.requests.find((r) => r.id === id);
    if (!request) return;
    Object.assign(request, { assignee: this.data.user.name, status: 'doing', updated: "à l'instant" });
    this.notify(`Demande ${request.ref} prise en charge`);
  },
};
