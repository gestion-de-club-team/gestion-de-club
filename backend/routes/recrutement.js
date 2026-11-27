// =============================================================
// routes/recrutement.js : campagnes et candidatures (§7.4, §8.1,
// Parcours B). Préfixe : /api/recrutement
//
// Côté public : déposer, suivre, corriger ou retirer sa candidature
// grâce à un CODE DE SUIVI secret (pas besoin de compte).
// Côté club : seuls les recruteurs (admin, président, ressources humaines) y ont accès.
// =============================================================
const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");
const Campagne = require("../models/Campagne");
const Candidature = require("../models/Candidature");
const Departement = require("../models/Departement");
const Etablissement = require("../models/Etablissement");
const Poste = require("../models/Poste");
const Affectation = require("../models/Affectation");
const User = require("../models/User");
const { Validateur, erreurHttp, estIdValide } = require("../utils/validation");
const { CYCLES, ANNEES_ETUDE, COMPETENCES, DISPONIBILITES } = require("../utils/listes");
const { exigerDroit } = require("../middleware/auth");
const { journaliser } = require("../utils/journal");
const { notifier } = require("../utils/notifier");
const { recevoirFichier, enregistrerFichier } = require("../utils/fichiers");
const { mandatEnCours, jetonAleatoire, creerLimiteur } = require("../utils/outils");
const { TAILLE_MAX_CV_MO, VERSION_NOTICE, FRONTEND_URL } = require("../config");

const router = express.Router();
const DOSSIER_CV = path.join(__dirname, "..", "uploads", "cv");
const tropDeDepots = creerLimiteur(10, 60); // 10 envois par heure et par adresse IP

// Statuts « verrouillés » : la décision est prise, plus de modification
const STATUTS_FINAUX = ["acceptee", "refusee", "retiree"];
// Statuts dans lesquels le candidat peut encore corriger sa candidature
const STATUTS_MODIFIABLES = ["soumise", "complement_demande"];

const LIBELLES = {
  soumise: "Soumise",
  en_examen: "En examen",
  entretien_prevu: "Entretien prévu",
  complement_demande: "Complément demandé",
  acceptee: "Acceptée",
  refusee: "Refusée",
  retiree: "Retirée",
};

async function campagneOuverte() {
  const maintenant = new Date();
  return Campagne.findOne({ statut: "ouverte", dateDebut: { $lte: maintenant }, dateFin: { $gte: maintenant } });
}

// ---------- Validation complète du formulaire (§8.1, §8.3) ----------
async function validerFormulaire(body) {
  const v = new Validateur(body);
  const d = {};
  d.prenom = v.nom("prenom", 50);
  d.nom = v.nom("nom", 60);
  d.email = v.email("email");
  d.telephone = v.telephone("telephone");
  d.cycle = v.choix("cycle", CYCLES);
  d.anneeEtude = Number(v.choix("anneeEtude", ANNEES_ETUDE)) || null;
  d.specialite = v.texte("specialite", { obligatoire: false, max: 80 });

  // Établissement depuis le référentiel, ou « autre » avec précision obligatoire
  const etabId = body.etablissement;
  d.etablissement = null;
  d.etablissementAutre = "";
  d.faculte = "";
  d.faculteAutre = "";
  if (etabId === "autre") {
    d.etablissementAutre = v.texte("etablissementAutre", { min: 2, max: 150 });
    d.faculteAutre = v.texte("faculteAutre", { obligatoire: false, max: 150 });
  } else {
    const etab = estIdValide(etabId) ? await Etablissement.findOne({ _id: etabId, actif: true }) : null;
    if (!etab) v.erreur("etablissement", "Sélectionnez une valeur proposée dans la liste.");
    else {
      d.etablissement = etab._id;
      if (body.faculte === "autre") {
        d.faculteAutre = v.texte("faculteAutre", { min: 2, max: 150 });
      } else if (etab.facultes.length > 0) {
        // T-03 : faculté compatible avec l'établissement
        const fac = v.texte("faculte");
        if (fac && !etab.facultes.includes(fac)) {
          v.erreur("faculte", "Sélectionnez une faculté correspondant à l'établissement choisi.");
        } else d.faculte = fac;
      }
    }
  }

  // Département souhaité : parmi ceux ouverts au recrutement
  const depId = body.departementSouhaite;
  const dep = estIdValide(depId) ? await Departement.findOne({ _id: depId, statut: "actif", recrutementOuvert: true }) : null;
  if (!dep) v.erreur("departementSouhaite", "Choisissez un département ouvert au recrutement.");
  d.departementSouhaite = dep ? dep._id : null;

  d.motivation = v.texte("motivation", { min: 30, max: 1500, long: true });
  d.competences = v.liste("competences", COMPETENCES);
  d.competenceAutre = v.texte("competenceAutre", { obligatoire: false, max: 100 });
  d.disponibilites = v.liste("disponibilites", DISPONIBILITES);
  d.eligibiliteDeclaree = v.caseCochee("eligibilite", "Vous devez confirmer que vous remplissez les conditions d'adhésion.");
  v.caseCochee("consentement", "Vous devez accepter la notice de confidentialité.");
  v.caseCochee("confirmation", "Vous devez confirmer l'exactitude des informations.");
  return { v, d };
}

