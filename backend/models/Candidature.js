// =============================================================
// Candidature (§7.4 et §8.1).
// États : soumise, en_examen, entretien_prevu, complement_demande,
//         acceptee, refusee, retiree.
// Les commentaires internes ne sont JAMAIS envoyés au candidat.
// =============================================================
const mongoose = require("mongoose");

const STATUTS = ["soumise", "en_examen", "entretien_prevu", "complement_demande", "acceptee", "refusee", "retiree"];

const candidatureSchema = new mongoose.Schema(
  {
    campagne: { type: mongoose.Schema.Types.ObjectId, ref: "Campagne", required: true },
    prenom: { type: String, required: true },
    nom: { type: String, required: true },
    email: { type: String, required: true, lowercase: true },
    telephone: { type: String, default: "" },
    cycle: { type: String, required: true },
    anneeEtude: { type: Number, required: true },
    specialite: { type: String, default: "" },
    etablissement: { type: mongoose.Schema.Types.ObjectId, ref: "Etablissement", default: null },
    etablissementAutre: { type: String, default: "" },
    faculte: { type: String, default: "" },
    faculteAutre: { type: String, default: "" },
    departementSouhaite: { type: mongoose.Schema.Types.ObjectId, ref: "Departement", required: true },
    motivation: { type: String, required: true },
    competences: [{ type: String }],
    competenceAutre: { type: String, default: "" },
    disponibilites: [{ type: String }],
    // Déclaration d'éligibilité au lieu de la date de naissance (§8.2 : minimisation)
    eligibiliteDeclaree: { type: Boolean, required: true },
    consentement: {
      versionNotice: String,
      date: Date,
    },
    cv: {
      fichier: { type: String, default: "" }, // nom aléatoire sur le serveur (privé)
      nomOriginal: { type: String, default: "" },
      taille: { type: Number, default: 0 },
    },

    statut: { type: String, enum: STATUTS, default: "soumise" },
    // Code secret qui permet au candidat de suivre / corriger sa candidature
    codeSuivi: { type: String, required: true, unique: true },
    messageAuCandidat: { type: String, default: "" }, // ex : complément demandé, date d'entretien
    entretien: { date: Date, lieu: String },

    commentairesInternes: [
      {
        auteur: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        texte: String,
        date: { type: Date, default: Date.now },
      },
    ],
    historique: [
      {
        statut: String,
        par: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // null = le candidat
        note: String,
        date: { type: Date, default: Date.now },
      },
    ],
    decisionPar: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    compteCree: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Candidature", candidatureSchema);
module.exports.STATUTS = STATUTS;
