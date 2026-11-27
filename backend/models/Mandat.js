// =============================================================
// Mandat : la période d'un bureau (ex : 2026–2027), avec des
// dates de début et de fin (§3). Un seul mandat « en cours ».
// =============================================================
const mongoose = require("mongoose");

const mandatSchema = new mongoose.Schema(
  {
    libelle: { type: String, required: true, trim: true, maxlength: 50 },
    dateDebut: { type: Date, required: true },
    dateFin: { type: Date, required: true },
    statut: { type: String, enum: ["prevu", "en_cours", "archive"], default: "prevu" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Mandat", mandatSchema);
