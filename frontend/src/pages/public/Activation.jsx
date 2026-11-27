// =============================================================
// Activation.jsx : le membre ouvre le lien reçu et choisit son mot
// de passe. Ouvrir ce lien prouve qu'il possède l'e-mail (RG-02).
// Sert aussi pour la réinitialisation du mot de passe.
// =============================================================
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../../api";
import { useFormulaire, ChampTexte } from "../../components/Formulaire";
import { Chargement, Message } from "../../components/Interface";

function Activation() {
  const { jeton } = useParams();
  const [infos, setInfos] = useState(null);
  const [erreur, setErreur] = useState("");
  const [fini, setFini] = useState("");
  const f = useFormulaire({ motDePasse: "", confirmation: "" });

  useEffect(() => {
    apiFetch("/auth/jeton/" + jeton).then(setInfos).catch((e) => setErreur(e.message));
  }, [jeton]);

  const envoyer = (e) => {
    e.preventDefault();
    if (f.valeurs.motDePasse !== f.valeurs.confirmation) {
      f.setErreurs({ confirmation: "Les deux mots de passe ne sont pas identiques." });
      return;
    }
    f.envoyer(async () => {
      const r = await apiFetch("/auth/activer", { method: "POST", body: { ...f.valeurs, jeton } });
      setFini(r.message);
    });
  };

  if (erreur) return <div className="conteneur conteneur-etroit"><Message type="erreur" texte={erreur} /></div>;
  if (!infos) return <Chargement />;
  if (fini) {
    return (
      <div className="conteneur conteneur-etroit">
        <div className="carte carte-centree">
          <span className="grande-icone">✅</span>
          <h1>C&apos;est fait !</h1>
          <p>{fini}</p>
          <Link to="/connexion" className="bouton bouton-principal">Se connecter</Link>
        </div>
      </div>
    );
  }

  const activation = infos.type === "activation";
  return (
    <div className="conteneur conteneur-etroit">
      <form className="carte formulaire formulaire-connexion" onSubmit={envoyer}>
        <h1>{activation ? `Bienvenue ${infos.prenom} !` : "Nouveau mot de passe"}</h1>
        <p>{activation ? "Choisissez votre mot de passe pour activer votre compte membre." : "Choisissez un nouveau mot de passe."} Compte : <strong>{infos.email}</strong></p>
        <Message type={f.message.type} texte={f.message.texte} />
        <ChampTexte f={f} nom="motDePasse" label="Mot de passe" type="password" obligatoire autoComplete="new-password" aide="8 caractères minimum, avec au moins une lettre et un chiffre." />
        <ChampTexte f={f} nom="confirmation" label="Confirmer le mot de passe" type="password" obligatoire autoComplete="new-password" />
        <button className="bouton bouton-principal bouton-large" disabled={f.enCours}>{activation ? "Activer mon compte" : "Enregistrer"}</button>
      </form>
    </div>
  );
}

export default Activation;
