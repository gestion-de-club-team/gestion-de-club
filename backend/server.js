// =============================================================
// server.js : le point de départ du backend.
// Même structure que dans le cours (chapitre 7) :
//   express + cors + express.json + mongoose + routes + listen(5000)
// avec en plus quelques protections demandées par le cahier des charges (§11).
// =============================================================
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");
const { PORT, MONGO_URL, FRONTEND_URL } = require("./config");
const { lireSession } = require("./middleware/auth");

const app = express();

app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } })); // en-têtes de sécurité
// cors : seul NOTRE frontend peut appeler l'API, avec le cookie de session
app.use(cors({ origin: FRONTEND_URL, credentials: true }));
app.use(express.json({ limit: "200kb" }));
app.use(express.urlencoded({ extended: false, limit: "200kb" }));
app.use(cookieParser());
app.use(lireSession); // reconnaît l'utilisateur connecté (si cookie valide)

// ---------- Connexion à MongoDB ----------
mongoose
  .connect(MONGO_URL)
  .then(() => console.log("MongoDB connecté"))
  .catch((err) => console.log("Erreur de connexion MongoDB :", err.message));

app.get("/", (req, res) => res.send("API du club : OK"));

// ---------- Les routes de l'API ----------
app.use("/api/installation", require("./routes/installation"));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/club", require("./routes/club"));
app.use("/api/organisation", require("./routes/organisation"));
app.use("/api/membres", require("./routes/membres"));
app.use("/api/recrutement", require("./routes/recrutement"));
app.use("/api/taches", require("./routes/taches"));
app.use("/api/evenements", require("./routes/evenements"));
app.use("/api/annonces", require("./routes/annonces"));
app.use("/api/notifications", require("./routes/notifications"));
app.use("/api/tableau", require("./routes/tableau"));
app.use("/api/journal", require("./routes/journal"));

// ---------- Route inconnue ----------
app.use((req, res) => {
  res.status(404).json({ message: "Route introuvable." });
});

// ---------- Gestion centrale des erreurs ----------
// Express 5 envoie ici toutes les erreurs, même celles des fonctions async.
// Un middleware d'erreur a 4 paramètres : (err, req, res, next).
app.use((err, req, res, next) => {
  // 1. Erreur prévue, levée par nous avec erreurHttp(statut, message)
  if (err.statut) {
    const reponse = { message: err.message };
    if (err.erreurs) reponse.erreurs = err.erreurs; // messages par champ
    return res.status(err.statut).json(reponse);
  }

  // 2. Erreurs connues de Mongoose / Express → message clair
  if (err.name === "CastError") {
    return res.status(400).json({ message: "Identifiant invalide." }); // ex : /api/taches/abc
  }
  if (err.name === "VersionError") {
    // Deux personnes ont modifié la même donnée en même temps (T-14)
    return res.status(409).json({ message: "Ces données ont été modifiées par quelqu'un d'autre. Rechargez la page avant de réessayer." });
  }
  if (err.name === "ValidationError") {
    return res.status(400).json({ message: "Données invalides." });
  }
  if (err.code === 11000) {
    return res.status(400).json({ message: "Cette valeur existe déjà." }); // index unique (ex : e-mail)
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Données mal formées." }); // JSON invalide
  }

  // 3. Erreur imprévue : on l'affiche dans le terminal, on renvoie 500
  console.error(err); // journalisation des erreurs serveur (§12 Observabilité)
  res.status(500).json({ message: "Erreur serveur. Réessayez plus tard." });
});

app.listen(PORT, () => {
  console.log("Serveur lancé sur http://localhost:" + PORT);
});
