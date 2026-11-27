// =============================================================
// utils/notifier.js : créer des notifications (§7.15).
//   - respecte les préférences de chaque utilisateur pour les types
//     non essentiels (annonce, evenement) ;
//   - évite les doublons grâce à une « clé » ;
//   - message général, sans donnée privée (RG-13).
// =============================================================
const Notification = require("../models/Notification");
const User = require("../models/User");

const TYPES_DESACTIVABLES = ["annonce", "evenement"];

async function notifier(userIds, type, message, lien = "", cle = "") {
  const ids = [...new Set((userIds || []).map(String))];
  if (ids.length === 0) return;

  let destinataires = ids;
  if (TYPES_DESACTIVABLES.includes(type)) {
    const users = await User.find({ _id: { $in: ids }, statut: "actif" }, "preferences");
    destinataires = users.filter((u) => !u.preferences || u.preferences[type] !== false).map((u) => String(u._id));
  }

  for (const id of destinataires) {
    if (cle) {
      const existe = await Notification.findOne({ user: id, cle });
      if (existe) continue; // déjà envoyée → pas de doublon
    }
    await Notification.create({ user: id, type, message, lien, cle });
  }
}

module.exports = { notifier };
