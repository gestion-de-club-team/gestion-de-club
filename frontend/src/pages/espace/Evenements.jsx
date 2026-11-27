// Evenements.jsx : tous les événements (publics et réservés aux membres)
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../../api";
import { useAuth } from "../../contextes/AuthContext";
import CarteEvenement from "../../components/CarteEvenement";
import FormulaireEvenement from "../../components/FormulaireEvenement";
import { Chargement, EnTete, Message } from "../../components/Interface";

function Evenements() {
  const { droits } = useAuth();
  const navigate = useNavigate();
  const [liste, setListe] = useState(null);
  const [periode, setPeriode] = useState("a_venir");
  const [erreur, setErreur] = useState("");
  const [creation, setCreation] = useState(false);

  const charger = useCallback(() => {
    apiFetch("/evenements?periode=" + periode).then((l) => setListe(periode === "passes" ? l.reverse() : l)).catch((e) => setErreur(e.message));
  }, [periode]);
  useEffect(charger, [charger]);

  return (
    <>
      <EnTete titre="Événements" sousTitre="Inscrivez-vous aux activités du club.">
        <div className="onglets" role="tablist">
          <button role="tab" aria-selected={periode === "a_venir"} className={periode === "a_venir" ? "onglet actif" : "onglet"} onClick={() => setPeriode("a_venir")}>À venir</button>
          <button role="tab" aria-selected={periode === "passes"} className={periode === "passes" ? "onglet actif" : "onglet"} onClick={() => setPeriode("passes")}>Passés</button>
        </div>
        {droits.gererEvenements && <button className="bouton bouton-principal" onClick={() => setCreation(true)}>+ Nouvel événement</button>}
      </EnTete>
      <Message type="erreur" texte={erreur} />
      {!liste ? <Chargement /> : liste.length === 0 ? <p className="vide">Aucun événement.</p> : (
        <div className="grille-3">
          {liste.map((e) => <CarteEvenement key={e._id} evenement={e} lien={"/app/evenements/" + e._id} />)}
        </div>
      )}
      {creation && <FormulaireEvenement onFermer={() => setCreation(false)} onEnregistre={(ev) => navigate("/app/evenements/" + ev._id)} />}
    </>
  );
}

export default Evenements;
