// =============================================================
// EspaceLayout.jsx : l'espace privé (navigation privée du §13).
// Le menu s'adapte aux droits ; <Outlet /> affiche la page choisie.
// =============================================================
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contextes/AuthContext";
import { useClub } from "../contextes/ClubContext";
import { apiFetch } from "../api";
import { Avatar, LogoClub, Message } from "./Interface";

function EspaceLayout() {
  const { user, droits, affectations, deconnecter, sessionExpiree } = useAuth();
  const { club, nom } = useClub();
  const [nonLues, setNonLues] = useState(0);
  const [menuOuvert, setMenuOuvert] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  // Compteur de notifications non lues : au changement de page + toutes les 60 s
  useEffect(() => {
    let actif = true;
    const lire = () =>
      apiFetch("/notifications/compteur")
        .then((d) => actif && setNonLues(d.nonLues))
        .catch(() => {});
    lire();
    const minuteur = setInterval(lire, 60000);
    setMenuOuvert(false);
    window.scrollTo(0, 0);
    return () => {
      actif = false;
      clearInterval(minuteur);
    };
  }, [pathname]);

  useEffect(() => {
    if (sessionExpiree) navigate("/connexion", { state: { expiree: true, depuis: pathname } });
  }, [sessionExpiree, navigate, pathname]);

  if (!user) return null;

  const peutVoirMembres = droits.vueGlobale || (droits.gere && droits.gere.length > 0) || (droits.assiste && droits.assiste.length > 0);
  const principale = affectations.find((a) => a.estPrincipale) || affectations[0];

  // Le menu : chaque lien n'apparaît que si l'utilisateur a le droit
  const menu = [
    { titre: "Mon club", liens: [
      { to: "/app", texte: "Tableau de bord", icone: "📊", fin: true },
      { to: "/app/organigramme", texte: "Organigramme", icone: "🏛️" },
      { to: "/app/departements", texte: "Départements", icone: "🗂️" },
      peutVoirMembres && { to: "/app/membres", texte: "Membres", icone: "👥" },
      droits.recruter && { to: "/app/recrutement", texte: "Recrutement", icone: "📝" },
    ] },
    { titre: "Activités", liens: [
      { to: "/app/taches", texte: "Tâches", icone: "✅" },
      { to: "/app/evenements", texte: "Événements", icone: "📅" },
      { to: "/app/annonces", texte: "Annonces", icone: "📢" },
    ] },
    droits.administrer && { titre: "Administration", liens: [
      { to: "/app/organisation", texte: "Postes et affectations", icone: "🧩" },
      { to: "/app/parametres", texte: "Paramètres", icone: "⚙️" },
      { to: "/app/journal", texte: "Journal d'audit", icone: "🧾" },
    ] },
  ].filter(Boolean);

  return (
    <div className="espace">
      <a href="#contenu-espace" className="lien-evitement">
        Aller au contenu
      </a>
      <header className="espace-barre">
        <button className="bouton-menu bouton-menu-espace" onClick={() => setMenuOuvert(!menuOuvert)} aria-expanded={menuOuvert} aria-label="Menu">
          {menuOuvert ? "✕" : "☰"}
        </button>
        <Link to="/" className="marque">
          <LogoClub logo={club ? club.logo : ""} taille={30} />
          <strong>{club && club.acronyme ? club.acronyme : nom}</strong>
        </Link>
        <div className="espace-barre-droite">
          <Link to="/app/notifications" className="cloche" aria-label={`Notifications : ${nonLues} non lue(s)`}>
            🔔{nonLues > 0 && <span className="pastille">{nonLues > 99 ? "99+" : nonLues}</span>}
          </Link>
          <Link to="/app/profil" className="utilisateur-lien">
            <Avatar prenom={user.prenom} nom={user.nom} />
            <span className="utilisateur-texte">
              <strong>
                {user.prenom} {user.nom}
              </strong>
              <small>{principale ? principale.poste.titre : droits.estAdmin ? "Administrateur" : "Membre"}</small>
            </span>
          </Link>
          <button className="bouton bouton-discret" onClick={async () => { await deconnecter(); navigate("/"); }}>
            Déconnexion
          </button>
        </div>
      </header>

      <div className="espace-corps">
        <aside className={"espace-menu" + (menuOuvert ? " ouvert" : "")} aria-label="Menu de l'espace">
          {menu.map((groupe) => (
            <div key={groupe.titre} className="menu-groupe">
              <p className="menu-titre">{groupe.titre}</p>
              {groupe.liens.filter(Boolean).map((l) => (
                <NavLink key={l.to} to={l.to} end={l.fin}>
                  <span aria-hidden="true">{l.icone}</span> {l.texte}
                </NavLink>
              ))}
            </div>
          ))}
          <button className="bouton bouton-contour menu-deconnexion" onClick={async () => { await deconnecter(); navigate("/"); }}>
            Déconnexion
          </button>
        </aside>
        <main className="espace-contenu" id="contenu-espace">
          {sessionExpiree && <Message type="alerte" texte="Votre session a expiré. Reconnectez-vous." />}
          {/* key={pathname} : React recrée la div à chaque page → l'animation se rejoue */}
          <div key={pathname} className="transition-page">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export default EspaceLayout;
