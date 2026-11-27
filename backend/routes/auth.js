// =============================================================
// routes/auth.js : connexion, déconnexion, activation du compte,
// mot de passe oublié et « mon profil ». Préfixe : /api/auth
// =============================================================
const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Affectation = require("../models/Affectation");
const { Validateur } = require("../utils/validation");
const { CYCLES, ANNEES_ETUDE } = require("../utils/listes");
const { exigerConnexion, poserCookieSession, effacerCookieSession } = require("../middleware/auth");
const { calculerDroits, droitsPourLeClient } = require("../utils/permissions");
const { journaliser } = require("../utils/journal");
const { jetonAleatoire } = require("../utils/outils");
const { TENTATIVES_MAX, BLOCAGE_MINUTES, FRONTEND_URL, PRODUCTION } = require("../config");

const router = express.Router();

// ---------- Limitation des tentatives de connexion (T-17) ----------
// clé = e-mail ; on garde le nombre d'échecs et la fin du blocage
const echecs = new Map();

function estBloque(email) {
  const e = echecs.get(email);
  return e && e.bloqueJusqua && e.bloqueJusqua > Date.now();
}
function enregistrerEchec(email) {
  const e = echecs.get(email) || { nombre: 0, bloqueJusqua: null };
  e.nombre += 1;
  if (e.nombre >= TENTATIVES_MAX) {
    e.bloqueJusqua = Date.now() + BLOCAGE_MINUTES * 60000;
    e.nombre = 0;
  }
  echecs.set(email, e);
  return Boolean(e.bloqueJusqua && e.bloqueJusqua > Date.now());
}

// Informations envoyées au frontend sur l'utilisateur connecté
async function profilComplet(user, droits) {
  const affectations = await Affectation.find({ user: user._id, statut: "active" })
    .populate("poste", "titre niveau cle")
    .populate("departement", "nom");
  return { user, droits: droitsPourLeClient(droits), affectations };
}

// ---------- POST /api/auth/connexion ----------
router.post("/connexion", async (req, res) => {
  const email = String((req.body && req.body.email) || "").trim().toLowerCase();
  const motDePasse = String((req.body && req.body.motDePasse) || "");

  if (!email || !motDePasse) {
    return res.status(400).json({ message: "Saisissez votre e-mail et votre mot de passe." });
  }
  if (estBloque(email)) {
    return res.status(429).json({
      message: `Trop de tentatives. Réessayez dans ${BLOCAGE_MINUTES} minutes.`,
    });
  }

  const user = await User.findOne({ email });
  const motDePasseOk = user && user.motDePasse && (await bcrypt.compare(motDePasse, user.motDePasse));

  if (!motDePasseOk) {
    const vientDetreBloque = enregistrerEchec(email);
    await journaliser(req, vientDetreBloque ? "connexion.blocage" : "connexion.echec", "User", user ? user._id : "", "", email);
    // Même message que l'e-mail existe ou non (on ne révèle pas quels comptes existent)
    return res.status(401).json({ message: "E-mail ou mot de passe incorrect." });
  }

  if (user.statut === "invite") {
    return res.status(403).json({ message: "Activez d'abord votre compte avec le lien d'invitation reçu." });
  }
  if (user.statut !== "actif") {
    return res.status(403).json({ message: "Ce compte est désactivé. Contactez le bureau du club." });
  }

  echecs.delete(email);
  user.derniereConnexion = new Date();
  await user.save();
  req.user = user;
  await journaliser(req, "connexion.reussie", "User", user._id);
  poserCookieSession(res, user);

  res.json(await profilComplet(user, await calculerDroits(user)));
});

// ---------- POST /api/auth/deconnexion ----------
router.post("/deconnexion", (req, res) => {
  effacerCookieSession(res);
  res.json({ message: "Vous êtes déconnecté(e)." });
});

// ---------- GET /api/auth/moi ----------
router.get("/moi", async (req, res) => {
  if (!req.user) return res.json({ user: null });
  res.json(await profilComplet(req.user, req.droits));
});

// ---------- PUT /api/auth/moi : modifier mon profil ----------
router.put("/moi", exigerConnexion, async (req, res) => {
  const v = new Validateur(req.body);
  const prenom = v.nom("prenom", 50);
  const nom = v.nom("nom", 60);
  const telephone = v.telephone("telephone");
  const cycle = v.choix("cycle", CYCLES, { obligatoire: false });
  const anneeEtude = v.choix("anneeEtude", ANNEES_ETUDE, { obligatoire: false });
  const specialite = v.texte("specialite", { obligatoire: false, max: 80 });
  if (v.aDesErreurs()) return v.repondre(res);

  Object.assign(req.user, {
    prenom,
    nom,
    telephone,
    cycle: cycle || "",
    anneeEtude: anneeEtude ? Number(anneeEtude) : null,
    specialite,
  });
  await req.user.save();
  res.json(await profilComplet(req.user, req.droits));
});

