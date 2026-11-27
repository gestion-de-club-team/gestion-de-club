// =============================================================
// FicheMembre.jsx : profil, affectations, statut, historique et
// actions autorisées (§13 « Fiche membre »).
// =============================================================
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../../api";
import { useAuth } from "../../contextes/AuthContext";
import { Avatar, Badge, Chargement, COULEURS, Message, Modale } from "../../components/Interface";
import { LienACopier } from "./Membres";
import { formatDateCourte, STATUTS_COMPTE, STATUTS_TACHE } from "../../outils";

function FicheMembre() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState({ type: "info", texte: "" });
  const [lien, setLien] = useState(null);

  const charger = useCallback(() => {
    apiFetch("/membres/" + id).then(setData).catch((e) => setErreur(e.message));
  }, [id]);
  useEffect(charger, [charger]);

  const action = async (chemin, corps, confirmation, methode = "PUT") => {
    if (confirmation && !window.confirm(confirmation)) return;
    try {
      const r = await apiFetch(chemin, { method: methode, body: corps });
      if (r.lien) setLien(r);
      else setMessage({ type: "succes", texte: r.message || "Modification enregistrée." });
      charger();
    } catch (e) {
      setMessage({ type: "erreur", texte: e.message });
    }
  };

  if (erreur) return <Message type="erreur" texte={erreur} />;
  if (!data) return <Chargement />;
  const { membre: m, affectations, taches, peutAdministrer } = data;
  const soi = m._id === user._id;
  const actives = affectations.filter((a) => a.statut === "active");
  const historique = affectations.filter((a) => a.statut !== "active");

  return (
    <>
      <Link to="/app/membres" className="lien-retour">← Membres</Link>
      <div className="entete-fiche">
        <Avatar prenom={m.prenom} nom={m.nom} grand />
        <div>
          <h1>{m.prenom} {m.nom}</h1>
          <p><Badge texte={STATUTS_COMPTE[m.statut]} couleur={COULEURS[m.statut]} /> {m.role === "admin" && <Badge texte="Administrateur" couleur="violet" />}</p>
        </div>
      </div>
      <Message type={message.type} texte={message.texte} />

      <div className="grille-2-1">
        <div>
          <section className="carte">
            <h2>Fonctions actuelles</h2>
            {actives.length === 0 ? <p className="vide">Aucune fonction : sans département.</p> : (
              <ul className="liste-simple">
                {actives.map((a) => (
                  <li key={a._id}>
                    <div>
                      <strong>{a.estPrincipale && "★ "}{a.poste ? a.poste.titre : "—"}</strong>
                      <span className="sous-ligne">{a.departement ? a.departement.nom : "Bureau exécutif"} · depuis le {formatDateCourte(a.dateDebut)} · mandat {a.mandat && a.mandat.libelle}</span>
                    </div>
                    {peutAdministrer && (
                      <div className="actions">
                        {!a.estPrincipale && <button className="bouton bouton-mini bouton-contour" onClick={() => action(`/organisation/affectations/${a._id}/principale`)}>Principale</button>}
                        <button className="bouton bouton-mini bouton-rouge" onClick={() => action(`/organisation/affectations/${a._id}`, undefined, "Retirer cette fonction ? L'historique est conservé.", "DELETE")}>Retirer</button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {peutAdministrer && <Link to={"/app/organisation?membre=" + m._id} className="bouton bouton-contour marge-haut">+ Ajouter une fonction</Link>}
          </section>

          <section className="carte marge-haut">
            <h2>Historique des affectations</h2>
            {historique.length === 0 ? <p className="vide">Aucun historique.</p> : (
              <ul className="liste-simple">
                {historique.map((a) => (
                  <li key={a._id}>
                    <div>
                      <strong>{a.poste ? a.poste.titre : "—"}</strong>
                      <span className="sous-ligne">{a.departement ? a.departement.nom : "Bureau"} · mandat {a.mandat && a.mandat.libelle} · {formatDateCourte(a.dateDebut)} → {formatDateCourte(a.dateFin)}</span>
                    </div>
                    <Badge texte="Archivée" couleur="gris" />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div>
          <section className="carte">
            <h2>Profil</h2>
            <dl className="profil">
              <dt>E-mail</dt><dd>{m.email}</dd>
              <dt>Téléphone</dt><dd>{m.telephone || "—"}</dd>
              <dt>Études</dt><dd>{m.cycle ? `${m.cycle} ${m.anneeEtude || ""}` : "—"}{m.specialite && ` · ${m.specialite}`}</dd>
              <dt>Établissement</dt><dd>{m.etablissement ? m.etablissement.nom : "—"}{m.faculte && <span className="sous-ligne">{m.faculte}</span>}</dd>
              <dt>Adhésion</dt><dd>{formatDateCourte(m.dateAdhesion)}</dd>
              <dt>Dernière connexion</dt><dd>{formatDateCourte(m.derniereConnexion)}</dd>
            </dl>
            <h3 className="marge-haut">Tâches</h3>
            {taches.length === 0 ? <p className="texte-doux">Aucune tâche.</p> : taches.map((t) => (
              <div key={t._id} className="ligne-cle-valeur"><span>{STATUTS_TACHE[t._id]}</span><strong>{t.total}</strong></div>
            ))}
          </section>

          {peutAdministrer && !soi && (
            <section className="carte marge-haut">
              <h2>Actions</h2>
              <div className="actions-colonne">
                {m.statut === "invite" && <button className="bouton bouton-contour" onClick={() => action(`/membres/${m._id}/lien`, undefined, null, "POST")}>Nouveau lien d&apos;activation</button>}
                {m.statut === "actif" && <button className="bouton bouton-contour" onClick={() => action(`/membres/${m._id}/lien`, undefined, null, "POST")}>Lien de réinitialisation du mot de passe</button>}
                {m.statut === "actif" && <button className="bouton bouton-contour" onClick={() => action(`/membres/${m._id}/statut`, { statut: "suspendu" }, "Suspendre ce membre ? Il ne pourra plus se connecter (effet immédiat).")}>Suspendre</button>}
                {(m.statut === "suspendu" || m.statut === "archive") && <button className="bouton bouton-vert" onClick={() => action(`/membres/${m._id}/statut`, { statut: "actif" })}>Réactiver</button>}
                {m.statut !== "archive" && <button className="bouton bouton-rouge" onClick={() => action(`/membres/${m._id}/statut`, { statut: "archive" }, "Archiver ce membre ? Ses fonctions actives seront retirées ; l'historique est conservé.")}>Archiver (a quitté le club)</button>}
                {m.role === "membre" ? (
                  <button className="bouton bouton-contour" onClick={() => action(`/membres/${m._id}/role`, { role: "admin" }, "Donner les droits d'administrateur (paramètres, comptes, rôles) ?")}>Donner le rôle administrateur</button>
                ) : (
                  <button className="bouton bouton-contour" onClick={() => action(`/membres/${m._id}/role`, { role: "membre" }, "Retirer les droits d'administrateur ?")}>Retirer le rôle administrateur</button>
                )}
              </div>
            </section>
          )}
        </div>
      </div>

      {lien && (
        <Modale titre="Lien à envoyer" onFermer={() => setLien(null)}>
          <LienACopier lien={lien.lien} texte={lien.message} />
        </Modale>
      )}
    </>
  );
}

export default FicheMembre;
