// =============================================================
// Organigramme.jsx : bureau exécutif, départements, responsables,
// assistants et membres (§7.5). Vue « organigramme » ou « liste »,
// toutes les deux utilisables sur mobile.
// =============================================================
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../../api";
import { Avatar, Chargement, EnTete, Message } from "../../components/Interface";

const ORDRE = { responsable: 0, assistant: 1, membre: 2 };

function Personne({ p }) {
  return (
    <div className={"personne personne-" + p.niveau}>
      <Avatar prenom={p.prenom} nom={p.nom} />
      <div>
        <strong>{p.prenom} {p.nom}</strong>
        <span>{p.poste}</span>
      </div>
    </div>
  );
}

function Organigramme() {
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState("");
  const [vue, setVue] = useState("arbre");

  useEffect(() => {
    apiFetch("/organisation/organigramme").then(setData).catch((e) => setErreur(e.message));
  }, []);

  if (erreur) return <Message type="erreur" texte={erreur} />;
  if (!data) return <Chargement />;

  return (
    <>
      <EnTete titre="Organigramme" sousTitre={data.mandat ? "Mandat " + data.mandat.libelle : "Aucun mandat en cours"}>
        <div className="onglets" role="tablist">
          <button role="tab" aria-selected={vue === "arbre"} className={vue === "arbre" ? "onglet actif" : "onglet"} onClick={() => setVue("arbre")}>Organigramme</button>
          <button role="tab" aria-selected={vue === "liste"} className={vue === "liste" ? "onglet actif" : "onglet"} onClick={() => setVue("liste")}>Liste</button>
        </div>
      </EnTete>

      {vue === "arbre" ? (
        <div className="organigramme">
          <div className="org-bureau">
            <p className="org-titre">Bureau exécutif</p>
            <div className="org-personnes">
              {data.bureau.length === 0 ? <p className="vide">Bureau non renseigné.</p> : data.bureau.map((p) => <Personne key={p._id + p.poste} p={p} />)}
            </div>
          </div>
          <div className="org-trait" aria-hidden="true" />
          <div className="org-departements">
            {data.departements.map((d) => {
              const personnes = [...d.personnes].sort((a, b) => ORDRE[a.niveau] - ORDRE[b.niveau]);
              return (
                <div className="org-departement" key={d._id}>
                  <Link to={"/app/departements/" + d._id} className="org-titre">{d.nom}</Link>
                  {personnes.length === 0 ? <p className="vide">Aucun membre.</p> : personnes.map((p) => <Personne key={p._id + p.poste} p={p} />)}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="carte carte-tableau">
          <table className="tableau">
            <thead><tr><th>Nom</th><th>Fonction</th><th>Département</th></tr></thead>
            <tbody>
              {data.bureau.map((p) => <tr key={"b" + p._id + p.poste}><td>{p.prenom} {p.nom}</td><td>{p.poste}</td><td>Bureau exécutif</td></tr>)}
              {data.departements.flatMap((d) =>
                [...d.personnes].sort((a, b) => ORDRE[a.niveau] - ORDRE[b.niveau]).map((p) => (
                  <tr key={d._id + p._id + p.poste}><td>{p.prenom} {p.nom}</td><td>{p.poste}</td><td>{d.nom}</td></tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default Organigramme;
