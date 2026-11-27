// =============================================================
// routes/evenements.js : événements (§7.8, Parcours D). Préfixe : /api/evenements
//   - visiteur : événements publics
//   - membre : tous les événements, inscription, liste d'attente
//   - organisateurs : création, modification, présences, bilan
// =============================================================
const express = require("express");
const Evenement = require("../models/Evenement");
const Departement = require("../models/Departement");
const User = require("../models/User");
const { Validateur, erreurHttp, estIdValide } = require("../utils/validation");
const { exigerConnexion, exigerDroit } = require("../middleware/auth");
const { notifier } = require("../utils/notifier");
const { journaliser } = require("../utils/journal");

const router = express.Router();

// Peut-il organiser CET événement ?
function peutOrganiser(req, ev) {
  if (!req.user) return false;
  if (req.droits.gestionTransversale) return true;
  if (ev.coordinateur && String(ev.coordinateur._id || ev.coordinateur) === String(req.user._id)) return true;
  return ev.departementsOrganisateurs.some((d) => req.droits.gere.includes(String(d._id || d)));
}

// Résumé d'un événement (sans la liste nominative des inscrits)
function resume(ev, user) {
  const confirmees = ev.inscriptions.filter((i) => i.statut === "confirmee").length;
  const attente = ev.inscriptions.filter((i) => i.statut === "attente").length;
  const moi = user ? ev.inscriptions.find((i) => String(i.user._id || i.user) === String(user._id) && i.statut !== "annulee") : null;
  const o = ev.toObject();
  delete o.inscriptions;
  return { ...o, confirmees, attente, placesRestantes: Math.max(0, ev.capacite - confirmees), monInscription: moi ? moi.statut : null };
}

// ---------- GET /api/evenements/publics ----------
router.get("/publics", async (req, res) => {
  const evenements = await Evenement.find({ visibilite: "public" })
    .populate("departementsOrganisateurs", "nom")
    .sort({ dateDebut: 1 });
  res.json(evenements.map((e) => resume(e, req.user)));
});

// ---------- GET /api/evenements (membres) ----------
router.get("/", exigerConnexion, async (req, res) => {
  const filtre = {};
  if (req.query.periode === "a_venir") filtre.dateFin = { $gte: new Date() };
  if (req.query.periode === "passes") filtre.dateFin = { $lt: new Date() };
  if (req.query.departement && estIdValide(req.query.departement)) filtre.departementsOrganisateurs = req.query.departement;
  const evenements = await Evenement.find(filtre).populate("departementsOrganisateurs", "nom").sort({ dateDebut: 1 });
  res.json(evenements.map((e) => ({ ...resume(e, req.user), peutOrganiser: peutOrganiser(req, e) })));
});

// ---------- GET /api/evenements/:id : détail (§13) ----------
router.get("/:id", async (req, res) => {
  const ev = await Evenement.findById(req.params.id)
    .populate("departementsOrganisateurs", "nom")
    .populate("coordinateur", "prenom nom")
    .populate("inscriptions.user", "prenom nom email");
  if (!ev || (ev.visibilite === "membres" && !req.user)) throw erreurHttp(404, "Événement introuvable.");

  const organisateur = peutOrganiser(req, ev);
  const detail = { ...resume(ev, req.user), peutOrganiser: organisateur };
  // La liste nominative n'est visible que par les organisateurs
  if (organisateur) {
    detail.inscriptions = ev.inscriptions
      .filter((i) => i.user && i.statut !== "annulee")
      .map((i) => ({ _id: i._id, user: i.user, statut: i.statut, presence: i.presence, date: i.date }));
  }
  res.json(detail);
});

