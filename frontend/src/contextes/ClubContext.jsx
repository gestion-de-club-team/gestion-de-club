// =============================================================
// ClubContext.jsx : les informations publiques du club (nom, logo,
// bureau, départements...). Elles viennent des Paramètres : rien
// n'est écrit « en dur » dans le code (§2 et §3).
// =============================================================
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { apiFetch } from "../api";

const ClubContext = createContext(null);

export function ClubProvider({ children }) {
  const [infos, setInfos] = useState(null); // null = pas encore chargé
  const [erreur, setErreur] = useState("");

  const recharger = useCallback(() => {
    apiFetch("/club/public")
      .then((data) => {
        setInfos(data);
        setErreur("");
      })
      .catch((err) => setErreur(err.message));
  }, []);

  useEffect(() => {
    recharger();
  }, [recharger]);

  const club = infos && infos.club ? infos.club : null;
  const nom = club ? club.nomOfficiel : infos && infos.nomOfficiel ? infos.nomOfficiel : "Gestion de Club";

  return (
    <ClubContext.Provider value={{ infos, club, nom, erreur, recharger }}>{children}</ClubContext.Provider>
  );
}

ClubProvider.propTypes = { children: PropTypes.node.isRequired };

export function useClub() {
  return useContext(ClubContext);
}
