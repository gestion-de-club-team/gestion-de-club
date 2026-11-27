// =============================================================
// routes/club.js : identité du club, établissements, mandats (§3).
// Préfixe : /api/club
// =============================================================
const express = require("express");
const path = require("path");
const fs = require("fs");
const Club = require("../models/Club");
const Etablissement = require("../models/Etablissement");
const Mandat = require("../models/Mandat");
const Departement = require("../models/Departement");
const Affectation = require("../models/Affectation");
const Campagne = require("../models/Campagne");
const User = require("../models/User");
const { Validateur, erreurHttp, estIdValide } = require("../utils/validation");
const { CYCLES, ANNEES_ETUDE, COMPETENCES, DISPONIBILITES } = require("../utils/listes");
const { exigerDroit } = require("../middleware/auth");
const { journaliser } = require("../utils/journal");
const { mandatEnCours, leClub } = require("../utils/outils");
const { recevoirFichier, enregistrerFichier } = require("../utils/fichiers");
const { TAILLE_MAX_LOGO_MO } = require("../config");

const router = express.Router();
const DOSSIER_LOGOS = path.join(__dirname, "..", "uploads", "logos");
const LANGUES = ["fr", "ar", "en"];
const FUSEAUX = ["Africa/Tunis", "Europe/Paris", "UTC"];

// ---------- Organigramme PUBLIC : bureau + départements (§7.1) ----------
// Seulement les noms et les postes : jamais d'e-mail ni de téléphone privés.
async function organigrammePublic() {
  const mandat = await mandatEnCours();
  if (!mandat) return { bureau: [], departements: [] };

  const affectations = await Affectation.find({ mandat: mandat._id, statut: "active" })
    .populate("poste", "titre niveau cle")
    .populate("user", "prenom nom statut");
  const actives = affectations.filter((a) => a.user && a.user.statut === "actif" && a.poste);

  // Ordre d'affichage du bureau : président, vice-président, secrétaire général, puis les autres
  const ordreBureau = ["president", "vice_president", "secretaire_general"];
  const bureau = actives
    .filter((a) => a.poste.niveau === "bureau")
    .sort((x, y) => (ordreBureau.indexOf(x.poste.cle) + 1 || 99) - (ordreBureau.indexOf(y.poste.cle) + 1 || 99))
    .map((a) => ({ poste: a.poste.titre, prenom: a.user.prenom, nom: a.user.nom }));

  const deps = await Departement.find({ statut: "actif" }).sort({ ordre: 1, nom: 1 });
  const departements = deps.map((d) => {
    const ici = actives.filter((a) => String(a.departement) === String(d._id));
    const responsables = ici.filter((a) => a.poste.niveau === "responsable").map((a) => `${a.user.prenom} ${a.user.nom}`);
    return {
      _id: d._id,
      nom: d.nom,
      description: d.description,
      responsables,
      nombreMembres: new Set(ici.map((a) => String(a.user._id))).size,
    };
  });
  return { bureau, departements, mandat: mandat.libelle };
}

// ---------- GET /api/club/public ----------
router.get("/public", async (req, res) => {
  const club = await leClub();
  if (!club) return res.json({ installe: false });

  const estAdmin = req.droits && req.droits.administrer;
  if (!club.publie && !estAdmin) {
    return res.json({ installe: true, publie: false, nomOfficiel: club.nomOfficiel });
  }
  await club.populate("etablissement", "nom ville");
  const campagne = await Campagne.findOne({
    statut: "ouverte",
    dateDebut: { $lte: new Date() },
    dateFin: { $gte: new Date() },
  });

  res.json({
    installe: true,
    publie: club.publie,
    club: {
      nomOfficiel: club.nomOfficiel,
      acronyme: club.acronyme,
      description: club.description,
      logo: club.logo ? "/api/club/logo/" + club.logo : "",
      emailContact: club.emailContact,
      telephone: club.telephone,
      siteWeb: club.siteWeb,
      reseaux: club.reseaux,
      pays: club.pays,
      ville: club.ville,
      etablissement: club.etablissement ? club.etablissement.nom : "",
      faculte: club.faculte,
      anneeUniversitaire: club.anneeUniversitaire,
    },
    ...(await organigrammePublic()),
    recrutementOuvert: Boolean(campagne),
  });
});