// ---------- Validation création / modification ----------
async function validerEvenement(req, body, existant) {
  const v = new Validateur(body);
  const d = {
    titre: v.texte("titre", { min: 3, max: 120 }),
    description: v.texte("description", { obligatoire: false, max: 3000, long: true }),
    type: v.choix("type", Evenement.TYPES),
    lieu: v.texte("lieu", { min: 2, max: 150 }),
    dateDebut: v.date("dateDebut"),
    dateFin: v.date("dateFin"),
    dateLimiteInscription: v.date("dateLimiteInscription", { obligatoire: false }),
    capacite: v.entier("capacite", { min: 1, max: 10000 }),
    listeAttenteActive: v.booleen("listeAttenteActive"),
    visibilite: v.choix("visibilite", ["public", "membres"]),
  };
  v.ordreDates("dateDebut", d.dateDebut, "dateFin", d.dateFin, "La fin doit être après le début.");
  if (d.dateLimiteInscription && d.dateDebut && d.dateLimiteInscription > d.dateDebut) {
    v.erreur("dateLimiteInscription", "La date limite d'inscription doit être avant le début de l'événement.");
  }
  if (!existant && d.dateDebut && d.dateDebut < new Date()) v.erreur("dateDebut", "La date ne peut pas être dans le passé.");
  if (existant && d.capacite) {
    const confirmees = existant.inscriptions.filter((i) => i.statut === "confirmee").length;
    if (d.capacite < confirmees) v.erreur("capacite", `Il y a déjà ${confirmees} inscrits confirmés : la capacité ne peut pas être plus petite.`);
  }

  // Départements organisateurs (au moins un)
  const ids = (Array.isArray(body.departementsOrganisateurs) ? body.departementsOrganisateurs : []).filter(estIdValide);
  const deps = await Departement.find({ _id: { $in: ids }, statut: "actif" }, "_id");
  if (deps.length === 0 || deps.length !== ids.length) v.erreur("departementsOrganisateurs", "Choisissez au moins un département organisateur.");
  d.departementsOrganisateurs = deps.map((x) => x._id);
  if (!req.droits.gestionTransversale && !d.departementsOrganisateurs.some((x) => req.droits.gere.includes(String(x)))) {
    v.erreur("departementsOrganisateurs", "Un de vos départements doit faire partie des organisateurs.");
  }

  // Coordinateur facultatif : membre actif
  d.coordinateur = null;
  if (body.coordinateur) {
    const c = estIdValide(body.coordinateur) ? await User.findOne({ _id: body.coordinateur, statut: "actif" }) : null;
    if (!c) v.erreur("coordinateur", "Choisissez un membre actif.");
    else d.coordinateur = c._id;
  }
  return { v, d };
}

// ---------- POST /api/evenements ----------
router.post("/", exigerDroit("gererEvenements"), async (req, res) => {
  const { v, d } = await validerEvenement(req, req.body, null);
  if (v.aDesErreurs()) return v.repondre(res);
  const ev = await Evenement.create({ ...d, creePar: req.user._id });
  await journaliser(req, "evenement.creation", "Evenement", ev._id, ev.titre);
  // Annonce aux membres (respecte leurs préférences de notification)
  const membres = await User.find({ statut: "actif", _id: { $ne: req.user._id } }, "_id");
  await notifier(membres.map((m) => m._id), "evenement", "Un nouvel événement a été publié.", "/app/evenements/" + ev._id, "ev-nouveau-" + ev._id);
  res.status(201).json(ev);
});

// ---------- PUT /api/evenements/:id ----------
router.put("/:id", exigerConnexion, async (req, res) => {
  const ev = await Evenement.findById(req.params.id);
  if (!ev) throw erreurHttp(404, "Événement introuvable.");
  if (!peutOrganiser(req, ev)) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  if (ev.statut === "annule") throw erreurHttp(400, "Cet événement est annulé.");
  const { v, d } = await validerEvenement(req, req.body, ev);
  if (v.aDesErreurs()) return v.repondre(res);
  Object.assign(ev, d);
  promouvoirListeAttente(ev);
  await ev.save();
  await journaliser(req, "evenement.modification", "Evenement", ev._id, ev.titre);
  res.json(ev);
});

// ---------- PUT /api/evenements/:id/annuler ----------
router.put("/:id/annuler", exigerConnexion, async (req, res) => {
  const ev = await Evenement.findById(req.params.id);
  if (!ev) throw erreurHttp(404, "Événement introuvable.");
  if (!peutOrganiser(req, ev)) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  ev.statut = "annule";
  await ev.save();
  const inscrits = ev.inscriptions.filter((i) => i.statut !== "annulee").map((i) => i.user);
  await notifier(inscrits, "evenement", "Un événement auquel vous êtes inscrit(e) a été annulé.", "/app/evenements/" + ev._id, "ev-annule-" + ev._id);
  await journaliser(req, "evenement.annulation", "Evenement", ev._id, ev.titre);
  res.json({ message: "Événement annulé. Les inscrits ont été prévenus." });
});

// Fait passer les premiers de la liste d'attente en « confirmée » s'il y a de la place
function promouvoirListeAttente(ev) {
  const promus = [];
  let confirmees = ev.inscriptions.filter((i) => i.statut === "confirmee").length;
  for (const i of ev.inscriptions) {
    if (confirmees >= ev.capacite) break;
    if (i.statut === "attente") {
      i.statut = "confirmee";
      confirmees++;
      promus.push(i.user);
    }
  }
  return promus;
}

