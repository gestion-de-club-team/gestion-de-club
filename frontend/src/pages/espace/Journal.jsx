// Journal.jsx : journal d'audit (RG-12) — qui a fait quoi, quand.
import { useEffect, useState } from "react";
import { apiFetch } from "../../api";
import { Chargement, EnTete, Message, Pagination } from "../../components/Interface";
import { formatDateHeure } from "../../outils";

const FAMILLES = {
  "": "Toutes les actions",
  connexion: "Connexions",
  compte: "Comptes",
  membre: "Membres (statut, rôle)",
  affectation: "Affectations",
  candidature: "Candidatures",
  club: "Configuration du club",
  mandat: "Mandats",
  departement: "Départements",
  poste: "Postes",
  evenement: "Événements",
  annonce: "Annonces",
};

function Journal() {
  const [data, setData] = useState(null);
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    apiFetch(`/journal?page=${page}&action=${action}`).then(setData).catch((e) => setErreur(e.message));
  }, [page, action]);

  return (
    <>
      <EnTete titre="Journal d'audit" sousTitre="Les opérations sensibles enregistrées (sans mot de passe ni jeton)." />
      <div className="barre-filtres">
        <select className="champ" aria-label="Type d'action" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
          {Object.entries(FAMILLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <Message type="erreur" texte={erreur} />
      {!data ? <Chargement /> : (
        <>
          <div className="carte carte-tableau">
            <table className="tableau tableau-compact">
              <thead><tr><th>Date</th><th>Qui</th><th>Action</th><th>Détail</th><th>IP</th></tr></thead>
              <tbody>
                {data.lignes.length === 0 && <tr><td colSpan="5" className="vide">Aucune ligne.</td></tr>}
                {data.lignes.map((l) => (
                  <tr key={l._id}>
                    <td>{formatDateHeure(l.date)}</td>
                    <td>{l.acteur ? `${l.acteur.prenom} ${l.acteur.nom}` : l.acteurLibelle || "Visiteur"}</td>
                    <td><code>{l.action}</code></td>
                    <td>{l.resume}</td>
                    <td className="texte-doux">{l.ip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
    </>
  );
}

export default Journal;