// =============================================================
// PARTIE PUBLIQUE
// =============================================================

// GET /api/recrutement/campagne : la campagne ouverte (ou null)
router.get("/campagne", async (req, res) => {
  const c = await campagneOuverte();
  res.json(c ? { _id: c._id, titre: c.titre, description: c.description, dateFin: c.dateFin, regleEligibilite: c.regleEligibilite, versionNotice: VERSION_NOTICE, tailleMaxCvMo: TAILLE_MAX_CV_MO } : null);
});

// POST /api/recrutement/candidatures (multipart : champs + cv facultatif)
router.post("/candidatures", recevoirFichier("cv", TAILLE_MAX_CV_MO), async (req, res) => {
  // Protection contre les envois automatisés : champ piège + limite par IP
  if (req.body.siteInternet) return res.status(400).json({ message: "Envoi refusé." });
  if (tropDeDepots(req.ip)) return res.status(429).json({ message: "Trop d'envois depuis cette connexion. Réessayez plus tard." });

  const campagne = await campagneOuverte();
  if (!campagne) throw erreurHttp(400, "Le recrutement est actuellement fermé.");

  const { v, d } = await validerFormulaire(req.body);
  if (v.aDesErreurs()) return v.repondre(res);

  // RG-03 / T-05 : une seule candidature active par e-mail et par campagne
  const existe = await Candidature.findOne({ campagne: campagne._id, email: d.email, statut: { $ne: "retiree" } });
  if (existe) {
    return res.status(400).json({
      message: "Une candidature existe déjà pour cette campagne.",
      erreurs: { email: "Une candidature existe déjà pour cette campagne avec cette adresse e-mail." },
    });
  }
  if (await User.exists({ email: d.email, statut: { $in: ["actif", "invite"] } })) {
    return res.status(400).json({ message: "Cette adresse appartient déjà à un membre du club.", erreurs: { email: "Un compte existe déjà avec cette adresse e-mail." } });
  }

  // CV facultatif : PDF uniquement, type réel vérifié (T-08)
  let cv = { fichier: "", nomOriginal: "", taille: 0 };
  if (req.file) cv = enregistrerFichier(req.file, ["pdf"], DOSSIER_CV, "cv");

  const candidature = await Candidature.create({
    ...d,
    campagne: campagne._id,
    cv,
    consentement: { versionNotice: VERSION_NOTICE, date: new Date() },
    codeSuivi: jetonAleatoire(12),
    historique: [{ statut: "soumise", par: null, note: "Candidature envoyée" }],
  });

  // On prévient les recruteurs (sans données personnelles dans le message — RG-13)
  const recruteurs = await recruteursActifs();
  await notifier(recruteurs, "candidature", "Une nouvelle candidature a été reçue.", "/app/recrutement/" + candidature._id);

  res.status(201).json({
    message: "Candidature envoyée ! Gardez précieusement votre code de suivi.",
    codeSuivi: candidature.codeSuivi,
  });
});

