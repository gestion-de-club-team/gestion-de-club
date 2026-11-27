// =============================================================
// routes/taches.js : les tâches (§7.6, Parcours C). Préfixe : /api/taches
//
// Qui voit quoi ?
//   - vue globale (bureau, admin) : toutes les tâches
//   - responsable / assistant : les tâches de ses départements
//   - membre : les tâches qui lui sont attribuées
// Qui modifie quoi ?
//   - responsable / assistant (et bureau) : tout, y compris clôturer
//   - la personne chargée de la tâche : statut (sauf Terminée/Annulée),
//     checklist et commentaires
// =============================================================
const express = require("express");
const mongoose = require("mongoose");
const Tache = require("../models/Tache");
const Departement = require("../models/Departement");
const Affectation = require("../models/Affectation");
const User = require("../models/User");
const { Validateur, erreurHttp, estIdValide } = require("../utils/validation");
const { exigerConnexion } = require("../middleware/auth");
const { notifier } = require("../utils/notifier");
const { mandatEnCours } = require("../utils/outils");

const router = express.Router();
router.use(exigerConnexion);

const LIBELLES = {
  a_faire: "À faire",
  en_cours: "En cours",
  a_valider: "À valider",
  terminee: "Terminée",
  bloquee: "Bloquée",
  annulee: "Annulée",
};
const STATUTS_RESPONSABLE_TACHE = ["a_faire", "en_cours", "a_valider", "bloquee"];

function filtreVisibilite(req) {
  if (req.droits.vueGlobale) return {};
  const deps = [...req.droits.gere, ...req.droits.assiste].map((id) => new mongoose.Types.ObjectId(id));
  return { $or: [{ responsable: req.user._id }, { departement: { $in: deps } }] };
}

function peutVoir(req, t) {
  return (
    req.droits.vueGlobale ||
    String(t.responsable._id || t.responsable) === String(req.user._id) ||
    req.droits.peutAiderDepartement(t.departement._id || t.departement)
  );
}

// ---------- GET /api/taches?statut=&departement=&responsable=moi&retard=1 ----------
router.get("/", async (req, res) => {
  const filtre = { ...filtreVisibilite(req) };
  if (req.query.statut && Tache.STATUTS.includes(req.query.statut)) filtre.statut = req.query.statut;
  if (req.query.departement && estIdValide(req.query.departement)) filtre.departement = req.query.departement;
  if (req.query.responsable === "moi") filtre.responsable = req.user._id;
  else if (req.query.responsable && estIdValide(req.query.responsable)) filtre.responsable = req.query.responsable;
  if (req.query.retard === "1") {
    filtre.echeance = { $lt: new Date() };
    filtre.statut = { $nin: ["terminee", "annulee"] };
  }
  const taches = await Tache.find(filtre, "-commentaires -historique")
    .populate("departement", "nom")
    .populate("responsable", "prenom nom")
    .sort({ echeance: 1 })
    .limit(500);
  res.json(taches);
});

// ---------- GET /api/taches/:id ----------
router.get("/:id", async (req, res) => {
  const t = await Tache.findById(req.params.id)
    .populate("departement", "nom")
    .populate("responsable", "prenom nom")
    .populate("creePar", "prenom nom")
    .populate("commentaires.auteur", "prenom nom")
    .populate("historique.par", "prenom nom");
  if (!t) throw erreurHttp(404, "Tâche introuvable.");
  if (!peutVoir(req, t)) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  res.json({
    tache: t,
    peutGerer: req.droits.peutAiderDepartement(t.departement._id),
    estResponsable: String(t.responsable._id) === String(req.user._id),
  });
});

// Les personnes à qui on peut attribuer une tâche d'un département
async function membresDuDepartement(depId) {
  const mandat = await mandatEnCours();
  if (!mandat) return [];
  return (await Affectation.distinct("user", { departement: depId, mandat: mandat._id, statut: "active" })).map(String);
}

router.get("/departement/:id/membres", async (req, res) => {
  if (!estIdValide(req.params.id) || !req.droits.peutAiderDepartement(req.params.id)) {
    throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  }
  const ids = await membresDuDepartement(req.params.id);
  // Le bureau peut aussi recevoir des tâches dans n'importe quel département
  res.json(await User.find({ _id: { $in: ids }, statut: "actif" }, "prenom nom").sort({ prenom: 1 }));
});

// ---------- Validation commune création / modification ----------
async function validerTache(req, body) {
  const v = new Validateur(body);
  const d = {
    titre: v.texte("titre", { min: 3, max: 120 }),
    description: v.texte("description", { obligatoire: false, max: 3000, long: true }),
    priorite: v.choix("priorite", Tache.PRIORITES),
    dateDebut: v.date("dateDebut"),
    echeance: v.date("echeance"),
  };
  // RG-09 / T-07 : l'échéance ne peut pas être avant le début
  if (d.dateDebut && d.echeance && d.echeance < d.dateDebut) {
    v.erreur("echeance", "L'échéance ne peut pas être antérieure à la date de début.");
  }

  const depId = body.departement;
  const dep = estIdValide(depId) ? await Departement.findOne({ _id: depId, statut: "actif" }) : null;
  if (!dep) v.erreur("departement", "Sélectionnez une valeur proposée dans la liste.");
  else if (!req.droits.peutAiderDepartement(dep._id)) {
    throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  }
  d.departement = dep ? dep._id : null;

  // RG-06 : la personne chargée doit être un membre actif de ce département
  const respId = body.responsable;
  const resp = estIdValide(respId) ? await User.findOne({ _id: respId, statut: "actif" }) : null;
  if (!resp) v.erreur("responsable", "Choisissez un membre actif.");
  else if (dep && !req.droits.gestionTransversale && !(await membresDuDepartement(dep._id)).includes(String(resp._id))) {
    v.erreur("responsable", "Cette personne n'est pas membre de ce département.");
  }
  d.responsable = resp ? resp._id : null;

  const checklist = Array.isArray(body.checklist) ? body.checklist.slice(0, 30) : [];
  d.checklist = checklist
    .map((c) => ({ texte: String((c && c.texte) || "").trim().slice(0, 200), fait: Boolean(c && c.fait) }))
    .filter((c) => c.texte.length > 0);
  return { v, d };
}