// ---------- GET /api/club/logo/:fichier (image publique) ----------
router.get("/logo/:fichier", (req, res) => {
  const nom = path.basename(String(req.params.fichier)); // empêche « ../ »
  const chemin = path.join(DOSSIER_LOGOS, nom);
  if (!fs.existsSync(chemin)) return res.status(404).end();
  res.sendFile(chemin);
});

// ---------- GET /api/club/referentiels : listes pour les formulaires ----------
router.get("/referentiels", async (req, res) => {
  const etablissements = await Etablissement.find({ actif: true }).sort({ nom: 1 });
  const departementsRecrutement = await Departement.find({ statut: "actif", recrutementOuvert: true }, "nom description").sort({
    ordre: 1,
    nom: 1,
  });
  res.json({
    etablissements,
    departementsRecrutement,
    cycles: CYCLES,
    anneesEtude: ANNEES_ETUDE,
    competences: COMPETENCES,
    disponibilites: DISPONIBILITES,
    langues: LANGUES,
    fuseaux: FUSEAUX,
  });
});

// =============================================================
// PARAMÈTRES (administrateur uniquement)
// =============================================================

// ---------- GET /api/club : configuration complète ----------
router.get("/", exigerDroit("administrer"), async (req, res) => {
  const club = await leClub();
  const mandats = await Mandat.find().sort({ dateDebut: -1 });
  res.json({ club, mandats, verification: await verifierPublication(club) });
});

// Vérifie les conditions de publication (§3 « Règles de configuration »)
async function verifierPublication(club) {
  const manques = [];
  if (!club.nomOfficiel) manques.push("Nom officiel du club");
  if (!club.description || club.description.length < 20) manques.push("Description (20 caractères minimum)");
  if (!club.emailContact) manques.push("Adresse e-mail officielle");
  if (!club.ville) manques.push("Ville");
  if (!club.etablissement) manques.push("Établissement");
  if (!club.anneeUniversitaire || !club.anneeUniversitaire.debut) manques.push("Année universitaire");
  if (!(await mandatEnCours())) manques.push("Un mandat en cours");
  if (!(await User.exists({ role: "admin", statut: "actif" }))) manques.push("Un administrateur principal actif");
  return { peutPublier: manques.length === 0, manques };
}

