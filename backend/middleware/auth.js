// =============================================================
// middleware/auth.js : vérifier QUI envoie la requête.
//
// La session est un jeton JWT rangé dans un cookie « HttpOnly »
// (le JavaScript de la page ne peut pas le lire → protection XSS),
// « SameSite=Strict » (protection CSRF) et « Secure » en production (§11).
// La session expire après DUREE_SESSION_MINUTES sans activité :
// à chaque requête, on renouvelle le cookie.
// =============================================================
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { calculerDroits } = require("../utils/permissions");
const { JWT_SECRET, DUREE_SESSION_MINUTES, PRODUCTION } = require("../config");

const NOM_COOKIE = "session_club";

function poserCookieSession(res, user) {
  const jeton = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: DUREE_SESSION_MINUTES * 60 });
  res.cookie(NOM_COOKIE, jeton, {
    httpOnly: true,
    sameSite: "strict",
    secure: PRODUCTION,
    maxAge: DUREE_SESSION_MINUTES * 60 * 1000,
  });
}

function effacerCookieSession(res) {
  res.clearCookie(NOM_COOKIE, { httpOnly: true, sameSite: "strict", secure: PRODUCTION });
}

// Lit la session si elle existe (sans obliger à être connecté)
async function lireSession(req, res, next) {
  const jeton = req.cookies && req.cookies[NOM_COOKIE];
  if (!jeton) return next();
  try {
    const contenu = jwt.verify(jeton, JWT_SECRET);
    const user = await User.findById(contenu.id);
    if (user && user.statut === "actif") {
      req.user = user;
      req.droits = await calculerDroits(user);
      poserCookieSession(res, user); // on prolonge la session (expiration après inactivité)
    } else {
      effacerCookieSession(res);
    }
  } catch {
    effacerCookieSession(res);
  }
  next();
}

// Oblige à être connecté avec un compte actif
function exigerConnexion(req, res, next) {
  if (!req.user) return res.status(401).json({ message: "Votre session a expiré. Reconnectez-vous." });
  next();
}

// Oblige à avoir un droit précis : exigerDroit("administrer")
function exigerDroit(nomDroit) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: "Votre session a expiré. Reconnectez-vous." });
    if (!req.droits[nomDroit]) {
      return res.status(403).json({ message: "Vous n'avez pas l'autorisation d'effectuer cette action." });
    }
    next();
  };
}

module.exports = { lireSession, exigerConnexion, exigerDroit, poserCookieSession, effacerCookieSession };
