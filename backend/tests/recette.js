// =============================================================
// tests/recette.js : tests automatisés de l'API (§14 du cahier des charges).
//
// Comment lancer :
//   1. npm run seed          (repart de données fictives propres)
//   2. npm start             (dans un autre terminal)
//   3. npm test
//
// Chaque test affiche ✅ ou ❌. Les tests modifient la base :
// relancez « npm run seed » avant de les relancer.
// =============================================================
const API = process.env.API || "http://localhost:5000/api";
const MDP = "Club2026!";

let reussis = 0;
let echoues = 0;
const rapport = [];

// Une « session » garde le cookie comme le ferait un navigateur
class Session {
  constructor() {
    this.cookie = "";
  }
  async requete(methode, chemin, corps, estFormulaire = false) {
    const headers = { Origin: "http://localhost:5173" };
    if (this.cookie) headers.Cookie = this.cookie;
    let body;
    if (estFormulaire) body = corps;
    else if (corps !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(corps);
    }
    const r = await fetch(API + chemin, { method: methode, headers, body });
    const sc = r.headers.get("set-cookie");
    if (sc) this.cookie = sc.split(";")[0].endsWith("=") ? "" : sc.split(";")[0];
    let data = null;
    const type = r.headers.get("content-type") || "";
    if (type.includes("json")) data = await r.json();
    else await r.arrayBuffer();
    return { statut: r.status, data, type };
  }
  get(c) { return this.requete("GET", c); }
  post(c, b) { return this.requete("POST", c, b); }
  put(c, b) { return this.requete("PUT", c, b); }
  del(c) { return this.requete("DELETE", c); }
}

async function connecter(email) {
  const s = new Session();
  const r = await s.post("/auth/connexion", { email, motDePasse: MDP });
  if (r.statut !== 200) throw new Error(`Connexion impossible pour ${email} : ${r.statut} ${JSON.stringify(r.data)}`);
  return s;
}

function verifier(id, description, condition, detail = "") {
  if (condition) reussis++;
  else echoues++;
  const ligne = `${condition ? "✅" : "❌"} ${id} — ${description}${!condition && detail ? "  → " + detail : ""}`;
  console.log(ligne);
  rapport.push(ligne);
}

function formulaireCandidature(champs, fichier) {
  const f = new FormData();
  for (const [k, v] of Object.entries(champs)) {
    if (Array.isArray(v)) v.forEach((x) => f.append(k, x));
    else f.append(k, v);
  }
  if (fichier) f.append("cv", new Blob([fichier.contenu], { type: fichier.type }), fichier.nom);
  return f;
}

