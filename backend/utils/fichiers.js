// =============================================================
// utils/fichiers.js : téléversement SÉCURISÉ (§8.4 « Fichier », T-08, T-18).
//   - le fichier est d'abord gardé en mémoire (pas écrit directement) ;
//   - on vérifie la taille, l'extension ET le vrai type du fichier
//     (ses premiers octets, appelés « signature ») ;
//   - on l'enregistre avec un nom ALÉATOIRE (nom d'origine assaini à part) ;
//   - les CV sont dans un dossier privé, jamais servi publiquement.
// =============================================================
const multer = require("multer");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { erreurHttp } = require("./validation");

// Signatures (premiers octets) des formats acceptés
const SIGNATURES = {
  pdf: [[0x25, 0x50, 0x44, 0x46, 0x2d]], // %PDF-
  png: [[0x89, 0x50, 0x4e, 0x47]],
  jpg: [[0xff, 0xd8, 0xff]],
  webp: [[0x52, 0x49, 0x46, 0x46]], // RIFF....WEBP (vérifié plus bas)
};

function correspond(buffer, format) {
  const ok = SIGNATURES[format].some((sig) => sig.every((octet, i) => buffer[i] === octet));
  if (format === "webp") return ok && buffer.slice(8, 12).toString() === "WEBP";
  return ok;
}

// Multer : on garde le fichier en mémoire, avec une taille maximale
function recepteur(champ, tailleMaxMo) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: tailleMaxMo * 1024 * 1024, files: 1 },
  }).single(champ);
}

// Middleware Express qui traduit les erreurs de multer en messages clairs
function recevoirFichier(champ, tailleMaxMo) {
  const recevoir = recepteur(champ, tailleMaxMo);
  return (req, res, next) => {
    recevoir(req, res, (err) => {
      if (err && err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          message: "Le fichier dépasse la taille maximale autorisée.",
          erreurs: { [champ]: `Le fichier dépasse la taille maximale autorisée (${tailleMaxMo} Mo).` },
        });
      }
      if (err) return res.status(400).json({ message: "Envoi du fichier impossible." });
      next();
    });
  };
}

// Vérifie le vrai format puis enregistre le fichier. Renvoie { fichier, nomOriginal, taille }
function enregistrerFichier(file, formatsAutorises, dossier, champ) {
  const extension = path.extname(file.originalname || "").toLowerCase().replace(".", "").replace("jpeg", "jpg");
  const formatReel = formatsAutorises.find((f) => correspond(file.buffer, f));

  if (!formatsAutorises.includes(extension) || !formatReel || formatReel !== extension) {
    const liste = formatsAutorises.map((f) => f.toUpperCase()).join(", ");
    throw erreurHttp(400, "Format non autorisé.", { [champ]: `Format non autorisé. Formats acceptés : ${liste}.` });
  }

  const nomAleatoire = crypto.randomBytes(16).toString("hex") + "." + formatReel;
  fs.mkdirSync(dossier, { recursive: true });
  fs.writeFileSync(path.join(dossier, nomAleatoire), file.buffer);

  // Nom d'origine assaini : seulement lettres, chiffres, tirets, points
  const nomOriginal = path.basename(file.originalname).replace(/[^\w.\-]/g, "_").slice(0, 100);
  return { fichier: nomAleatoire, nomOriginal, taille: file.size };
}

module.exports = { recevoirFichier, enregistrerFichier };
