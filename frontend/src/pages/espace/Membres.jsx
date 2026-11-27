// =============================================================
// Membres.jsx : recherche par nom, e-mail, département, fonction,
// statut et année d'adhésion (§7.3), avec pagination.
// L'administrateur peut inviter un membre.
// =============================================================
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiFetch } from "../../api";
import { useAuth } from "../../contextes/AuthContext";
import { useFormulaire, ChampTexte, ChampListe } from "../../components/Formulaire";
import { Avatar, Badge, Chargement, COULEURS, EnTete, Message, Modale, Pagination } from "../../components/Interface";
import { formatDateCourte, STATUTS_COMPTE } from "../../outils";
import PropTypes from "prop-types";

function Membres() {
  const { droits } = useAuth();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [deps, setDeps] = useState([]);
  const [postes, setPostes] = useState([]);
  const [erreur, setErreur] = useState("");
  const [recherche, setRecherche] = useState(params.get("q") || "");
  const [invitation, setInvitation] = useState(false);

  const filtre = (cle) => params.get(cle) || "";
  const changerFiltre = (cle, valeur) => {
    const p = new URLSearchParams(params);
    if (valeur) p.set(cle, valeur);
    else p.delete(cle);
    if (cle !== "page") p.delete("page");
    setParams(p);
  };

  useEffect(() => {
    apiFetch("/organisation/departements").then(setDeps).catch(() => {});
    apiFetch("/organisation/postes").then(setPostes).catch(() => {});
  }, []);

  useEffect(() => {
    apiFetch("/membres?" + params.toString()).then(setData).catch((e) => setErreur(e.message));
  }, [params]);

  // Recherche « tapée » : on attend 300 ms après la dernière touche
  useEffect(() => {
    const t = setTimeout(() => {
      if (recherche !== (params.get("q") || "")) changerFiltre("q", recherche);
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line
  }, [recherche]);

  if (erreur) return <Message type="erreur" texte={erreur} />;

  const depsVisibles = droits.vueGlobale ? deps : deps.filter((d) => [...droits.gere, ...droits.assiste].includes(d._id));

  return (
    <>
      <EnTete titre="Membres" sousTitre={data ? `${data.total} membre(s)` : ""}>
        {droits.administrer && <button className="bouton bouton-principal" onClick={() => setInvitation(true)}>+ Inviter un membre</button>}
      </EnTete>

      <div className="barre-filtres carte" role="search">
        <input className="champ" placeholder="🔍 Nom, prénom ou e-mail" aria-label="Rechercher" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
        <select className="champ" aria-label="Département" value={filtre("departement")} onChange={(e) => changerFiltre("departement", e.target.value)}>
          <option value="">Tous les départements</option>
          {depsVisibles.map((d) => <option key={d._id} value={d._id}>{d.nom}</option>)}
        </select>
        <select className="champ" aria-label="Fonction" value={filtre("poste")} onChange={(e) => changerFiltre("poste", e.target.value)}>
          <option value="">Toutes les fonctions</option>
          {postes.map((p) => <option key={p._id} value={p._id}>{p.titre}</option>)}
        </select>
        <select className="champ" aria-label="Statut" value={filtre("statut")} onChange={(e) => changerFiltre("statut", e.target.value)}>
          <option value="">Statut : tous (sauf archivés)</option>
          {Object.entries(STATUTS_COMPTE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input className="champ" type="number" min="2000" max="2100" placeholder="Année d'adhésion" aria-label="Année d'adhésion" value={filtre("annee")} onChange={(e) => changerFiltre("annee", e.target.value.length === 4 ? e.target.value : "")} />
      </div>

      {!data ? <Chargement /> : (
        <>
          <div className="carte carte-tableau">
            <table className="tableau">
              <thead><tr><th>Membre</th><th>Fonctions</th><th>Statut</th><th>Adhésion</th></tr></thead>
              <tbody>
                {data.membres.length === 0 && <tr><td colSpan="4" className="vide">Aucun membre ne correspond.</td></tr>}
                {data.membres.map((m) => (
                  <tr key={m._id}>
                    <td>
                      <Link to={"/app/membres/" + m._id} className="cellule-personne">
                        <Avatar prenom={m.prenom} nom={m.nom} />
                        <div><strong>{m.prenom} {m.nom}</strong><span className="sous-ligne">{m.email}</span></div>
                      </Link>
                    </td>
                    <td>{m.fonctions.length === 0 ? <span className="texte-doux">Sans département</span> : m.fonctions.map((x, i) => (
                      <span key={i} className="sous-ligne">{x.estPrincipale && "★ "}{x.poste} <span className="texte-doux">({x.departement})</span></span>
                    ))}</td>
                    <td><Badge texte={STATUTS_COMPTE[m.statut]} couleur={COULEURS[m.statut]} />{m.role === "admin" && <Badge texte="Admin" couleur="violet" />}</td>
                    <td>{formatDateCourte(m.dateAdhesion)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={(p) => changerFiltre("page", String(p))} />
        </>
      )}

      {invitation && <Invitation postes={postes} onFermer={() => setInvitation(false)} onInvite={() => changerFiltre("page", "")} />}
    </>
  );
}

// Fenêtre « Inviter un membre » : crée un compte invité + lien d'activation
function Invitation({ postes, onFermer, onInvite }) {
  const f = useFormulaire({ prenom: "", nom: "", email: "", poste: "" });
  const [lien, setLien] = useState("");
  const envoyer = async (e) => {
    e.preventDefault();
    await f.envoyer(async () => {
      const r = await apiFetch("/membres", { method: "POST", body: f.valeurs });
      setLien(r.lienActivation);
      onInvite();
    });
  };
  return (
    <Modale titre="Inviter un membre" onFermer={onFermer}>
      {lien ? <LienACopier lien={lien} texte="Invitation créée. Envoyez ce lien au membre (valable 7 jours) : il choisira son mot de passe et son compte sera activé." /> : (
        <form className="formulaire" onSubmit={envoyer} noValidate>
          <Message type={f.message.type} texte={f.message.texte} />
          <div className="ligne-2">
            <ChampTexte f={f} nom="prenom" label="Prénom" obligatoire />
            <ChampTexte f={f} nom="nom" label="Nom" obligatoire />
          </div>
          <ChampTexte f={f} nom="email" label="E-mail" type="email" obligatoire />
          <ChampListe f={f} nom="poste" label="Fonction" obligatoire
            options={postes.filter((p) => p.actif).map((p) => ({ valeur: p._id, texte: p.titre + (p.departement ? ` — ${p.departement.nom}` : " — Bureau") }))} />
          <button className="bouton bouton-principal" disabled={f.enCours}>Créer l&apos;invitation</button>
        </form>
      )}
    </Modale>
  );
}

// Affiche un lien avec un bouton « Copier »
export function LienACopier({ lien, texte }) {
  const [copie, setCopie] = useState(false);
  return (
    <div>
      <Message type="succes" texte={texte} />
      <p className="code-suivi">{lien}</p>
      <button className="bouton bouton-contour" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(lien); setCopie(true); }}>
        {copie ? "✓ Copié" : "Copier le lien"}
      </button>
    </div>
  );
}

Invitation.propTypes = { postes: PropTypes.array.isRequired, onFermer: PropTypes.func.isRequired, onInvite: PropTypes.func.isRequired };
LienACopier.propTypes = { lien: PropTypes.string.isRequired, texte: PropTypes.string.isRequired };

export default Membres;
