// =============================================================
// FormulaireTache.jsx : créer ou modifier une tâche (§7.6).
// Seuls les départements que l'on peut gérer sont proposés.
// =============================================================
import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { apiFetch } from "../api";
import { useAuth } from "../contextes/AuthContext";
import { useFormulaire, ChampTexte, ChampZone, ChampListe } from "./Formulaire";
import { Message, Modale } from "./Interface";
import { PRIORITES, STATUTS_TACHE, versChampDate } from "../outils";

function FormulaireTache({ tache, departementInitial = "", onFermer, onEnregistre }) {
  const { droits } = useAuth();
  const nouvelle = !tache;
  const [deps, setDeps] = useState([]);
  const [personnes, setPersonnes] = useState([]);
  const aujourdHui = versChampDate(new Date());

  const f = useFormulaire({
    titre: tache ? tache.titre : "",
    description: tache ? tache.description : "",
    departement: tache ? tache.departement._id : departementInitial,
    responsable: tache ? tache.responsable._id : "",
    priorite: tache ? tache.priorite : "normale",
    statut: tache ? tache.statut : "a_faire",
    dateDebut: tache ? versChampDate(tache.dateDebut) : aujourdHui,
    echeance: tache ? versChampDate(tache.echeance) : "",
    checklist: tache ? tache.checklist.map((c) => ({ texte: c.texte, fait: c.fait })) : [],
  });

  // Les départements où je peux créer des tâches
  useEffect(() => {
    apiFetch("/organisation/departements").then((liste) => {
      const autorises = liste.filter(
        (d) => d.statut === "actif" && (droits.gestionTransversale || droits.gere.includes(d._id) || droits.assiste.includes(d._id))
      );
      setDeps(autorises);
      if (!f.valeurs.departement && autorises.length === 1) f.definir("departement", autorises[0]._id);
    });
    // eslint-disable-next-line
  }, []);

  // Les membres du département choisi
  useEffect(() => {
    if (!f.valeurs.departement) return setPersonnes([]);
    apiFetch(`/taches/departement/${f.valeurs.departement}/membres`).then(setPersonnes).catch(() => setPersonnes([]));
  }, [f.valeurs.departement]);

  const changerDepartement = (e) => f.setValeurs((v) => ({ ...v, departement: e.target.value, responsable: "" }));

  const majChecklist = (i, champ, valeur) => {
    const liste = [...f.valeurs.checklist];
    liste[i] = { ...liste[i], [champ]: valeur };
    f.definir("checklist", liste);
  };

  const envoyer = async (e) => {
    e.preventDefault();
    if (f.valeurs.echeance && f.valeurs.dateDebut && f.valeurs.echeance < f.valeurs.dateDebut) {
      f.setErreurs({ echeance: "L'échéance ne peut pas être antérieure à la date de début." });
      return;
    }
    const corps = { ...f.valeurs, echeance: f.valeurs.echeance ? f.valeurs.echeance + "T23:59:00" : "", ...(tache ? { version: tache.__v } : {}) };
    const r = await f.envoyer(() => apiFetch("/taches" + (nouvelle ? "" : "/" + tache._id), { method: nouvelle ? "POST" : "PUT", body: corps }));
    if (r) onEnregistre(r);
  };

  return (
    <Modale titre={nouvelle ? "Nouvelle tâche" : "Modifier la tâche"} onFermer={onFermer} large>
      <form className="formulaire" onSubmit={envoyer} noValidate>
        <Message type={f.message.type} texte={f.message.texte} />
        <ChampTexte f={f} nom="titre" label="Titre" obligatoire maxLength={120} />
        <ChampZone f={f} nom="description" label="Description" maxLength={3000} rows={3} />
        <div className="ligne-2">
          <ChampListe f={f} nom="departement" label="Département" obligatoire onChange={changerDepartement} options={deps.map((d) => ({ valeur: d._id, texte: d.nom }))} />
          <ChampListe f={f} nom="responsable" label="Responsable de la tâche" obligatoire options={personnes.map((p) => ({ valeur: p._id, texte: `${p.prenom} ${p.nom}` }))}
            aide={f.valeurs.departement && personnes.length === 0 ? "Aucun membre actif dans ce département." : undefined} />
        </div>
        <div className="ligne-3">
          <ChampListe f={f} nom="priorite" label="Priorité" obligatoire vide={null} options={Object.entries(PRIORITES).map(([k, v]) => ({ valeur: k, texte: v }))} />
          <ChampTexte f={f} nom="dateDebut" label="Début" type="date" obligatoire />
          <ChampTexte f={f} nom="echeance" label="Échéance" type="date" obligatoire min={f.valeurs.dateDebut} />
        </div>
        {!nouvelle && (
          <ChampListe f={f} nom="statut" label="Statut" obligatoire vide={null} options={Object.entries(STATUTS_TACHE).map(([k, v]) => ({ valeur: k, texte: v }))} />
        )}
        <fieldset className="checklist-edition">
          <legend>Checklist (facultatif)</legend>
          {f.valeurs.checklist.map((c, i) => (
            <div key={i} className="ligne-checklist">
              <input type="checkbox" checked={c.fait} onChange={(e) => majChecklist(i, "fait", e.target.checked)} aria-label="Fait" />
              <input className="champ" value={c.texte} maxLength={200} onChange={(e) => majChecklist(i, "texte", e.target.value)} aria-label={"Élément " + (i + 1)} />
              <button type="button" className="bouton bouton-mini bouton-discret" onClick={() => f.definir("checklist", f.valeurs.checklist.filter((_, j) => j !== i))} aria-label="Supprimer">✕</button>
            </div>
          ))}
          <button type="button" className="bouton bouton-mini bouton-contour" onClick={() => f.definir("checklist", [...f.valeurs.checklist, { texte: "", fait: false }])}>+ Ajouter un élément</button>
        </fieldset>
        <div className="boutons-ligne">
          <button className="bouton bouton-principal" disabled={f.enCours}>{nouvelle ? "Créer la tâche" : "Enregistrer"}</button>
          <button type="button" className="bouton bouton-discret" onClick={onFermer}>Annuler</button>
        </div>
      </form>
    </Modale>
  );
}

FormulaireTache.propTypes = {
  tache: PropTypes.object,
  departementInitial: PropTypes.string,
  onFermer: PropTypes.func.isRequired,
  onEnregistre: PropTypes.func.isRequired,
};

export default FormulaireTache;