// ---------- PUT /api/club : enregistrer une étape de l'assistant ----------
router.put("/", exigerDroit("administrer"), async (req, res) => {
  const club = await leClub();
  const etape = Number(req.body.etape);
  const v = new Validateur(req.body);
  const avant = club.toObject();

  if (etape === 1) {
    // Identité et contact
    club.nomOfficiel = v.texte("nomOfficiel", {
      min: 2,
      max: 100,
      motif: /^[\p{L}\p{N}\s'’.,&()\-:!]+$/u,
      messageMotif: "Lettres, chiffres, espaces et ponctuation usuelle uniquement.",
    });
    club.acronyme = v.texte("acronyme", { obligatoire: false, min: 2, max: 20 });
    club.description = v.texte("description", { obligatoire: false, max: 2000, long: true });
    if (club.description && club.description.length < 20) v.erreur("description", "Au moins 20 caractères.");
    club.emailContact = v.email("emailContact");
    club.telephone = v.telephone("telephone");
    club.siteWeb = v.url("siteWeb");
    const r = new Validateur(req.body.reseaux || {});
    club.reseaux = { facebook: r.url("facebook"), instagram: r.url("instagram"), linkedin: r.url("linkedin") };
    for (const [champ, msg] of Object.entries(r.erreurs)) v.erreur("reseaux." + champ, msg);
  } else if (etape === 2) {
    // Rattachement : pays, ville, établissement, faculté
    club.pays = v.texte("pays", { min: 2, max: 60 });
    club.ville = v.texte("ville", { min: 2, max: 60 });
    const etabId = v.texte("etablissement");
    let etab = null;
    if (etabId) {
      etab = estIdValide(etabId) ? await Etablissement.findOne({ _id: etabId, actif: true }) : null;
      if (!etab) v.erreur("etablissement", "Sélectionnez une valeur proposée dans la liste.");
    }
    const faculte = v.texte("faculte", { obligatoire: false, max: 150 });
    // T-03 : la faculté doit appartenir à l'établissement choisi
    if (etab && etab.facultes.length > 0) {
      if (!faculte) v.erreur("faculte", "Ce champ est obligatoire.");
      else if (!etab.facultes.includes(faculte)) {
        v.erreur("faculte", "Sélectionnez une faculté correspondant à l'établissement choisi.");
      }
    }
    club.etablissement = etab ? etab._id : null;
    club.faculte = faculte;
  } else if (etape === 3) {
    // Année universitaire, langue, fuseau
    const debut = v.entier("anneeDebut", { min: 2000, max: 2100 });
    const fin = v.entier("anneeFin", { min: 2000, max: 2100 });
    if (debut && fin && fin !== debut + 1) v.erreur("anneeFin", "L'année de fin doit suivre l'année de début (ex : 2026–2027).");
    club.anneeUniversitaire = { debut, fin };
    club.langue = v.choix("langue", LANGUES);
    club.fuseauHoraire = v.choix("fuseauHoraire", FUSEAUX);
  } else {
    return res.status(400).json({ message: "Étape inconnue." });
  }

  if (v.aDesErreurs()) return v.repondre(res);
  club.etapeConfiguration = Math.max(club.etapeConfiguration, etape + 1);
  await club.save();

  // Les changements de nom sont historisés (§3)
  if (etape === 1 && avant.nomOfficiel !== club.nomOfficiel) {
    await journaliser(req, "club.nom", "Club", club._id, `${avant.nomOfficiel} → ${club.nomOfficiel}`);
  } else {
    await journaliser(req, "club.configuration", "Club", club._id, "Étape " + etape);
  }
  res.json({ club, verification: await verifierPublication(club) });
});

// ---------- POST /api/club/logo : PNG, JPG ou WebP ----------
router.post("/logo", exigerDroit("administrer"), recevoirFichier("logo", TAILLE_MAX_LOGO_MO), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Aucun fichier reçu.", erreurs: { logo: "Choisissez une image." } });
  const club = await leClub();
  const { fichier } = enregistrerFichier(req.file, ["png", "jpg", "webp"], DOSSIER_LOGOS, "logo");
  club.logo = fichier;
  await club.save();
  await journaliser(req, "club.logo", "Club", club._id, "Nouveau logo");
  res.json({ logo: "/api/club/logo/" + fichier });
});

// ---------- POST /api/club/publication { publie: true/false } ----------
router.post("/publication", exigerDroit("administrer"), async (req, res) => {
  const club = await leClub();
  const publier = req.body.publie === true;
  if (publier) {
    const verif = await verifierPublication(club);
    if (!verif.peutPublier) {
      return res.status(400).json({ message: "Impossible de publier : il manque " + verif.manques.join(", ") + "." });
    }
  }
  club.publie = publier;
  await club.save();
  await journaliser(req, publier ? "club.publication" : "club.depublication", "Club", club._id);
  res.json({ club });
});

// =============================================================
// RÉFÉRENTIEL DES ÉTABLISSEMENTS (§3 : administrable, pas figé)
// =============================================================
function validerEtablissement(body) {
  const v = new Validateur(body);
  const donnees = {
    nom: v.texte("nom", { min: 2, max: 150 }),
    type: v.choix("type", ["université", "faculté", "institut", "école"]),
    ville: v.texte("ville", { obligatoire: false, max: 60 }),
    pays: v.texte("pays", { obligatoire: false, max: 60 }) || "",
    facultes: [],
  };
  const facultes = Array.isArray(body.facultes) ? body.facultes : [];
  donnees.facultes = [...new Set(facultes.map((f) => String(f).trim()).filter((f) => f.length >= 2 && f.length <= 150))];
  return { v, donnees };
}

router.get("/etablissements", exigerDroit("administrer"), async (req, res) => {
  res.json(await Etablissement.find().sort({ nom: 1 }));
});

