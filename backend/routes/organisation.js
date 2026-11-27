// =============================================================
// routes/organisation.js : départements, postes, affectations et
// organigramme (§4 et §7.5). Préfixe : /api/organisation
// =============================================================
const express = require("express");
const Departement = require("../models/Departement");
const Poste = require("../models/Poste");
const Affectation = require("../models/Affectation");
const User = require("../models/User");
const Tache = require("../models/Tache");
const Candidature = require("../models/Candidature");
const { Validateur, erreurHttp, estIdValide } = require("../utils/validation");
const { exigerConnexion, exigerDroit } = require("../middleware/auth");
const { journaliser } = require("../utils/journal");
const { notifier } = require("../utils/notifier");
const { mandatEnCours } = require("../utils/outils");

const router = express.Router();
router.use(exigerConnexion); // tout ce fichier est réservé aux membres connectés

// =============================================================
// ORGANIGRAMME (vue privée : bureau, départements, responsables,
// assistants et membres — sans coordonnées privées)
// =============================================================
router.get("/organigramme", async (req, res) => {
  const mandat = await mandatEnCours();
  const departements = await Departement.find({ statut: "actif" }).sort({ ordre: 1, nom: 1 });
  if (!mandat) return res.json({ mandat: null, bureau: [], departements: departements.map((d) => ({ ...d.toObject(), personnes: [] })) });

  const affectations = await Affectation.find({ mandat: mandat._id, statut: "active" })
    .populate("poste", "titre niveau")
    .populate("user", "prenom nom statut");
  const actives = affectations.filter((a) => a.user && a.user.statut === "actif" && a.poste);
  const personne = (a) => ({ _id: a.user._id, prenom: a.user.prenom, nom: a.user.nom, poste: a.poste.titre, niveau: a.poste.niveau });

  res.json({
    mandat: { _id: mandat._id, libelle: mandat.libelle },
    bureau: actives.filter((a) => a.poste.niveau === "bureau").map(personne),
    departements: departements.map((d) => ({
      _id: d._id,
      nom: d.nom,
      description: d.description,
      personnes: actives.filter((a) => String(a.departement) === String(d._id)).map(personne),
    })),
  });
});

// =============================================================
// DÉPARTEMENTS
// =============================================================

// GET /api/organisation/departements → liste avec le nombre de membres
router.get("/departements", async (req, res) => {
  const filtre = req.droits.administrer ? {} : { statut: { $ne: "archive" } };
  const departements = await Departement.find(filtre).sort({ ordre: 1, nom: 1 });
  const mandat = await mandatEnCours();
  const resultat = [];
  for (const d of departements) {
    const membres = mandat
      ? (await Affectation.distinct("user", { departement: d._id, mandat: mandat._id, statut: "active" })).length
      : 0;
    resultat.push({ ...d.toObject(), nombreMembres: membres });
  }
  res.json(resultat);
});

// GET /api/organisation/departements/:id → fiche département (§13)
router.get("/departements/:id", async (req, res) => {
  const dep = await Departement.findById(req.params.id);
  if (!dep) throw erreurHttp(404, "Département introuvable.");
  if (!req.droits.peutVoirDepartement(dep._id)) {
    throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  }
  const mandat = await mandatEnCours();
  const affectations = mandat
    ? await Affectation.find({ departement: dep._id, mandat: mandat._id, statut: "active" })
        .populate("poste", "titre niveau")
        .populate("user", "prenom nom email statut")
    : [];
  const peutGerer = req.droits.peutGererDepartement(dep._id);
  const membres = affectations
    .filter((a) => a.user && a.poste)
    .map((a) => ({
      affectationId: a._id,
      userId: a.user._id,
      prenom: a.user.prenom,
      nom: a.user.nom,
      // L'e-mail n'est visible que par ceux qui gèrent le département (minimisation)
      email: peutGerer ? a.user.email : undefined,
      statut: a.user.statut,
      poste: a.poste.titre,
      niveau: a.poste.niveau,
      estPrincipale: a.estPrincipale,
    }));
  const taches = await Tache.aggregate([
    { $match: { departement: dep._id } },
    { $group: { _id: "$statut", total: { $sum: 1 } } },
  ]);
  res.json({ departement: dep, membres, taches, peutGerer, peutAider: req.droits.peutAiderDepartement(dep._id) });
});

function validerDepartement(body) {
  const v = new Validateur(body);
  return {
    v,
    donnees: {
      nom: v.texte("nom", { min: 2, max: 60 }),
      description: v.texte("description", { obligatoire: false, max: 1000, long: true }),
      recrutementOuvert: v.booleen("recrutementOuvert"),
      gereRecrutement: v.booleen("gereRecrutement"),
      ordre: v.entier("ordre", { obligatoire: false, min: 0, max: 999 }) || 0,
    },
  };
}