// ---------- PUT /api/auth/moi/preferences : notifications ----------
router.put("/moi/preferences", exigerConnexion, async (req, res) => {
  const v = new Validateur(req.body);
  req.user.preferences = { annonce: v.booleen("annonce"), evenement: v.booleen("evenement") };
  await req.user.save();
  res.json({ message: "Préférences enregistrées.", preferences: req.user.preferences });
});

// ---------- PUT /api/auth/moi/mot-de-passe ----------
router.put("/moi/mot-de-passe", exigerConnexion, async (req, res) => {
  const v = new Validateur(req.body);
  const nouveau = v.motDePasse("nouveau");
  if (!(await bcrypt.compare(String(req.body.actuel || ""), req.user.motDePasse))) {
    v.erreur("actuel", "Mot de passe actuel incorrect.");
  }
  if (v.aDesErreurs()) return v.repondre(res);
  req.user.motDePasse = await bcrypt.hash(nouveau, 12);
  await req.user.save();
  await journaliser(req, "compte.mot_de_passe", "User", req.user._id, "Changement de mot de passe");
  res.json({ message: "Mot de passe modifié." });
});

// ---------- GET /api/auth/jeton/:jeton : le lien est-il valable ? ----------
router.get("/jeton/:jeton", async (req, res) => {
  const user = await User.findOne({ jeton: String(req.params.jeton), jetonExpire: { $gt: new Date() } });
  if (!user) return res.status(404).json({ message: "Ce lien est invalide ou a expiré. Demandez un nouveau lien au bureau." });
  res.json({ prenom: user.prenom, email: user.email, type: user.jetonType });
});

// ---------- POST /api/auth/activer : choisir son mot de passe ----------
// Sert pour l'activation d'un compte invité ET la réinitialisation.
// Ouvrir le lien reçu prouve que la personne possède l'adresse e-mail (RG-02).
router.post("/activer", async (req, res) => {
  const v = new Validateur(req.body);
  const motDePasse = v.motDePasse("motDePasse");
  if (req.body.confirmation !== req.body.motDePasse) v.erreur("confirmation", "Les deux mots de passe ne sont pas identiques.");
  if (v.aDesErreurs()) return v.repondre(res);

  const user = await User.findOne({ jeton: String(req.body.jeton || ""), jetonExpire: { $gt: new Date() } });
  if (!user) return res.status(400).json({ message: "Ce lien est invalide ou a expiré." });
  if (user.statut === "suspendu" || user.statut === "archive") {
    return res.status(403).json({ message: "Ce compte est désactivé. Contactez le bureau du club." });
  }

  const etaitInvite = user.statut === "invite";
  user.motDePasse = await bcrypt.hash(motDePasse, 12);
  user.statut = "actif";
  user.emailVerifieLe = user.emailVerifieLe || new Date();
  user.jeton = null;
  user.jetonType = null;
  user.jetonExpire = null;
  await user.save();

  req.user = user;
  await journaliser(req, etaitInvite ? "compte.activation" : "compte.reinitialisation", "User", user._id);
  res.json({ message: etaitInvite ? "Compte activé ! Vous pouvez vous connecter." : "Mot de passe modifié. Vous pouvez vous connecter." });
});

// ---------- POST /api/auth/mot-de-passe-oublie ----------
// Réponse toujours identique (on ne révèle pas si l'e-mail existe).
// Sans service d'e-mail configuré, le lien est affiché dans le terminal
// du serveur (mode développement) — voir README.
router.post("/mot-de-passe-oublie", async (req, res) => {
  const email = String((req.body && req.body.email) || "").trim().toLowerCase();
  const user = await User.findOne({ email, statut: "actif" });
  if (user) {
    user.jeton = jetonAleatoire();
    user.jetonType = "reinitialisation";
    user.jetonExpire = new Date(Date.now() + 60 * 60000); // valable 1 heure
    await user.save();
    await journaliser(req, "compte.demande_reinitialisation", "User", user._id, "", email);
    if (!PRODUCTION) {
      console.log(`[E-MAIL SIMULÉ] Réinitialisation pour ${email} : ${FRONTEND_URL}/activation/${user.jeton}`);
    }
  }
  res.json({ message: "Si un compte existe avec cette adresse, un lien de réinitialisation a été envoyé." });
});

module.exports = router;
