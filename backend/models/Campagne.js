// =============================================================
// Campagne de recrutement (§7.4) : une période pendant laquelle
// le formulaire de candidature est ouvert.
// =============================================================
const mongoose = require("mongoose");

const campagneSchema = new mongoose.Schema(
  {
    titre: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, maxlength: 1000, default: "" },
    dateDebut: { type: Date, required: true },
    dateFin: { type: Date, required: true },
    statut: { type: String, enum: ["ouverte", "fermee"], default: "ouverte" },
    // Règle d'éligibilité affichée AVANT le formulaire (§8.2)
    regleEligibilite: {
      type: String,
      default: "Être étudiant(e) inscrit(e) dans l'établissement pour l'année universitaire en cours.",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Campagne", campagneSchema);
