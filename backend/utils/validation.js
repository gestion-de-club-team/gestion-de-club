// =============================================================
// utils/validation.js : les contrôles de saisie CÔTÉ SERVEUR
// (cahier des charges §8.4 : « ne jamais faire confiance au navigateur »).
//
// Utilisation dans une route :
//   const v = new Validateur(req.body);
//   const prenom = v.texte("prenom", { min: 2, max: 50, motif: MOTIF_NOM });
//   const email  = v.email("email");
//   if (v.aDesErreurs()) return v.repondre(res);
//
// Chaque méthode renvoie la valeur NETTOYÉE (trim, minuscules...)
// et enregistre un message d'erreur précis pour le champ (§8.5).
// =============================================================

// Lettres (y compris accentuées), espaces, apostrophes et tirets
const MOTIF_NOM = /^[\p{L}][\p{L}\s'’-]*$/u;

const MESSAGES = {
  obligatoire: "Ce champ est obligatoire.",
  email: "Saisissez une adresse e-mail valide.",
  date: "Saisissez une date valide.",
  choix: "Sélectionnez une valeur proposée dans la liste.",
};

// Retire les balises HTML / scripts d'un texte long (§8.4 « Texte long »)
function nettoyerHtml(texte) {
  return String(texte)
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]*>/g, "")
    .trim();
}

class Validateur {
  constructor(donnees) {
    this.donnees = donnees || {};
    this.erreurs = {};
  }

  erreur(champ, message) {
    if (!this.erreurs[champ]) this.erreurs[champ] = message;
  }

  estVide(valeur) {
    return valeur === undefined || valeur === null || String(valeur).trim() === "";
  }

  // Texte court ou long
  texte(champ, { obligatoire = true, min = 0, max = 255, motif = null, messageMotif = null, long = false } = {}) {
    const brut = this.donnees[champ];
    if (this.estVide(brut)) {
      if (obligatoire) this.erreur(champ, MESSAGES.obligatoire);
      return "";
    }
    if (typeof brut !== "string" && typeof brut !== "number") {
      this.erreur(champ, "Valeur invalide.");
      return "";
    }
    const valeur = long ? nettoyerHtml(brut) : String(brut).trim().replace(/\s+/g, " ");
    if (valeur.length < min) this.erreur(champ, `Au moins ${min} caractères.`);
    else if (valeur.length > max) this.erreur(champ, `${max} caractères maximum.`);
    else if (motif && !motif.test(valeur)) this.erreur(champ, messageMotif || "Caractères non autorisés.");
    return valeur;
  }

  // Prénom / nom : 2 à N caractères, lettres, espaces, apostrophes, tirets
  nom(champ, max = 60) {
    return this.texte(champ, {
      min: 2,
      max,
      motif: MOTIF_NOM,
      messageMotif: "Utilisez seulement des lettres, espaces, apostrophes ou tirets.",
    });
  }

