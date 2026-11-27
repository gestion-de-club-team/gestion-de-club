// =============================================================
// FicheEvenement.jsx : détail d'un événement (§13) :
//   - membre : s'inscrire / se désinscrire (liste d'attente si complet)
//   - organisateurs : inscrits, présence, bilan, modifier, annuler
// =============================================================
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../../api";
import FormulaireEvenement from "../../components/FormulaireEvenement";
import { Badge, Chargement, Message } from "../../components/Interface";
import { formatDate, formatDateCourte, formatHeure, formatDateHeure } from "../../outils";

function FicheEvenement() {
  const { id } = useParams();
  const [ev, setEv] = useState(null);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState({ type: "info", texte: "" });
  const [edition, setEdition] = useState(false);
  const [bilan, setBilan] = useState("");
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(() => {
    apiFetch("/evenements/" + id).then((e) => { setEv(e); setBilan(e.bilan || ""); }).catch((e) => setErreur(e.message));
  }, [id]);
  useEffect(charger, [charger]);

  const action = async (chemin, methode, corps, confirmation) => {
    if (enCours) return;
    if (confirmation && !window.confirm(confirmation)) return;
    setEnCours(true);
    try {
      const r = await apiFetch(chemin, { method: methode, body: corps });
      setMessage({ type: "succes", texte: r.message || "Enregistré." });
    } catch (e) {
      setMessage({ type: "erreur", texte: e.message });
    } finally {
      setEnCours(false);
      charger();
    }
  };

  if (erreur) return <Message type="erreur" texte={erreur} />;
  if (!ev) return <Chargement />;

  const maintenant = new Date();
  const commence = new Date(ev.dateDebut) < maintenant;
  const termine = new Date(ev.dateFin) < maintenant;
  const limiteDepassee = ev.dateLimiteInscription && new Date(ev.dateLimiteInscription) < maintenant;
  const inscriptionsOuvertes = ev.statut === "planifie" && !commence && !limiteDepassee;
  const complet = ev.placesRestantes === 0;
  const confirmees = (ev.inscriptions || []).filter((i) => i.statut === "confirmee");
  const attente = (ev.inscriptions || []).filter((i) => i.statut === "attente");

  return (
    <>
      <Link to="/app/evenements" className="lien-retour">← Événements</Link>
      <div className="entete-espace-page">
        <div>
          <div className="etiquettes">
            <span className={"etiquette type-" + ev.type.toLowerCase()}>{ev.type}</span>
            <span className="etiquette">{ev.visibilite === "public" ? "🌐 Public" : "🔒 Membres"}</span>
            {ev.statut === "annule" && <span className="etiquette etiquette-rouge">Annulé</span>}
            {termine && ev.statut !== "annule" && <span className="etiquette">Terminé</span>}
          </div>
          <h1>{ev.titre}</h1>
        </div>
        {ev.peutOrganiser && ev.statut !== "annule" && (
          <div className="entete-actions">
            {!termine && <button className="bouton bouton-contour" onClick={() => setEdition(true)}>Modifier</button>}
            {!termine && <button className="bouton bouton-rouge" onClick={() => action(`/evenements/${id}/annuler`, "PUT", undefined, "Annuler cet événement ? Tous les inscrits seront prévenus.")}>Annuler l&apos;événement</button>}
          </div>
        )}
      </div>
      <Message type={message.type} texte={message.texte} />

      <div className="grille-2-1">
        <div>
          <section className="carte">
            <ul className="infos infos-grandes">
              <li>📅 {formatDate(ev.dateDebut)}, de {formatHeure(ev.dateDebut)} à {formatHeure(ev.dateFin)}</li>
              <li>📍 {ev.lieu}</li>
              {ev.dateLimiteInscription && <li>⏰ Inscriptions jusqu&apos;au {formatDateHeure(ev.dateLimiteInscription)}</li>}
              <li>🏷️ Organisé par {ev.departementsOrganisateurs.map((d) => d.nom).join(", ")}{ev.coordinateur && ` · coordination : ${ev.coordinateur.prenom} ${ev.coordinateur.nom}`}</li>
            </ul>
            <p className="texte-paragraphes">{ev.description}</p>
          </section>

          {(termine || ev.bilan) && (
            <section className="carte marge-haut">
              <h2>Bilan</h2>
              {ev.peutOrganiser ? (
                <form className="formulaire" onSubmit={(e) => { e.preventDefault(); action(`/evenements/${id}/bilan`, "PUT", { bilan }); }}>
                  <label htmlFor="bilan" className="visuellement-cache">Bilan</label>
                  <textarea id="bilan" className="champ" rows={4} maxLength={3000} value={bilan} onChange={(e) => setBilan(e.target.value)} placeholder="Participation, retours, points à améliorer…" />
                  <button className="bouton bouton-principal" disabled={enCours}>Enregistrer le bilan</button>
                </form>
              ) : (
                <p className="texte-paragraphes">{ev.bilan || "Bilan pas encore rédigé."}</p>
              )}
            </section>
          )}
        </div>

        <section className="carte">
          <h2>Inscription</h2>
          <p className="grand-chiffre">{ev.confirmees} / {ev.capacite}</p>
          <p className="texte-doux">{complet ? "Complet" : `${ev.placesRestantes} place(s) restante(s)`}{ev.attente > 0 && ` · ${ev.attente} en liste d'attente`}</p>
          {ev.monInscription === "confirmee" && <Message type="succes" texte="✓ Vous êtes inscrit(e)." />}
          {ev.monInscription === "attente" && <Message type="alerte" texte="⏳ Vous êtes sur la liste d'attente : vous serez notifié(e) si une place se libère." />}
          {inscriptionsOuvertes ? (
            ev.monInscription ? (
              <button className="bouton bouton-contour bouton-large" disabled={enCours} onClick={() => action(`/evenements/${id}/inscription`, "DELETE", undefined, "Confirmer la désinscription ?")}>Me désinscrire</button>
            ) : complet && !ev.listeAttenteActive ? (
              <button className="bouton bouton-large" disabled>Complet</button>
            ) : (
              <button className="bouton bouton-principal bouton-large" disabled={enCours} onClick={() => action(`/evenements/${id}/inscription`, "POST")}>
                {complet ? "Rejoindre la liste d'attente" : "Je m'inscris"}
              </button>
            )
          ) : (
            <p className="texte-doux">Les inscriptions sont fermées.</p>
          )}
        </section>
      </div>

      {ev.peutOrganiser && ev.inscriptions && (
        <section className="carte carte-tableau marge-haut">
          <h2 className="titre-carte">Participants ({confirmees.length} confirmés{attente.length > 0 && `, ${attente.length} en attente`})</h2>
          <table className="tableau">
            <thead><tr><th>#</th><th>Participant</th><th>Inscription</th><th>Statut</th>{commence && <th>Présence</th>}</tr></thead>
            <tbody>
              {ev.inscriptions.length === 0 && <tr><td colSpan="5" className="vide">Aucun inscrit.</td></tr>}
              {[...confirmees, ...attente].map((i, n) => (
                <tr key={i._id}>
                  <td>{n + 1}</td>
                  <td><strong>{i.user.prenom} {i.user.nom}</strong><span className="sous-ligne">{i.user.email}</span></td>
                  <td>{formatDateCourte(i.date)}</td>
                  <td><Badge texte={i.statut === "confirmee" ? "Confirmée" : "Liste d'attente"} couleur={i.statut === "confirmee" ? "vert" : "orange"} /></td>
                  {commence && (
                    <td>
                      {i.statut === "confirmee" && (
                        <select className="champ champ-mini" aria-label={"Présence de " + i.user.prenom} value={i.presence} onChange={(e) => action(`/evenements/${id}/presence`, "PUT", { inscription: i._id, presence: e.target.value })}>
                          <option value="inconnue">—</option>
                          <option value="present">Présent(e)</option>
                          <option value="absent">Absent(e)</option>
                        </select>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {edition && <FormulaireEvenement evenement={ev} onFermer={() => setEdition(false)} onEnregistre={() => { setEdition(false); setMessage({ type: "succes", texte: "Événement enregistré." }); charger(); }} />}
    </>
  );
}

export default FicheEvenement;
