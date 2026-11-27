// =============================================================
// Departements.jsx : liste des départements. L'administrateur peut
// créer, renommer, désactiver, archiver (§4.3) — on ne supprime
// définitivement qu'un département jamais utilisé.
// =============================================================
import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../../api";
import { useAuth } from "../../contextes/AuthContext";
import { useFormulaire, ChampTexte, ChampZone, CaseACocher } from "../../components/Formulaire";
import { Badge, Chargement, EnTete, Message, Modale } from "../../components/Interface";
import PropTypes from "prop-types";

const LIBELLES = { actif: "Actif", desactive: "Désactivé", archive: "Archivé" };
const COULEURS_STATUT = { actif: "vert", desactive: "orange", archive: "gris" };

function Departements() {
  const { droits } = useAuth();
  const [liste, setListe] = useState(null);
  const [message, setMessage] = useState({ type: "info", texte: "" });
  const [edition, setEdition] = useState(null); // null = fermé, {} = nouveau, {...} = modifier

  const charger = useCallback(() => {
    apiFetch("/organisation/departements").then(setListe).catch((e) => setMessage({ type: "erreur", texte: e.message }));
  }, []);
  useEffect(charger, [charger]);

  const changerStatut = async (d, statut) => {
    const texte = { actif: "réactiver", desactive: "désactiver", archive: "archiver" }[statut];
    if (!window.confirm(`Voulez-vous ${texte} le département « ${d.nom} » ? ${statut !== "actif" ? "Il sera retiré du formulaire de candidature." : ""}`)) return;
    try {
      await apiFetch(`/organisation/departements/${d._id}/statut`, { method: "PUT", body: { statut } });
      setMessage({ type: "succes", texte: "Statut modifié." });
      charger();
    } catch (e) {
      setMessage({ type: "erreur", texte: e.message });
    }
  };

  const supprimer = async (d) => {
    if (!window.confirm(`Supprimer définitivement « ${d.nom} » ? Cette action est irréversible.`)) return;
    try {
      await apiFetch(`/organisation/departements/${d._id}`, { method: "DELETE" });
      setMessage({ type: "succes", texte: "Département supprimé." });
      charger();
    } catch (e) {
      setMessage({ type: "erreur", texte: e.message });
    }
  };

  if (!liste) return <Chargement />;

  return (
    <>
      <EnTete titre="Départements" sousTitre="Les équipes du club et leurs missions.">
        {droits.administrer && <button className="bouton bouton-principal" onClick={() => setEdition({})}>+ Nouveau département</button>}
      </EnTete>
      <Message type={message.type} texte={message.texte} />

      <div className="grille-3">
        {liste.map((d) => (
          <article key={d._id} className={"carte carte-departement" + (d.statut !== "actif" ? " inactif" : "")}>
            <div className="entete-section">
              <h2><Link to={"/app/departements/" + d._id}>{d.nom}</Link></h2>
              <Badge texte={LIBELLES[d.statut]} couleur={COULEURS_STATUT[d.statut]} />
            </div>
            <p className="texte-doux">{d.description || "Pas de description."}</p>
            <p className="petit-texte-gauche">
              {d.nombreMembres} membre(s) · {d.recrutementOuvert ? "Recrute" : "Ne recrute pas"}{d.gereRecrutement && " · Gère le recrutement"}
            </p>
            {droits.administrer && (
              <div className="actions">
                <button className="bouton bouton-mini bouton-contour" onClick={() => setEdition(d)}>Modifier</button>
                {d.statut === "actif" ? (
                  <button className="bouton bouton-mini bouton-contour" onClick={() => changerStatut(d, "desactive")}>Désactiver</button>
                ) : (
                  <button className="bouton bouton-mini bouton-vert" onClick={() => changerStatut(d, "actif")}>Réactiver</button>
                )}
                {d.statut !== "archive" && <button className="bouton bouton-mini bouton-contour" onClick={() => changerStatut(d, "archive")}>Archiver</button>}
                <button className="bouton bouton-mini bouton-rouge" onClick={() => supprimer(d)}>Supprimer</button>
              </div>
            )}
          </article>
        ))}
      </div>

      {edition && (
        <FormulaireDepartement
          departement={edition}
          onFermer={() => setEdition(null)}
          onEnregistre={() => {
            setEdition(null);
            setMessage({ type: "succes", texte: "Département enregistré." });
            charger();
          }}
        />
      )}
    </>
  );
}

function FormulaireDepartement({ departement, onFermer, onEnregistre }) {
  const nouveau = !departement._id;
  const f = useFormulaire({
    nom: departement.nom || "",
    description: departement.description || "",
    recrutementOuvert: nouveau ? true : departement.recrutementOuvert,
    gereRecrutement: Boolean(departement.gereRecrutement),
    ordre: departement.ordre ?? 0,
  });
  const envoyer = async (e) => {
    e.preventDefault();
    const ok = await f.envoyer(() =>
      apiFetch("/organisation/departements" + (nouveau ? "" : "/" + departement._id), { method: nouveau ? "POST" : "PUT", body: f.valeurs })
    );
    if (ok) onEnregistre();
  };
  return (
    <Modale titre={nouveau ? "Nouveau département" : "Modifier le département"} onFermer={onFermer}>
      <form className="formulaire" onSubmit={envoyer} noValidate>
        <Message type={f.message.type} texte={f.message.texte} />
        <ChampTexte f={f} nom="nom" label="Nom" obligatoire maxLength={60} />
        <ChampZone f={f} nom="description" label="Description / missions" maxLength={1000} rows={3} />
        <ChampTexte f={f} nom="ordre" label="Ordre d'affichage" type="number" min={0} max={999} />
        <CaseACocher f={f} nom="recrutementOuvert">Ouvert au recrutement (apparaît dans le formulaire de candidature)</CaseACocher>
        <CaseACocher f={f} nom="gereRecrutement">Ce département traite les candidatures (ex : Ressources humaines)</CaseACocher>
        {nouveau && <p className="aide">Les postes « Responsable », « Assistant » et « Membre » seront créés automatiquement.</p>}
        <div className="boutons-ligne">
          <button className="bouton bouton-principal" disabled={f.enCours}>Enregistrer</button>
          <button type="button" className="bouton bouton-discret" onClick={onFermer}>Annuler</button>
        </div>
      </form>
    </Modale>
  );
}

FormulaireDepartement.propTypes = { departement: PropTypes.object.isRequired, onFermer: PropTypes.func.isRequired, onEnregistre: PropTypes.func.isRequired };

export default Departements;
