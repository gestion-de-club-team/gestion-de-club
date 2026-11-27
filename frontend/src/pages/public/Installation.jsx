// =============================================================
// Installation.jsx : Parcours A, étape 1 — tout premier lancement.
// Crée le premier administrateur et le club, puis ouvre l'assistant
// de configuration (Paramètres).
// =============================================================
import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { apiFetch } from "../../api";
import { useAuth } from "../../contextes/AuthContext";
import { useClub } from "../../contextes/ClubContext";
import { useFormulaire, ChampTexte } from "../../components/Formulaire";
import { Chargement, Message } from "../../components/Interface";

function Installation() {
  const [installe, setInstalle] = useState(null);
  const { recharger } = useAuth();
  const club = useClub();
  const navigate = useNavigate();
  const f = useFormulaire({ nomOfficiel: "", emailContact: "", prenom: "", nom: "", email: "", motDePasse: "" });

  useEffect(() => {
    apiFetch("/installation/etat").then((d) => setInstalle(d.installe)).catch(() => setInstalle(true));
  }, []);

  if (installe === null) return <Chargement />;
  if (installe) return <Navigate to="/" replace />;

  const envoyer = (e) => {
    e.preventDefault();
    f.envoyer(async () => {
      await apiFetch("/installation", { method: "POST", body: f.valeurs });
      await recharger();
      club.recharger();
      navigate("/app/parametres");
    });
  };

  return (
    <div className="conteneur conteneur-moyen">
      <div className="entete-page">
        <h1>Installation de l&apos;application</h1>
        <p>Première connexion : créez le club et le compte du premier administrateur. Vous compléterez ensuite la configuration étape par étape.</p>
      </div>
      <form className="formulaire" onSubmit={envoyer} noValidate>
        <Message type={f.message.type} texte={f.message.texte} />
        <fieldset className="carte">
          <legend>Le club</legend>
          <ChampTexte f={f} nom="nomOfficiel" label="Nom officiel du club" obligatoire maxLength={100} aide="Ex : Club Informatique, Club Théâtre, Club Robotique…" />
          <ChampTexte f={f} nom="emailContact" label="Adresse e-mail officielle du club" type="email" obligatoire />
        </fieldset>
        <fieldset className="carte">
          <legend>Le premier administrateur</legend>
          <div className="ligne-2">
            <ChampTexte f={f} nom="prenom" label="Prénom" obligatoire />
            <ChampTexte f={f} nom="nom" label="Nom" obligatoire />
          </div>
          <ChampTexte f={f} nom="email" label="Votre e-mail" type="email" obligatoire autoComplete="email" />
          <ChampTexte f={f} nom="motDePasse" label="Mot de passe" type="password" obligatoire autoComplete="new-password" aide="8 caractères minimum, avec au moins une lettre et un chiffre." />
        </fieldset>
        <button className="bouton bouton-principal bouton-large" disabled={f.enCours}>Créer le club</button>
      </form>
    </div>
  );
}

export default Installation;
