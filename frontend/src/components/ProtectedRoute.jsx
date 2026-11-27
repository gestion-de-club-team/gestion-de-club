// =============================================================
// ProtectedRoute.jsx (chapitre 6, diapositive 28), amélioré :
//   - pas connecté → /connexion (on retient la page demandée)
//   - droit="recruter" (par ex.) et l'utilisateur ne l'a pas → page « accès refusé »
// RAPPEL : c'est seulement de l'affichage. Le serveur refuse aussi (T-09).
// =============================================================
import { Navigate, useLocation, Link } from "react-router-dom";
import PropTypes from "prop-types";
import { useAuth } from "../contextes/AuthContext";
import { Chargement } from "./Interface";

function ProtectedRoute({ children, droit }) {
  const { estConnecte, droits, chargement } = useAuth();
  const location = useLocation();

  if (chargement) return <Chargement />;
  if (!estConnecte) return <Navigate to="/connexion" state={{ depuis: location.pathname }} replace />;

  if (droit && !droits[droit]) {
    return (
      <div className="carte carte-centree">
        <span className="code-erreur">403</span>
        <h1>Accès refusé</h1>
        <p>Vous n&apos;avez pas l&apos;autorisation d&apos;effectuer cette action.</p>
        <Link to="/app" className="bouton bouton-principal">
          Retour au tableau de bord
        </Link>
      </div>
    );
  }
  return children;
}

ProtectedRoute.propTypes = {
  children: PropTypes.node.isRequired,
  droit: PropTypes.string,
};

export default ProtectedRoute;
