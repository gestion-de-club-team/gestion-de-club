// =============================================================
// SuiviCandidature.jsx : le candidat suit, corrige ou retire sa
// candidature avec son code de suivi (§5 « Candidat »).
// =============================================================
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiFetch } from "../../api";
import { Badge, Chargement, COULEURS, Message } from "../../components/Interface";
import FormulaireCandidature from "../../components/FormulaireCandidature";
import { formatDate, formatDateHeure } from "../../outils";

function SuiviCandidature() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [saisie, setSaisie] = useState("");
  const [cand, setCand] = useState(null);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [edition, setEdition] = useState(false);
  const [ref, setRef] = useState(null);
  const [campagne, setCampagne] = useState(null);

  const charger = useCallback(() => {
    if (!code) return;
    setErreur("");
    apiFetch("/recrutement/suivi/" + code).then(setCand).catch((e) => setErreur(e.message));
  }, [code]);

  useEffect(charger, [charger]);

  const ouvrirEdition = async () => {
    const [r, c] = await Promise.all([apiFetch("/club/referentiels"), apiFetch("/recrutement/campagne")]);
    setRef(r);
    setCampagne(c || { tailleMaxCvMo: 2, regleEligibilite: "", versionNotice: "1.0" });
    setEdition(true);
  };

  const retirer = async () => {
    if (!window.confirm("Retirer définitivement votre candidature ? Vous ne pourrez plus la modifier.")) return;
    try {
      const r = await apiFetch(`/recrutement/suivi/${code}/retirer`, { method: "POST" });
      setMessage(r.message);
      charger();
    } catch (e) {
      setErreur(e.message);
    }
  };

  // ---------- Pas de code dans l'adresse : formulaire de saisie ----------
  if (!code) {
    return (
      <div className="conteneur conteneur-etroit">
        <form className="carte formulaire formulaire-connexion" onSubmit={(e) => { e.preventDefault(); const c = saisie.trim().split("/").pop(); if (c) navigate("/candidature/" + c); }}>
          <h1>Suivre ma candidature</h1>
          <p>Collez le lien ou le code de suivi reçu après l&apos;envoi de votre candidature.</p>
          <label htmlFor="code">Code ou lien de suivi</label>
          <input id="code" className="champ" value={saisie} onChange={(e) => setSaisie(e.target.value)} required />
          <button className="bouton bouton-principal bouton-large">Voir ma candidature</button>
        </form>
      </div>
    );
  }

  if (erreur && !cand) return <div className="conteneur conteneur-etroit"><Message type="erreur" texte={erreur} /></div>;
  if (!cand) return <Chargement />;

  if (edition && ref && campagne) {
    const initial = {
      ...cand,
      anneeEtude: String(cand.anneeEtude),
      etablissement: cand.etablissement || (cand.etablissementAutre ? "autre" : ""),
      faculte: cand.faculte || (cand.faculteAutre && cand.etablissement ? "autre" : ""),
      departementSouhaite: cand.departementSouhaite ? cand.departementSouhaite._id : "",
    };
    return (
      <div className="conteneur conteneur-moyen">
        <div className="entete-page">
          <h1>Corriger ma candidature</h1>
          <button className="bouton bouton-discret" onClick={() => setEdition(false)}>← Annuler</button>
        </div>
        <FormulaireCandidature
          referentiels={ref}
          campagne={campagne}
          initial={initial}
          modeCorrection
          texteBouton="Enregistrer les corrections"
          onEnvoyer={async (donnees) => {
            const r = await apiFetch("/recrutement/suivi/" + code, { method: "PUT", body: donnees });
            setCand(r.candidature);
            setMessage(r.message);
            setEdition(false);
            window.scrollTo(0, 0);
          }}
        />
      </div>
    );
  }

  return (
    <div className="conteneur conteneur-moyen">
      <div className="entete-page">
        <h1>Ma candidature</h1>
        <p>{cand.prenom} {cand.nom} · envoyée le {formatDate(cand.envoyeeLe, false)}</p>
      </div>
      <Message type="succes" texte={message} />
      <Message type="erreur" texte={erreur} />

      <div className="carte">
        <div className="entete-section">
          <h2>Statut</h2>
          <Badge texte={cand.statutLibelle} couleur={COULEURS[cand.statut]} />
        </div>
        {cand.messageAuCandidat && <div className="message message-alerte">Message du club : {cand.messageAuCandidat}</div>}
        {cand.entretien && cand.entretien.date && (
          <div className="message message-info">
            Entretien prévu le {formatDateHeure(cand.entretien.date)} — {cand.entretien.lieu}
          </div>
        )}
        {cand.statut === "acceptee" && <div className="message message-succes">Félicitations ! Le club vous enverra un lien pour activer votre compte membre.</div>}
        <ol className="frise">
          {cand.historique.map((h, i) => (
            <li key={i}><strong>{h.statut}</strong> <span>{formatDateHeure(h.date)}</span></li>
          ))}
        </ol>
        <div className="boutons-ligne">
          {cand.modifiable && <button className="bouton bouton-principal" onClick={ouvrirEdition}>Corriger ma candidature</button>}
          {!["acceptee", "refusee", "retiree"].includes(cand.statut) && (
            <button className="bouton bouton-rouge" onClick={retirer}>Retirer ma candidature</button>
          )}
        </div>
      </div>

      <div className="carte marge-haut">
        <h2>Récapitulatif</h2>
        <dl className="profil">
          <dt>E-mail</dt><dd>{cand.email}</dd>
          <dt>Téléphone</dt><dd>{cand.telephone || "—"}</dd>
          <dt>Études</dt><dd>{cand.cycle} — {cand.anneeEtude === 1 ? "1ère" : cand.anneeEtude + "e"} année {cand.specialite && "· " + cand.specialite}</dd>
          <dt>Département</dt><dd>{cand.departementSouhaite ? cand.departementSouhaite.nom : "—"}</dd>
          <dt>Compétences</dt><dd>{[...cand.competences, cand.competenceAutre].filter(Boolean).join(", ") || "—"}</dd>
          <dt>Disponibilités</dt><dd>{cand.disponibilites.join(", ") || "—"}</dd>
          <dt>CV</dt><dd>{cand.cvEnvoye ? "Envoyé" : "Aucun"}</dd>
        </dl>
        <h3 className="marge-haut">Motivation</h3>
        <p className="texte-paragraphes">{cand.motivation}</p>
      </div>
    </div>
  );
}

export default SuiviCandidature;
