// =============================================================
// AuthContext.jsx : qui est connecté, et avec quels droits ?
//
// Les « droits » viennent du serveur (calculés à partir des postes).
// Le frontend s'en sert UNIQUEMENT pour afficher ou cacher des menus :
// le serveur revérifie tout à chaque requête (§5.2).
// =============================================================
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { apiFetch } from "../api";

const AuthContext = createContext(null);

// Session « vide » = personne n'est connecté
const SESSION_VIDE = { user: null, droits: {}, affectations: [] };

export function AuthProvider({ children }) {
  const [session, setSession] = useState(SESSION_VIDE);
  const [chargement, setChargement] = useState(true);
  const [expiree, setExpiree] = useState(false);

  // Demande au serveur « qui suis-je ? » (le cookie est envoyé automatiquement)
  const recharger = useCallback(async () => {
    try {
      const data = await apiFetch("/auth/moi");
      setSession(data.user ? data : SESSION_VIDE);
    } catch {
      setSession(SESSION_VIDE);
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    recharger();
    // Si une requête répond 401, la session a expiré
    const surExpiration = () => {
      setSession(SESSION_VIDE);
      setExpiree(true);
    };
    window.addEventListener("session-expiree", surExpiration);
    return () => window.removeEventListener("session-expiree", surExpiration);
  }, [recharger]);

  const connecter = (data) => {
    setExpiree(false);
    setSession(data);
  };

  const deconnecter = async () => {
    await apiFetch("/auth/deconnexion", { method: "POST" }).catch(() => {});
    setSession(SESSION_VIDE);
  };

  const valeur = {
    user: session.user,
    droits: session.droits || {},
    affectations: session.affectations || [],
    estConnecte: Boolean(session.user),
    chargement,
    sessionExpiree: expiree,
    connecter,
    deconnecter,
    recharger,
  };
  return <AuthContext.Provider value={valeur}>{children}</AuthContext.Provider>;
}

AuthProvider.propTypes = { children: PropTypes.node.isRequired };

export function useAuth() {
  return useContext(AuthContext);
}
