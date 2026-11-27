// =============================================================
// routes/annonces.js : annonces générales ou ciblées (§7.10).
// Préfixe : /api/annonces
// =============================================================
const express = require("express");
const mongoose = require("mongoose");
const Annonce = require("../models/Annonce");
const Departement = require("../models/Departement");
const Affectation = require("../models/Affectation");
const User = require("../models/User");
const { Validateur, erreurHttp, estIdValide } = require("../utils/validation");
const { exigerConnexion } = require("../middleware/auth");
const { notifier } = require("../utils/notifier");
const { journaliser } = require("../utils/journal");
const { mandatEnCours } = require("../utils/outils");

const router = express.Router();

// ---------- GET /api/annonces/publiques (site public : actualités) ----------
router.get("/publiques", async (req, res) => {
  const annonces = await Annonce.find({ audience: "public", statut: "publiee" }, "titre contenu importante publieeLe")
    .sort({ publieeLe: -1 })
    .limit(30);
  res.json(annonces);
});

// ---------- GET /api/annonces (membres) ----------
// Un membre voit : publiques + tous les membres + celles de SES départements
router.get("/", exigerConnexion, async (req, res) => {
  const mesDeps = req.droits.membreDe.map((id) => new mongoose.Types.ObjectId(id));
  const filtre = req.droits.vueGlobale
    ? {}
    : { $or: [{ audience: { $in: ["public", "membres"] } }, { audience: "departement", departement: { $in: mesDeps } }] };
  if (req.query.archives !== "1") filtre.statut = "publiee";
  const annonces = await Annonce.find(filtre)
    .populate("auteur", "prenom nom")
    .populate("departement", "nom")
    .sort({ importante: -1, publieeLe: -1 })
    .limit(100);
  res.json(
    annonces.map((a) => ({
      ...a.toObject(),
      peutModifier: peutPublier(req, a.audience, a.departement && a.departement._id),
    }))
  );
});

function peutPublier(req, audience, depId) {
  if (audience === "departement") return Boolean(depId) && req.droits.peutAnnoncerDepartement(depId);
  return req.droits.annonceGenerale;
}

async function validerAnnonce(req) {
  const v = new Validateur(req.body);
  const d = {
    titre: v.texte("titre", { min: 3, max: 120 }),
    contenu: v.texte("contenu", { min: 10, max: 5000, long: true }),
    audience: v.choix("audience", ["public", "membres", "departement"]),
    importante: v.booleen("importante"),
    departement: null,
  };
  if (d.audience === "departement") {
    const dep = estIdValide(req.body.departement) ? await Departement.findOne({ _id: req.body.departement, statut: "actif" }) : null;
    if (!dep) v.erreur("departement", "Choisissez le département concerné.");
    else d.departement = dep._id;
  }
  if (!v.aDesErreurs() && !peutPublier(req, d.audience, d.departement)) {
    throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  }
  return { v, d };
}

// Destinataires de la notification
async function destinataires(audience, depId, auteurId) {
  if (audience === "departement") {
    const mandat = await mandatEnCours();
    if (!mandat) return [];
    return (await Affectation.distinct("user", { departement: depId, mandat: mandat._id, statut: "active" })).filter(
      (id) => String(id) !== String(auteurId)
    );
  }
  return (await User.find({ statut: "actif", _id: { $ne: auteurId } }, "_id")).map((u) => u._id);
}

// ---------- POST /api/annonces ----------
router.post("/", exigerConnexion, async (req, res) => {
  const { v, d } = await validerAnnonce(req);
  if (v.aDesErreurs()) return v.repondre(res);
  const a = await Annonce.create({ ...d, auteur: req.user._id, publieeLe: new Date() });
  await journaliser(req, "annonce.publication", "Annonce", a._id, `${a.titre} (${a.audience})`);
  // Message général : le titre n'apparaît pas dans l'aperçu (RG-13)
  await notifier(await destinataires(a.audience, a.departement, req.user._id), "annonce", "Nouvelle annonce publiée.", "/app/annonces", "annonce-" + a._id);
  res.status(201).json(a);
});

// ---------- PUT /api/annonces/:id ----------
router.put("/:id", exigerConnexion, async (req, res) => {
  const a = await Annonce.findById(req.params.id);
  if (!a) throw erreurHttp(404, "Annonce introuvable.");
  if (!peutPublier(req, a.audience, a.departement)) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  const { v, d } = await validerAnnonce(req);
  if (v.aDesErreurs()) return v.repondre(res);
  Object.assign(a, d);
  await a.save();
  await journaliser(req, "annonce.modification", "Annonce", a._id, a.titre);
  res.json(a);
});

// ---------- PUT /api/annonces/:id/archiver (pas de suppression physique — RG-11) ----------
router.put("/:id/archiver", exigerConnexion, async (req, res) => {
  const a = await Annonce.findById(req.params.id);
  if (!a) throw erreurHttp(404, "Annonce introuvable.");
  if (!peutPublier(req, a.audience, a.departement)) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  a.statut = a.statut === "archivee" ? "publiee" : "archivee";
  await a.save();
  await journaliser(req, "annonce." + a.statut, "Annonce", a._id, a.titre);
  res.json(a);
});

module.exports = router;
