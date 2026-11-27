// =============================================================
// routes/installation.js : Parcours A, étape 1 (§6).
// Lors du tout premier lancement (aucun compte dans la base),
// on crée le premier administrateur et le club.
// Après cela, cette route est fermée définitivement.
// =============================================================
const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Club = require("../models/Club");
const { Validateur } = require("../utils/validation");
const { poserCookieSession } = require("../middleware/auth");
const { journaliser } = require("../utils/journal");
const { creerStructureParDefaut } = require("../utils/structureParDefaut");

const router = express.Router();

// GET /api/installation/etat → { installe: true/false }
router.get("/etat", async (req, res) => {
  const nombre = await User.countDocuments();
  res.json({ installe: nombre > 0 });
});

// POST /api/installation
router.post("/", async (req, res) => {
  if ((await User.countDocuments()) > 0) {
    return res.status(403).json({ message: "L'application est déjà installée." });
  }

  const v = new Validateur(req.body);
  const prenom = v.nom("prenom", 50);
  const nom = v.nom("nom", 60);
  const email = v.email("email");
  const motDePasse = v.motDePasse("motDePasse");
  const nomOfficiel = v.texte("nomOfficiel", { min: 2, max: 100 });
  const emailContact = v.email("emailContact");
  if (v.aDesErreurs()) return v.repondre(res);

  const admin = await User.create({
    prenom,
    nom,
    email,
    motDePasse: await bcrypt.hash(motDePasse, 12),
    role: "admin",
    statut: "actif",
    emailVerifieLe: new Date(),
    dateAdhesion: new Date(),
  });
  await Club.create({ nomOfficiel, emailContact, etapeConfiguration: 1 });
  // Structure de départ modifiable : établissement, bureau, départements et postes
  await creerStructureParDefaut();

  req.user = admin;
  await journaliser(req, "installation", "Club", "", "Création du club et du premier administrateur");
  poserCookieSession(res, admin);
  res.status(201).json({ message: "Installation terminée. Complétez maintenant la configuration du club." });
});

module.exports = router;
