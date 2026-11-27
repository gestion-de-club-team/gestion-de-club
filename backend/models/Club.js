// =============================================================
// Club : l'identité du club (§3). Rien n'est « codé en dur » :
// le nom, le logo, l'établissement... sont modifiables dans Paramètres.
// =============================================================
const mongoose = require("mongoose");

const clubSchema = new mongoose.Schema(
  {
    nomOfficiel: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    acronyme: { type: String, trim: true, maxlength: 20, default: "" },
    description: { type: String, maxlength: 2000, default: "" },
    logo: { type: String, default: "" }, // nom du fichier dans uploads/logos
    emailContact: { type: String, required: true, lowercase: true, trim: true },
    telephone: { type: String, default: "" },
    siteWeb: { type: String, default: "" },
    reseaux: {
      facebook: { type: String, default: "" },
      instagram: { type: String, default: "" },
      linkedin: { type: String, default: "" },
    },
    pays: { type: String, default: "" },
    ville: { type: String, default: "" },
    // Rattachement : établissement + faculté (référentiel administrable)
    etablissement: { type: mongoose.Schema.Types.ObjectId, ref: "Etablissement" },
    faculte: { type: String, default: "" }, // nom de la faculté dans l'établissement
    anneeUniversitaire: {
      debut: { type: Number }, // ex : 2026
      fin: { type: Number }, //   ex : 2027
    },
    langue: { type: String, default: "fr" },
    fuseauHoraire: { type: String, default: "Africa/Tunis" },
    publie: { type: Boolean, default: false }, // la page publique n'apparaît qu'une fois complète
    // Étape atteinte dans l'assistant de configuration (sauvegarde de progression)
    etapeConfiguration: { type: Number, default: 1 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Club", clubSchema);