// Liste des recruteurs : admins, président, responsables / assistants RH
async function recruteursActifs() {
  const admins = await User.find({ role: "admin", statut: "actif" }, "_id");
  const mandat = await mandatEnCours();
  let autres = [];
  if (mandat) {
    const depsHR = await Departement.find({ gereRecrutement: true }, "_id");
    const postes = await Poste.find({
      $or: [{ cle: "president" }, { departement: { $in: depsHR.map((d) => d._id) }, niveau: { $in: ["responsable", "assistant"] } }],
    });
    autres = await Affectation.distinct("user", { mandat: mandat._id, statut: "active", poste: { $in: postes.map((p) => p._id) } });
  }
  return [...admins.map((a) => a._id), ...autres];
}

// Ce que le CANDIDAT a le droit de voir (jamais les commentaires internes)
function vuePourCandidat(c) {
  return {
    prenom: c.prenom,
    nom: c.nom,
    email: c.email,
    telephone: c.telephone,
    cycle: c.cycle,
    anneeEtude: c.anneeEtude,
    specialite: c.specialite,
    etablissement: c.etablissement,
    etablissementAutre: c.etablissementAutre,
    faculte: c.faculte,
    faculteAutre: c.faculteAutre,
    departementSouhaite: c.departementSouhaite,
    motivation: c.motivation,
    competences: c.competences,
    competenceAutre: c.competenceAutre,
    disponibilites: c.disponibilites,
    cvEnvoye: Boolean(c.cv && c.cv.fichier),
    statut: c.statut,
    statutLibelle: LIBELLES[c.statut],
    messageAuCandidat: c.messageAuCandidat,
    entretien: c.statut === "entretien_prevu" ? c.entretien : null,
    modifiable: STATUTS_MODIFIABLES.includes(c.statut),
    historique: c.historique.map((h) => ({ statut: LIBELLES[h.statut] || h.statut, date: h.date })),
    envoyeeLe: c.createdAt,
  };
}

function verifierCode(code) {
  if (typeof code !== "string" || !/^[a-f0-9]{24}$/.test(code)) throw erreurHttp(404, "Code de suivi invalide.");
}

// GET /api/recrutement/suivi/:code
router.get("/suivi/:code", async (req, res) => {
  verifierCode(req.params.code);
  const c = await Candidature.findOne({ codeSuivi: req.params.code }).populate("departementSouhaite", "nom");
  if (!c) throw erreurHttp(404, "Code de suivi invalide.");
  res.json(vuePourCandidat(c));
});

// PUT /api/recrutement/suivi/:code : corriger tant que ce n'est pas verrouillé
router.put("/suivi/:code", recevoirFichier("cv", TAILLE_MAX_CV_MO), async (req, res) => {
  verifierCode(req.params.code);
  const c = await Candidature.findOne({ codeSuivi: req.params.code });
  if (!c) throw erreurHttp(404, "Code de suivi invalide.");
  if (!STATUTS_MODIFIABLES.includes(c.statut)) throw erreurHttp(400, "Cette candidature ne peut plus être modifiée.");

  const { v, d } = await validerFormulaire({ ...req.body, email: c.email }); // l'e-mail ne change pas
  if (v.aDesErreurs()) return v.repondre(res);
  if (req.file) {
    const ancien = c.cv && c.cv.fichier;
    c.cv = enregistrerFichier(req.file, ["pdf"], DOSSIER_CV, "cv");
    if (ancien) fs.rm(path.join(DOSSIER_CV, ancien), () => {});
  }
  delete d.email;
  Object.assign(c, d);
  const etaitComplement = c.statut === "complement_demande";
  if (etaitComplement) c.statut = "en_examen";
  c.historique.push({ statut: c.statut, par: null, note: "Candidature corrigée par le candidat" });
  await c.save();
  if (etaitComplement) {
    await notifier(await recruteursActifs(), "candidature", "Un candidat a complété sa candidature.", "/app/recrutement/" + c._id);
  }
  res.json({ message: "Candidature mise à jour.", candidature: vuePourCandidat(await c.populate("departementSouhaite", "nom")) });
});

// POST /api/recrutement/suivi/:code/retirer
router.post("/suivi/:code/retirer", async (req, res) => {
  verifierCode(req.params.code);
  const c = await Candidature.findOne({ codeSuivi: req.params.code });
  if (!c) throw erreurHttp(404, "Code de suivi invalide.");
  if (STATUTS_FINAUX.includes(c.statut)) throw erreurHttp(400, "Cette candidature ne peut plus être retirée.");
  c.statut = "retiree";
  c.historique.push({ statut: "retiree", par: null, note: "Retirée par le candidat" });
  await c.save();
  res.json({ message: "Votre candidature a été retirée." });
});

