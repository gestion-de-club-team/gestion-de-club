// =============================================================
// routes/membres.js : liste, fiche, statut, invitations (§7.3).
// Préfixe : /api/membres
//   - vue globale (bureau, admin) : tous les membres
//   - responsable / assistant : les membres de SES départements
//   - simple membre : pas d'accès (il voit l'organigramme)
// =============================================================
const express = require("express");
const User = require("../models/User");
const Affectation = require("../models/Affectation");
const Poste = require("../models/Poste");
const Tache = require("../models/Tache");
const { Validateur, erreurHttp, estIdValide } = require("../utils/validation");
const { exigerConnexion, exigerDroit } = require("../middleware/auth");
const { journaliser } = require("../utils/journal");
const { notifier } = require("../utils/notifier");
const { mandatEnCours, jetonAleatoire, echapperRegex } = require("../utils/outils");
const { FRONTEND_URL } = require("../config");

const router = express.Router();
router.use(exigerConnexion);

// Les départements que l'utilisateur peut consulter (null = tous)
function perimetre(droits) {
  if (droits.vueGlobale) return null;
  return [...new Set([...droits.gere, ...droits.assiste])];
}

function verifierAcces(req) {
  const p = perimetre(req.droits);
  if (p !== null && p.length === 0) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  return p;
}

// ---------- GET /api/membres?q=&departement=&poste=&statut=&annee=&page= ----------
router.get("/", async (req, res) => {
  const deps = verifierAcces(req);
  const mandat = await mandatEnCours();
  const filtre = {};

  // Filtres par département / poste : on passe par les affectations
  let idsAutorises = null;
  if (deps !== null || req.query.departement || req.query.poste) {
    const filtreAff = { statut: "active" };
    if (mandat) filtreAff.mandat = mandat._id;
    if (deps !== null) filtreAff.departement = { $in: deps };
    if (req.query.departement && estIdValide(req.query.departement)) {
      if (deps !== null && !deps.includes(req.query.departement)) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
      filtreAff.departement = req.query.departement;
    }
    if (req.query.poste && estIdValide(req.query.poste)) filtreAff.poste = req.query.poste;
    idsAutorises = await Affectation.distinct("user", filtreAff);
    filtre._id = { $in: idsAutorises };
  }

  if (req.query.statut && ["invite", "actif", "suspendu", "archive"].includes(req.query.statut)) {
    filtre.statut = req.query.statut;
  } else {
    filtre.statut = { $ne: "archive" }; // les archivés seulement sur demande
  }
  if (req.query.annee && /^\d{4}$/.test(req.query.annee)) {
    const a = Number(req.query.annee);
    filtre.dateAdhesion = { $gte: new Date(a, 0, 1), $lt: new Date(a + 1, 0, 1) };
  }
  if (req.query.q) {
    const r = new RegExp(echapperRegex(String(req.query.q).slice(0, 60)), "i");
    filtre.$or = [{ prenom: r }, { nom: r }, { email: r }];
  }

  // Pagination (§12) : 20 par page
  const parPage = 20;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const [total, users] = await Promise.all([
    User.countDocuments(filtre),
    User.find(filtre).sort({ nom: 1, prenom: 1 }).skip((page - 1) * parPage).limit(parPage),
  ]);

  // On ajoute les fonctions actuelles de chaque membre
  const affectations = await Affectation.find({ user: { $in: users.map((u) => u._id) }, statut: "active" })
    .populate("poste", "titre niveau")
    .populate("departement", "nom");
  const membres = users.map((u) => ({
    ...u.toJSON(),
    fonctions: affectations
      .filter((a) => String(a.user) === String(u._id) && a.poste)
      .map((a) => ({ poste: a.poste.titre, departement: a.departement ? a.departement.nom : "Bureau", estPrincipale: a.estPrincipale })),
  }));
  res.json({ membres, total, page, pages: Math.max(1, Math.ceil(total / parPage)) });
});

