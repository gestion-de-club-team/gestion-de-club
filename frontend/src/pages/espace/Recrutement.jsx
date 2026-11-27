// =============================================================
// Recrutement.jsx : candidatures et campagnes (§7.4).
// Réservé aux recruteurs (admin, président, ressources humaines).
// =============================================================
import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Link, useSearchParams } from "react-router-dom";
import { apiFetch } from "../../api";
import { useFormulaire, ChampTexte, ChampZone, ChampListe } from "../../components/Formulaire";
import { Badge, Chargement, COULEURS, EnTete, Message, Modale } from "../../components/Interface";
import { formatDateCourte, STATUTS_CANDIDATURE, versChampDate } from "../../outils";

function Recrutement() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [campagnes, setCampagnes] = useState([]);
  const [deps, setDeps] = useState([]);
  const [erreur, setErreur] = useState("");
  const [onglet, setOnglet] = useState("candidatures");
  const [edition, setEdition] = useState(null);

  const chargerCampagnes = useCallback(() => apiFetch("/recrutement/campagnes").then(setCampagnes).catch(() => {}), []);
  useEffect(() => {
    chargerCampagnes();
    apiFetch("/organisation/departements").then(setDeps).catch(() => {});
  }, [chargerCampagnes]);
  useEffect(() => {
    apiFetch("/recrutement/candidatures?" + params.toString()).then(setData).catch((e) => setErreur(e.message));
  }, [params]);

  const changer = (cle, valeur) => {
    const p = new URLSearchParams(params);
    if (valeur) p.set(cle, valeur);
    else p.delete(cle);
    setParams(p);
  };
  const compte = data ? Object.fromEntries(data.compteurs.map((c) => [c._id, c.total])) : {};

  return (
    <>
      <EnTete titre="Recrutement" sousTitre="Examinez les candidatures et gérez les campagnes.">
        <div className="onglets" role="tablist">
          <button role="tab" aria-selected={onglet === "candidatures"} className={onglet === "candidatures" ? "onglet actif" : "onglet"} onClick={() => setOnglet("candidatures")}>Candidatures</button>
          <button role="tab" aria-selected={onglet === "campagnes"} className={onglet === "campagnes" ? "onglet actif" : "onglet"} onClick={() => setOnglet("campagnes")}>Campagnes</button>
        </div>
      </EnTete>
      <Message type="erreur" texte={erreur} />

      {onglet === "candidatures" ? (
        <>
          <div className="pastilles-filtres">
            <button className={!params.get("statut") ? "pastille-filtre actif" : "pastille-filtre"} onClick={() => changer("statut", "")}>Toutes</button>
            {Object.entries(STATUTS_CANDIDATURE).map(([k, v]) => (
              <button key={k} className={params.get("statut") === k ? "pastille-filtre actif" : "pastille-filtre"} onClick={() => changer("statut", k)}>
                {v} <span className="compte">{compte[k] || 0}</span>
              </button>
            ))}
          </div>
          <div className="barre-filtres">
            <select className="champ" aria-label="Campagne" value={params.get("campagne") || ""} onChange={(e) => changer("campagne", e.target.value)}>
              <option value="">Toutes les campagnes</option>
              {campagnes.map((c) => <option key={c._id} value={c._id}>{c.titre}</option>)}
            </select>
            <select className="champ" aria-label="Département" value={params.get("departement") || ""} onChange={(e) => changer("departement", e.target.value)}>
              <option value="">Tous les départements</option>
              {deps.map((d) => <option key={d._id} value={d._id}>{d.nom}</option>)}
            </select>
          </div>
          {!data ? <Chargement /> : (
            <div className="carte carte-tableau">
              <table className="tableau">
                <thead><tr><th>Candidat</th><th>Département</th><th>Études</th><th>Reçue le</th><th>Statut</th></tr></thead>
                <tbody>
                  {data.candidatures.length === 0 && <tr><td colSpan="5" className="vide">Aucune candidature.</td></tr>}
                  {data.candidatures.map((c) => (
                    <tr key={c._id}>
                      <td><Link to={"/app/recrutement/" + c._id}><strong>{c.prenom} {c.nom}</strong></Link><span className="sous-ligne">{c.email}</span></td>
                      <td>{c.departementSouhaite ? c.departementSouhaite.nom : "—"}</td>
                      <td>{c.cycle} {c.anneeEtude}</td>
                      <td>{formatDateCourte(c.createdAt)}</td>
                      <td><Badge texte={STATUTS_CANDIDATURE[c.statut]} couleur={COULEURS[c.statut]} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <>
          <button className="bouton bouton-principal" onClick={() => setEdition({})}>+ Nouvelle campagne</button>
          <div className="liste-annonces">
            {campagnes.map((c) => (
              <article key={c._id} className="carte">
                <div className="entete-section">
                  <h2>{c.titre}</h2>
                  <Badge texte={c.statut === "ouverte" ? "Ouverte" : "Fermée"} couleur={c.statut === "ouverte" ? "vert" : "gris"} />
                </div>
                <p className="texte-doux">Du {formatDateCourte(c.dateDebut)} au {formatDateCourte(c.dateFin)} · {c.nombreCandidatures} candidature(s)</p>
                <p className="petit-texte-gauche">Règle d&apos;éligibilité : {c.regleEligibilite}</p>
                <button className="bouton bouton-mini bouton-contour" onClick={() => setEdition(c)}>Modifier</button>
              </article>
            ))}
          </div>
        </>
      )}

      {edition && <FormulaireCampagne campagne={edition} onFermer={() => setEdition(null)} onEnregistre={() => { setEdition(null); chargerCampagnes(); }} />}
    </>
  );
}

function FormulaireCampagne({ campagne, onFermer, onEnregistre }) {
  const nouvelle = !campagne._id;
  const f = useFormulaire({
    titre: campagne.titre || "",
    description: campagne.description || "",
    dateDebut: versChampDate(campagne.dateDebut || new Date()),
    dateFin: versChampDate(campagne.dateFin),
    regleEligibilite: campagne.regleEligibilite || "Être étudiant(e) inscrit(e) dans l'établissement pour l'année universitaire en cours.",
    statut: campagne.statut || "ouverte",
  });
  const envoyer = async (e) => {
    e.preventDefault();
    const corps = { ...f.valeurs, dateFin: f.valeurs.dateFin ? f.valeurs.dateFin + "T23:59:59" : "" };
    const ok = await f.envoyer(() => apiFetch("/recrutement/campagnes" + (nouvelle ? "" : "/" + campagne._id), { method: nouvelle ? "POST" : "PUT", body: corps }));
    if (ok) onEnregistre();
  };
  return (
    <Modale titre={nouvelle ? "Nouvelle campagne" : "Modifier la campagne"} onFermer={onFermer}>
      <form className="formulaire" onSubmit={envoyer} noValidate>
        <Message type={f.message.type} texte={f.message.texte} />
        <ChampTexte f={f} nom="titre" label="Titre" obligatoire maxLength={100} />
        <ChampZone f={f} nom="description" label="Description" maxLength={1000} rows={2} />
        <div className="ligne-2">
          <ChampTexte f={f} nom="dateDebut" label="Début" type="date" obligatoire />
          <ChampTexte f={f} nom="dateFin" label="Fin" type="date" obligatoire />
        </div>
        <ChampZone f={f} nom="regleEligibilite" label="Règle d'éligibilité (affichée au candidat)" obligatoire maxLength={500} rows={2} aide="Ne fixez une limite d'âge que si le règlement du club l'impose (§8.2)." />
        <ChampListe f={f} nom="statut" label="Statut" obligatoire vide={null} options={[{ valeur: "ouverte", texte: "Ouverte" }, { valeur: "fermee", texte: "Fermée" }]} />
        <button className="bouton bouton-principal" disabled={f.enCours}>Enregistrer</button>
      </form>
    </Modale>
  );
}
FormulaireCampagne.propTypes = { campagne: PropTypes.object.isRequired, onFermer: PropTypes.func.isRequired, onEnregistre: PropTypes.func.isRequired };

export default Recrutement;
