// =============================================================
// utils/journal.js : écrire une ligne dans le journal d'audit.
// journaliser(req, "membre.statut", "User", id, "actif → suspendu")
// =============================================================
const Journal = require("../models/Journal");

async function journaliser(req, action, entite = "", entiteId = "", resume = "", acteurLibelle = "") {
  try {
    await Journal.create({
      acteur: req && req.user ? req.user._id : null,
      acteurLibelle: acteurLibelle || (req && req.user ? req.user.email : ""),
      action,
      entite,
      entiteId: entiteId ? String(entiteId) : "",
      resume: String(resume).slice(0, 300),
      ip: req ? req.ip : "",
    });
  } catch (err) {
    // Le journal ne doit jamais faire échouer l'action principale
    console.error("Journal :", err.message);
  }
}

module.exports = { journaliser };
