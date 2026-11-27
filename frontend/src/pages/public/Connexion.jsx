// =============================================================
// Connexion.jsx : e-mail, mot de passe, mot de passe oublié et lien
// vers la candidature (§13 « Écrans indispensables »).
// =============================================================
import { Link, Navigate, useLocation } from "react-router-dom";
import { apiFetch } from "../../api";
import { useAuth } from "../../contextes/AuthContext";
import { useClub } from "../../contextes/ClubContext";
import { useFormulaire, ChampTexte } from "../../components/Formulaire";
import { LogoClub, Message } from "../../components/Interface";

function Connexion() {
  const { estConnecte, connecter } = useAuth();
  const { club, nom } = useClub();
  const location = useLocation();
  const f = useFormulaire({ email: "", motDePasse: "" });

  if (estConnecte) {
    const depuis = location.state && location.state.depuis;
    return <Navigate to={depuis && depuis.startsWith("/app") ? depuis : "/app"} replace />;
  }

  const seConnecter = async (e) => {
    e.preventDefault();
    await f.envoyer(async () => {
      const data = await apiFetch("/auth/connexion", { method: "POST", body: f.valeurs });
      connecter(data); // estConnecte devient true → <Navigate /> redirige
    });
  };

  return (
    <div className="conteneur conteneur-etroit">
      <form className="carte formulaire formulaire-connexion" onSubmit={seConnecter}>
        <div className="centre">
          <LogoClub logo={club ? club.logo : ""} taille={52} />
          <h1>Connexion</h1>
          <p>Espace membre — {nom}</p>
        </div>
        {location.state && location.state.expiree && <Message type="alerte" texte="Votre session a expiré. Reconnectez-vous." />}
        <Message type={f.message.type} texte={f.message.texte} />
        <ChampTexte f={f} nom="email" label="E-mail" type="email" obligatoire autoComplete="email" autoFocus />
        <ChampTexte f={f} nom="motDePasse" label="Mot de passe" type="password" obligatoire autoComplete="current-password" />
        <button className="bouton bouton-principal bouton-large" disabled={f.enCours}>{f.enCours ? "Connexion…" : "Se connecter"}</button>
        <p className="petit-texte">
          <Link to="/mot-de-passe-oublie">Mot de passe oublié ?</Link> · Pas encore membre ? <Link to="/rejoindre">Envoyer une candidature</Link>
        </p>
      </form>
    </div>
  );
}

export default Connexion;