router.post("/departements", exigerDroit("administrer"), async (req, res) => {
  const { v, donnees } = validerDepartement(req.body);
  if (await Departement.exists({ nom: new RegExp("^" + donnees.nom.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$", "i") })) {
    v.erreur("nom", "Un département porte déjà ce nom.");
  }
  if (v.aDesErreurs()) return v.repondre(res);
  const dep = await Departement.create(donnees);
  // On crée automatiquement les postes de base du département
  await Poste.insertMany([
    { titre: `Responsable ${dep.nom}`, niveau: "responsable", departement: dep._id, maxTitulaires: 1 },
    { titre: `Assistant ${dep.nom}`, niveau: "assistant", departement: dep._id, maxTitulaires: 0 },
    { titre: `Membre ${dep.nom}`, niveau: "membre", departement: dep._id, maxTitulaires: 0 },
  ]);
  await journaliser(req, "departement.creation", "Departement", dep._id, dep.nom);
  res.status(201).json(dep);
});

router.put("/departements/:id", exigerDroit("administrer"), async (req, res) => {
  const { v, donnees } = validerDepartement(req.body);
  if (v.aDesErreurs()) return v.repondre(res);
  const dep = await Departement.findById(req.params.id);
  if (!dep) throw erreurHttp(404, "Département introuvable.");
  const ancienNom = dep.nom;
  Object.assign(dep, donnees);
  await dep.save();
  await journaliser(req, "departement.modification", "Departement", dep._id, ancienNom !== dep.nom ? `${ancienNom} → ${dep.nom}` : dep.nom);
  res.json(dep);
});

// Désactiver / archiver / réactiver (on ne supprime pas un département utilisé)
router.put("/departements/:id/statut", exigerDroit("administrer"), async (req, res) => {
  const v = new Validateur(req.body);
  const statut = v.choix("statut", ["actif", "desactive", "archive"]);
  if (v.aDesErreurs()) return v.repondre(res);
  const dep = await Departement.findById(req.params.id);
  if (!dep) throw erreurHttp(404, "Département introuvable.");
  const avant = dep.statut;
  dep.statut = statut;
  if (statut !== "actif") dep.recrutementOuvert = false;
  await dep.save();
  await journaliser(req, "departement.statut", "Departement", dep._id, `${dep.nom} : ${avant} → ${statut}`);
  res.json(dep);
});

// Suppression définitive : seulement si le département n'a JAMAIS été utilisé
router.delete("/departements/:id", exigerDroit("administrer"), async (req, res) => {
  const dep = await Departement.findById(req.params.id);
  if (!dep) throw erreurHttp(404, "Département introuvable.");
  const [affectations, taches, candidatures] = await Promise.all([
    Affectation.countDocuments({ departement: dep._id }),
    Tache.countDocuments({ departement: dep._id }),
    Candidature.countDocuments({ departementSouhaite: dep._id }),
  ]);
  if (affectations + taches + candidatures > 0) {
    throw erreurHttp(
      400,
      `Suppression impossible : ce département est utilisé (${affectations} affectation(s), ${taches} tâche(s), ${candidatures} candidature(s)). Archivez-le plutôt.`
    );
  }
  await Poste.deleteMany({ departement: dep._id });
  await dep.deleteOne();
  await journaliser(req, "departement.suppression", "Departement", dep._id, dep.nom);
  res.json({ message: "Département supprimé." });
});

// =============================================================
// POSTES (catalogue configurable)
// =============================================================
router.get("/postes", async (req, res) => {
  const postes = await Poste.find().populate("departement", "nom statut").sort({ niveau: 1, titre: 1 });
  const mandat = await mandatEnCours();
  const resultat = [];
  for (const p of postes) {
    const titulaires = mandat ? await Affectation.countDocuments({ poste: p._id, mandat: mandat._id, statut: "active" }) : 0;
    resultat.push({ ...p.toObject(), titulaires });
  }
  res.json(resultat);
});

async function validerPoste(body) {
  const v = new Validateur(body);
  const donnees = {
    titre: v.texte("titre", { min: 2, max: 60 }),
    description: v.texte("description", { obligatoire: false, max: 500, long: true }),
    niveau: v.choix("niveau", Poste.NIVEAUX),
    cle: v.choix("cle", Poste.CLES, { obligatoire: false }) || "",
    maxTitulaires: v.entier("maxTitulaires", { min: 0, max: 500 }),
    departement: null,
    actif: body.actif !== false,
  };
  if (donnees.niveau === "bureau") {
    donnees.departement = null;
  } else {
    donnees.cle = "";
    const depId = body.departement;
    if (!estIdValide(depId) || !(await Departement.exists({ _id: depId }))) {
      v.erreur("departement", "Choisissez le département de ce poste.");
    } else donnees.departement = depId;
  }
  return { v, donnees };
}

router.post("/postes", exigerDroit("administrer"), async (req, res) => {
  const { v, donnees } = await validerPoste(req.body);
  if (v.aDesErreurs()) return v.repondre(res);
  const poste = await Poste.create(donnees);
  await journaliser(req, "poste.creation", "Poste", poste._id, poste.titre);
  res.status(201).json(poste);
});

router.put("/postes/:id", exigerDroit("administrer"), async (req, res) => {
  const { v, donnees } = await validerPoste(req.body);
  if (v.aDesErreurs()) return v.repondre(res);
  const poste = await Poste.findByIdAndUpdate(req.params.id, donnees, { new: true, runValidators: true });
  if (!poste) throw erreurHttp(404, "Poste introuvable.");
  await journaliser(req, "poste.modification", "Poste", poste._id, `${poste.titre} (niveau ${poste.niveau}, max ${poste.maxTitulaires})`);
  res.json(poste);
});

// =============================================================
// AFFECTATIONS : donner un poste à un membre
// =============================================================
router.post("/affectations", async (req, res) => {
  const v = new Validateur(req.body);
  const userId = v.texte("user");
  const posteId = v.texte("poste");
  const estPrincipale = v.booleen("estPrincipale");
  if (v.aDesErreurs()) return v.repondre(res);

  const [user, poste, mandat] = await Promise.all([
    estIdValide(userId) ? User.findById(userId) : null,
    estIdValide(posteId) ? Poste.findById(posteId) : null,
    mandatEnCours(),
  ]);
  if (!mandat) throw erreurHttp(400, "Créez d'abord un mandat en cours (Paramètres → Mandats).");
  if (!poste || !poste.actif) return res.status(400).json({ message: "Poste invalide.", erreurs: { poste: "Sélectionnez une valeur proposée dans la liste." } });
  // RG-06 : le titulaire doit être un utilisateur actif (ou invité qui va activer son compte)
  if (!user || !["actif", "invite"].includes(user.statut)) {
    return res.status(400).json({ message: "Membre invalide.", erreurs: { user: "Le titulaire doit être un membre actif du club." } });
  }

  // Droits : admin pour le bureau ; pour un département, il faut pouvoir le gérer,
  // et seul l'admin / président / VP nomme un responsable.
  if (poste.niveau === "bureau" || poste.niveau === "responsable") {
    if (!req.droits.gestionTransversale) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
    if (poste.niveau === "bureau" && !req.droits.administrer) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  } else if (!req.droits.peutGererDepartement(poste.departement)) {
    throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  }

  const deja = await Affectation.findOne({ user: user._id, poste: poste._id, mandat: mandat._id, statut: "active" });
  if (deja) return res.status(400).json({ message: "Ce membre occupe déjà ce poste." });

  // RG-05 : nombre de titulaires autorisé
  if (poste.maxTitulaires > 0) {
    const titulaires = await Affectation.countDocuments({ poste: poste._id, mandat: mandat._id, statut: "active" });
    if (titulaires >= poste.maxTitulaires) {
      return res.status(400).json({
        message: `Ce poste est déjà occupé (${titulaires}/${poste.maxTitulaires}). Retirez d'abord l'ancien titulaire ou augmentez le nombre autorisé.`,
      });
    }
  }

  // RG-04 : une seule affectation principale active
  const aDejaPrincipale = await Affectation.exists({ user: user._id, mandat: mandat._id, statut: "active", estPrincipale: true });
  const principale = estPrincipale || !aDejaPrincipale;
  if (principale && aDejaPrincipale) {
    await Affectation.updateMany({ user: user._id, mandat: mandat._id, statut: "active" }, { estPrincipale: false });
  }

  const affectation = await Affectation.create({
    user: user._id,
    poste: poste._id,
    departement: poste.departement,
    mandat: mandat._id,
    estPrincipale: principale,
    creePar: req.user._id,
  });
  await journaliser(req, "affectation.ajout", "User", user._id, `${user.prenom} ${user.nom} → ${poste.titre}`);
  await notifier([user._id], "compte", `Vous avez une nouvelle fonction : ${poste.titre}.`, "/app/profil");
  res.status(201).json(affectation);
});

// Retirer un poste = archiver l'affectation (l'historique est conservé)
router.delete("/affectations/:id", async (req, res) => {
  const a = await Affectation.findById(req.params.id).populate("poste").populate("user", "prenom nom");
  if (!a || a.statut !== "active") throw erreurHttp(404, "Affectation introuvable.");
  const niveau = a.poste ? a.poste.niveau : "membre";
  const autorise =
    niveau === "bureau"
      ? req.droits.administrer
      : niveau === "responsable"
        ? req.droits.gestionTransversale
        : req.droits.peutGererDepartement(a.departement);
  if (!autorise) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");

  a.statut = "archivee";
  a.dateFin = new Date();
  a.estPrincipale = false;
  await a.save();
  await journaliser(req, "affectation.retrait", "User", a.user._id, `${a.user.prenom} ${a.user.nom} ✕ ${a.poste ? a.poste.titre : ""}`);
  res.json({ message: "Fonction retirée. L'historique est conservé." });
});

// Changer l'affectation principale
router.put("/affectations/:id/principale", async (req, res) => {
  const a = await Affectation.findById(req.params.id);
  if (!a || a.statut !== "active") throw erreurHttp(404, "Affectation introuvable.");
  if (!req.droits.gestionTransversale && String(a.user) !== String(req.user._id)) {
    throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  }
  await Affectation.updateMany({ user: a.user, mandat: a.mandat, statut: "active" }, { estPrincipale: false });
  a.estPrincipale = true;
  await a.save();
  res.json({ message: "Affectation principale modifiée." });
});

module.exports = router;
