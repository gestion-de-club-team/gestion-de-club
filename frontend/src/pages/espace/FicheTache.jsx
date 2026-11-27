// =============================================================
// FicheTache.jsx : détail, checklist, commentaires et historique
// d'une tâche (§7.6, Parcours C).
// La « version » envoyée au serveur évite d'écraser la modification
// de quelqu'un d'autre (T-14).
// =============================================================
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../../api";
import FormulaireTache from "../../components/FormulaireTache";
import { Badge, Chargement, COULEURS, Message } from "../../components/Interface";
import { formatDate, formatDateHeure, PRIORITES, STATUTS_TACHE } from "../../outils";

function FicheTache() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState({ type: "info", texte: "" });
  const [edition, setEdition] = useState(false);
  const [commentaire, setCommentaire] = useState("");
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(() => {
    apiFetch("/taches/" + id).then(setData).catch((e) => setErreur(e.message));
  }, [id]);
  useEffect(charger, [charger]);

  if (erreur) return <Message type="erreur" texte={erreur} />;
  if (!data) return <Chargement />;
  const { tache: t, peutGerer, estResponsable } = data;
  const enRetard = new Date(t.echeance) < new Date() && !["terminee", "annulee"].includes(t.statut);

  // Mise à jour rapide (statut / checklist) par la personne chargée ou le responsable
  const mettreAJour = async (changements, texte) => {
    if (enCours) return;
    setEnCours(true);
    try {
      const corps = peutGerer
        ? { titre: t.titre, description: t.description, departement: t.departement._id, responsable: t.responsable._id, priorite: t.priorite, dateDebut: t.dateDebut, echeance: t.echeance, checklist: t.checklist, statut: t.statut, ...changements, version: t.__v }
        : { statut: t.statut, checklist: t.checklist, ...changements, version: t.__v };
      await apiFetch("/taches/" + id, { method: "PUT", body: corps });
      setMessage({ type: "succes", texte });
    } catch (e) {
      setMessage({ type: "erreur", texte: e.message });
    } finally {
      setEnCours(false);
      charger();
    }
  };

  const cocher = (i) => {
    const checklist = t.checklist.map((c, j) => ({ texte: c.texte, fait: j === i ? !c.fait : c.fait }));
    mettreAJour({ checklist }, "Checklist mise à jour.");
  };

  const commenter = async (e) => {
    e.preventDefault();
    try {
      await apiFetch(`/taches/${id}/commentaires`, { method: "POST", body: { texte: commentaire } });
      setCommentaire("");
      charger();
    } catch (err) {
      setMessage({ type: "erreur", texte: err.message });
    }
  };

  // Boutons de statut proposés selon le rôle
  const statutsPossibles = peutGerer ? Object.keys(STATUTS_TACHE) : ["a_faire", "en_cours", "a_valider", "bloquee"];
  const faits = t.checklist.filter((c) => c.fait).length;

  return (
    <>
      <Link to="/app/taches" className="lien-retour">← Tâches</Link>
      <div className="entete-espace-page">
        <div>
          <h1>{t.titre}</h1>
          <p>{t.departement.nom} · créée par {t.creePar ? `${t.creePar.prenom} ${t.creePar.nom}` : "—"}</p>
        </div>
        <div className="entete-actions">
          <Badge texte={STATUTS_TACHE[t.statut]} couleur={COULEURS[t.statut]} />
          {peutGerer && <button className="bouton bouton-contour" onClick={() => setEdition(true)}>Modifier</button>}
        </div>
      </div>
      <Message type={message.type} texte={message.texte} />
      {message.type === "erreur" && message.texte.includes("modifiée par quelqu'un") && <p className="aide">La tâche a été rechargée avec la version la plus récente.</p>}
      {enRetard && <Message type="alerte" texte="⚠ Cette tâche est en retard." />}

      {(peutGerer || estResponsable) && !["terminee", "annulee"].includes(t.statut) && (
        <div className="carte barre-decision">
          <span>Changer le statut :</span>
          {statutsPossibles.filter((s) => s !== t.statut).map((s) => (
            <button key={s} disabled={enCours} className={"bouton bouton-mini " + (s === "terminee" ? "bouton-vert" : s === "annulee" ? "bouton-rouge" : "bouton-contour")} onClick={() => mettreAJour({ statut: s }, "Statut : " + STATUTS_TACHE[s])}>
              {STATUTS_TACHE[s]}
            </button>
          ))}
          {!peutGerer && <span className="aide">Quand c&apos;est fini, passez la tâche « À valider » : le responsable la clôturera.</span>}
        </div>
      )}
      {peutGerer && ["terminee", "annulee"].includes(t.statut) && (
        <div className="carte barre-decision">
          <span>Tâche {STATUTS_TACHE[t.statut].toLowerCase()}{t.dateCloture && ` le ${formatDate(t.dateCloture, false)}`}.</span>
          <button className="bouton bouton-mini bouton-contour" onClick={() => mettreAJour({ statut: "en_cours" }, "Tâche rouverte.")}>Rouvrir</button>
        </div>
      )}

      <div className="grille-2-1">
        <div>
          <section className="carte">
            <dl className="profil">
              <dt>Responsable</dt><dd>{t.responsable.prenom} {t.responsable.nom}</dd>
              <dt>Priorité</dt><dd><Badge texte={PRIORITES[t.priorite]} couleur={COULEURS[t.priorite]} /></dd>
              <dt>Début</dt><dd>{formatDate(t.dateDebut, false)}</dd>
              <dt>Échéance</dt><dd className={enRetard ? "texte-rouge" : ""}>{formatDate(t.echeance, false)}</dd>
              {t.dateCloture && (<><dt>Clôturée le</dt><dd>{formatDate(t.dateCloture, false)}</dd></>)}
            </dl>
            {t.description && <p className="texte-paragraphes marge-haut">{t.description}</p>}
          </section>

          {t.checklist.length > 0 && (
            <section className="carte marge-haut">
              <h2>Checklist ({faits}/{t.checklist.length})</h2>
              <ul className="checklist">
                {t.checklist.map((c, i) => (
                  <li key={c._id}>
                    <label className="case">
                      <input type="checkbox" checked={c.fait} disabled={enCours || !(peutGerer || estResponsable)} onChange={() => cocher(i)} />
                      <span className={c.fait ? "barre-texte" : ""}>{c.texte}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="carte marge-haut">
            <h2>Commentaires</h2>
            {t.commentaires.length === 0 && <p className="texte-doux">Aucun commentaire.</p>}
            <ul className="liste-commentaires">
              {t.commentaires.map((c) => (
                <li key={c._id}><strong>{c.auteur ? `${c.auteur.prenom} ${c.auteur.nom}` : "—"}</strong> <span className="texte-doux">{formatDateHeure(c.date)}</span><p>{c.texte}</p></li>
              ))}
            </ul>
            <form onSubmit={commenter} className="formulaire-ligne">
              <label htmlFor="commentaire" className="visuellement-cache">Ajouter un commentaire</label>
              <textarea id="commentaire" className="champ" rows={2} maxLength={1000} required value={commentaire} onChange={(e) => setCommentaire(e.target.value)} placeholder="Écrire un commentaire…" />
              <button className="bouton bouton-principal bouton-mini">Envoyer</button>
            </form>
          </section>
        </div>
        <section className="carte">
          <h2>Historique</h2>
          <ol className="frise">
            {[...t.historique].reverse().map((h) => (
              <li key={h._id}><strong>{h.action}</strong> <span>{formatDateHeure(h.date)} · {h.par ? `${h.par.prenom} ${h.par.nom}` : "—"}</span></li>
            ))}
          </ol>
        </section>
      </div>

      {edition && (
        <FormulaireTache tache={t} onFermer={() => setEdition(false)} onEnregistre={() => { setEdition(false); setMessage({ type: "succes", texte: "Tâche enregistrée." }); charger(); }} />
      )}
    </>
  );
}

export default FicheTache;