// ---------- GET /api/membres/:id : fiche membre (§13) ----------
router.get("/:id", async (req, res) => {
  const deps = verifierAcces(req);
  const user = await User.findById(req.params.id).populate("etablissement", "nom");
  if (!user) throw erreurHttp(404, "Membre introuvable.");

  const affectations = await Affectation.find({ user: user._id })
    .populate("poste", "titre niveau")
    .populate("departement", "nom")
    .populate("mandat", "libelle")
    .sort({ statut: 1, dateDebut: -1 });

  // Un responsable ne voit que les membres de ses départements (T-10)
  if (deps !== null) {
    const ok = affectations.some((a) => a.statut === "active" && a.departement && deps.includes(String(a.departement._id)));
    if (!ok) throw erreurHttp(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
  }
  const taches = await Tache.aggregate([{ $match: { responsable: user._id } }, { $group: { _id: "$statut", total: { $sum: 1 } } }]);
  res.json({ membre: user, affectations, taches, peutAdministrer: req.droits.administrer });
});

// ---------- POST /api/membres : inviter un membre (admin) ----------
router.post("/", exigerDroit("administrer"), async (req, res) => {
  const v = new Validateur(req.body);
  const prenom = v.nom("prenom", 50);
  const nom = v.nom("nom", 60);
  const email = v.email("email");
  const posteId = v.texte("poste");
  if (email && (await User.exists({ email }))) v.erreur("email", "Un compte existe déjà avec cette adresse e-mail.");
  const poste = estIdValide(posteId) ? await Poste.findById(posteId) : null;
  if (!poste) v.erreur("poste", "Sélectionnez une valeur proposée dans la liste.");
  const mandat = await mandatEnCours();
  if (!mandat) throw erreurHttp(400, "Créez d'abord un mandat en cours (Paramètres → Mandats).");
  if (v.aDesErreurs()) return v.repondre(res);

  const user = await User.create({
    prenom,
    nom,
    email,
    statut: "invite",
    dateAdhesion: new Date(),
    jeton: jetonAleatoire(),
    jetonType: "activation",
    jetonExpire: new Date(Date.now() + 7 * 24 * 3600000), // 7 jours
  });
  await Affectation.create({
    user: user._id,
    poste: poste._id,
    departement: poste.departement,
    mandat: mandat._id,
    estPrincipale: true,
    creePar: req.user._id,
  });
  await journaliser(req, "membre.invitation", "User", user._id, `${prenom} ${nom} (${poste.titre})`);
  res.status(201).json({
    membre: user,
    lienActivation: `${FRONTEND_URL}/activation/${user.jeton}`,
    message: "Invitation créée. Envoyez ce lien au membre : il est valable 7 jours.",
  });
});

// ---------- PUT /api/membres/:id/statut : activer, suspendre, archiver (T-11) ----------
router.put("/:id/statut", exigerDroit("administrer"), async (req, res) => {
  const v = new Validateur(req.body);
  const statut = v.choix("statut", ["actif", "suspendu", "archive"]);
  if (v.aDesErreurs()) return v.repondre(res);
  const user = await User.findById(req.params.id);
  if (!user) throw erreurHttp(404, "Membre introuvable.");
  if (String(user._id) === String(req.user._id)) throw erreurHttp(400, "Vous ne pouvez pas changer le statut de votre propre compte.");
  if (statut === "actif" && !user.motDePasse) throw erreurHttp(400, "Ce membre n'a pas encore activé son compte : renvoyez-lui une invitation.");

  const avant = user.statut;
  user.statut = statut;
  await user.save();

  // Révocation immédiate (§5.2) : un membre archivé perd ses fonctions actives
  if (statut === "archive") {
    await Affectation.updateMany({ user: user._id, statut: "active" }, { statut: "archivee", dateFin: new Date(), estPrincipale: false });
  }
  await journaliser(req, "membre.statut", "User", user._id, `${user.prenom} ${user.nom} : ${avant} → ${statut}`);
  res.json({ membre: user, message: "Statut modifié. L'historique est conservé." });
});

// ---------- PUT /api/membres/:id/role : admin / membre ----------
router.put("/:id/role", exigerDroit("administrer"), async (req, res) => {
  const v = new Validateur(req.body);
  const role = v.choix("role", ["membre", "admin"]);
  if (v.aDesErreurs()) return v.repondre(res);
  const user = await User.findById(req.params.id);
  if (!user) throw erreurHttp(404, "Membre introuvable.");
  if (String(user._id) === String(req.user._id) && role !== "admin") {
    throw erreurHttp(400, "Vous ne pouvez pas retirer votre propre rôle administrateur.");
  }
  const avant = user.role;
  user.role = role;
  await user.save();
  await journaliser(req, "membre.role", "User", user._id, `${user.prenom} ${user.nom} : ${avant} → ${role}`);
  await notifier([user._id], "compte", "Vos droits d'accès ont été modifiés.", "/app/profil");
  res.json({ membre: user });
});

// ---------- POST /api/membres/:id/lien : nouveau lien d'activation / réinitialisation ----------
router.post("/:id/lien", exigerDroit("administrer"), async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw erreurHttp(404, "Membre introuvable.");
  if (user.statut === "suspendu" || user.statut === "archive") throw erreurHttp(400, "Réactivez d'abord ce compte.");
  user.jeton = jetonAleatoire();
  user.jetonType = user.statut === "invite" ? "activation" : "reinitialisation";
  user.jetonExpire = new Date(Date.now() + (user.statut === "invite" ? 7 * 24 : 24) * 3600000);
  await user.save();
  await journaliser(req, "membre.lien", "User", user._id, user.jetonType);
  res.json({
    lien: `${FRONTEND_URL}/activation/${user.jeton}`,
    message: user.statut === "invite" ? "Lien d'activation valable 7 jours." : "Lien de réinitialisation valable 24 heures.",
  });
});

module.exports = router;
