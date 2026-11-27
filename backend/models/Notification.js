// =============================================================
// Notification (§7.15) : centre de notifications lu / non lu.
// Le message reste général : pas d'information privée dans
// l'aperçu (RG-13).
// =============================================================
const mongoose = require("mongoose");

const TYPES = ["tache", "evenement", "annonce", "candidature", "compte", "systeme"];

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: TYPES, required: true },
    message: { type: String, required: true, maxlength: 200 },
    lien: { type: String, default: "" }, // page à ouvrir dans l'application
    // Pour éviter les doublons (même notification envoyée deux fois)
    cle: { type: String, default: "" },
    luLe: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Notification", notificationSchema);
module.exports.TYPES = TYPES;
