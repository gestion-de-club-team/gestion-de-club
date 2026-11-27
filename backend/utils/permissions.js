// =============================================================
// utils/permissions.js : QUI a le droit de faire QUOI (§5.1).
//
// À chaque requête, on calcule les « droits » de l'utilisateur
// à partir de ses affectations ACTIVES du mandat en cours :
//   - est-il admin (Club Administrator) ?
//   - a-t-il un poste du bureau (président, VP, SG, conseiller) ?
//   - quels départements gère-t-il (responsable) ou aide-t-il (assistant) ?
//
// Règle de base (§5.2) : tout ce qui n'est pas autorisé est refusé.
// =============================================================
const Affectation = require("../models/Affectation");
const Departement = require("../models/Departement");

async function calculerDroits(user) {
  const affectations = await Affectation.find({ user: user._id, statut: "active" }).populate("poste");

  const cles = new Set(); //            postes du bureau : "president", ...
  const gere = new Set(); //            départements dont il est responsable
  const assiste = new Set(); //         départements dont il est assistant
  const membreDe = new Set(); //        tous ses départements
  let principal = null;

  for (const a of affectations) {
    if (!a.poste || !a.poste.actif) continue;
    const dep = a.departement ? String(a.departement) : null;
    if (a.poste.niveau === "bureau" && a.poste.cle) cles.add(a.poste.cle);
    if (dep) membreDe.add(dep);
    if (dep && a.poste.niveau === "responsable") gere.add(dep);
    if (dep && a.poste.niveau === "assistant") assiste.add(dep);
    if (a.estPrincipale) principal = dep;
  }

  // Départements qui traitent le recrutement (ex : Ressources humaines)
  const depsRecrutement = (await Departement.find({ gereRecrutement: true, statut: "actif" }, "_id")).map((d) =>
    String(d._id)
  );

  const estAdmin = user.role === "admin";
  const president = cles.has("president");
  const vicePresident = cles.has("vice_president");
  const secretaire = cles.has("secretaire_general");
  const conseiller = cles.has("conseiller");

  const droits = {
    estAdmin,
    postesBureau: [...cles],
    gere: [...gere],
    assiste: [...assiste],
    membreDe: [...membreDe],
    principal,

    // Voir les données de tout le club (tableau de bord global, tous les membres)
    vueGlobale: estAdmin || president || vicePresident || secretaire || conseiller,
    // Agir sur tous les départements (coordination transversale)
    gestionTransversale: estAdmin || president || vicePresident,
    // Paramètres, comptes, rôles, départements, postes, mandats
    administrer: estAdmin,
    // Valider les candidatures : admin, président, ou RH (responsable / assistant)
    recruter:
      estAdmin || president || depsRecrutement.some((d) => gere.has(d) || assiste.has(d)),
    // Créer et gérer des événements
    gererEvenements: estAdmin || president || vicePresident || gere.size > 0,
    // Publier une annonce pour tout le club ou sur le site public
    annonceGenerale: estAdmin || president || vicePresident || secretaire,
  };

  // Gérer UN département précis (tâches, membres du département)
  droits.peutGererDepartement = (depId) => droits.gestionTransversale || gere.has(String(depId));
  // Aider dans un département (assistant : créer / attribuer des tâches par délégation)
  droits.peutAiderDepartement = (depId) => droits.peutGererDepartement(depId) || assiste.has(String(depId));
  // Voir un département (tâches, liste des membres)
  droits.peutVoirDepartement = (depId) => droits.vueGlobale || membreDe.has(String(depId));
  // Publier une annonce ciblée sur un département
  droits.peutAnnoncerDepartement = (depId) => droits.annonceGenerale || gere.has(String(depId)) || assiste.has(String(depId));

  return droits;
}

// Version « sérialisable » envoyée au frontend (pour afficher / cacher les menus).
// ATTENTION : le frontend s'en sert seulement pour l'affichage ; le serveur
// revérifie TOUJOURS les droits à chaque requête.
function droitsPourLeClient(droits) {
  const { peutGererDepartement, peutAiderDepartement, peutVoirDepartement, peutAnnoncerDepartement, ...reste } = droits;
  return reste;
}

module.exports = { calculerDroits, droitsPourLeClient };
