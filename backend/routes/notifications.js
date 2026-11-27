// =============================================================
// routes/notifications.js : centre de notifications (§7.15).
// Préfixe : /api/notifications — chacun ne voit QUE les siennes.
// =============================================================
const express = require("express");
const Notification = require("../models/Notification");
const { exigerConnexion } = require("../middleware/auth");
const { erreurHttp } = require("../utils/validation");

const router = express.Router();
router.use(exigerConnexion);

router.get("/", async (req, res) => {
  const filtre = { user: req.user._id };
  if (req.query.nonLues === "1") filtre.luLe = null;
  if (req.query.type && Notification.TYPES.includes(req.query.type)) filtre.type = req.query.type;
  const notifications = await Notification.find(filtre).sort({ createdAt: -1 }).limit(100);
  const nonLues = await Notification.countDocuments({ user: req.user._id, luLe: null });
  res.json({ notifications, nonLues });
});

router.get("/compteur", async (req, res) => {
  res.json({ nonLues: await Notification.countDocuments({ user: req.user._id, luLe: null }) });
});

router.put("/tout-lu", async (req, res) => {
  await Notification.updateMany({ user: req.user._id, luLe: null }, { luLe: new Date() });
  res.json({ message: "Toutes les notifications sont marquées comme lues." });
});

router.put("/:id/lu", async (req, res) => {
  // Le filtre { user } empêche de toucher aux notifications des autres
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { luLe: new Date() }, { new: true });
  if (!n) throw erreurHttp(404, "Notification introuvable.");
  res.json(n);
});

module.exports = router;
