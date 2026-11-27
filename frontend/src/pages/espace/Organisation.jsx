// =============================================================
// Organisation.jsx : catalogue des postes (§4.3) et attribution des
// fonctions aux membres (affectations). Réservé à l'administrateur.
// =============================================================
import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { useSearchParams, Link } from "react-router-dom";
import { apiFetch } from "../../api";
import { useFormulaire, ChampTexte, ChampZone, ChampListe, CaseACocher } from "../../components/Formulaire";
import { Badge, Chargement, EnTete, Message, Modale } from "../../components/Interface";
import { NIVEAUX_POSTE } from "../../outils";

const CLES = { "": "Aucun droit particulier", president: "Président(e)", vice_president: "Vice-président(e)", secretaire_general: "Secrétaire général(e)", conseiller: "Conseiller / Advisor" };

function Organisation() {
  const [params] = useSearchParams();
  const [postes, setPostes] = useState(null);
  const [deps, setDeps] = useState([]);
  const [message, setMessage] = useState({ type: "info", texte: "" });
  const [edition, setEdition] = useState(null);
  const [affecter, setAffecter] = useState(params.get("membre") ? { membre: params.get("membre") } : null);

  const charger = useCallback(() => {
    apiFetch("/organisation/postes").then(setPostes).catch((e) => setMessage({ type: "erreur", texte: e.message }));
    apiFetch("/organisation/departements").then(setDeps).catch(() => {});
  }, []);
  useEffect(charger, [charger]);

  if (!postes) return <Chargement />;
  const groupes = [{ _id: null, nom: "Bureau exécutif" }, ...deps];

  return (
    <>
      <EnTete titre="Postes et affectations" sousTitre="Le catalogue des fonctions du club et leurs titulaires (mandat en cours).">
        <button className="bouton bouton-contour" onClick={() => setEdition({})}>+ Nouveau poste</button>
        <button className="bouton bouton-principal" onClick={() => setAffecter({})}>+ Attribuer une fonction</button>
      </EnTete>
      <Message type={message.type} texte={message.texte} />

      {groupes.map((g) => {
        const liste = postes.filter((p) => (p.departement ? p.departement._id : null) === g._id);
        if (liste.length === 0) return null;
        return (
          <section key={g._id || "bureau"} className="carte carte-tableau marge-bas">
            <h2 className="titre-carte">{g.nom} {g.statut && g.statut !== "actif" && <Badge texte={g.statut} couleur="gris" />}</h2>
            <table className="tableau">
              <thead><tr><th>Poste</th><th>Niveau</th><th>Titulaires</th><th></th></tr></thead>
              <tbody>
                {liste.map((p) => (
                  <tr key={p._id} className={p.actif ? "" : "ligne-passee"}>
                    <td><strong>{p.titre}</strong>{p.cle && <span className="sous-ligne">Droits : {CLES[p.cle]}</span>}</td>
                    <td><Badge texte={NIVEAUX_POSTE[p.niveau]} couleur={p.niveau === "bureau" ? "violet" : p.niveau === "responsable" ? "bleu" : "gris"} /></td>
                    <td>{p.titulaires} / {p.maxTitulaires === 0 ? "∞" : p.maxTitulaires}</td>
                    <td className="actions">
                      <button className="bouton bouton-mini bouton-contour" onClick={() => setEdition(p)}>Modifier</button>
                      <Link className="bouton bouton-mini bouton-discret" to={"/app/membres?poste=" + p._id}>Titulaires</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })}

      {edition && <FormulairePoste poste={edition} deps={deps} onFermer={() => setEdition(null)} onEnregistre={() => { setEdition(null); setMessage({ type: "succes", texte: "Poste enregistré." }); charger(); }} />}
      {affecter && <FormulaireAffectation initial={affecter} postes={postes} onFermer={() => setAffecter(null)} onEnregistre={() => { setAffecter(null); setMessage({ type: "succes", texte: "Fonction attribuée. Le membre a été notifié." }); charger(); }} />}
    </>
  );
}

function FormulairePoste({ poste, deps, onFermer, onEnregistre }) {
  const nouveau = !poste._id;
  const f = useFormulaire({
    titre: poste.titre || "",
    description: poste.description || "",
    niveau: poste.niveau || "membre",
    cle: poste.cle || "",
    departement: poste.departement ? poste.departement._id : "",
    maxTitulaires: poste.maxTitulaires ?? 1,
    actif: poste.actif !== false,
  });
  const envoyer = async (e) => {
    e.preventDefault();
    if (await f.envoyer(() => apiFetch("/organisation/postes" + (nouveau ? "" : "/" + poste._id), { method: nouveau ? "POST" : "PUT", body: f.valeurs }))) onEnregistre();
  };
  return (
    <Modale titre={nouveau ? "Nouveau poste" : "Modifier le poste"} onFermer={onFermer}>
      <form className="formulaire" onSubmit={envoyer} noValidate>
        <Message type={f.message.type} texte={f.message.texte} />
        <ChampTexte f={f} nom="titre" label="Intitulé" obligatoire maxLength={60} />
        <ChampZone f={f} nom="description" label="Description" maxLength={500} rows={2} />
        <div className="ligne-2">
          <ChampListe f={f} nom="niveau" label="Niveau" obligatoire vide={null} options={Object.entries(NIVEAUX_POSTE).map(([k, v]) => ({ valeur: k, texte: v }))} />
          <ChampTexte f={f} nom="maxTitulaires" label="Nombre de titulaires autorisés" type="number" min={0} max={500} obligatoire aide="0 = illimité" />
        </div>
        {f.valeurs.niveau === "bureau" ? (
          <ChampListe f={f} nom="cle" label="Droits du bureau" vide={null} options={Object.entries(CLES).map(([k, v]) => ({ valeur: k, texte: v }))}
            aide="Président / VP : gestion de tous les départements. SG et conseiller : consultation." />
        ) : (
          <ChampListe f={f} nom="departement" label="Département" obligatoire options={deps.map((d) => ({ valeur: d._id, texte: d.nom }))} />
        )}
        <CaseACocher f={f} nom="actif">Poste actif</CaseACocher>
        <button className="bouton bouton-principal" disabled={f.enCours}>Enregistrer</button>
      </form>
    </Modale>
  );
}

function FormulaireAffectation({ initial, postes, onFermer, onEnregistre }) {
  const [membres, setMembres] = useState([]);
  const [recherche, setRecherche] = useState("");
  const f = useFormulaire({ user: initial.membre || "", poste: "", estPrincipale: false });

  useEffect(() => {
    const t = setTimeout(() => {
      apiFetch("/membres?q=" + encodeURIComponent(recherche)).then((d) => setMembres(d.membres)).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [recherche]);

  const envoyer = async (e) => {
    e.preventDefault();
    if (await f.envoyer(() => apiFetch("/organisation/affectations", { method: "POST", body: f.valeurs }))) onEnregistre();
  };
  const choisi = membres.find((m) => m._id === f.valeurs.user);

  return (
    <Modale titre="Attribuer une fonction" onFermer={onFermer}>
      <form className="formulaire" onSubmit={envoyer} noValidate>
        <Message type={f.message.type} texte={f.message.texte} />
        <label htmlFor="recherche-membre">Rechercher un membre</label>
        <input id="recherche-membre" className="champ" placeholder="Nom ou e-mail…" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
        <ChampListe f={f} nom="user" label="Membre" obligatoire options={membres.map((m) => ({ valeur: m._id, texte: `${m.prenom} ${m.nom} (${m.email})` }))} />
        {choisi && choisi.fonctions.length > 0 && <p className="aide">Fonctions actuelles : {choisi.fonctions.map((x) => x.poste).join(", ")}</p>}
        <ChampListe f={f} nom="poste" label="Poste" obligatoire
          options={postes.filter((p) => p.actif).map((p) => ({ valeur: p._id, texte: `${p.titre} — ${p.departement ? p.departement.nom : "Bureau"} (${p.titulaires}/${p.maxTitulaires || "∞"})` }))} />
        <CaseACocher f={f} nom="estPrincipale">Affectation principale (remplace l&apos;actuelle)</CaseACocher>
        <button className="bouton bouton-principal" disabled={f.enCours}>Attribuer</button>
      </form>
    </Modale>
  );
}

FormulairePoste.propTypes = { poste: PropTypes.object.isRequired, deps: PropTypes.array.isRequired, onFermer: PropTypes.func.isRequired, onEnregistre: PropTypes.func.isRequired };
FormulaireAffectation.propTypes = { initial: PropTypes.object.isRequired, postes: PropTypes.array.isRequired, onFermer: PropTypes.func.isRequired, onEnregistre: PropTypes.func.isRequired };

export default Organisation;