// =============================================================
// PARTIE CLUB (recruteurs uniquement)
// =============================================================
const recruteur = exigerDroit("recruter");

// ---------- Campagnes ----------
router.get("/campagnes", recruteur, async (req, res) => {
  const campagnes = await Campagne.find().sort({ dateDebut: -1 });
  const resultat = [];
  for (const c of campagnes) {
    resultat.push({ ...c.toObject(), nombreCandidatures: await Candidature.countDocuments({ campagne: c._id }) });
  }
  res.json(resultat);
});

function validerCampagne(body) {
  const v = new Validateur(body);
  const d = {
    titre: v.texte("titre", { min: 4, max: 100 }),
    description: v.texte("description", { obligatoire: false, max: 1000, long: true }),
    dateDebut: v.date("dateDebut"),
    dateFin: v.date("dateFin"),
    regleEligibilite: v.texte("regleEligibilite", { min: 10, max: 500, long: true }),
    statut: v.choix("statut", ["ouverte", "fermee"]),
  };
  v.ordreDates("dateDebut", d.dateDebut, "dateFin", d.dateFin, "La date de fin doit être après la date de début.");
  return { v, d };
}

router.post("/campagnes", recruteur, async (req, res) => {
  const { v, d } = validerCampagne(req.body);
  if (v.aDesErreurs()) return v.repondre(res);
  const c = await Campagne.create(d);
  await journaliser(req, "campagne.creation", "Campagne", c._id, c.titre);
  res.status(201).json(c);
});

router.put("/campagnes/:id", recruteur, async (req, res) => {
  const { v, d } = validerCampagne(req.body);
  if (v.aDesErreurs()) return v.repondre(res);
  const c = await Campagne.findByIdAndUpdate(req.params.id, d, { new: true, runValidators: true });
  if (!c) throw erreurHttp(404, "Campagne introuvable.");
  await journaliser(req, "campagne.modification", "Campagne", c._id, `${c.titre} (${c.statut})`);
  res.json(c);
});

// ---------- Candidatures ----------
router.get("/candidatures", recruteur, async (req, res) => {
  const filtre = {};
  if (req.query.statut && Candidature.STATUTS.includes(req.query.statut)) filtre.statut = req.query.statut;
  if (req.query.campagne && estIdValide(req.query.campagne)) filtre.campagne = req.query.campagne;
  if (req.query.departement && estIdValide(req.query.departement)) filtre.departementSouhaite = req.query.departement;
  const liste = await Candidature.find(filtre, "prenom nom email statut departementSouhaite campagne cycle anneeEtude createdAt")
    .populate("departementSouhaite", "nom")
    .populate("campagne", "titre")
    .sort({ createdAt: -1 })
    .limit(500);
  const compteurs = await Candidature.aggregate([
    ...(filtre.campagne ? [{ $match: { campagne: new mongoose.Types.ObjectId(filtre.campagne) } }] : []),
    { $group: { _id: "$statut", total: { $sum: 1 } } },
  ]);
  res.json({ candidatures: liste, compteurs });
});

router.get("/candidatures/:id", recruteur, async (req, res) => {
  const c = await Candidature.findById(req.params.id)
    .populate("departementSouhaite", "nom")
    .populate("campagne", "titre")
    .populate("etablissement", "nom")
    .populate("commentairesInternes.auteur", "prenom nom")
    .populate("historique.par", "prenom nom")
    .populate("decisionPar", "prenom nom");
  if (!c) throw erreurHttp(404, "Candidature introuvable.");
  const json = c.toObject();
  delete json.codeSuivi; // le code reste un secret du candidat
  json.cvEnvoye = Boolean(c.cv && c.cv.fichier);
  res.json(json);
});

// Télécharger le CV : uniquement par un recruteur connecté (T-18), journalisé
router.get("/candidatures/:id/cv", recruteur, async (req, res) => {
  const c = await Candidature.findById(req.params.id);
  if (!c || !c.cv || !c.cv.fichier) throw erreurHttp(404, "Aucun CV pour cette candidature.");
  await journaliser(req, "candidature.telechargement_cv", "Candidature", c._id, `${c.prenom} ${c.nom}`);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${c.cv.nomOriginal || "cv.pdf"}"`);
  res.sendFile(path.join(DOSSIER_CV, path.basename(c.cv.fichier)));
});

