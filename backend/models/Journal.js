// =============================================================
// Journal d'audit (§5.2, RG-12) : qui a fait quoi, quand.
// On n'y met JAMAIS de mot de passe ni de jeton (§11).
// =============================================================
const mongoose = require("mongoose");

const journalSchema = new mongoose.Schema({
  acteur: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // null = visiteur / système
  acteurLibelle: { type: String, default: "" }, // ex : e-mail tenté lors d'un échec de connexion
  action: { type: String, required: true }, // ex : "membre.statut", "connexion.echec"
  entite: { type: String, default: "" }, // ex : "User", "Candidature"
  entiteId: { type: String, default: "" },
  resume: { type: String, default: "" },
  ip: { type: String, default: "" },
  date: { type: Date, default: Date.now, index: true },
});

module.exports = mongoose.model("Journal", journalSchema);
