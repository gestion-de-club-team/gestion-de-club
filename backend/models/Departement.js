// =============================================================
// Departement (§4.2) : Ressources humaines, Communication... entièrement configurable.
// On ne supprime pas un département utilisé : on le désactive ou l'archive.
// =============================================================
const mongoose = require("mongoose");

const departementSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, maxlength: 1000, default: "" },
    statut: { type: String, enum: ["actif", "desactive", "archive"], default: "actif" },
    // Ouvert au recrutement : apparaît dans le formulaire de candidature
    recrutementOuvert: { type: Boolean, default: true },
    // Ce département traite les candidatures (ex : Ressources humaines)
    gereRecrutement: { type: Boolean, default: false },
    ordre: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Departement", departementSchema);