router.post("/etablissements", exigerDroit("administrer"), async (req, res) => {
  const { v, donnees } = validerEtablissement(req.body);
  if (v.aDesErreurs()) return v.repondre(res);
  const etab = await Etablissement.create(donnees);
  await journaliser(req, "etablissement.creation", "Etablissement", etab._id, etab.nom);
  res.status(201).json(etab);
});

router.put("/etablissements/:id", exigerDroit("administrer"), async (req, res) => {
  const { v, donnees } = validerEtablissement(req.body);
  if (v.aDesErreurs()) return v.repondre(res);
  donnees.actif = req.body.actif !== false;
  const etab = await Etablissement.findByIdAndUpdate(req.params.id, donnees, { new: true, runValidators: true });
  if (!etab) throw erreurHttp(404, "Établissement introuvable.");
  await journaliser(req, "etablissement.modification", "Etablissement", etab._id, etab.nom);
  res.json(etab);
});

// =============================================================
// MANDATS (§3, §4.3, RG-07, T-12)
// =============================================================
router.get("/mandats", exigerDroit("administrer"), async (req, res) => {
  res.json(await Mandat.find().sort({ dateDebut: -1 }));
});

router.post("/mandats", exigerDroit("administrer"), async (req, res) => {
  const v = new Validateur(req.body);
  const libelle = v.texte("libelle", { min: 4, max: 50 });
  const dateDebut = v.date("dateDebut");
  const dateFin = v.date("dateFin");
  v.ordreDates("dateDebut", dateDebut, "dateFin", dateFin, "La date de fin du mandat doit être postérieure à la date de début.");
  if (v.aDesErreurs()) return v.repondre(res);

  // Pas de chevauchement avec un autre mandat
  const chevauche = await Mandat.findOne({ dateDebut: { $lt: dateFin }, dateFin: { $gt: dateDebut } });
  if (chevauche) {
    return res.status(400).json({
      message: "Ce mandat chevauche un autre mandat.",
      erreurs: { dateDebut: `Chevauche le mandat « ${chevauche.libelle} ».` },
    });
  }
  const statut = (await mandatEnCours()) ? "prevu" : "en_cours";
  const mandat = await Mandat.create({ libelle, dateDebut, dateFin, statut });
  await journaliser(req, "mandat.creation", "Mandat", mandat._id, libelle);
  res.status(201).json(mandat);
});

// ---------- POST /api/club/mandats/:id/activer : passage de mandat (T-12) ----------
// L'ancien mandat est archivé ; les POSTES (bureau, responsables, assistants)
// sont archivés et perdent leurs droits ; les simples membres restent membres
// de leur département dans le nouveau mandat.
router.post("/mandats/:id/activer", exigerDroit("administrer"), async (req, res) => {
  const nouveau = await Mandat.findById(req.params.id);
  if (!nouveau) throw erreurHttp(404, "Mandat introuvable.");
  if (nouveau.statut !== "prevu") throw erreurHttp(400, "Seul un mandat « prévu » peut être activé.");

  const ancien = await mandatEnCours();
  let archivees = 0;
  let reportees = 0;
  if (ancien) {
    const affectations = await Affectation.find({ mandat: ancien._id, statut: "active" }).populate("poste", "niveau");
    for (const a of affectations) {
      if (a.poste && a.poste.niveau === "membre") {
        // On garde une trace dans l'ancien mandat et on crée la suite dans le nouveau
        await Affectation.create({
          user: a.user,
          poste: a.poste._id,
          departement: a.departement,
          mandat: nouveau._id,
          estPrincipale: a.estPrincipale,
          creePar: req.user._id,
        });
        reportees++;
      } else {
        archivees++;
      }
      a.statut = "archivee";
      a.dateFin = new Date();
      await a.save();
    }
    ancien.statut = "archive";
    await ancien.save();
  }
  nouveau.statut = "en_cours";
  await nouveau.save();
  await journaliser(
    req,
    "mandat.passage",
    "Mandat",
    nouveau._id,
    `${ancien ? ancien.libelle : "—"} → ${nouveau.libelle} (${archivees} postes archivés, ${reportees} membres reportés)`
  );
  res.json({ message: `Mandat « ${nouveau.libelle} » activé. ${archivees} poste(s) archivé(s), ${reportees} membre(s) reporté(s).` });
});

module.exports = router;
