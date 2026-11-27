// =============================================================
// Etablissement : référentiel administrable des universités /
// instituts et de leurs facultés (§3 et §8.3).
// =============================================================
const mongoose = require("mongoose");

const etablissementSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true, maxlength: 150 },
    type: { type: String, enum: ["université", "faculté", "institut", "école"], default: "université" },
    ville: { type: String, default: "" },
    pays: { type: String, default: "" },
    // Les facultés / instituts / écoles qui dépendent de cet établissement
    facultes: [{ type: String, trim: true }],
    actif: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Etablissement", etablissementSchema);