  email(champ, { obligatoire = true } = {}) {
    const brut = this.donnees[champ];
    if (this.estVide(brut)) {
      if (obligatoire) this.erreur(champ, MESSAGES.obligatoire);
      return "";
    }
    const valeur = String(brut).trim().toLowerCase();
    if (valeur.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valeur)) {
      this.erreur(champ, MESSAGES.email);
    }
    return valeur;
  }

  // Téléphone : chiffres, espaces et « + » au début ; 8 à 15 chiffres
  telephone(champ, { obligatoire = false } = {}) {
    const brut = this.donnees[champ];
    if (this.estVide(brut)) {
      if (obligatoire) this.erreur(champ, MESSAGES.obligatoire);
      return "";
    }
    const valeur = String(brut).trim().replace(/\s+/g, " ");
    const chiffres = valeur.replace(/\D/g, "");
    if (!/^\+?[\d ]+$/.test(valeur) || chiffres.length < 8 || chiffres.length > 15) {
      this.erreur(champ, "Saisissez un numéro valide (chiffres, espaces et + uniquement). Ex : +216 22 123 456");
    }
    return valeur;
  }

  // URL : https uniquement (§8.4 « URL »)
  url(champ, { obligatoire = false } = {}) {
    const brut = this.donnees[champ];
    if (this.estVide(brut)) {
      if (obligatoire) this.erreur(champ, MESSAGES.obligatoire);
      return "";
    }
    try {
      const u = new URL(String(brut).trim());
      if (u.protocol !== "https:") throw new Error();
      return u.toString();
    } catch {
      this.erreur(champ, "Saisissez une adresse commençant par https://");
      return "";
    }
  }

  // Date réelle, avec bornes facultatives
  date(champ, { obligatoire = true, pasDansLeFutur = false } = {}) {
    const brut = this.donnees[champ];
    if (this.estVide(brut)) {
      if (obligatoire) this.erreur(champ, MESSAGES.obligatoire);
      return null;
    }
    const d = new Date(brut);
    if (isNaN(d.getTime())) {
      this.erreur(champ, MESSAGES.date);
      return null;
    }
    if (pasDansLeFutur && d > new Date()) {
      this.erreur(champ, "La date ne peut pas être dans le futur.");
    }
    return d;
  }

  // Vérifie que fin > début (RG-07, RG-09, T-07)
  ordreDates(champDebut, debut, champFin, fin, message) {
    if (debut && fin && fin <= debut) this.erreur(champFin, message || "La date de fin doit être après la date de début.");
  }

  entier(champ, { obligatoire = true, min = -Infinity, max = Infinity } = {}) {
    const brut = this.donnees[champ];
    if (this.estVide(brut)) {
      if (obligatoire) this.erreur(champ, MESSAGES.obligatoire);
      return null;
    }
    const n = Number(brut);
    if (!Number.isInteger(n)) {
      this.erreur(champ, "Saisissez un nombre entier.");
      return null;
    }
    if (n < min || n > max) this.erreur(champ, `Saisissez un nombre entre ${min} et ${max}.`);
    return n;
  }

  // Valeur qui doit appartenir à une liste autorisée (§8.4 « Sélection »)
  choix(champ, valeursAutorisees, { obligatoire = true } = {}) {
    const brut = this.donnees[champ];
    if (this.estVide(brut)) {
      if (obligatoire) this.erreur(champ, MESSAGES.obligatoire);
      return null;
    }
    const valeur = String(brut);
    if (!valeursAutorisees.map(String).includes(valeur)) {
      this.erreur(champ, MESSAGES.choix);
      return null;
    }
    return valeur;
  }

  // Plusieurs cases cochées, toutes dans la liste autorisée
  liste(champ, valeursAutorisees) {
    const brut = this.donnees[champ];
    if (brut === undefined || brut === null || brut === "") return [];
    const tableau = Array.isArray(brut) ? brut : [brut];
    const valides = tableau.map(String).filter((x) => valeursAutorisees.includes(x));
    if (valides.length !== tableau.length) this.erreur(champ, MESSAGES.choix);
    return [...new Set(valides)];
  }

  // Case obligatoire : doit être explicitement cochée (§8.4)
  caseCochee(champ, message) {
    const brut = this.donnees[champ];
    const coche = brut === true || brut === "true" || brut === "on";
    if (!coche) this.erreur(champ, message || "Vous devez cocher cette case.");
    return coche;
  }

  booleen(champ) {
    const brut = this.donnees[champ];
    return brut === true || brut === "true" || brut === "on";
  }

  // Mot de passe : 8 caractères minimum, au moins une lettre et un chiffre
  motDePasse(champ) {
    const brut = this.donnees[champ];
    if (this.estVide(brut)) {
      this.erreur(champ, MESSAGES.obligatoire);
      return "";
    }
    const valeur = String(brut);
    if (valeur.length < 8 || valeur.length > 100 || !/[A-Za-z]/.test(valeur) || !/\d/.test(valeur)) {
      this.erreur(champ, "8 caractères minimum, avec au moins une lettre et un chiffre.");
    }
    return valeur;
  }

  aDesErreurs() {
    return Object.keys(this.erreurs).length > 0;
  }

  // Réponse standard : { message, erreurs: { champ: "message" } }
  repondre(res) {
    return res.status(400).json({
      message: "Certains champs sont invalides. Corrigez-les puis réessayez.",
      erreurs: this.erreurs,
    });
  }
}

// Erreur « métier » simple à lever dans une route : throw erreurHttp(403, "...")
function erreurHttp(statut, message, erreurs) {
  const e = new Error(message);
  e.statut = statut;
  if (erreurs) e.erreurs = erreurs;
  return e;
}

// Vérifie qu'une chaîne est un identifiant MongoDB valide
function estIdValide(id) {
  return typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);
}

module.exports = { Validateur, MOTIF_NOM, nettoyerHtml, erreurHttp, estIdValide };
