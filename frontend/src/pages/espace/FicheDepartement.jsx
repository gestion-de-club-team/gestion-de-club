// =============================================================
// FicheDepartement.jsx : responsable, assistants, participants et
// tâches du département (§13 « Fiche département »).
// =============================================================
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../../api";
import { Avatar, Badge, Chargement, EnTete, Message } from "../../components/Interface";
import { NIVEAUX_POSTE, STATUTS_TACHE } from "../../outils";

const ORDRE = { responsable: 0, assistant: 1, membre: 2 };

function FicheDepartement() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    setData(null);
    apiFetch("/organisation/departements/" + id).then(setData).catch((e) => setErreur(e.message));
  }, [id]);

  if (erreur) return <Message type="erreur" texte={erreur} />;
  if (!data) return <Chargement />;
  const { departement: d, membres, taches, peutAider } = data;
  const compte = Object.fromEntries(taches.map((t) => [t._id, t.total]));
  const tries = [...membres].sort((a, b) => ORDRE[a.niveau] - ORDRE[b.niveau]);

  return (
    <>
      <Link to="/app/departements" className="lien-retour">← Départements</Link>
      <EnTete titre={d.nom} sousTitre={d.description}>
        {peutAider && <Link to={"/app/taches?nouvelle=1&departement=" + d._id} className="bouton bouton-principal">+ Nouvelle tâche</Link>}
      </EnTete>

      <div className="grille-2-1">
        <section className="carte carte-tableau">
          <h2 className="titre-carte">Membres ({membres.length})</h2>
          <table className="tableau">
            <thead><tr><th>Membre</th><th>Fonction</th><th>Niveau</th></tr></thead>
            <tbody>
              {tries.length === 0 && <tr><td colSpan="3" className="vide">Aucun membre dans ce département.</td></tr>}
              {tries.map((m) => (
                <tr key={m.affectationId}>
                  <td>
                    <div className="cellule-personne">
                      <Avatar prenom={m.prenom} nom={m.nom} />
                      <div>
                        <strong>{m.prenom} {m.nom}</strong>
                        {m.email && <span className="sous-ligne">{m.email}</span>}
                      </div>
                    </div>
                  </td>
                  <td>{m.poste}{m.estPrincipale && <span className="sous-ligne">Affectation principale</span>}</td>
                  <td><Badge texte={NIVEAUX_POSTE[m.niveau]} couleur={m.niveau === "responsable" ? "violet" : m.niveau === "assistant" ? "bleu" : "gris"} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="carte">
          <h2>Tâches du département</h2>
          {Object.entries(STATUTS_TACHE).map(([cle, libelle]) => (
            <div key={cle} className="ligne-cle-valeur"><span>{libelle}</span><strong>{compte[cle] || 0}</strong></div>
          ))}
          <Link to={"/app/taches?departement=" + d._id} className="bouton bouton-contour bouton-large marge-haut">Voir les tâches</Link>
        </section>
      </div>
    </>
  );
}

export default FicheDepartement;
