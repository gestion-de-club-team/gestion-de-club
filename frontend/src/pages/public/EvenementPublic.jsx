// EvenementPublic.jsx : détail d'un événement public. Un membre connecté
// est envoyé vers la fiche de l'espace privé (pour s'inscrire).
import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { apiFetch } from "../../api";
import { useAuth } from "../../contextes/AuthContext";
import { Chargement, Message } from "../../components/Interface";
import { formatDate, formatHeure } from "../../outils";

function EvenementPublic() {
  const { id } = useParams();
  const { estConnecte } = useAuth();
  const [ev, setEv] = useState(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    if (!estConnecte) apiFetch("/evenements/" + id).then(setEv).catch((e) => setErreur(e.message));
  }, [id, estConnecte]);

  if (estConnecte) return <Navigate to={"/app/evenements/" + id} replace />;
  if (erreur) return <div className="conteneur conteneur-etroit"><Message type="erreur" texte={erreur} /></div>;
  if (!ev) return <Chargement />;

  return (
    <div className="conteneur conteneur-moyen">
      <Link to="/evenements" className="lien-retour">← Tous les événements</Link>
      <article className="carte marge-haut">
        <span className={"etiquette type-" + ev.type.toLowerCase()}>{ev.type}</span>
        {ev.statut === "annule" && <span className="etiquette etiquette-rouge">Annulé</span>}
        <h1>{ev.titre}</h1>
        <ul className="infos infos-grandes">
          <li>📅 {formatDate(ev.dateDebut)}, de {formatHeure(ev.dateDebut)} à {formatHeure(ev.dateFin)}</li>
          <li>📍 {ev.lieu}</li>
          <li>👥 {ev.placesRestantes > 0 ? `${ev.placesRestantes} place(s) restante(s) sur ${ev.capacite}` : "Complet"}</li>
          {ev.dateLimiteInscription && <li>⏰ Inscriptions jusqu&apos;au {formatDate(ev.dateLimiteInscription)}</li>}
        </ul>
        <p className="texte-paragraphes">{ev.description}</p>
        {ev.statut === "planifie" && (
          <div className="message message-info">
            L&apos;inscription est réservée aux membres du club. <Link to="/connexion" state={{ depuis: "/app/evenements/" + id }}>Connectez-vous</Link> ou <Link to="/rejoindre">rejoignez le club</Link>.
          </div>
        )}
      </article>
    </div>
  );
}

export default EvenementPublic;
