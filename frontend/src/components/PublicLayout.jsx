// =============================================================
// PublicLayout.jsx : mise en page du site public (Layout + Outlet,
// chapitre 6). Navigation publique demandée au §13.
// =============================================================
import { useState, useEffect } from "react";
import { Link, NavLink, Outlet, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contextes/AuthContext";
import { useClub } from "../contextes/ClubContext";
import { LogoClub, Message } from "./Interface";

function PublicLayout() {
  const { estConnecte } = useAuth();
  const { infos, club, nom, erreur } = useClub();
  const [menuOuvert, setMenuOuvert] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    setMenuOuvert(false);
  }, [pathname]);

  useEffect(() => {
    document.title = nom;
  }, [nom]);

  // Tout premier lancement : aucun compte → assistant d'installation
  if (infos && infos.installe === false && pathname !== "/installation") {
    return <Navigate to="/installation" replace />;
  }

  const logo = club ? club.logo : "";

  return (
    <div className="page">
      <a href="#contenu" className="lien-evitement">
        Aller au contenu
      </a>
      <header className="navbar">
        <div className="navbar-interieur">
          <Link to="/" className="marque">
            <LogoClub logo={logo} taille={34} />
            <span>
              <strong>{club && club.acronyme ? club.acronyme : nom}</strong>
              {club && club.etablissement && <small>{club.ville || club.etablissement}</small>}
            </span>
          </Link>
          <button className="bouton-menu" onClick={() => setMenuOuvert(!menuOuvert)} aria-expanded={menuOuvert} aria-label="Menu">
            {menuOuvert ? "✕" : "☰"}
          </button>
          <nav className={menuOuvert ? "liens ouvert" : "liens"} aria-label="Navigation principale">
            <NavLink to="/" end>
              Accueil
            </NavLink>
            <NavLink to="/club">Le club</NavLink>
            <NavLink to="/evenements">Événements</NavLink>
            <NavLink to="/actualites">Actualités</NavLink>
            <NavLink to="/contact">Contact</NavLink>
            {estConnecte ? (
              <Link to="/app" className="bouton bouton-principal">
                Mon espace
              </Link>
            ) : (
              <>
                <NavLink to="/connexion">Connexion</NavLink>
                <Link to="/rejoindre" className="bouton bouton-principal">
                  Rejoindre le club
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="contenu" id="contenu">
        {erreur && (
          <div className="conteneur">
            <Message type="erreur" texte={erreur} />
          </div>
        )}
        {infos && infos.publie === false && infos.installe && (
          <div className="conteneur">
            <Message type="alerte" texte="Le site du club est en cours de configuration. La page publique sera bientôt disponible." />
          </div>
        )}
        <div key={pathname} className="transition-page">
          <Outlet />
        </div>
      </main>

      <footer className="footer">
        <div className="footer-interieur">
          <div>
            <div className="marque marque-footer">
              <LogoClub logo={logo} taille={30} />
              <strong>{nom}</strong>
            </div>
            {club && <p>{[club.faculte, club.etablissement, club.ville].filter(Boolean).join(" · ")}</p>}
          </div>
          <div>
            <h2>Navigation</h2>
            <Link to="/club">Le club</Link>
            <Link to="/evenements">Événements</Link>
            <Link to="/rejoindre">Rejoindre</Link>
            <Link to="/candidature">Suivre ma candidature</Link>
          </div>
          <div>
            <h2>Contact</h2>
            {club && club.emailContact && <a href={"mailto:" + club.emailContact}>{club.emailContact}</a>}
            {club && club.telephone && <span>{club.telephone}</span>}
            <Link to="/confidentialite">Confidentialité</Link>
          </div>
        </div>
        <p className="copyright">
          © {new Date().getFullYear()} {nom}
        </p>
      </footer>
    </div>
  );
}

export default PublicLayout;
