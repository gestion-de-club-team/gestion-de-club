// EvenementsPublics.jsx : les événements publics (§7.1)
import { useEffect, useState } from "react";
import { apiFetch } from "../../api";
import CarteEvenement from "../../components/CarteEvenement";
import { Chargement, Message } from "../../components/Interface";
import { estPasse } from "../../outils";

function EvenementsPublics() {
  const [evenements, setEvenements] = useState(null);
  const [erreur, setErreur] = useState("");
  const [periode, setPeriode] = useState("a_venir");

  useEffect(() => {
    apiFetch("/evenements/publics").then(setEvenements).catch((e) => setErreur(e.message));
  }, []);

  const liste = (evenements || []).filter((e) => (periode === "a_venir" ? !estPasse(e.dateFin) : estPasse(e.dateFin)));
  if (periode === "passes") liste.reverse();

  return (
    <div className="conteneur">
      <div className="entete-page">
        <h1>Événements</h1>
        <p>Ateliers, formations, hackathons et conférences ouverts au public.</p>
      </div>
      <div className="onglets" role="tablist">
        <button role="tab" aria-selected={periode === "a_venir"} className={periode === "a_venir" ? "onglet actif" : "onglet"} onClick={() => setPeriode("a_venir")}>À venir</button>
        <button role="tab" aria-selected={periode === "passes"} className={periode === "passes" ? "onglet actif" : "onglet"} onClick={() => setPeriode("passes")}>Passés</button>
      </div>
      <Message type="erreur" texte={erreur} />
      {!evenements ? (
        <Chargement />
      ) : liste.length === 0 ? (
        <p className="vide">Aucun événement dans cette catégorie.</p>
      ) : (
        <div className="grille-3 marge-haut">
          {liste.map((e) => <CarteEvenement key={e._id} evenement={e} lien={"/evenements/" + e._id} />)}
        </div>
      )}
    </div>
  );
}

export default EvenementsPublics;
