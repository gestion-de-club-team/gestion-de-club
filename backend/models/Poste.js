// =============================================================
// Poste : le catalogue configurable des fonctions (§4.3).
// niveau :
//   - bureau      : Président, Vice-président, Secrétaire général, Trésorier, Conseiller
//   - responsable : Responsable d'un département
//   - assistant   : assistant d'un département
//   - membre      : participant
// cle : code technique qui donne des droits particuliers au bureau
// =============================================================
const mongoose = require("mongoose");

const NIVEAUX = ["bureau", "responsable", "assistant", "membre"];
const CLES = ["president", "vice_president", "secretaire_general", "conseiller", ""];

const posteSchema = new mongoose.Schema(
  {
    titre: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, maxlength: 500, default: "" },
    niveau: { type: String, enum: NIVEAUX, required: true },
    cle: { type: String, enum: CLES, default: "" },
    // null = poste du bureau exécutif (pas lié à un département)
    departement: { type: mongoose.Schema.Types.ObjectId, ref: "Departement", default: null },
    // Nombre de titulaires autorisés (0 = illimité) — jamais codé en dur
    maxTitulaires: { type: Number, default: 1, min: 0 },
    actif: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Poste", posteSchema);
module.exports.NIVEAUX = NIVEAUX;
module.exports.CLES = CLES;
