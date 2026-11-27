// =============================================================
// Annonces.jsx : annonces générales ou ciblées (§7.10).
// On publie seulement là où on en a le droit ; pas de suppression :
// on archive (RG-11).
// =============================================================
import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { apiFetch } from "../../api";
import { useAuth } from "../../contextes/AuthContext";
import { useFormulaire, ChampTexte, ChampZone, ChampListe, CaseACocher } from "../../components/Formulaire";
import { Badge, Chargement, EnTete, Message, Modale } from "../../components/Interface";
import { AUDIENCES, formatDate } from "../../outils";

function Annonces() {
  const { droits } = useAuth();
  const [liste, setListe] = useState(null);
  const [archives, setArchives] = useState(false);
  const [erreur, setErreur] = useState("");
  const [edition, setEdition] = useState(null);

  const peutPublier = droits.annonceGenerale || droits.gere.length > 0 || droits.assiste.length > 0;
  const charger = useCallback(() => {
    apiFetch("/annonces" + (archives ? "?archives=1" : "")).then(setListe).catch((e) => setErreur(e.message));
  }, [archives]);
  useEffect(charger, [charger]);

  const archiver = async (a) => {
    if (!window.confirm(a.statut === "archivee" ? "Republier cette annonce ?" : "Archiver cette annonce ? Elle ne sera plus affichée.")) return;
    try {
      await apiFetch(`/annonces/${a._id}/archiver`, { method: "PUT" });
      charger();
    } catch (e) {
      setErreur(e.message);
    }
  };

  return (
    <>
      <EnTete titre="Annonces" sousTitre="Les informations du bureau et des départements.">
        <label className="case case-petite"><input type="checkbox" checked={archives} onChange={(e) => setArchives(e.target.checked)} /> <span>Afficher les archives</span></label>
        {peutPublier && <button className="bouton bouton-principal" onClick={() => setEdition({})}>+ Publier une annonce</button>}
      </EnTete>
      <Message type="erreur" texte={erreur} />
      {!liste ? <Chargement /> : liste.length === 0 ? <p className="vide">Aucune annonce.</p> : (
        <div className="liste-annonces">
          {liste.map((a) => (
            <article key={a._id} className={"carte annonce" + (a.importante ? " importante" : "") + (a.statut === "archivee" ? " inactif" : "")}>
              <div className="etiquettes">
                {a.importante && <Badge texte="📌 Important" couleur="orange" />}
                <Badge texte={a.audience === "departement" && a.departement ? a.departement.nom : AUDIENCES[a.audience]} couleur={a.audience === "public" ? "bleu" : "gris"} />
                {a.statut === "archivee" && <Badge texte="Archivée" couleur="gris" />}
              </div>
              <h2>{a.titre}</h2>
              <p className="texte-paragraphes">{a.contenu}</p>
              <div className="entete-section">
                <p className="annonce-meta">Publiée le {formatDate(a.publieeLe)}{a.auteur && ` par ${a.auteur.prenom} ${a.auteur.nom}`}</p>
                {a.peutModifier && (
                  <div className="actions">
                    <button className="bouton bouton-mini bouton-contour" onClick={() => setEdition(a)}>Modifier</button>
                    <button className="bouton bouton-mini bouton-contour" onClick={() => archiver(a)}>{a.statut === "archivee" ? "Republier" : "Archiver"}</button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {edition && <FormulaireAnnonce annonce={edition} onFermer={() => setEdition(null)} onEnregistre={() => { setEdition(null); charger(); }} />}
    </>
  );
}

function FormulaireAnnonce({ annonce, onFermer, onEnregistre }) {
  const { droits } = useAuth();
  const [deps, setDeps] = useState([]);
  const nouvelle = !annonce._id;
  const f = useFormulaire({
    titre: annonce.titre || "",
    contenu: annonce.contenu || "",
    audience: annonce.audience || (droits.annonceGenerale ? "membres" : "departement"),
    departement: annonce.departement ? annonce.departement._id : "",
    importante: Boolean(annonce.importante),
  });

  useEffect(() => {
    apiFetch("/organisation/departements").then((l) =>
      setDeps(l.filter((d) => d.statut === "actif" && (droits.annonceGenerale || droits.gere.includes(d._id) || droits.assiste.includes(d._id))))
    );
  }, [droits]);

  const audiences = droits.annonceGenerale ? Object.entries(AUDIENCES) : [["departement", AUDIENCES.departement]];
  const envoyer = async (e) => {
    e.preventDefault();
    const ok = await f.envoyer(() => apiFetch("/annonces" + (nouvelle ? "" : "/" + annonce._id), { method: nouvelle ? "POST" : "PUT", body: f.valeurs }));
    if (ok) onEnregistre();
  };

  return (
    <Modale titre={nouvelle ? "Publier une annonce" : "Modifier l'annonce"} onFermer={onFermer}>
      <form className="formulaire" onSubmit={envoyer} noValidate>
        <Message type={f.message.type} texte={f.message.texte} />
        <ChampTexte f={f} nom="titre" label="Titre" obligatoire maxLength={120} />
        <ChampZone f={f} nom="contenu" label="Message" obligatoire maxLength={5000} rows={6} />
        <div className="ligne-2">
          <ChampListe f={f} nom="audience" label="Destinataires" obligatoire vide={null} options={audiences.map(([k, v]) => ({ valeur: k, texte: v }))} />
          {f.valeurs.audience === "departement" && <ChampListe f={f} nom="departement" label="Département" obligatoire options={deps.map((d) => ({ valeur: d._id, texte: d.nom }))} />}
        </div>
        {f.valeurs.audience === "public" && <p className="aide">Elle apparaîtra dans « Actualités » sur le site public.</p>}
        <CaseACocher f={f} nom="importante">Annonce importante (affichée en premier)</CaseACocher>
        <button className="bouton bouton-principal" disabled={f.enCours}>{nouvelle ? "Publier" : "Enregistrer"}</button>
      </form>
    </Modale>
  );
}
FormulaireAnnonce.propTypes = { annonce: PropTypes.object.isRequired, onFermer: PropTypes.func.isRequired, onEnregistre: PropTypes.func.isRequired };

export default Annonces;
