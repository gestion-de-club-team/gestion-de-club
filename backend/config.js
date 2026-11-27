// =============================================================
// config.js : tous les réglages au même endroit.
// process.env.X permet de changer une valeur sans toucher au code.
// =============================================================
module.exports = {
  PORT: process.env.PORT || 5000,
  MONGO_URL: process.env.MONGO_URL || "mongodb://localhost:27017/gestionDeClub",

  // Adresse du frontend React (pour CORS et pour fabriquer les liens d'activation)
  FRONTEND_URL: process.env.FRONTEND_URL || "http://localhost:5173",

  // Clé secrète qui signe les jetons de session. À CHANGER en production !
  JWT_SECRET: process.env.JWT_SECRET || "cle-de-developpement-a-changer",

  // Une session expire après 2 heures sans activité (cahier des charges §11)
  DUREE_SESSION_MINUTES: 120,

  // Limitation des tentatives de connexion (T-17)
  TENTATIVES_MAX: 5,
  BLOCAGE_MINUTES: 15,

  // Fichiers (§8.1 et §8.4) : tailles maximales configurables
  TAILLE_MAX_CV_MO: 2,
  TAILLE_MAX_LOGO_MO: 2,

  // Version de la notice de confidentialité acceptée par les candidats
  VERSION_NOTICE: "1.0",

  // En production : true (le cookie de session n'est envoyé qu'en HTTPS)
  PRODUCTION: process.env.NODE_ENV === "production",
};
