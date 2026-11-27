// =============================================================
// FormulaireEvenement.jsx : créer ou modifier un événement (§7.8,
// Parcours D) : capacité, date limite, liste d'attente, visibilité,
// départements organisateurs, coordinateur.
// =============================================================
import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { apiFetch } from "../api";
import { useAuth } from "../contextes/AuthContext";
import { useFormulaire, Champ, ChampTexte, ChampZone, ChampListe, CaseACocher } from "./Formulaire";
import { Message, Modale } from "./Interface";
import { TYPES_EVENEMENT, versChampDateHeure } from "../outils";

function FormulaireEvenement({ evenement, onFermer, onEnregistre }) {
  const { droits, user } = useAuth();
  const nouveau = !evenement;
  const [deps, setDeps] = useState([]);
  const [coordinateurs, setCoordinateurs] = useState([]);

  const f = useFormulaire({
    titre: evenement ? evenement.titre : "",
    description: evenement ? evenement.description : "",
    type: evenement ? evenement.type : "Atelier",
    lieu: evenement ? evenement.lieu : "",
    dateDebut: evenement ? versChampDateHeure(evenement.dateDebut) : "",
    dateFin: evenement ? versChampDateHeure(evenement.dateFin) : "",
    dateLimiteInscription: evenement && evenement.dateLimiteInscription ? versChampDateHeure(evenement.dateLimiteInscription) : "",
    capacite: evenement ? evenement.capacite : 30,
    listeAttenteActive: evenement ? evenement.listeAttenteActive : true,
    visibilite: evenement ? evenement.visibilite : "public",
    departementsOrganisateurs: evenement ? evenement.departementsOrganisateurs.map((d) => d._id || d) : droits.gestionTransversale ? [] : droits.gere.slice(0, 1),
    coordinateur: evenement && evenement.coordinateur ? evenement.coordinateur._id || evenement.coordinateur : "",
  });

  useEffect(() => {
    apiFetch("/organisation/departements").then((l) => setDeps(l.filter((d) => d.statut === "actif")));
    // Coordinateurs possibles : membres de l'organigramme (sans coordonnées)
    apiFetch("/organisation/organigramme").then((o) => {
      const tous = [...o.bureau, ...o.departements.flatMap((d) => d.personnes)];
      const uniques = [...new Map(tous.map((p) => [p._id, p])).values()].sort((a, b) => a.prenom.localeCompare(b.prenom));
      setCoordinateurs(uniques);
    });
  }, []);

  const envoyer = async (e) => {
    e.preventDefault();
    const v = f.valeurs;
    const local = {};
    if (v.dateDebut && v.dateFin && v.dateFin <= v.dateDebut) local.dateFin = "La fin doit être après le début.";
    if (v.dateLimiteInscription && v.dateDebut && v.dateLimiteInscription > v.dateDebut) local.dateLimiteInscription = "La date limite d'inscription doit être avant le début de l'événement.";
    if (v.departementsOrganisateurs.length === 0) local.departementsOrganisateurs = "Choisissez au moins un département organisateur.";
    if (Object.keys(local).length) return f.setErreurs(local);
    // Les dates « datetime-local » sont converties en date complète (avec le fuseau du navigateur)
    const corps = {
      ...v,
      dateDebut: v.dateDebut ? new Date(v.dateDebut).toISOString() : "",
      dateFin: v.dateFin ? new Date(v.dateFin).toISOString() : "",
      dateLimiteInscription: v.dateLimiteInscription ? new Date(v.dateLimiteInscription).toISOString() : "",
    };
    const r = await f.envoyer(() => apiFetch("/evenements" + (nouveau ? "" : "/" + evenement._id), { method: nouveau ? "POST" : "PUT", body: corps }));
    if (r) onEnregistre(r);
  };

  return (
    <Modale titre={nouveau ? "Nouvel événement" : "Modifier l'événement"} onFermer={onFermer} large>
      <form className="formulaire" onSubmit={envoyer} noValidate>
        <Message type={f.message.type} texte={f.message.texte} />
        <ChampTexte f={f} nom="titre" label="Titre" obligatoire maxLength={120} />
        <ChampZone f={f} nom="description" label="Description" maxLength={3000} rows={3} />
        <div className="ligne-3">
          <ChampListe f={f} nom="type" label="Type" obligatoire vide={null} options={TYPES_EVENEMENT.map((t) => ({ valeur: t, texte: t }))} />
          <ChampTexte f={f} nom="lieu" label="Lieu" obligatoire maxLength={150} />
          <ChampListe f={f} nom="visibilite" label="Visibilité" obligatoire vide={null} options={[{ valeur: "public", texte: "Public (site du club)" }, { valeur: "membres", texte: "Réservé aux membres" }]} />
        </div>
        <div className="ligne-3">
          <ChampTexte f={f} nom="dateDebut" label="Début" type="datetime-local" obligatoire />
          <ChampTexte f={f} nom="dateFin" label="Fin" type="datetime-local" obligatoire min={f.valeurs.dateDebut} />
          <ChampTexte f={f} nom="dateLimiteInscription" label="Date limite d'inscription" type="datetime-local" max={f.valeurs.dateDebut} />
        </div>
        <div className="ligne-2">
          <ChampTexte f={f} nom="capacite" label="Capacité (places)" type="number" min={1} max={10000} obligatoire />
          <ChampListe f={f} nom="coordinateur" label="Coordinateur" vide="— Aucun —" options={coordinateurs.map((p) => ({ valeur: p._id, texte: `${p.prenom} ${p.nom}` + (p._id === user._id ? " (moi)" : "") }))} />
        </div>
        <CaseACocher f={f} nom="listeAttenteActive">Activer la liste d&apos;attente quand l&apos;événement est complet</CaseACocher>
        <Champ label="Départements organisateurs" nom="departementsOrganisateurs" obligatoire erreur={f.erreurs.departementsOrganisateurs}>
          <div className="cases-grille">
            {deps.map((d) => (
              <label key={d._id} className="case case-petite">
                <input type="checkbox" checked={f.valeurs.departementsOrganisateurs.includes(d._id)} onChange={() => f.basculerDansListe("departementsOrganisateurs", d._id)} />
                <span>{d.nom}</span>
              </label>
            ))}
          </div>
        </Champ>
        <div className="boutons-ligne">
          <button className="bouton bouton-principal" disabled={f.enCours}>{nouveau ? "Créer l'événement" : "Enregistrer"}</button>
          <button type="button" className="bouton bouton-discret" onClick={onFermer}>Annuler</button>
        </div>
      </form>
    </Modale>
  );
}

FormulaireEvenement.propTypes = { evenement: PropTypes.object, onFermer: PropTypes.func.isRequired, onEnregistre: PropTypes.func.isRequired };

export default FormulaireEvenement;
