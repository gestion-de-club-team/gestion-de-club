// =============================================================
// CarteEvenement.jsx : un événement dans une liste (props + PropTypes).
// =============================================================
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { formatDate, formatHeure, jourEtMois, estPasse } from "../outils";

function CarteEvenement({ evenement, lien, action = null }) {
  const { jour, mois } = jourEtMois(evenement.dateDebut);
  const passe = estPasse(evenement.dateFin);
  const annule = evenement.statut === "annule";
  const remplissage = Math.min(100, Math.round(((evenement.confirmees || 0) / evenement.capacite) * 100));

  return (
    <article className={"carte-evenement" + (passe || annule ? " passe" : "")}>
      <div className="pastille-date" aria-hidden="true">
        <span className="jour">{jour}</span>
        <span className="mois">{mois}</span>
      </div>
      <div className="carte-evenement-corps">
        <div className="etiquettes">
          <span className={"etiquette type-" + evenement.type.toLowerCase()}>{evenement.type}</span>
          {evenement.visibilite === "membres" && <span className="etiquette">🔒 Membres</span>}
          {evenement.monInscription === "confirmee" && <span className="etiquette etiquette-ok">✓ Inscrit(e)</span>}
          {evenement.monInscription === "attente" && <span className="etiquette etiquette-alerte">⏳ Liste d&apos;attente</span>}
          {annule && <span className="etiquette etiquette-rouge">Annulé</span>}
          {passe && !annule && <span className="etiquette">Terminé</span>}
        </div>
        <h3>
          <Link to={lien}>{evenement.titre}</Link>
        </h3>
        {evenement.description && <p className="description">{evenement.description}</p>}
        <ul className="infos">
          <li>
            📅 {formatDate(evenement.dateDebut)} à {formatHeure(evenement.dateDebut)}
          </li>
          <li>📍 {evenement.lieu}</li>
        </ul>
        {!passe && !annule && (
          <div className="places">
            <div className="barre" role="progressbar" aria-valuenow={remplissage} aria-valuemin={0} aria-valuemax={100} aria-label="Remplissage">
              <div className="barre-remplie" style={{ width: remplissage + "%" }} />
            </div>
            <span>
              {evenement.placesRestantes > 0 ? `${evenement.placesRestantes} place(s) restante(s)` : "Complet"}
              {evenement.attente > 0 && ` · ${evenement.attente} en attente`}
            </span>
          </div>
        )}
        {action && <div className="carte-action">{action}</div>}
      </div>
    </article>
  );
}

CarteEvenement.propTypes = {
  evenement: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    titre: PropTypes.string.isRequired,
    description: PropTypes.string,
    type: PropTypes.string.isRequired,
    dateDebut: PropTypes.string.isRequired,
    dateFin: PropTypes.string.isRequired,
    lieu: PropTypes.string,
    capacite: PropTypes.number.isRequired,
    confirmees: PropTypes.number,
    attente: PropTypes.number,
    placesRestantes: PropTypes.number,
    visibilite: PropTypes.string,
    statut: PropTypes.string,
    monInscription: PropTypes.string,
  }).isRequired,
  lien: PropTypes.string.isRequired,
  action: PropTypes.node,
};

export default CarteEvenement;
