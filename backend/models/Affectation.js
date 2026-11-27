// =============================================================
// Affectation : relie un utilisateur à un poste, un département
// et un mandat (§10). Un membre peut avoir plusieurs affectations
// mais une seule principale active (RG-04).
// À la fin d'un mandat, les affectations sont archivées (T-12).
// =============================================================
const mongoose = require("mongoose");

const affectationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    poste: { type: mongoose.Schema.Types.ObjectId, ref: "Poste", required: true },
    departement: { type: mongoose.Schema.Types.ObjectId, ref: "Departement", default: null },
    mandat: { type: mongoose.Schema.Types.ObjectId, ref: "Mandat", required: true },
    estPrincipale: { type: Boolean, default: false },
    dateDebut: { type: Date, default: Date.now },
    dateFin: { type: Date, default: null },
    statut: { type: String, enum: ["active", "archivee"], default: "active" },
    creePar: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Affectation", affectationSchema);
