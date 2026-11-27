// =============================================================
// routes/tableau.js : tableau de bord ADAPTÉ AU RÔLE (§7.2).
// Préfixe : /api/tableau
// Les chiffres sont toujours calculés à partir des vraies données.
// Filtres : ?departement=ID&du=AAAA-MM-JJ&au=AAAA-MM-JJ
// =============================================================
const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const Tache = require("../models/Tache");
const Evenement = require("../models/Evenement");
const Annonce = require("../models/Annonce");
const Candidature = require("../models/Candidature");
const Affectation = require("../models/Affectation");
const Departement = require("../models/Departement");
const { exigerConnexion } = require("../middleware/auth");
const { estIdValide, erreurHttp } = require("../utils/validation");
const { mandatEnCours } = require("../utils/outils");

const router = express.Router();
router.use(exigerConnexion);

const OUVERTES = ["a_faire", "en_cours", "a_valider", "bloquee"];

router.get("/", async (req, res) => {
  const maintenant = new Date();
  const d = req.droits;

  // ----- Ce que TOUT membre voit : ses tâches, ses événements, les annonces -----
  const mesTaches = await Tache.find({ responsable: req.user._id, statut: { $in: OUVERTES } }, "titre statut priorite echeance departement")
    .populate("departement", "nom")
    .sort({ echeance: 1 })
    .limit(8);
  const mesEvenements = await Evenement.find(
    { dateFin: { $gte: maintenant }, statut: "planifie", "inscriptions.user": req.user._id },
    "titre dateDebut lieu inscriptions"
  ).sort({ dateDebut: 1 });
  const prochainsEvenements = mesEvenements
    .map((e) => {
      const i = e.inscriptions.find((x) => String(x.user) === String(req.user._id));
      return { _id: e._id, titre: e.titre, dateDebut: e.dateDebut, lieu: e.lieu, statut: i ? i.statut : null };
    })
    .filter((e) => e.statut && e.statut !== "annulee")
    .slice(0, 5);
  const mesDeps = d.membreDe.map((id) => new mongoose.Types.ObjectId(id));
  const annonces = await Annonce.find(
    { statut: "publiee", $or: [{ audience: { $in: ["public", "membres"] } }, { audience: "departement", departement: { $in: mesDeps } }] },
    "titre importante publieeLe"
  )
    .sort({ importante: -1, publieeLe: -1 })
    .limit(4);

  const resultat = {
    personnel: {
      tachesOuvertes: mesTaches.length,
      tachesEnRetard: mesTaches.filter((t) => t.echeance < maintenant).length,
      mesTaches,
      prochainsEvenements,
      annonces,
    },
    pilotage: null,
  };

  // ----- Pilotage : vue globale, ou limitée aux départements gérés -----
  const depsPilotes = d.vueGlobale ? null : [...new Set([...d.gere, ...d.assiste])];
  if (d.vueGlobale || depsPilotes.length > 0) {
    let deps = depsPilotes; // null = tous
    if (req.query.departement && estIdValide(req.query.departement)) {
      if (deps !== null && !deps.includes(req.query.departement)) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
      deps = [req.query.departement];
    }
    const depsObj = deps ? deps.map((x) => new mongoose.Types.ObjectId(x)) : null;

    // Période (facultative) appliquée aux tâches et événements
    const periode = {};
    if (req.query.du && !isNaN(new Date(req.query.du))) periode.$gte = new Date(req.query.du);
    if (req.query.au && !isNaN(new Date(req.query.au))) periode.$lte = new Date(req.query.au + "T23:59:59");

    const filtreTaches = depsObj ? { departement: { $in: depsObj } } : {};
    if (Object.keys(periode).length) filtreTaches.echeance = periode;
    const filtreEvts = depsObj ? { departementsOrganisateurs: { $in: depsObj } } : {};
    if (Object.keys(periode).length) filtreEvts.dateDebut = periode;

    const mandat = await mandatEnCours();
    const filtreAff = { statut: "active", ...(mandat ? { mandat: mandat._id } : {}), ...(depsObj ? { departement: { $in: depsObj } } : {}) };
    const idsMembres = await Affectation.distinct("user", filtreAff);

    const [membresActifs, tachesParStatut, enRetard, evtsAVenir, candidaturesATraiter] = await Promise.all([
      User.countDocuments({ _id: { $in: idsMembres }, statut: "actif" }),
      Tache.aggregate([{ $match: filtreTaches }, { $group: { _id: "$statut", total: { $sum: 1 } } }]),
      Tache.countDocuments({ ...filtreTaches, statut: { $in: OUVERTES }, echeance: { ...(filtreTaches.echeance || {}), $lt: maintenant } }),
      Evenement.countDocuments({ ...filtreEvts, statut: "planifie", dateDebut: { ...(filtreEvts.dateDebut || {}), $gte: maintenant } }),
      d.recruter ? Candidature.countDocuments({ statut: { $in: ["soumise", "en_examen", "complement_demande", "entretien_prevu"] } }) : Promise.resolve(null),
    ]);

    // Membres par département
    const departements = await Departement.find({ statut: "actif", ...(deps ? { _id: { $in: deps } } : {}) }, "nom").sort({ ordre: 1, nom: 1 });
    const parDepartement = [];
    for (const dep of departements) {
      const ids = await Affectation.distinct("user", { ...filtreAff, departement: dep._id });
      const taches = await Tache.countDocuments({ departement: dep._id, statut: { $in: OUVERTES } });
      parDepartement.push({ _id: dep._id, nom: dep.nom, membres: ids.length, tachesOuvertes: taches });
    }

    // Tâches en retard (liste prioritaire)
    const retards = await Tache.find(
      { ...filtreTaches, statut: { $in: OUVERTES }, echeance: { ...(filtreTaches.echeance || {}), $lt: maintenant } },
      "titre echeance responsable departement priorite"
    )
      .populate("responsable", "prenom nom")
      .populate("departement", "nom")
      .sort({ echeance: 1 })
      .limit(8);

    const evenementsAVenir = await Evenement.find(
      { ...filtreEvts, statut: "planifie", dateDebut: { $gte: maintenant } },
      "titre dateDebut capacite inscriptions"
    )
      .sort({ dateDebut: 1 })
      .limit(5);

    resultat.pilotage = {
      perimetre: d.vueGlobale && !req.query.departement ? "club" : "departements",
      departementsDisponibles: d.vueGlobale
        ? await Departement.find({ statut: "actif" }, "nom").sort({ ordre: 1, nom: 1 })
        : await Departement.find({ _id: { $in: depsPilotes } }, "nom"),
      membresActifs,
      tachesParStatut: Object.fromEntries(tachesParStatut.map((t) => [t._id, t.total])),
      tachesEnRetard: enRetard,
      evenementsAVenir: evtsAVenir,
      candidaturesATraiter: candidaturesATraiter,
      parDepartement,
      retards,
      remplissage: evenementsAVenir.map((e) => ({
        _id: e._id,
        titre: e.titre,
        dateDebut: e.dateDebut,
        confirmees: e.inscriptions.filter((i) => i.statut === "confirmee").length,
        attente: e.inscriptions.filter((i) => i.statut === "attente").length,
        capacite: e.capacite,
      })),
    };
  }

  res.json(resultat);
});

module.exports = router;
