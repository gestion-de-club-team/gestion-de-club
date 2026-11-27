// =============================================================
// routes/journal.js : consulter le journal d'audit (admin).
// Préfixe : /api/journal
// =============================================================
const express = require("express");
const Journal = require("../models/Journal");
const { exigerDroit } = require("../middleware/auth");
const { echapperRegex } = require("../utils/outils");

const router = express.Router();
router.use(exigerDroit("administrer"));

router.get("/", async (req, res) => {
  const filtre = {};
  if (req.query.action) filtre.action = new RegExp("^" + echapperRegex(String(req.query.action).slice(0, 40)));
  const parPage = 30;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const [total, lignes] = await Promise.all([
    Journal.countDocuments(filtre),
    Journal.find(filtre).populate("acteur", "prenom nom").sort({ date: -1 }).skip((page - 1) * parPage).limit(parPage),
  ]);
  res.json({ lignes, total, page, pages: Math.max(1, Math.ceil(total / parPage)) });
});

module.exports = router;
