// =============================================================
// api.js : UNE fonction pour parler au backend avec fetch (chapitre 7).
//
// credentials: "include" → le navigateur envoie le cookie de session
// (le cookie est « HttpOnly » : notre JavaScript ne peut pas le lire,
// c'est plus sûr que de garder le jeton dans localStorage).
//
// En cas d'erreur, on lance une Error qui contient :
//   - message : le message général
//   - erreurs : { champ: "message" } pour afficher sous chaque champ
//   - statut  : le code HTTP (401, 403, 409...)
// =============================================================
export const SERVEUR = "http://localhost:5000";
export const API_URL = SERVEUR + "/api";

export async function apiFetch(chemin, options = {}) {
  const estFormulaire = options.body instanceof FormData; // envoi de fichier
  const headers = {};
  if (options.body && !estFormulaire) headers["Content-Type"] = "application/json";

  let reponse;
  try {
    reponse = await fetch(API_URL + chemin, {
      method: options.method || "GET",
      headers,
      credentials: "include",
      body: options.body ? (estFormulaire ? options.body : JSON.stringify(options.body)) : undefined,
    });
  } catch {
    const e = new Error("Impossible de joindre le serveur. Vérifiez que le backend est lancé (npm start dans le dossier backend).");
    e.statut = 0;
    throw e;
  }

  const donnees = await reponse.json().catch(() => ({}));
  if (!reponse.ok) {
    const e = new Error(donnees.message || "Une erreur est survenue.");
    e.erreurs = donnees.erreurs || {};
    e.statut = reponse.status;
    // Session expirée : on prévient l'application pour revenir à la connexion
    if (reponse.status === 401 && !chemin.startsWith("/auth/")) {
      window.dispatchEvent(new Event("session-expiree"));
    }
    throw e;
  }
  return donnees;
}
