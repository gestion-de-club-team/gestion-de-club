// =============================================================
// User : un compte (§5). Le COMPTE (rôle technique admin/membre)
// est séparé des POSTES (président, responsable RH...) qui sont dans
// le modèle Affectation.
// =============================================================
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    prenom: { type: String, required: true, trim: true, maxlength: 50 },
    nom: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    telephone: { type: String, default: "" },
    motDePasse: { type: String, default: "" }, // haché avec bcrypt ; vide tant que le compte n'est pas activé

    // Rôle technique : admin = « Club Administrator » ; membre = tous les autres
    role: { type: String, enum: ["membre", "admin"], default: "membre" },

    // invite = invitation envoyée, e-mail pas encore vérifié (RG-02)
    statut: { type: String, enum: ["invite", "actif", "suspendu", "archive"], default: "invite" },
    emailVerifieLe: { type: Date, default: null },

    // Jeton à durée limitée : activation du compte ou réinitialisation du mot de passe
    jeton: { type: String, default: null, index: true },
    jetonType: { type: String, enum: ["activation", "reinitialisation", null], default: null },
    jetonExpire: { type: Date, default: null },

    // Profil étudiant (§8.3 : cycle, année et spécialité dans des champs distincts)
    cycle: { type: String, default: "" },
    anneeEtude: { type: Number, default: null },
    specialite: { type: String, default: "" },
    etablissement: { type: mongoose.Schema.Types.ObjectId, ref: "Etablissement", default: null },
    faculte: { type: String, default: "" },
    dateAdhesion: { type: Date, default: null },

    // Préférences de notification (§7.15) : true = je veux recevoir ce type
    preferences: {
      annonce: { type: Boolean, default: true },
      evenement: { type: Boolean, default: true },
    },

    derniereConnexion: { type: Date, default: null },
  },
  { timestamps: true }
);

// On ne renvoie JAMAIS le mot de passe ni les jetons au navigateur
userSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret.motDePasse;
    delete ret.jeton;
    delete ret.jetonType;
    delete ret.jetonExpire;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("User", userSchema);