// Commentaire interne (jamais visible par le candidat)
router.post("/candidatures/:id/commentaires", recruteur, async (req, res) => {
  const v = new Validateur(req.body);
  const texte = v.texte("texte", { min: 2, max: 1000, long: true });
  if (v.aDesErreurs()) return v.repondre(res);
  const c = await Candidature.findById(req.params.id);
  if (!c) throw erreurHttp(404, "Candidature introuvable.");
  c.commentairesInternes.push({ auteur: req.user._id, texte });
  await c.save();
  res.status(201).json({ message: "Commentaire ajouté." });
});

// Changer le statut : examen, entretien, complément, acceptation, refus
router.put("/candidatures/:id/statut", recruteur, async (req, res) => {
  const c = await Candidature.findById(req.params.id).populate("departementSouhaite");
  if (!c) throw erreurHttp(404, "Candidature introuvable.");
  if (STATUTS_FINAUX.includes(c.statut)) throw erreurHttp(400, "Cette candidature est déjà clôturée.");

  const v = new Validateur(req.body);
  const statut = v.choix("statut", ["en_examen", "entretien_prevu", "complement_demande", "acceptee", "refusee"]);
  const message = v.texte("message", { obligatoire: statut === "complement_demande", max: 1000, long: true });
  let entretien = null;
  if (statut === "entretien_prevu") {
    const date = v.date("dateEntretien");
    if (date && date < new Date()) v.erreur("dateEntretien", "L'entretien doit être dans le futur.");
    entretien = { date, lieu: v.texte("lieuEntretien", { min: 2, max: 150 }) };
  }
  if (v.aDesErreurs()) return v.repondre(res);

  let lienActivation = null;

  if (statut === "acceptee") {
    // Parcours B, étape 6 : on crée un compte INVITÉ + son affectation
    const mandat = await mandatEnCours();
    if (!mandat) throw erreurHttp(400, "Créez d'abord un mandat en cours (Paramètres → Mandats).");
    if (await User.exists({ email: c.email })) throw erreurHttp(400, "Un compte existe déjà avec cette adresse e-mail.");
    const posteMembre = await Poste.findOne({ departement: c.departementSouhaite._id, niveau: "membre", actif: true });
    if (!posteMembre) throw erreurHttp(400, "Ce département n'a pas de poste « membre » actif. Créez-le dans Organisation → Postes.");

    const user = await User.create({
      prenom: c.prenom,
      nom: c.nom,
      email: c.email,
      telephone: c.telephone,
      cycle: c.cycle,
      anneeEtude: c.anneeEtude,
      specialite: c.specialite,
      etablissement: c.etablissement,
      faculte: c.faculte || c.faculteAutre,
      statut: "invite",
      dateAdhesion: new Date(),
      jeton: jetonAleatoire(),
      jetonType: "activation",
      jetonExpire: new Date(Date.now() + 7 * 24 * 3600000),
    });
    await Affectation.create({
      user: user._id,
      poste: posteMembre._id,
      departement: c.departementSouhaite._id,
      mandat: mandat._id,
      estPrincipale: true,
      creePar: req.user._id,
    });
    c.compteCree = user._id;
    lienActivation = `${FRONTEND_URL}/activation/${user.jeton}`;
  }

  const avant = c.statut;
  c.statut = statut;
  if (message || statut !== "entretien_prevu") c.messageAuCandidat = message;
  if (entretien) c.entretien = entretien;
  if (["acceptee", "refusee"].includes(statut)) c.decisionPar = req.user._id;
  c.historique.push({ statut, par: req.user._id, note: message });
  await c.save();

  await journaliser(req, "candidature.statut", "Candidature", c._id, `${c.prenom} ${c.nom} : ${avant} → ${statut}`);
  res.json({
    message: statut === "acceptee" ? "Candidature acceptée. Un compte invité a été créé : envoyez le lien d'activation au nouveau membre." : "Statut mis à jour.",
    lienActivation,
  });
});

module.exports = router;
