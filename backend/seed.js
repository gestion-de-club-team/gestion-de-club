// =============================================================
// seed.js : données FICTIVES de démonstration (§15 : en développement,
// uniquement des données fictives). À lancer avec : npm run seed
// ATTENTION : efface toute la base.
// =============================================================
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { MONGO_URL } = require("./config");
const Club = require("./models/Club");
const Etablissement = require("./models/Etablissement");
const Mandat = require("./models/Mandat");
const User = require("./models/User");
const Departement = require("./models/Departement");
const Poste = require("./models/Poste");
const Affectation = require("./models/Affectation");
const Campagne = require("./models/Campagne");
const Candidature = require("./models/Candidature");
const Tache = require("./models/Tache");
const Evenement = require("./models/Evenement");
const Annonce = require("./models/Annonce");
const Notification = require("./models/Notification");
const Journal = require("./models/Journal");
const crypto = require("crypto");
const { creerStructureParDefaut } = require("./utils/structureParDefaut");

const jours = (n, h = 10) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(h, 0, 0, 0);
  return d;
};

async function remplir() {
  await mongoose.connect(MONGO_URL);
  await mongoose.connection.db.dropDatabase();
  console.log("Base vidée, remplissage...");

  // ---------- Référentiel des établissements (FICTIF, modifiable dans Paramètres) ----------
  const etab = await Etablissement.create({
    nom: "Université Exemple",
    type: "université",
    ville: "Ville Exemple",
    pays: "Pays Exemple",
    facultes: ["Faculté des Sciences", "Faculté d'Économie et de Gestion", "École d'Ingénieurs", "Institut des Langues"],
  });

  // ---------- Mandat et club (FICTIF) ----------
  const annee = new Date().getMonth() >= 8 ? new Date().getFullYear() : new Date().getFullYear() - 1;
  const mandat = await Mandat.create({
    libelle: `${annee}–${annee + 1}`,
    dateDebut: new Date(annee, 8, 15),
    dateFin: new Date(annee + 1, 8, 14),
    statut: "en_cours",
  });
  await Club.create({
    nomOfficiel: "Club Étudiant Exemple",
    acronyme: "CEE",
    description:
      "Un club étudiant de démonstration : ateliers, formations, événements et projets pour apprendre, s'engager et se rencontrer.",
    emailContact: "contact@club-exemple.test",
    telephone: "+000 00 000 000",
    pays: "Pays Exemple",
    ville: "Ville Exemple",
    etablissement: etab._id,
    faculte: etab.facultes[1],
    anneeUniversitaire: { debut: annee, fin: annee + 1 },
    publie: true,
    etapeConfiguration: 7,
  });

  // ---------- Bureau, départements et postes : la structure générique par défaut ----------
  await creerStructureParDefaut();
  const deps = {};
  for (const d of await Departement.find()) deps[d.nom] = d;
  const postes = {};
  for (const p of await Poste.find()) postes[p.titre] = p;

  // ---------- Comptes de test : un par rôle (§16 livrables) ----------
  const mdp = await bcrypt.hash("Club2026!", 12);
  const creer = (prenom, nom, email, extra = {}) =>
    User.create({ prenom, nom, email, motDePasse: mdp, statut: "actif", emailVerifieLe: new Date(), dateAdhesion: jours(-60), cycle: "Licence", anneeEtude: 2, ...extra });

  const u = {};
  u.admin = await creer("Admin", "Technique", "admin@club.test", { role: "admin" });
  u.president = await creer("Sarra", "Ben Ali", "president@club.test", { anneeEtude: 3 });
  u.vp = await creer("Mehdi", "Trabelsi", "vp@club.test", { anneeEtude: 3 });
  u.sg = await creer("Nour", "Gharbi", "sg@club.test");
  u.hr = await creer("Amira", "Ben Salah", "rh@club.test");
  u.hrAssist = await creer("Lina", "Mejri", "rh.assistant@club.test", { anneeEtude: 1 });
  u.media = await creer("Youssef", "Hammami", "communication@club.test");
  u.orga = await creer("Omar", "Jlassi", "evenementiel@club.test");
  u.membre = await creer("Mariem", "Saidi", "membre@club.test", { anneeEtude: 1 });
  u.membre2 = await creer("Aziz", "Mansouri", "membre2@club.test", { anneeEtude: 1 });
  u.membre3 = await creer("Rania", "Kefi", "membre3@club.test", { anneeEtude: 2 });
  u.suspendu = await creer("Karim", "Ayari", "suspendu@club.test", { statut: "suspendu" });

  const affecter = (user, poste, principale = true) =>
    Affectation.create({ user: user._id, poste: poste._id, departement: poste.departement, mandat: mandat._id, estPrincipale: principale });

  await affecter(u.president, postes["Président"]);
  await affecter(u.vp, postes["Vice-président"]);
  await affecter(u.sg, postes["Secrétaire général"]);
  await affecter(u.hr, postes["Responsable Ressources humaines"]);
  await affecter(u.hrAssist, postes["Assistant Ressources humaines"]);
  await affecter(u.media, postes["Responsable Communication"]);
  await affecter(u.orga, postes["Responsable Événementiel"]);
  await affecter(u.membre, postes["Membre Communication"]);
  await affecter(u.membre, postes["Membre Finances"], false); // deux départements
  await affecter(u.membre2, postes["Membre Événementiel"]);
  await affecter(u.membre3, postes["Membre Communication"]);

  // ---------- Recrutement ----------
  const campagne = await Campagne.create({
    titre: `Recrutement ${annee}–${annee + 1}`,
    description: "Rejoignez l'un de nos départements !",
    dateDebut: jours(-10),
    dateFin: jours(30),
    statut: "ouverte",
  });
  const cand = (prenom, nom, email, dep, statut) =>
    Candidature.create({
      campagne: campagne._id,
      prenom,
      nom,
      email,
      cycle: "Licence",
      anneeEtude: 1,
      etablissement: etab._id,
      faculte: etab.facultes[0],
      departementSouhaite: dep._id,
      motivation: "Je souhaite rejoindre le club pour apprendre, participer aux événements et aider l'équipe.",
      competences: ["Réseaux sociaux"],
      eligibiliteDeclaree: true,
      consentement: { versionNotice: "1.0", date: new Date() },
      statut,
      codeSuivi: crypto.randomBytes(12).toString("hex"),
      historique: [{ statut: "soumise", note: "Candidature envoyée" }],
    });
  await cand("Hela", "Bouzid", "hela@etudiant.test", deps["Communication"], "soumise");
  await cand("Fares", "Chaabane", "fares@etudiant.test", deps["Finances"], "en_examen");
  await cand("Ines", "Rekik", "ines@etudiant.test", deps["Partenariats"], "soumise");

  // ---------- Tâches ----------
  await Tache.create([
    { titre: "Affiche du hackathon", description: "Format A3 + version Instagram.", departement: deps["Communication"]._id, responsable: u.membre._id, creePar: u.media._id, priorite: "haute", statut: "en_cours", dateDebut: jours(-5), echeance: jours(3), checklist: [{ texte: "Maquette", fait: true }, { texte: "Validation du bureau", fait: false }] },
    { titre: "Vidéo récap de l'atelier React", departement: deps["Communication"]._id, responsable: u.membre3._id, creePar: u.media._id, priorite: "normale", statut: "a_faire", dateDebut: jours(-8), echeance: jours(-1) },
    { titre: "Réserver l'amphi pour la conférence", departement: deps["Événementiel"]._id, responsable: u.membre2._id, creePar: u.orga._id, priorite: "urgente", statut: "a_faire", dateDebut: jours(-3), echeance: jours(-2) },
    { titre: "Planning des entretiens", departement: deps["Ressources humaines"]._id, responsable: u.hrAssist._id, creePar: u.hr._id, priorite: "normale", statut: "a_valider", dateDebut: jours(-4), echeance: jours(4) },
    { titre: "Mettre à jour le budget du trimestre", departement: deps["Finances"]._id, responsable: u.membre._id, creePar: u.vp._id, priorite: "basse", statut: "terminee", dateDebut: jours(-20), echeance: jours(-10), dateCloture: jours(-11) },
  ].map((t) => ({ ...t, historique: [{ par: t.creePar, action: "Tâche créée" }] })));

  // ---------- Événements ----------
  await Evenement.create([
    { titre: "Atelier : premiers pas avec React", description: "Composants, props et hooks : on construit une petite application ensemble.", type: "Atelier", lieu: "Salle informatique 2", dateDebut: jours(5, 14), dateFin: jours(5, 17), dateLimiteInscription: jours(4, 23), capacite: 3, listeAttenteActive: true, visibilite: "public", departementsOrganisateurs: [deps["Finances"]._id], coordinateur: u.vp._id, inscriptions: [{ user: u.membre._id }, { user: u.membre2._id }, { user: u.membre3._id }] },
    { titre: "Formation Power BI", description: "Construire un premier tableau de bord clair.", type: "Formation", lieu: "Amphi B", dateDebut: jours(12, 9), dateFin: jours(12, 12), capacite: 40, visibilite: "public", departementsOrganisateurs: [deps["Événementiel"]._id], coordinateur: u.orga._id, inscriptions: [{ user: u.hr._id }] },
    { titre: "Réunion interne : préparation du hackathon", description: "Réservée aux membres.", type: "Autre", lieu: "Salle 104", dateDebut: jours(2, 12), dateFin: jours(2, 13), capacite: 30, visibilite: "membres", departementsOrganisateurs: [deps["Événementiel"]._id] },
    { titre: "Journée d'intégration", description: "Présentation des départements et jeux.", type: "Sortie", lieu: "Campus", dateDebut: jours(-20), dateFin: jours(-20, 16), capacite: 80, visibilite: "public", statut: "termine", departementsOrganisateurs: [deps["Événementiel"]._id, deps["Ressources humaines"]._id], bilan: "45 participants, très bons retours.", inscriptions: [{ user: u.membre._id, presence: "present" }, { user: u.membre2._id, presence: "absent" }] },
  ]);

  // ---------- Annonces ----------
  await Annonce.create([
    { titre: "Le recrutement est ouvert !", contenu: "Les candidatures sont ouvertes pour tous les départements. Rendez-vous sur la page « Rejoindre ».", audience: "public", importante: true, auteur: u.president._id },
    { titre: "Réunion générale jeudi à 12h", contenu: "Tous les membres sont invités en salle 104 : bilan du mois et préparation du hackathon.", audience: "membres", importante: true, auteur: u.sg._id },
    { titre: "Communication : brief des affiches", contenu: "Brief des affiches du hackathon lundi à 10h dans le local du club.", audience: "departement", departement: deps["Communication"]._id, auteur: u.media._id },
  ]);

  console.log("Base remplie avec des données fictives.");
  console.log("Mot de passe de tous les comptes de test : Club2026!");
  console.log("  admin@club.test (administrateur) · president@club.test · vp@club.test · sg@club.test");
  console.log("  rh@club.test (Resp. RH) · rh.assistant@club.test · communication@club.test · evenementiel@club.test");
  console.log("  membre@club.test · membre2@club.test · membre3@club.test · suspendu@club.test (suspendu)");
  await mongoose.disconnect();
}

remplir().catch((err) => {
  console.error("Erreur :", err.message);
  process.exit(1);
});

// (les modèles Notification et Journal sont importés pour être créés dans la base)
void Notification;
void Journal;
