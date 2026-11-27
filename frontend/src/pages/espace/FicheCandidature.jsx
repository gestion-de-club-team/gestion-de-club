// =============================================================
// FicheCandidature.jsx : Parcours B, étape 5 — le responsable RH examine,
// demande un complément, planifie un entretien, accepte ou refuse.
// Les commentaires internes ne sont jamais montrés au candidat.
// =============================================================
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch, API_URL } from "../../api";
import { useFormulaire, ChampTexte, ChampZone } from "../../components/Formulaire";
import { Badge, Chargement, COULEURS, Message, Modale } from "../../components/Interface";
import { LienACopier } from "./Membres";
import { formatDateCourte, formatDateHeure, STATUTS_CANDIDATURE } from "../../outils";
import PropTypes from "prop-types";

const FINAUX = ["acceptee", "refusee", "retiree"];

function FicheCandidature() {
  const { id } = useParams();
  const [c, setC] = useState(null);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState({ type: "info", texte: "" });
  const [decision, setDecision] = useState(null); // statut choisi → fenêtre
  const [lien, setLien] = useState("");
  const [commentaire, setCommentaire] = useState("");

  const charger = useCallback(() => {
    apiFetch("/recrutement/candidatures/" + id).then(setC).catch((e) => setErreur(e.message));
  }, [id]);
  useEffect(charger, [charger]);

  const commenter = async (e) => {
    e.preventDefault();
    try {
      await apiFetch(`/recrutement/candidatures/${id}/commentaires`, { method: "POST", body: { texte: commentaire } });
      setCommentaire("");
      charger();
    } catch (err) {
      setMessage({ type: "erreur", texte: err.message });
    }
  };

  if (erreur) return <Message type="erreur" texte={erreur} />;
  if (!c) return <Chargement />;
  const verrouillee = FINAUX.includes(c.statut);

  return (
    <>
      <Link to="/app/recrutement" className="lien-retour">← Candidatures</Link>
      <div className="entete-espace-page">
        <div>
          <h1>{c.prenom} {c.nom}</h1>
          <p>{c.departementSouhaite ? c.departementSouhaite.nom : ""} · {c.campagne ? c.campagne.titre : ""} · reçue le {formatDateCourte(c.createdAt)}</p>
        </div>
        <Badge texte={STATUTS_CANDIDATURE[c.statut]} couleur={COULEURS[c.statut]} />
      </div>
      <Message type={message.type} texte={message.texte} />

      {!verrouillee && (
        <div className="carte barre-decision">
          <span>Décision :</span>
          {c.statut === "soumise" && <button className="bouton bouton-contour" onClick={() => setDecision("en_examen")}>Passer en examen</button>}
          <button className="bouton bouton-contour" onClick={() => setDecision("complement_demande")}>Demander un complément</button>
          <button className="bouton bouton-contour" onClick={() => setDecision("entretien_prevu")}>Planifier un entretien</button>
          <button className="bouton bouton-vert" onClick={() => setDecision("acceptee")}>Accepter</button>
          <button className="bouton bouton-rouge" onClick={() => setDecision("refusee")}>Refuser</button>
        </div>
      )}
      {verrouillee && c.decisionPar && <Message type="info" texte={`Décision prise par ${c.decisionPar.prenom} ${c.decisionPar.nom}. Candidature verrouillée.`} />}

      <div className="grille-2-1">
        <div>
          <section className="carte">
            <h2>Candidature</h2>
            <dl className="profil">
              <dt>E-mail</dt><dd>{c.email}</dd>
              <dt>Téléphone</dt><dd>{c.telephone || "—"}</dd>
              <dt>Études</dt><dd>{c.cycle} — {c.anneeEtude === 1 ? "1ère" : c.anneeEtude + "e"} année{c.specialite && ` · ${c.specialite}`}</dd>
              <dt>Établissement</dt><dd>{c.etablissement ? c.etablissement.nom : c.etablissementAutre}<span className="sous-ligne">{c.faculte || c.faculteAutre}</span></dd>
              <dt>Compétences</dt><dd>{[...c.competences, c.competenceAutre].filter(Boolean).join(", ") || "—"}</dd>
              <dt>Disponibilités</dt><dd>{c.disponibilites.join(", ") || "—"}</dd>
              <dt>Éligibilité</dt><dd>{c.eligibiliteDeclaree ? "Déclarée ✓" : "Non"}</dd>
              <dt>Consentement</dt><dd>Notice v{c.consentement && c.consentement.versionNotice} le {formatDateCourte(c.consentement && c.consentement.date)}</dd>
              <dt>CV</dt>
              <dd>{c.cvEnvoye ? <a href={`${API_URL}/recrutement/candidatures/${c._id}/cv`} className="bouton bouton-mini bouton-contour">📄 Télécharger le CV</a> : "Aucun"}</dd>
            </dl>
            <h3 className="marge-haut">Motivation</h3>
            <p className="texte-paragraphes">{c.motivation}</p>
            {c.messageAuCandidat && <p className="message message-info">Dernier message envoyé au candidat : {c.messageAuCandidat}</p>}
            {c.entretien && c.entretien.date && <p className="message message-info">Entretien : {formatDateHeure(c.entretien.date)} — {c.entretien.lieu}</p>}
          </section>
        </div>
        <div>
          <section className="carte">
            <h2>🔒 Commentaires internes</h2>
            <p className="aide">Visibles uniquement par l&apos;équipe de recrutement.</p>
            {c.commentairesInternes.length === 0 && <p className="texte-doux">Aucun commentaire.</p>}
            <ul className="liste-commentaires">
              {c.commentairesInternes.map((m) => (
                <li key={m._id}><strong>{m.auteur ? `${m.auteur.prenom} ${m.auteur.nom}` : "—"}</strong> <span className="texte-doux">{formatDateHeure(m.date)}</span><p>{m.texte}</p></li>
              ))}
            </ul>
            <form onSubmit={commenter} className="formulaire-ligne">
              <label htmlFor="commentaire" className="visuellement-cache">Ajouter un commentaire</label>
              <textarea id="commentaire" className="champ" rows={2} maxLength={1000} value={commentaire} onChange={(e) => setCommentaire(e.target.value)} placeholder="Ajouter un commentaire interne…" required />
              <button className="bouton bouton-principal bouton-mini">Ajouter</button>
            </form>
          </section>
          <section className="carte marge-haut">
            <h2>Journal des décisions</h2>
            <ol className="frise">
              {c.historique.map((h) => (
                <li key={h._id}>
                  <strong>{STATUTS_CANDIDATURE[h.statut] || h.statut}</strong> <span>{formatDateHeure(h.date)} · {h.par ? `${h.par.prenom} ${h.par.nom}` : "le candidat"}</span>
                  {h.note && <p className="texte-doux">{h.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      {decision && (
        <FenetreDecision
          statut={decision}
          id={id}
          onFermer={() => setDecision(null)}
          onFait={(r) => {
            setDecision(null);
            if (r.lienActivation) setLien(r.lienActivation);
            setMessage({ type: "succes", texte: r.message });
            charger();
          }}
        />
      )}
      {lien && (
        <Modale titre="Nouveau membre" onFermer={() => setLien("")}>
          <LienACopier lien={lien} texte="Compte invité créé. Envoyez ce lien d'activation au nouveau membre (valable 7 jours). Son accès sera activé quand il aura choisi son mot de passe." />
        </Modale>
      )}
    </>
  );
}


function FenetreDecision({ statut, id, onFermer, onFait }) {
  const f = useFormulaire({ message: "", dateEntretien: "", lieuEntretien: "" });
  const titres = {
    en_examen: "Passer en examen",
    complement_demande: "Demander un complément",
    entretien_prevu: "Planifier un entretien",
    acceptee: "Accepter la candidature",
    refusee: "Refuser la candidature",
  };
  const envoyer = async (e) => {
    e.preventDefault();
    const r = await f.envoyer(() => apiFetch(`/recrutement/candidatures/${id}/statut`, { method: "PUT", body: { statut, ...f.valeurs } }));
    if (r) onFait(r);
  };
  return (
    <Modale titre={titres[statut]} onFermer={onFermer}>
      <form className="formulaire" onSubmit={envoyer} noValidate>
        <Message type={f.message.type} texte={f.message.texte} />
        {statut === "entretien_prevu" && (
          <div className="ligne-2">
            <ChampTexte f={f} nom="dateEntretien" label="Date et heure" type="datetime-local" obligatoire />
            <ChampTexte f={f} nom="lieuEntretien" label="Lieu" obligatoire maxLength={150} />
          </div>
        )}
        <ChampZone f={f} nom="message" label="Message au candidat" obligatoire={statut === "complement_demande"} maxLength={1000} rows={3}
          aide="Visible par le candidat sur sa page de suivi." />
        {statut === "acceptee" && <p className="message message-info">Un compte invité sera créé dans le département souhaité. Vous obtiendrez un lien d&apos;activation à lui envoyer.</p>}
        {(statut === "acceptee" || statut === "refusee") && <p className="aide">Cette décision est définitive : la candidature sera verrouillée.</p>}
        <div className="boutons-ligne">
          <button className={"bouton " + (statut === "refusee" ? "bouton-rouge" : "bouton-principal")} disabled={f.enCours}>Confirmer</button>
          <button type="button" className="bouton bouton-discret" onClick={onFermer}>Annuler</button>
        </div>
      </form>
    </Modale>
  );
}
FenetreDecision.propTypes = { statut: PropTypes.string.isRequired, id: PropTypes.string.isRequired, onFermer: PropTypes.func.isRequired, onFait: PropTypes.func.isRequired };

export default FicheCandidature;