// ---------- POST /api/evenements/:id/inscription ----------
router.post("/:id/inscription", exigerConnexion, async (req, res) => {
  const ev = await Evenement.findById(req.params.id);
  if (!ev) throw erreurHttp(404, "Événement introuvable.");
  if (ev.statut !== "planifie") throw erreurHttp(400, "Les inscriptions sont fermées pour cet événement.");
  if (ev.dateDebut < new Date()) throw erreurHttp(400, "Cet événement a déjà commencé.");
  if (ev.dateLimiteInscription && ev.dateLimiteInscription < new Date()) throw erreurHttp(400, "La date limite d'inscription est dépassée.");

  const existante = ev.inscriptions.find((i) => String(i.user) === String(req.user._id) && i.statut !== "annulee");
  if (existante) throw erreurHttp(400, "Vous êtes déjà inscrit(e) à cet événement."); // évite les doubles clics

  const confirmees = ev.inscriptions.filter((i) => i.statut === "confirmee").length;
  let statut = "confirmee";
  if (confirmees >= ev.capacite) {
    // RG-10 / T-13 : complet → liste d'attente si elle est activée, sinon refus
    if (!ev.listeAttenteActive) throw erreurHttp(400, "Cet événement est complet.");
    statut = "attente";
  }
  // On réutilise une ancienne inscription annulée s'il y en a une
  const ancienne = ev.inscriptions.find((i) => String(i.user) === String(req.user._id));
  if (ancienne) {
    ancienne.statut = statut;
    ancienne.date = new Date();
  } else ev.inscriptions.push({ user: req.user._id, statut });
  await ev.save();
  res.json({
    message: statut === "confirmee" ? "Inscription confirmée !" : "L'événement est complet : vous êtes sur la liste d'attente.",
    statut,
  });
});

// ---------- DELETE /api/evenements/:id/inscription : se désinscrire ----------
router.delete("/:id/inscription", exigerConnexion, async (req, res) => {
  const ev = await Evenement.findById(req.params.id);
  if (!ev) throw erreurHttp(404, "Événement introuvable.");
  const insc = ev.inscriptions.find((i) => String(i.user) === String(req.user._id) && i.statut !== "annulee");
  if (!insc) throw erreurHttp(400, "Vous n'êtes pas inscrit(e) à cet événement.");
  insc.statut = "annulee";
  const promus = promouvoirListeAttente(ev);
  await ev.save();
  await notifier(promus, "evenement", "Une place s'est libérée : votre inscription est confirmée.", "/app/evenements/" + ev._id);
  res.json({ message: "Désinscription enregistrée." });
});

// ---------- PUT /api/evenements/:id/presence { inscription, presence } ----------
router.put("/:id/presence", exigerConnexion, async (req, res) => {
  const ev = await Evenement.findById(req.params.id);
  if (!ev) throw erreurHttp(404, "Événement introuvable.");
  if (!peutOrganiser(req, ev)) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  const v = new Validateur(req.body);
  const presence = v.choix("presence", ["inconnue", "present", "absent"]);
  if (v.aDesErreurs()) return v.repondre(res);
  const insc = ev.inscriptions.id(req.body.inscription);
  if (!insc || insc.statut !== "confirmee") throw erreurHttp(400, "Inscription introuvable.");
  insc.presence = presence;
  await ev.save();
  res.json({ message: "Présence enregistrée." });
});

// ---------- PUT /api/evenements/:id/bilan (après l'événement) ----------
router.put("/:id/bilan", exigerConnexion, async (req, res) => {
  const ev = await Evenement.findById(req.params.id);
  if (!ev) throw erreurHttp(404, "Événement introuvable.");
  if (!peutOrganiser(req, ev)) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  if (ev.dateDebut > new Date()) throw erreurHttp(400, "Le bilan se rédige après l'événement.");
  const v = new Validateur(req.body);
  ev.bilan = v.texte("bilan", { min: 10, max: 3000, long: true });
  if (v.aDesErreurs()) return v.repondre(res);
  if (ev.statut === "planifie" && ev.dateFin < new Date()) ev.statut = "termine";
  await ev.save();
  await journaliser(req, "evenement.bilan", "Evenement", ev._id, ev.titre);
  res.json({ message: "Bilan enregistré." });
});

module.exports = router;
