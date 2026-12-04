// =============================================================
// Profil.jsx : mon profil, mes fonctions, mon mot de passe et mes
// préférences de notification (§7.3, §7.15).
// =============================================================
import { useState } from "react";
import { apiFetch } from "../../api";
import { useAuth } from "../../contextes/AuthContext";
import { useFormulaire, ChampTexte, ChampListe, CaseACocher } from "../../components/Formulaire";
import { Avatar, Badge, EnTete, Message } from "../../components/Interface";
import { NIVEAUX_POSTE } from "../../outils";

const CYCLES = ["Licence", "Master", "Doctorat", "Ingénieur", "Autre"];

function Profil() {
  const { user, affectations, connecter, droits } = useAuth();
  const [succesPrefs, setSuccesPrefs] = useState("");

  const profil = useFormulaire({
    prenom: user.prenom,
    nom: user.nom,
    telephone: user.telephone || "",
    cycle: user.cycle || "",
    anneeEtude: user.anneeEtude ? String(user.anneeEtude) : "",
    specialite: user.specialite || "",
  });
  const mdp = useFormulaire({ actuel: "", nouveau: "", confirmation: "" });
  const prefs = useFormulaire({ annonce: user.preferences ? user.preferences.annonce !== false : true, evenement: user.preferences ? user.preferences.evenement !== false : true });

  const enregistrerProfil = (e) => {
    e.preventDefault();
    profil.envoyer(async () => connecter(await apiFetch("/auth/moi", { method: "PUT", body: profil.valeurs })), "Profil mis à jour.");
  };
  const changerMdp = async (e) => {
    e.preventDefault();
    if (mdp.valeurs.nouveau !== mdp.valeurs.confirmation) return mdp.setErreurs({ confirmation: "Les deux mots de passe ne sont pas identiques." });
    const ok = await mdp.envoyer(() => apiFetch("/auth/moi/mot-de-passe", { method: "PUT", body: mdp.valeurs }), "Mot de passe modifié.");
    if (ok) mdp.setValeurs({ actuel: "", nouveau: "", confirmation: "" });
  };
  const enregistrerPrefs = async (e) => {
    e.preventDefault();
    await prefs.envoyer(() => apiFetch("/auth/moi/preferences", { method: "PUT", body: prefs.valeurs }));
    setSuccesPrefs("Préférences enregistrées.");
  };

  return (
    <>
      <EnTete titre="Mon profil" />
      <div className="entete-fiche">
        <Avatar prenom={user.prenom} nom={user.nom} grand />
        <div>
          <h2>{user.prenom} {user.nom}</h2>
          <p className="texte-doux">{user.email} {droits.estAdmin && <Badge texte="Administrateur" couleur="violet" />}</p>
        </div>
      </div>

      <div className="grille-2">
        <form className="carte formulaire" onSubmit={enregistrerProfil} noValidate>
          <h2>معلوماتي الشخصية</h2>
          <Message type={profil.message.type} texte={profil.message.texte} />
          <div className="ligne-2">
            <ChampTexte f={profil} nom="prenom" label="Prénom" obligatoire />
            <ChampTexte f={profil} nom="nom" label="Nom" obligatoire />
          </div>
          <ChampTexte f={profil} nom="telephone" label="Téléphone" type="tel" aide="Visible uniquement par le bureau et vos responsables." />
          <div className="ligne-3">
            <ChampListe f={profil} nom="cycle" label="Cycle" options={CYCLES.map((c) => ({ valeur: c, texte: c }))} />
            <ChampListe f={profil} nom="anneeEtude" label="Année" options={[1, 2, 3, 4, 5].map((a) => ({ valeur: String(a), texte: String(a) }))} />
            <ChampTexte f={profil} nom="specialite" label="Spécialité" maxLength={80} />
          </div>
          <button className="bouton bouton-principal" disabled={profil.enCours}>Enregistrer</button>
        </form>

        <div>
          <section className="carte">
            <h2>Mes fonctions</h2>
            {affectations.length === 0 ? <p className="texte-doux">Aucune fonction (sans département).</p> : (
              <ul className="liste-simple">
                {affectations.map((a) => (
                  <li key={a._id}>
                    <div><strong>{a.estPrincipale && "★ "}{a.poste.titre}</strong><span className="sous-ligne">{a.departement ? a.departement.nom : "Bureau exécutif"}</span></div>
                    <Badge texte={NIVEAUX_POSTE[a.poste.niveau]} couleur="gris" />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <form className="carte formulaire marge-haut" onSubmit={changerMdp} noValidate>
            <h2>Mot de passe</h2>
            <Message type={mdp.message.type} texte={mdp.message.texte} />
            <ChampTexte f={mdp} nom="actuel" label="Mot de passe actuel" type="password" obligatoire autoComplete="current-password" />
            <ChampTexte f={mdp} nom="nouveau" label="Nouveau mot de passe" type="password" obligatoire autoComplete="new-password" aide="8 caractères minimum, avec au moins une lettre et un chiffre." />
            <ChampTexte f={mdp} nom="confirmation" label="Confirmer" type="password" obligatoire autoComplete="new-password" />
            <button className="bouton bouton-principal" disabled={mdp.enCours}>Changer le mot de passe</button>
          </form>

          <form className="carte formulaire marge-haut" id="preferences" onSubmit={enregistrerPrefs}>
            <h2>Préférences de notification</h2>
            <Message type="succes" texte={succesPrefs} />
            <p className="aide">Les notifications essentielles (tâches, compte, candidatures) restent toujours actives.</p>
            <CaseACocher f={prefs} nom="annonce">Me notifier des nouvelles annonces</CaseACocher>
            <CaseACocher f={prefs} nom="evenement">Me notifier des nouveaux événements</CaseACocher>
            <button className="bouton bouton-principal" disabled={prefs.enCours}>Enregistrer</button>
          </form>
        </div>
      </div>
    </>
  );
}

export default Profil;
