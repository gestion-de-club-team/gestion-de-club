// MotDePasseOublie.jsx : demande d'un lien de réinitialisation (§11)
import { Link } from "react-router-dom";
import { apiFetch } from "../../api";
import { useFormulaire, ChampTexte } from "../../components/Formulaire";
import { Message } from "../../components/Interface";

function MotDePasseOublie() {
  const f = useFormulaire({ email: "" });
  const envoyer = (e) => {
    e.preventDefault();
    f.envoyer(async () => {
      const r = await apiFetch("/auth/mot-de-passe-oublie", { method: "POST", body: f.valeurs });
      f.setMessage({ type: "succes", texte: r.message });
    });
  };
  return (
    <div className="conteneur conteneur-etroit">
      <form className="carte formulaire formulaire-connexion" onSubmit={envoyer}>
        <h1>Mot de passe oublié</h1>
        <p>Saisissez votre e-mail : vous recevrez un lien valable 1 heure pour choisir un nouveau mot de passe.</p>
        <Message type={f.message.type} texte={f.message.texte} />
        <ChampTexte f={f} nom="email" label="E-mail" type="email" obligatoire autoComplete="email" />
        <button className="bouton bouton-principal bouton-large" disabled={f.enCours}>Envoyer le lien</button>
        <p className="petit-texte">
          Vous pouvez aussi demander un lien au bureau du club. <Link to="/connexion">Retour à la connexion</Link>
        </p>
      </form>
    </div>
  );
}

export default MotDePasseOublie;