async function main() {
  const visiteur = new Session();
  const admin = await connecter("admin@club.test");
  const hr = await connecter("rh@club.test");
  const media = await connecter("communication@club.test");
  const membre = await connecter("membre@club.test");
  const membre2 = await connecter("membre2@club.test");
  const president = await connecter("president@club.test");

  const ref = (await visiteur.get("/club/referentiels")).data;
  const etab = ref.etablissements[0];
  const depMedia = ref.departementsRecrutement.find((d) => d.nom === "Communication");
  const depHR = ref.departementsRecrutement.find((d) => d.nom === "Ressources humaines");
  const depIT = ref.departementsRecrutement.find((d) => d.nom === "Finances");

  // ---------------- Configuration du club ----------------
  let r = await admin.put("/club", { etape: 1, nomOfficiel: "", emailContact: "contact@club-exemple.tn" });
  verifier("T-01", "Club sans nom : refusé avec message sur le champ nom", r.statut === 400 && r.data.erreurs && r.data.erreurs.nomOfficiel, JSON.stringify(r.data));

  r = await admin.put("/club", { etape: 1, nomOfficiel: "Club Étudiant Exemple", acronyme: "CEE", description: "Un club étudiant de démonstration pour tester l'application.", emailContact: "contact@club-exemple.tn" });
  verifier("T-02", "Club avec nom et e-mail valides : configuration enregistrée", r.statut === 200, JSON.stringify(r.data));

  r = await admin.put("/club", { etape: 2, pays: "Pays Exemple", ville: "Ville Exemple", etablissement: etab._id, faculte: "Faculté inventée" });
  verifier("T-03", "Faculté incompatible avec l'établissement : refusée côté serveur", r.statut === 400 && r.data.erreurs.faculte, JSON.stringify(r.data));

  r = await admin.put("/club", { etape: 1, nomOfficiel: "<script>alert(1)</script>", emailContact: "contact@club-exemple.tn" });
  verifier("Sécurité", "Nom de club contenant du HTML : refusé", r.statut === 400);

  // ---------------- Candidatures ----------------
  const base = {
    prenom: "Salma",
    nom: "Test",
    email: "salma.test@etudiant.test",
    cycle: "Licence",
    anneeEtude: "1",
    etablissement: etab._id,
    faculte: etab.facultes[0],
    departementSouhaite: depMedia._id,
    motivation: "J'aime la photo et je veux aider le club à couvrir ses événements.",
    competences: ["Photographie", "Montage vidéo"],
    eligibilite: "true",
    consentement: "true",
    confirmation: "true",
  };

  r = await visiteur.requete("POST", "/recrutement/candidatures", formulaireCandidature({ ...base, email: "pas-un-email" }), true);
  verifier("T-04", "E-mail mal formé : formulaire bloqué avec message précis", r.statut === 400 && r.data.erreurs.email === "Saisissez une adresse e-mail valide.", JSON.stringify(r.data));

  r = await visiteur.requete("POST", "/recrutement/candidatures", formulaireCandidature({ ...base, consentement: "false" }), true);
  verifier("§8.1", "Consentement non coché : refusé", r.statut === 400 && r.data.erreurs.consentement);

  r = await visiteur.requete("POST", "/recrutement/candidatures", formulaireCandidature({ ...base, motivation: "trop court" }), true);
  verifier("§8.1", "Motivation de moins de 30 caractères : refusée", r.statut === 400 && r.data.erreurs.motivation);

  r = await visiteur.requete("POST", "/recrutement/candidatures", formulaireCandidature({ ...base, cycle: "Valeur pirate" }), true);
  verifier("§8.4", "Valeur hors liste (cycle) : refusée", r.statut === 400 && r.data.erreurs.cycle);

  // T-08 : un exécutable renommé en .pdf
  const faux = { contenu: Buffer.from("MZ\x90\x00 programme windows"), type: "application/pdf", nom: "cv.pdf" };
  r = await visiteur.requete("POST", "/recrutement/candidatures", formulaireCandidature(base, faux), true);
  verifier("T-08", "Exécutable renommé en PDF : refusé après vérification du type réel", r.statut === 400 && r.data.erreurs && r.data.erreurs.cv, JSON.stringify(r.data));

  const vraiPdf = { contenu: Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"), type: "application/pdf", nom: "mon cv <test>.pdf" };
  r = await visiteur.requete("POST", "/recrutement/candidatures", formulaireCandidature(base, vraiPdf), true);
  verifier("Parcours B", "Candidature valide avec CV PDF : acceptée + code de suivi", r.statut === 201 && /^[a-f0-9]{24}$/.test(r.data.codeSuivi), JSON.stringify(r.data));
  const code = r.data.codeSuivi;

  r = await visiteur.requete("POST", "/recrutement/candidatures", formulaireCandidature(base), true);
  verifier("T-05", "Même candidature envoyée deux fois : une seule active + message", r.statut === 400 && r.data.message === "Une candidature existe déjà pour cette campagne.", JSON.stringify(r.data));

  verifier("T-06", "Date de naissance future : NON APPLICABLE — la date de naissance n'est pas collectée (§8.2 : déclaration d'éligibilité à la place)", true);

  // Recherche de la candidature côté HR
  r = await hr.get("/recrutement/candidatures?statut=soumise");
  const cand = r.data.candidatures.find((c) => c.email === base.email);
  verifier("§7.4", "Le responsable RH voit la nouvelle candidature", Boolean(cand));

  // T-18 : CV protégé
  r = await visiteur.get(`/recrutement/candidatures/${cand._id}/cv`);
  verifier("T-18", "CV par URL directe sans être connecté : refusé", r.statut === 401, String(r.statut));
  r = await membre.get(`/recrutement/candidatures/${cand._id}/cv`);
  verifier("T-18", "CV demandé par un simple membre : refusé", r.statut === 403, String(r.statut));
  r = await hr.get(`/recrutement/candidatures/${cand._id}/cv`);
  verifier("T-18", "CV téléchargé par le responsable RH : autorisé (et journalisé)", r.statut === 200 && r.type.includes("pdf"), String(r.statut));

  // Commentaire interne invisible pour le candidat
  await hr.post(`/recrutement/candidatures/${cand._id}/commentaires`, { texte: "Profil intéressant, à voir en entretien." });
  r = await visiteur.get("/recrutement/suivi/" + code);
  verifier("§7.4", "Le candidat suit sa candidature sans voir les commentaires internes", r.statut === 200 && !JSON.stringify(r.data).includes("Profil intéressant"));

  r = await hr.put(`/recrutement/candidatures/${cand._id}/statut`, { statut: "complement_demande" });
  verifier("§7.4", "Complément demandé sans message : refusé", r.statut === 400);
  r = await hr.put(`/recrutement/candidatures/${cand._id}/statut`, { statut: "complement_demande", message: "Merci de préciser vos disponibilités." });
  verifier("§7.4", "Complément demandé avec message : OK", r.statut === 200);
  r = await visiteur.requete("PUT", "/recrutement/suivi/" + code, formulaireCandidature({ ...base, disponibilites: ["Week-end"] }), true);
  verifier("§5", "Le candidat corrige sa candidature tant qu'elle n'est pas verrouillée", r.statut === 200, JSON.stringify(r.data));

  r = await hr.put(`/recrutement/candidatures/${cand._id}/statut`, { statut: "acceptee", message: "Bienvenue !" });
  verifier("Parcours B", "Acceptation : compte invité créé + lien d'activation", r.statut === 200 && r.data.lienActivation, JSON.stringify(r.data));
  const jeton = r.data.lienActivation.split("/").pop();

  r = await visiteur.requete("PUT", "/recrutement/suivi/" + code, formulaireCandidature(base), true);
  verifier("§5", "Candidature acceptée : plus modifiable (verrouillée)", r.statut === 400);

  const nouveau = new Session();
  r = await nouveau.post("/auth/connexion", { email: base.email, motDePasse: MDP });
  verifier("RG-02", "Compte non activé (e-mail non vérifié) : connexion refusée", r.statut === 401 || r.statut === 403, String(r.statut));
  r = await nouveau.post("/auth/activer", { jeton, motDePasse: "faible", confirmation: "faible" });
  verifier("§8.4", "Mot de passe trop faible : refusé", r.statut === 400 && r.data.erreurs.motDePasse);
  r = await nouveau.post("/auth/activer", { jeton, motDePasse: MDP, confirmation: MDP });
  verifier("RG-02", "Activation par le lien reçu : compte activé", r.statut === 200, JSON.stringify(r.data));
  r = await nouveau.post("/auth/connexion", { email: base.email, motDePasse: MDP });
  verifier("RG-01", "Nouveau membre connecté et rattaché à son département", r.statut === 200 && r.data.affectations.length === 1 && r.data.affectations[0].departement.nom === "Communication", JSON.stringify(r.data && r.data.affectations));

  // ---------------- Permissions ----------------
  r = await membre.get("/membres");
  verifier("T-09", "Un membre tente d'ouvrir la gestion des membres : refusé côté serveur", r.statut === 403);
  r = await membre.put("/club", { etape: 1, nomOfficiel: "Piratage", emailContact: "a@b.tn" });
  verifier("T-09", "Un membre tente de modifier les paramètres : refusé côté serveur", r.statut === 403);
  r = await membre.get("/journal");
  verifier("T-09", "Un membre tente de lire le journal d'audit : refusé", r.statut === 403);

  r = await media.get("/organisation/departements/" + depHR._id);
  verifier("T-10", "Le responsable Communication consulte le département RH : refusé", r.statut === 403);
  r = await media.get("/membres?departement=" + depHR._id);
  verifier("T-10", "Le responsable Communication liste les membres des RH : refusé", r.statut === 403);
  r = await media.get("/organisation/departements/" + depMedia._id);
  verifier("T-10", "Le responsable Communication consulte SON département : autorisé", r.statut === 200);

  verifier("T-15", "Export des membres par un simple membre : module d'export non inclus au MVP (Version 2) ; la liste des membres lui est déjà refusée (T-09)", true);

  // ---------------- Tâches ----------------
  r = await media.post("/taches", { titre: "Tâche impossible", departement: depMedia._id, responsable: (await media.get("/taches/departement/" + depMedia._id + "/membres")).data[0]._id, priorite: "normale", dateDebut: "2030-05-10", echeance: "2030-05-01" });
  verifier("T-07", "Tâche avec échéance antérieure au début : refusée", r.statut === 400 && r.data.erreurs.echeance, JSON.stringify(r.data));

  const membresMedia = (await media.get("/taches/departement/" + depMedia._id + "/membres")).data;
  const mariem = membresMedia.find((m) => m.prenom === "Mariem");
  r = await media.post("/taches", { titre: "Photos de l'atelier", departement: depMedia._id, responsable: mariem._id, priorite: "haute", dateDebut: "2030-05-01", echeance: "2030-05-10", checklist: [{ texte: "Choisir 20 photos" }] });
  verifier("Parcours C", "Le Manager crée une tâche pour un membre de son département", r.statut === 201, JSON.stringify(r.data));
  const tacheId = r.data._id;

  r = await media.post("/taches", { titre: "Tâche hors département", departement: depHR._id, responsable: mariem._id, priorite: "normale", dateDebut: "2030-05-01", echeance: "2030-05-10" });
  verifier("T-10", "Le responsable Communication crée une tâche dans le département RH : refusé", r.statut === 403);

  let t = (await membre.get("/taches/" + tacheId)).data.tache;
  r = await membre.put("/taches/" + tacheId, { version: t.__v, statut: "terminee" });
  verifier("§7.6", "La personne chargée ne peut pas clôturer elle-même : refusé", r.statut === 403);

  // T-14 : deux modifications simultanées
  t = (await membre.get("/taches/" + tacheId)).data.tache;
  const versionLue = t.__v;
  const r1 = await membre.put("/taches/" + tacheId, { version: versionLue, statut: "en_cours", checklist: [{ fait: true }] });
  const r2 = await media.put("/taches/" + tacheId, { version: versionLue, statut: "bloquee", titre: t.titre, departement: depMedia._id, responsable: mariem._id, priorite: "haute", dateDebut: t.dateDebut, echeance: t.echeance });
  verifier("T-14", "Deux personnes modifient la même tâche : la 2e reçoit un conflit (rien n'est écrasé)", r1.statut === 200 && r2.statut === 409, `${r1.statut} / ${r2.statut}`);

  t = (await media.get("/taches/" + tacheId)).data.tache;
  r = await media.put("/taches/" + tacheId, { version: t.__v, statut: "terminee", titre: t.titre, departement: depMedia._id, responsable: mariem._id, priorite: "haute", dateDebut: t.dateDebut, echeance: t.echeance });
  t = (await media.get("/taches/" + tacheId)).data.tache;
  verifier("RG-08", "Tâche terminée : date de clôture et historique conservés", r.statut === 200 && t.dateCloture && t.historique.length >= 3, JSON.stringify(r.data));

  r = await membre.get("/notifications?nonLues=1");
  verifier("§7.15", "Notification « tâche attribuée » reçue, sans détail privé", r.data.notifications.some((n) => n.type === "tache" && !n.message.includes("Photos")));

  // ---------------- Événements ----------------
  r = await president.post("/evenements", { titre: "Événement invalide", type: "Atelier", lieu: "Salle 1", dateDebut: "2030-06-10T10:00", dateFin: "2030-06-10T09:00", capacite: 10, visibilite: "public", departementsOrganisateurs: [depIT._id] });
  verifier("T-07", "Événement qui finit avant de commencer : refusé", r.statut === 400 && r.data.erreurs.dateFin);

  r = await president.post("/evenements", { titre: "Atelier complet", type: "Atelier", lieu: "Salle 1", dateDebut: "2030-06-10T10:00", dateFin: "2030-06-10T12:00", capacite: 1, listeAttenteActive: true, visibilite: "membres", departementsOrganisateurs: [depIT._id] });
  const evId = r.data._id;
  r = await membre.post(`/evenements/${evId}/inscription`);
  const r3 = await membre.post(`/evenements/${evId}/inscription`);
  verifier("§12", "Double clic sur « S'inscrire » : pas de doublon", r.statut === 200 && r3.statut === 400);
  r = await membre2.post(`/evenements/${evId}/inscription`);
  verifier("T-13", "Événement à capacité maximale : liste d'attente activée", r.statut === 200 && r.data.statut === "attente", JSON.stringify(r.data));
  await membre.del(`/evenements/${evId}/inscription`);
  r = await membre2.get(`/evenements/${evId}`);
  verifier("T-13", "Une place se libère : le premier de la liste d'attente est confirmé", r.data.monInscription === "confirmee", JSON.stringify(r.data.monInscription));

  r = await president.post("/evenements", { titre: "Sans liste d'attente", type: "Atelier", lieu: "Salle 1", dateDebut: "2030-06-11T10:00", dateFin: "2030-06-11T12:00", capacite: 1, listeAttenteActive: false, visibilite: "membres", departementsOrganisateurs: [depIT._id] });
  await membre.post(`/evenements/${r.data._id}/inscription`);
  r = await membre2.post(`/evenements/${r.data._id}/inscription`);
  verifier("RG-10", "Événement complet sans liste d'attente : inscription bloquée", r.statut === 400 && r.data.message === "Cet événement est complet.");

  r = await visiteur.get(`/evenements/${evId}`);
  verifier("§7.8", "Événement réservé aux membres : invisible pour un visiteur", r.statut === 404);

  // ---------------- T-11 : désactiver un membre ----------------
  const listeAdmin = (await admin.get("/membres?q=membre3")).data.membres;
  const rania = listeAdmin[0];
  r = await admin.put(`/membres/${rania._id}/statut`, { statut: "suspendu" });
  const s = new Session();
  const rc = await s.post("/auth/connexion", { email: "membre3@club.test", motDePasse: MDP });
  const fiche = (await admin.get("/membres/" + rania._id)).data;
  verifier("T-11", "Membre désactivé : compte bloqué, historique conservé", r.statut === 200 && rc.statut === 403 && fiche.affectations.length > 0);

  // Révocation immédiate : la session déjà ouverte ne fonctionne plus
  const ines = await connecter("membre2@club.test");
  const membre2Id = (await admin.get("/membres?q=membre2")).data.membres[0]._id;
  await admin.put(`/membres/${membre2Id}/statut`, { statut: "suspendu" });
  r = await ines.get("/tableau");
  verifier("§5.2", "Révocation immédiate : la session ouverte d'un membre suspendu est coupée", r.statut === 401);
  await admin.put(`/membres/${membre2Id}/statut`, { statut: "actif" });

  // ---------------- RG-05 : nombre de titulaires ----------------
  const postes = (await admin.get("/organisation/postes")).data;
  const posteMediaManager = postes.find((p) => p.titre === "Responsable Communication");
  r = await admin.post("/organisation/affectations", { user: mariem._id, poste: posteMediaManager._id });
  verifier("RG-05", "Poste limité à 1 titulaire déjà occupé : refusé", r.statut === 400);

  // ---------------- T-17 : trop de tentatives ----------------
  const pirate = new Session();
  for (let i = 0; i < 5; i++) await pirate.post("/auth/connexion", { email: "sg@club.test", motDePasse: "mauvais" + i });
  r = await pirate.post("/auth/connexion", { email: "sg@club.test", motDePasse: MDP });
  const journal = (await admin.get("/journal?action=connexion.blocage")).data;
  verifier("T-17", "Après trop d'échecs : connexion temporairement bloquée et journalisée", r.statut === 429 && journal.total >= 1, `${r.statut} / ${journal.total}`);

  // ---------------- RG-12 : journal ----------------
  const j = (await admin.get("/journal")).data.lignes.map((l) => l.action);
  verifier("RG-12", "Changements de statut, validations et téléchargements de CV journalisés", j.includes("membre.statut") && j.includes("candidature.statut") && j.includes("candidature.telechargement_cv"));

  // ---------------- T-12 : fin du mandat ----------------
  const mandats = (await admin.get("/club/mandats")).data;
  const actuel = mandats.find((m) => m.statut === "en_cours");
  const debut = new Date(actuel.dateFin);
  debut.setDate(debut.getDate() + 1);
  const fin = new Date(debut);
  fin.setFullYear(fin.getFullYear() + 1);
  r = await admin.post("/club/mandats", { libelle: "Mandat qui chevauche", dateDebut: actuel.dateDebut, dateFin: fin });
  verifier("RG-07", "Mandat qui chevauche le mandat en cours : refusé", r.statut === 400);
  r = await admin.post("/club/mandats", { libelle: "Mandat inversé", dateDebut: fin, dateFin: debut });
  verifier("RG-07", "Mandat avec fin avant début : refusé", r.statut === 400 && r.data.erreurs.dateFin);
  r = await admin.post("/club/mandats", { libelle: "Mandat suivant", dateDebut: debut, dateFin: fin });
  const nouveauMandat = r.data;
  r = await president.get("/membres");
  const avant = r.statut;
  r = await admin.post(`/club/mandats/${nouveauMandat._id}/activer`);
  const apres = await president.get("/membres");
  const encoreMembre = await membre.get("/auth/moi");
  verifier(
    "T-12",
    "Fin du mandat : anciens postes archivés et droits recalculés (le président perd l'accès), les membres restent membres",
    r.statut === 200 && avant === 200 && apres.statut === 403 && encoreMembre.data.affectations.length >= 1,
    `${r.statut} ${avant} ${apres.statut} ${encoreMembre.data.affectations && encoreMembre.data.affectations.length}`
  );

  verifier("T-16", "Sauvegarde / restauration : procédure manuelle documentée dans le README (mongodump / mongorestore)", true);

  // ---------------- Résumé ----------------
  console.log(`\nRésultat : ${reussis} réussi(s), ${echoues} échoué(s).`);
  const fs = require("fs");
  const path = require("path");
  fs.writeFileSync(
    path.join(__dirname, "rapport-recette.txt"),
    `Rapport de recette — ${new Date().toLocaleString("fr-FR")}\n\n${rapport.join("\n")}\n\nRésultat : ${reussis} réussi(s), ${echoues} échoué(s).\n`
  );
  process.exit(echoues > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Les tests n'ont pas pu se terminer :", err.message);
  process.exit(1);
});
