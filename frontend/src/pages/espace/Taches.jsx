// =============================================================
// Taches.jsx : liste ou tableau Kanban des tâches (§7.6), avec
// filtres et alertes de retard.
// =============================================================
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiFetch } from "../../api";
import { useAuth } from "../../contextes/AuthContext";
import FormulaireTache from "../../components/FormulaireTache";
import { Badge, Chargement, COULEURS, EnTete, Message } from "../../components/Interface";
import { formatDateCourte, PRIORITES, STATUTS_TACHE } from "../../outils";

const COLONNES = ["a_faire", "en_cours", "a_valider", "bloquee", "terminee"];

function Taches() {
  const { droits } = useAuth();
  const [params, setParams] = useSearchParams();
  const [taches, setTaches] = useState(null);
  const [deps, setDeps] = useState([]);
  const [erreur, setErreur] = useState("");
  const [vue, setVue] = useState("kanban");
  const [message, setMessage] = useState("");

  const peutCreer = droits.gestionTransversale || droits.gere.length > 0 || droits.assiste.length > 0;
  const nouvelle = params.get("nouvelle") === "1";

  const charger = useCallback(() => {
    const p = new URLSearchParams(params);
    p.delete("nouvelle");
    apiFetch("/taches?" + p).then(setTaches).catch((e) => setErreur(e.message));
  }, [params]);
  useEffect(charger, [charger]);
  useEffect(() => {
    apiFetch("/organisation/departements").then(setDeps).catch(() => {});
  }, []);

  const changer = (cle, valeur) => {
    const p = new URLSearchParams(params);
    if (valeur) p.set(cle, valeur);
    else p.delete(cle);
    setParams(p);
  };

  const maintenant = new Date();
  const enRetard = (t) => new Date(t.echeance) < maintenant && !["terminee", "annulee"].includes(t.statut);

  const Carte = ({ t }) => (
    <Link to={"/app/taches/" + t._id} className={"carte-tache" + (enRetard(t) ? " en-retard" : "")}>
      <strong>{t.titre}</strong>
      <span className="sous-ligne">{t.responsable ? `${t.responsable.prenom} ${t.responsable.nom}` : ""} · {t.departement && t.departement.nom}</span>
      <span className="carte-tache-pied">
        <Badge texte={PRIORITES[t.priorite]} couleur={COULEURS[t.priorite]} />
        <span className={enRetard(t) ? "texte-rouge" : "texte-doux"}>{enRetard(t) ? "⚠ " : "📅 "}{formatDateCourte(t.echeance)}</span>
      </span>
    </Link>
  );

  return (
    <>
      <EnTete titre="Tâches" sousTitre={droits.vueGlobale ? "Toutes les tâches du club." : peutCreer ? "Les tâches de vos départements et les vôtres." : "Les tâches qui vous sont attribuées."}>
        <div className="onglets" role="tablist">
          <button role="tab" aria-selected={vue === "kanban"} className={vue === "kanban" ? "onglet actif" : "onglet"} onClick={() => setVue("kanban")}>Kanban</button>
          <button role="tab" aria-selected={vue === "liste"} className={vue === "liste" ? "onglet actif" : "onglet"} onClick={() => setVue("liste")}>Liste</button>
        </div>
        {peutCreer && <button className="bouton bouton-principal" onClick={() => changer("nouvelle", "1")}>+ Nouvelle tâche</button>}
      </EnTete>
      <Message type="erreur" texte={erreur} />
      <Message type="succes" texte={message} />

      <div className="barre-filtres">
        <label className="case case-petite"><input type="checkbox" checked={params.get("responsable") === "moi"} onChange={(e) => changer("responsable", e.target.checked ? "moi" : "")} /> <span>Seulement mes tâches</span></label>
        <label className="case case-petite"><input type="checkbox" checked={params.get("retard") === "1"} onChange={(e) => changer("retard", e.target.checked ? "1" : "")} /> <span>En retard</span></label>
        <select className="champ" aria-label="Département" value={params.get("departement") || ""} onChange={(e) => changer("departement", e.target.value)}>
          <option value="">Tous les départements</option>
          {deps.map((d) => <option key={d._id} value={d._id}>{d.nom}</option>)}
        </select>
        {vue === "liste" && (
          <select className="champ" aria-label="Statut" value={params.get("statut") || ""} onChange={(e) => changer("statut", e.target.value)}>
            <option value="">Tous les statuts</option>
            {Object.entries(STATUTS_TACHE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        )}
      </div>

      {!taches ? <Chargement /> : vue === "kanban" ? (
        <div className="kanban">
          {COLONNES.map((col) => {
            const liste = taches.filter((t) => t.statut === col);
            return (
              <section key={col} className="kanban-colonne">
                <h2>{STATUTS_TACHE[col]} <span className="compte">{liste.length}</span></h2>
                {liste.length === 0 ? <p className="kanban-vide">—</p> : liste.map((t) => <Carte key={t._id} t={t} />)}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="carte carte-tableau">
          <table className="tableau">
            <thead><tr><th>Tâche</th><th>Responsable</th><th>Priorité</th><th>Échéance</th><th>Statut</th></tr></thead>
            <tbody>
              {taches.length === 0 && <tr><td colSpan="5" className="vide">Aucune tâche.</td></tr>}
              {taches.map((t) => (
                <tr key={t._id} className={enRetard(t) ? "ligne-retard" : ""}>
                  <td><Link to={"/app/taches/" + t._id}><strong>{t.titre}</strong></Link><span className="sous-ligne">{t.departement && t.departement.nom}</span></td>
                  <td>{t.responsable ? `${t.responsable.prenom} ${t.responsable.nom}` : "—"}</td>
                  <td><Badge texte={PRIORITES[t.priorite]} couleur={COULEURS[t.priorite]} /></td>
                  <td>{formatDateCourte(t.echeance)}{enRetard(t) && <span className="sous-ligne texte-rouge">⚠ en retard</span>}</td>
                  <td><Badge texte={STATUTS_TACHE[t.statut]} couleur={COULEURS[t.statut]} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {nouvelle && peutCreer && (
        <FormulaireTache
          departementInitial={params.get("departement") || ""}
          onFermer={() => changer("nouvelle", "")}
          onEnregistre={() => {
            setMessage("Tâche créée. La personne responsable a été notifiée.");
            changer("nouvelle", "");
          }}
        />
      )}
    </>
  );
}

export default Taches;
