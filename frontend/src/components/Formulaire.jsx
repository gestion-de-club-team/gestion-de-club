// =============================================================
// Formulaire.jsx : outils communs à TOUS les formulaires (§8) :
//   - libellé visible, indication obligatoire / facultatif, aide courte ;
//   - message d'erreur précis SOUS le champ concerné ;
//   - les champs valides sont conservés après une erreur ;
//   - le bouton est désactivé pendant l'envoi (pas de double envoi).
// =============================================================
import { useState } from "react";
import PropTypes from "prop-types";

// ---------- Hook personnalisé : useFormulaire ----------
// const f = useFormulaire({ titre: "" });
// <input name="titre" value={f.valeurs.titre} onChange={f.changer} />
// f.envoyer(async () => { await apiFetch(...) })
export function useFormulaire(valeursInitiales) {
  const [valeurs, setValeurs] = useState(valeursInitiales);
  const [erreurs, setErreurs] = useState({});
  const [message, setMessage] = useState({ type: "info", texte: "" });
  const [enCours, setEnCours] = useState(false);

  const changer = (e) => {
    const { name, type, value, checked } = e.target;
    setValeurs((v) => ({ ...v, [name]: type === "checkbox" ? checked : value }));
    // L'erreur du champ disparaît dès qu'on le corrige
    if (erreurs[name]) setErreurs((er) => ({ ...er, [name]: undefined }));
  };

  const definir = (champ, valeur) => setValeurs((v) => ({ ...v, [champ]: valeur }));

  // Coche / décoche une valeur dans une liste (cases à cocher multiples)
  const basculerDansListe = (champ, valeur) =>
    setValeurs((v) => {
      const liste = v[champ] || [];
      return { ...v, [champ]: liste.includes(valeur) ? liste.filter((x) => x !== valeur) : [...liste, valeur] };
    });

  const envoyer = async (action, texteSucces) => {
    if (enCours) return false; // évite le double clic
    setEnCours(true);
    setErreurs({});
    setMessage({ type: "info", texte: "" });
    try {
      const resultat = await action();
      if (texteSucces) setMessage({ type: "succes", texte: texteSucces });
      return resultat || true;
    } catch (err) {
      setErreurs(err.erreurs || {});
      setMessage({ type: "erreur", texte: err.message });
      return false;
    } finally {
      setEnCours(false);
    }
  };

  return { valeurs, setValeurs, changer, definir, basculerDansListe, erreurs, setErreurs, message, setMessage, enCours, envoyer };
}

// ---------- Composant Champ ----------
export function Champ({ label, nom, erreur, aide, obligatoire = false, children, className = "" }) {
  const idAide = aide ? nom + "-aide" : undefined;
  const idErreur = erreur ? nom + "-erreur" : undefined;
  return (
    <div className={"champ-groupe " + (erreur ? "en-erreur " : "") + className}>
      <label htmlFor={nom}>
        {label} {obligatoire ? <span className="obligatoire" aria-label="obligatoire">*</span> : <span className="facultatif">(facultatif)</span>}
      </label>
      {children}
      {aide && (
        <p className="aide" id={idAide}>
          {aide}
        </p>
      )}
      {erreur && (
        <p className="erreur-champ" id={idErreur} role="alert">
          ⚠ {erreur}
        </p>
      )}
    </div>
  );
}

Champ.propTypes = {
  label: PropTypes.string.isRequired,
  nom: PropTypes.string.isRequired,
  erreur: PropTypes.string,
  aide: PropTypes.string,
  obligatoire: PropTypes.bool,
  children: PropTypes.node.isRequired,
  className: PropTypes.string,
};

// Raccourci : <ChampTexte f={f} nom="titre" label="Titre" obligatoire />
export function ChampTexte({ f, nom, label, type = "text", obligatoire = false, aide, ...autres }) {
  return (
    <Champ label={label} nom={nom} erreur={f.erreurs[nom]} aide={aide} obligatoire={obligatoire}>
      <input
        id={nom}
        name={nom}
        type={type}
        className="champ"
        value={f.valeurs[nom] ?? ""}
        onChange={f.changer}
        required={obligatoire}
        aria-invalid={Boolean(f.erreurs[nom])}
        aria-describedby={f.erreurs[nom] ? nom + "-erreur" : aide ? nom + "-aide" : undefined}
        {...autres}
      />
    </Champ>
  );
}
ChampTexte.propTypes = {
  f: PropTypes.object.isRequired,
  nom: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  type: PropTypes.string,
  obligatoire: PropTypes.bool,
  aide: PropTypes.string,
};

export function ChampZone({ f, nom, label, obligatoire = false, aide, rows = 4, maxLength }) {
  const longueur = (f.valeurs[nom] || "").length;
  return (
    <Champ label={label} nom={nom} erreur={f.erreurs[nom]} aide={aide} obligatoire={obligatoire}>
      <textarea
        id={nom}
        name={nom}
        className="champ"
        rows={rows}
        value={f.valeurs[nom] ?? ""}
        onChange={f.changer}
        maxLength={maxLength}
        required={obligatoire}
        aria-invalid={Boolean(f.erreurs[nom])}
      />
      {maxLength && (
        <span className="compteur">
          {longueur} / {maxLength}
        </span>
      )}
    </Champ>
  );
}
ChampZone.propTypes = {
  f: PropTypes.object.isRequired,
  nom: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  obligatoire: PropTypes.bool,
  aide: PropTypes.string,
  rows: PropTypes.number,
  maxLength: PropTypes.number,
};

// options = [{ valeur, texte }]
export function ChampListe({ f, nom, label, options, obligatoire = false, aide, vide = "— Choisir —", onChange }) {
  return (
    <Champ label={label} nom={nom} erreur={f.erreurs[nom]} aide={aide} obligatoire={obligatoire}>
      <select
        id={nom}
        name={nom}
        className="champ"
        value={f.valeurs[nom] ?? ""}
        onChange={onChange || f.changer}
        required={obligatoire}
        aria-invalid={Boolean(f.erreurs[nom])}
      >
        {vide !== null && <option value="">{vide}</option>}
        {options.map((o) => (
          <option key={o.valeur} value={o.valeur}>
            {o.texte}
          </option>
        ))}
      </select>
    </Champ>
  );
}
ChampListe.propTypes = {
  f: PropTypes.object.isRequired,
  nom: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  options: PropTypes.arrayOf(PropTypes.shape({ valeur: PropTypes.any, texte: PropTypes.string })).isRequired,
  obligatoire: PropTypes.bool,
  aide: PropTypes.string,
  vide: PropTypes.string,
  onChange: PropTypes.func,
};

// Case à cocher simple (jamais pré-cochée pour un consentement)
export function CaseACocher({ f, nom, children }) {
  return (
    <div className={"champ-groupe " + (f.erreurs[nom] ? "en-erreur" : "")}>
      <label className="case">
        <input type="checkbox" name={nom} checked={Boolean(f.valeurs[nom])} onChange={f.changer} aria-invalid={Boolean(f.erreurs[nom])} />
        <span>{children}</span>
      </label>
      {f.erreurs[nom] && (
        <p className="erreur-champ" role="alert">
          ⚠ {f.erreurs[nom]}
        </p>
      )}
    </div>
  );
}
CaseACocher.propTypes = { f: PropTypes.object.isRequired, nom: PropTypes.string.isRequired, children: PropTypes.node.isRequired };
