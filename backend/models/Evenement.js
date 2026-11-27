// =============================================================
// Evenement (§7.8) : capacité, date limite d'inscription,
// liste d'attente (RG-10, T-13), présence, public ou membres.
// =============================================================
const mongoose = require("mongoose");

const TYPES = ["Atelier", "Formation", "Hackathon", "Conférence", "Compétition", "Sortie", "Autre"];

const evenementSchema = new mongoose.Schema(
  {
    titre: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, maxlength: 3000, default: "" },
    type: { type: String, enum: TYPES, default: "Atelier" },
    lieu: { type: String, maxlength: 150, default: "" },
    dateDebut: { type: Date, required: true },
    dateFin: { type: Date, required: true },
    dateLimiteInscription: { type: Date, default: null },
    capacite: { type: Number, required: true, min: 1 },
    listeAttenteActive: { type: Boolean, default: true },
    visibilite: { type: String, enum: ["public", "membres"], default: "public" },
    statut: { type: String, enum: ["planifie", "annule", "termine"], default: "planifie" },
    coordinateur: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    departementsOrganisateurs: [{ type: mongoose.Schema.Types.ObjectId, ref: "Departement" }],
    inscriptions: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        statut: { type: String, enum: ["confirmee", "attente", "annulee"], default: "confirmee" },
        presence: { type: String, enum: ["inconnue", "present", "absent"], default: "inconnue" },
        date: { type: Date, default: Date.now },
      },
    ],
    bilan: { type: String, maxlength: 3000, default: "" },
    creePar: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Evenement", evenementSchema);
module.exports.TYPES = TYPES;
