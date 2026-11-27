// =============================================================
// FormulaireCandidature.jsx : le formulaire d'adhésion (§8.1, §8.3).
// Utilisé pour DÉPOSER (page Rejoindre) et pour CORRIGER (page Suivi).
//   - la faculté dépend de l'établissement choisi ; changer
//     d'établissement réinitialise la faculté (§8.3) ;
//   - « Autre » ouvre un champ de précision obligatoire ;
//   - pas de date de naissance : déclaration d'éligibilité (§8.2) ;
//   - consentement et confirmation jamais pré-cochés.
// Le serveur refait TOUTES les vérifications.
// =============================================================
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { useFormulaire, Champ, ChampTexte, ChampZone, ChampListe, CaseACocher } from "./Formulaire";
import { Message } from "./Interface";

const VIDE = {
  prenom: "", nom: "", email: "", telephone: "", cycle: "", anneeEtude: "", specialite: "",
  etablissement: "", etablissementAutre: "", faculte: "", faculteAutre: "",
  departementSouhaite: "", motivation: "", competences: [], competenceAutre: "", disponibilites: [],
  eligibilite: false, consentement: false, confirmation: false, siteInternet: "",
};

function FormulaireCandidature({ referentiels, campagne, initial, modeCorrection = false, onEnvoyer, texteBouton }) {
  const f = useFormulaire({ ...VIDE, ...initial });
  const v = f.valeurs;
  const etab = referentiels.etablissements.find((e) => e._id === v.etablissement);

  // Changer d'établissement remet la faculté à zéro (§8.3)
  const changerEtablissement = (e) => {
    f.setValeurs((x) => ({ ...x, etablissement: e.target.value, faculte: "", faculteAutre: "", etablissementAutre: "" }));
  };

  const soumettre = async (e) => {
    e.preventDefault();
    // Seule la taille du CV est vérifiée ici (pour ne pas envoyer un gros fichier pour rien).
    // Tous les autres contrôles sont faits par le serveur, qui renvoie une erreur par champ.
    const fichier = e.target.cv && e.target.cv.files[0];
    if (fichier && fichier.size > campagne.tailleMaxCvMo * 1024 * 1024) {
      f.setErreurs({ cv: "Le fichier dépasse la taille maximale autorisée." });
      f.setMessage({ type: "erreur", texte: "Certains champs sont invalides. Corrigez-les puis réessayez." });
      return;
    }

    // FormData : nécessaire pour envoyer un fichier avec les champs
    const donnees = new FormData();
    for (const [cle, valeur] of Object.entries(v)) {
      if (Array.isArray(valeur)) valeur.forEach((x) => donnees.append(cle, x));
      else donnees.append(cle, String(valeur));
    }
    if (fichier) donnees.append("cv", fichier);
    const ok = await f.envoyer(() => onEnvoyer(donnees));
    if (!ok) setTimeout(() => document.querySelector(".en-erreur")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };

  return (
    <form className="formulaire" onSubmit={soumettre} noValidate>
      <Message type={f.message.type} texte={f.message.texte} />

      <fieldset className="carte">
        <legend>1. Vos informations</legend>
        <div className="ligne-2">
          <ChampTexte f={f} nom="prenom" label="Prénom" obligatoire autoComplete="given-name" maxLength={50} />
          <ChampTexte f={f} nom="nom" label="Nom" obligatoire autoComplete="family-name" maxLength={60} />
        </div>
        <div className="ligne-2">
          <ChampTexte f={f} nom="email" label="E-mail" type="email" obligatoire autoComplete="email" disabled={modeCorrection}
            aide={modeCorrection ? "L'adresse e-mail ne peut pas être modifiée." : "Nous l'utiliserons pour vous contacter."} />
          <ChampTexte f={f} nom="telephone" label="Téléphone" type="tel" autoComplete="tel" aide="Ex : +216 22 123 456" />
        </div>
      </fieldset>

      <fieldset className="carte">
        <legend>2. Vos études</legend>
        <div className="ligne-3">
          <ChampListe f={f} nom="cycle" label="Cycle" obligatoire options={referentiels.cycles.map((c) => ({ valeur: c, texte: c }))} />
          <ChampListe f={f} nom="anneeEtude" label="Année" obligatoire options={referentiels.anneesEtude.map((a) => ({ valeur: String(a), texte: a === 1 ? "1ère année" : a + "e année" }))} />
          <ChampTexte f={f} nom="specialite" label="Spécialité" maxLength={80} aide="Ex : Informatique de gestion" />
        </div>
        <div className="ligne-2">
          <ChampListe f={f} nom="etablissement" label="Université / établissement" obligatoire onChange={changerEtablissement}
            options={[...referentiels.etablissements.map((e) => ({ valeur: e._id, texte: e.nom })), { valeur: "autre", texte: "Autre établissement" }]} />
          {v.etablissement === "autre" ? (
            <ChampTexte f={f} nom="etablissementAutre" label="Précisez l'établissement" obligatoire maxLength={150} />
          ) : etab && etab.facultes.length > 0 ? (
            <ChampListe f={f} nom="faculte" label="Faculté / institut / école" obligatoire
              options={[...etab.facultes.map((x) => ({ valeur: x, texte: x })), { valeur: "autre", texte: "Autre faculté" }]} />
          ) : (
            <div />
          )}
        </div>
        {(v.faculte === "autre" || (v.etablissement === "autre")) && (
          <ChampTexte f={f} nom="faculteAutre" label="Précisez la faculté / l'institut" obligatoire={v.faculte === "autre"} maxLength={150} />
        )}
      </fieldset>

      <fieldset className="carte">
        <legend>3. Votre candidature</legend>
        <ChampListe f={f} nom="departementSouhaite" label="Département souhaité" obligatoire
          options={referentiels.departementsRecrutement.map((d) => ({ valeur: d._id, texte: d.nom }))}
          aide={referentiels.departementsRecrutement.find((d) => d._id === v.departementSouhaite)?.description} />
        <ChampZone f={f} nom="motivation" label="Motivation" obligatoire rows={5} maxLength={1500} aide="Entre 30 et 1 500 caractères : pourquoi ce club et ce département ?" />

        <Champ label="Compétences" nom="competences" erreur={f.erreurs.competences}>
          <div className="cases-grille">
            {referentiels.competences.map((c) => (
              <label key={c} className="case case-petite">
                <input type="checkbox" checked={v.competences.includes(c)} onChange={() => f.basculerDansListe("competences", c)} />
                <span>{c}</span>
              </label>
            ))}
          </div>
        </Champ>
        <ChampTexte f={f} nom="competenceAutre" label="Autre compétence" maxLength={100} />

        <Champ label="Disponibilités" nom="disponibilites" erreur={f.erreurs.disponibilites}>
          <div className="cases-grille">
            {referentiels.disponibilites.map((d) => (
              <label key={d} className="case case-petite">
                <input type="checkbox" checked={v.disponibilites.includes(d)} onChange={() => f.basculerDansListe("disponibilites", d)} />
                <span>{d}</span>
              </label>
            ))}
          </div>
        </Champ>

        <Champ label="CV / portfolio" nom="cv" erreur={f.erreurs.cv}
          aide={`PDF uniquement, ${campagne.tailleMaxCvMo} Mo maximum.${modeCorrection && initial.cvEnvoye ? " Un CV a déjà été envoyé : choisissez un fichier seulement pour le remplacer." : ""}`}>
          <input id="cv" name="cv" type="file" accept="application/pdf,.pdf" className="champ" />
        </Champ>
      </fieldset>

      <fieldset className="carte">
        <legend>4. Confirmation</legend>
        <p className="message message-info">Condition d&apos;adhésion : {campagne.regleEligibilite}</p>
        <CaseACocher f={f} nom="eligibilite">Je remplis les conditions d&apos;adhésion indiquées ci-dessus. *</CaseACocher>
        <CaseACocher f={f} nom="consentement">
          J&apos;accepte que mes données soient utilisées pour traiter ma candidature, selon la <Link to="/confidentialite" target="_blank">notice de confidentialité</Link> (version {campagne.versionNotice}). *
        </CaseACocher>
        <CaseACocher f={f} nom="confirmation">Je confirme l&apos;exactitude des informations saisies. *</CaseACocher>
        {/* Champ piège invisible : les robots le remplissent, les humains non */}
        <input type="text" name="siteInternet" value={v.siteInternet} onChange={f.changer} className="champ-piege" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      </fieldset>

      <button className="bouton bouton-principal bouton-large" disabled={f.enCours}>
        {f.enCours ? "Envoi en cours…" : texteBouton}
      </button>
      <p className="petit-texte">* champ obligatoire</p>
    </form>
  );
}

FormulaireCandidature.propTypes = {
  referentiels: PropTypes.object.isRequired,
  campagne: PropTypes.object.isRequired,
  initial: PropTypes.object,
  modeCorrection: PropTypes.bool,
  onEnvoyer: PropTypes.func.isRequired,
  texteBouton: PropTypes.string.isRequired,
};

export default FormulaireCandidature;