// ---------- POST /api/taches ----------
router.post("/", async (req, res) => {
  const { v, d } = await validerTache(req, req.body);
  if (v.aDesErreurs()) return v.repondre(res);
  const t = await Tache.create({
    ...d,
    creePar: req.user._id,
    historique: [{ par: req.user._id, action: "Tâche créée" }],
  });
  if (String(d.responsable) !== String(req.user._id)) {
    await notifier([d.responsable], "tache", "Une nouvelle tâche vous a été attribuée.", "/app/taches/" + t._id);
  }
  res.status(201).json(t);
});

// ---------- PUT /api/taches/:id ----------
// Le client envoie « version » (le __v qu'il a lu). Si la tâche a été
// modifiée entre-temps par quelqu'un d'autre → 409 (T-14).
router.put("/:id", async (req, res) => {
  const t = await Tache.findById(req.params.id);
  if (!t) throw erreurHttp(404, "Tâche introuvable.");
  if (req.body.version === undefined || Number(req.body.version) !== t.__v) {
    return res.status(409).json({ message: "Cette tâche a été modifiée par quelqu'un d'autre pendant que vous l'éditiez. Rechargez-la avant de réessayer." });
  }

  const peutGerer = req.droits.peutAiderDepartement(t.departement);
  const estResponsable = String(t.responsable) === String(req.user._id);
  if (!peutGerer && !estResponsable) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");

  const v = new Validateur(req.body);
  const statut = v.choix("statut", Tache.STATUTS);
  if (v.aDesErreurs()) return v.repondre(res);
  const actions = [];

  if (peutGerer) {
    const { v: v2, d } = await validerTache(req, req.body);
    if (v2.aDesErreurs()) return v2.repondre(res);
    if (String(d.responsable) !== String(t.responsable)) {
      actions.push("Réattribuée");
      await notifier([d.responsable], "tache", "Une tâche vous a été attribuée.", "/app/taches/" + t._id);
    }
    if (d.echeance.getTime() !== t.echeance.getTime()) actions.push("Échéance modifiée");
    Object.assign(t, d);
  } else {
    // La personne chargée : pas de clôture, et seulement la checklist (cocher / décocher)
    if (!STATUTS_RESPONSABLE_TACHE.includes(statut)) {
      throw erreurHttp(403, "Seul un responsable peut clôturer ou annuler une tâche. Passez-la « À valider ».");
    }
    const recue = Array.isArray(req.body.checklist) ? req.body.checklist : [];
    t.checklist.forEach((c, i) => {
      if (recue[i] && typeof recue[i].fait === "boolean") c.fait = recue[i].fait;
    });
  }

  if (statut !== t.statut) {
    actions.push(`Statut : ${LIBELLES[t.statut]} → ${LIBELLES[statut]}`);
    // RG-08 : date de clôture conservée
    t.dateCloture = statut === "terminee" ? new Date() : null;
    if (statut === "a_valider" && estResponsable) {
      // On prévient le créateur pour qu'il contrôle le livrable
      await notifier([t.creePar], "tache", "Une tâche attend votre validation.", "/app/taches/" + t._id);
    }
    if (statut === "terminee" && !estResponsable) {
      await notifier([t.responsable], "tache", "Une de vos tâches a été validée.", "/app/taches/" + t._id);
    }
    t.statut = statut;
  }
  t.historique.push({ par: req.user._id, action: actions.length ? actions.join(" · ") : "Tâche modifiée" });
  await t.save(); // optimisticConcurrency : refuse si la version a changé entre-temps
  res.json({ message: "Tâche enregistrée.", version: t.__v });
});

// ---------- POST /api/taches/:id/commentaires ----------
router.post("/:id/commentaires", async (req, res) => {
  const t = await Tache.findById(req.params.id);
  if (!t) throw erreurHttp(404, "Tâche introuvable.");
  if (!peutVoir(req, t)) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  const v = new Validateur(req.body);
  const texte = v.texte("texte", { min: 1, max: 1000, long: true });
  if (v.aDesErreurs()) return v.repondre(res);
  // $push : ajoute le commentaire sans toucher au reste (pas de conflit de version)
  await Tache.updateOne({ _id: t._id }, { $push: { commentaires: { auteur: req.user._id, texte } } });
  const autre = String(t.responsable) === String(req.user._id) ? t.creePar : t.responsable;
  if (String(autre) !== String(req.user._id)) {
    await notifier([autre], "tache", "Nouveau commentaire sur une tâche.", "/app/taches/" + t._id);
  }
  res.status(201).json({ message: "Commentaire ajouté." });
});

// Les tâches ne sont pas supprimées : on les passe « Annulée » (RG-08, RG-11).
router.delete("/:id", async () => {
  throw erreurHttp(405, "Les tâches ne sont pas supprimées : passez-la au statut « Annulée ».");
});

module.exports = router;
