// PageIntrouvable.jsx : route "*"
import { Link } from "react-router-dom";

function PageIntrouvable() {
  return (
    <div className="conteneur conteneur-etroit">
      <div className="carte carte-centree">
        <span className="code-erreur">404</span>
        <h1>Page introuvable</h1>
        <p>Cette page n&apos;existe pas ou a été déplacée.</p>
        <Link to="/" className="bouton bouton-principal">Retour à l&apos;accueil</Link>
      </div>
    </div>
  );
}

export default PageIntrouvable;
