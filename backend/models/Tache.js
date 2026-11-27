// =============================================================
// Tache (§7.6). Une tâche terminée garde son historique et sa date
// de clôture (RG-08). L'échéance ne peut pas être avant le début (RG-09).
//
// optimisticConcurrency : si deux personnes modifient la même tâche
// en même temps, la 2e modification est refusée au lieu d'écraser
// la 1re en silence (test T-14).
// =============================================================
const mongoose = require("mongoose");

const STATUTS = ["a_faire", "en_cours", "a_valider", "terminee", "bloquee", "annulee"];
const PRIORITES = ["basse", "normale", "haute", "urgente"];

const tacheSchema = new mongoose.Schema(
  {
    titre: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, maxlength: 3000, default: "" },
    departement: { type: mongoose.Schema.Types.ObjectId, ref: "Departement", required: true },
    responsable: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, // la personne qui doit la faire
    creePar: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    priorite: { type: String, enum: PRIORITES, default: "normale" },
    statut: { type: String, enum: STATUTS, default: "a_faire" },
    dateDebut: { type: Date, required: true },
    echeance: { type: Date, required: true },
    dateCloture: { type: Date, default: null },
    checklist: [{ texte: { type: String, maxlength: 200 }, fait: { type: Boolean, default: false } }],
    commentaires: [
      {
        auteur: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        texte: { type: String, maxlength: 1000 },
        date: { type: Date, default: Date.now },
      },
    ],
    historique: [
      {
        par: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        action: String,
        date: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true, optimisticConcurrency: true }
);

module.exports = mongoose.model("Tache", tacheSchema);
module.exports.STATUTS = STATUTS;
module.exports.PRIORITES = PRIORITES;
