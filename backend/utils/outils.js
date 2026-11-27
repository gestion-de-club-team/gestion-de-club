// =============================================================
// utils/outils.js : petites fonctions partagées par les routes.
// =============================================================
const crypto = require("crypto");
const Mandat = require("../models/Mandat");
const Club = require("../models/Club");

// Le mandat en cours (ou null)
async function mandatEnCours() {
  return Mandat.findOne({ statut: "en_cours" });
}

// Le club (il n'y en a qu'un dans cette première version)
async function leClub() {
  return Club.findOne();
}

// Jeton aléatoire impossible à deviner (activation, suivi de candidature)
function jetonAleatoire(octets = 24) {
  return crypto.randomBytes(octets).toString("hex");
}

// Limiteur très simple en mémoire : max N essais par clé sur une période
// (protection contre les soumissions automatisées, §11)
function creerLimiteur(max, minutes) {
  const essais = new Map();
  return function depasse(cle) {
    const maintenant = Date.now();
    const e = essais.get(cle) || { nombre: 0, debut: maintenant };
    if (maintenant - e.debut > minutes * 60000) {
      e.nombre = 0;
      e.debut = maintenant;
    }
    e.nombre += 1;
    essais.set(cle, e);
    return e.nombre > max;
  };
}

// Échapper un texte pour l'utiliser dans une recherche (RegExp)
function echapperRegex(texte) {
  return String(texte).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

module.exports = { mandatEnCours, leClub, jetonAleatoire, creerLimiteur, echapperRegex };
