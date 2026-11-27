// =============================================================
// utils/structureParDefaut.js : au tout premier lancement, on propose
// une structure de départ GÉNÉRIQUE, valable pour la plupart des clubs
// étudiants (bureau + départements courants). Tout reste modifiable
// ensuite dans l'application : départements, postes, établissements.
// =============================================================
const Departement = require("../models/Departement");
const Poste = require("../models/Poste");

// Les départements proposés par défaut : [nom, description, traite le recrutement ?]
const DEPARTEMENTS_PAR_DEFAUT = [
  ["Ressources humaines", "Recrutement, intégration et suivi des membres.", true],
  ["Communication", "Réseaux sociaux, design, photos et vidéos.", false],
  ["Événementiel", "Logistique, planning et organisation des événements.", false],
  ["Partenariats", "Sponsors, partenaires et relations extérieures.", false],
  ["Finances", "Budget, cotisations et suivi des dépenses.", false],
];

async function creerStructureParDefaut() {
  // ----- Bureau exécutif -----
  if ((await Poste.countDocuments({ niveau: "bureau" })) === 0) {
    await Poste.insertMany([
      { titre: "Président", cle: "president", niveau: "bureau", maxTitulaires: 1, description: "Direction générale, arbitrage, représentation officielle." },
      { titre: "Vice-président", cle: "vice_president", niveau: "bureau", maxTitulaires: 1, description: "Coordination générale et remplacement du président." },
      { titre: "Secrétaire général", cle: "secretaire_general", niveau: "bureau", maxTitulaires: 1, description: "Procès-verbaux, documents officiels, convocations." },
      { titre: "Trésorier", cle: "", niveau: "bureau", maxTitulaires: 1, description: "Gestion du budget du club." },
      { titre: "Conseiller", cle: "conseiller", niveau: "bureau", maxTitulaires: 3, description: "Conseil et accompagnement." },
    ]);
  }

  // ----- Départements + leurs postes (Responsable, Assistant, Membre) -----
  if ((await Departement.countDocuments()) === 0) {
    let ordre = 0;
    for (const [nom, description, rh] of DEPARTEMENTS_PAR_DEFAUT) {
      const dep = await Departement.create({ nom, description, gereRecrutement: rh, recrutementOuvert: true, ordre: ordre++ });
      await Poste.insertMany([
        { titre: `Responsable ${nom}`, niveau: "responsable", departement: dep._id, maxTitulaires: 1 },
        { titre: `Assistant ${nom}`, niveau: "assistant", departement: dep._id, maxTitulaires: 0 },
        { titre: `Membre ${nom}`, niveau: "membre", departement: dep._id, maxTitulaires: 0 },
      ]);
    }
  }
}

module.exports = { creerStructureParDefaut, DEPARTEMENTS_PAR_DEFAUT };
