// =============================================================
// outils.js : dates, libellés et petites fonctions utiles.
// =============================================================

export function formatDate(date, avecJour = true) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("fr-FR", {
    ...(avecJour ? { weekday: "long" } : {}),
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatDateCourte(date) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("fr-FR");
}

export function formatHeure(date) {
  return new Date(date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

export function formatDateHeure(date) {
  if (!date) return "—";
  return formatDateCourte(date) + " à " + formatHeure(date);
}

export function jourEtMois(date) {
  const d = new Date(date);
  return {
    jour: String(d.getDate()).padStart(2, "0"),
    mois: d.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "").toUpperCase(),
  };
}

// Date → valeur pour <input type="datetime-local"> ou <input type="date">
export function versChampDateHeure(date) {
  if (!date) return "";
  const d = new Date(date);
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export function versChampDate(date) {
  return versChampDateHeure(date).slice(0, 10);
}

export function estPasse(date) {
  return new Date(date) < new Date();
}

export function initiales(prenom = "", nom = "") {
  return ((prenom[0] || "") + (nom[0] || "")).toUpperCase();
}

// ----- Libellés affichés à l'écran -----
export const STATUTS_TACHE = {
  a_faire: "À faire",
  en_cours: "En cours",
  a_valider: "À valider",
  terminee: "Terminée",
  bloquee: "Bloquée",
  annulee: "Annulée",
};
export const PRIORITES = { basse: "Basse", normale: "Normale", haute: "Haute", urgente: "Urgente" };

export const STATUTS_CANDIDATURE = {
  soumise: "Soumise",
  en_examen: "En examen",
  entretien_prevu: "Entretien prévu",
  complement_demande: "Complément demandé",
  acceptee: "Acceptée",
  refusee: "Refusée",
  retiree: "Retirée",
};

export const STATUTS_COMPTE = { invite: "Invité", actif: "Actif", suspendu: "Suspendu", archive: "Archivé" };
export const NIVEAUX_POSTE = { bureau: "Bureau exécutif", responsable: "Responsable", assistant: "Assistant", membre: "Membre" };
export const AUDIENCES = { public: "Site public", membres: "Tous les membres", departement: "Un département" };
export const TYPES_EVENEMENT = ["Atelier", "Formation", "Hackathon", "Conférence", "Compétition", "Sortie", "Autre"];
