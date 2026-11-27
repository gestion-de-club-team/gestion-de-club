// =============================================================
// Annonce (§7.10) : publique (site), pour tous les membres,
// ou ciblée sur un département.
// =============================================================
const mongoose = require("mongoose");

const annonceSchema = new mongoose.Schema(
  {
    titre: { type: String, required: true, trim: true, maxlength: 120 },
    contenu: { type: String, required: true, maxlength: 5000 },
    audience: { type: String, enum: ["public", "membres", "departement"], default: "membres" },
    departement: { type: mongoose.Schema.Types.ObjectId, ref: "Departement", default: null },
    importante: { type: Boolean, default: false },
    statut: { type: String, enum: ["publiee", "archivee"], default: "publiee" },
    auteur: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    publieeLe: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Annonce", annonceSchema);
