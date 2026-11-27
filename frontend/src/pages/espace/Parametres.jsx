// =============================================================
// Parametres.jsx : assistant de configuration étape par étape, avec
// sauvegarde de la progression (§3, §13 « Configuration du club »).
//   1. Identité et contact    2. Établissement    3. Année universitaire
//   4. Mandats                5. Référentiel des établissements
//   6. Publication
// =============================================================
import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { apiFetch } from "../../api";
import { useClub } from "../../contextes/ClubContext";
import { useFormulaire, Champ, ChampTexte, ChampZone, ChampListe } from "../../components/Formulaire";
import { Badge, Chargement, EnTete, LogoClub, Message, Modale } from "../../components/Interface";
import { formatDateCourte } from "../../outils";

const ETAPES = ["Identité", "Établissement", "Année", "Mandats", "Référentiel", "Publication"];

function Parametres() {
  const [data, setData] = useState(null);
  const [ref, setRef] = useState(null);
  const [etape, setEtape] = useState(1);
  const [erreur, setErreur] = useState("");
  const club = useClub();

  const charger = useCallback(async () => {
    try {
      const [d, r] = await Promise.all([apiFetch("/club"), apiFetch("/club/referentiels")]);
      setData(d);
      setRef(r);
      return d;
    } catch (e) {
      setErreur(e.message);
    }
  }, []);

  useEffect(() => {
    charger().then((d) => d && setEtape(Math.min(d.club.etapeConfiguration, 6)));
  }, [charger]);

  if (erreur) return <Message type="erreur" texte={erreur} />;
  if (!data || !ref) return <Chargement />;

  const suivant = async () => {
    await charger();
    club.recharger();
    setEtape((e) => Math.min(e + 1, 6));
  };

  return (
    <>
      <EnTete titre="Paramètres du club" sousTitre="Rien n'est écrit en dur : tout se règle ici." />
      <ol className="etapes-assistant" aria-label="Étapes de configuration">
        {ETAPES.map((nom, i) => (
          <li key={nom}>
            <button className={(etape === i + 1 ? "actif " : "") + (i + 1 < data.club.etapeConfiguration ? "fait" : "")} onClick={() => setEtape(i + 1)} aria-current={etape === i + 1 ? "step" : undefined}>
              <span className="numero">{i + 1 < data.club.etapeConfiguration && etape !== i + 1 ? "✓" : i + 1}</span> {nom}
            </button>
          </li>
        ))}
      </ol>

      {etape === 1 && <EtapeIdentite club={data.club} onSuivant={suivant} />}
      {etape === 2 && <EtapeEtablissement club={data.club} referentiels={ref} onSuivant={suivant} onReferentiel={charger} />}
      {etape === 3 && <EtapeAnnee club={data.club} referentiels={ref} onSuivant={suivant} />}
      {etape === 4 && <EtapeMandats mandats={data.mandats} onChange={charger} onSuivant={() => setEtape(5)} />}
      {etape === 5 && <EtapeReferentiel onChange={charger} onSuivant={() => setEtape(6)} />}
      {etape === 6 && <EtapePublication data={data} onChange={async () => { await charger(); club.recharger(); }} />}
    </>
  );
}

// ---------- 1. Identité ----------
function EtapeIdentite({ club, onSuivant }) {
  const f = useFormulaire({
    nomOfficiel: club.nomOfficiel,
    acronyme: club.acronyme,
    description: club.description,
    emailContact: club.emailContact,
    telephone: club.telephone,
    siteWeb: club.siteWeb,
    facebook: club.reseaux ? club.reseaux.facebook : "",
    instagram: club.reseaux ? club.reseaux.instagram : "",
    linkedin: club.reseaux ? club.reseaux.linkedin : "",
  });
  const [logo, setLogo] = useState(club.logo ? "/api/club/logo/" + club.logo : "");
  const [erreurLogo, setErreurLogo] = useState("");

  const envoyerLogo = async (e) => {
    const fichier = e.target.files[0];
    if (!fichier) return;
    setErreurLogo("");
    const donnees = new FormData();
    donnees.append("logo", fichier);
    try {
      const r = await apiFetch("/club/logo", { method: "POST", body: donnees });
      setLogo(r.logo);
    } catch (err) {
      setErreurLogo((err.erreurs && err.erreurs.logo) || err.message);
    }
  };

  const envoyer = async (e) => {
    e.preventDefault();
    const { facebook, instagram, linkedin, ...reste } = f.valeurs;
    const ok = await f.envoyer(() => apiFetch("/club", { method: "PUT", body: { etape: 1, ...reste, reseaux: { facebook, instagram, linkedin } } }));
    // Les erreurs des réseaux arrivent sous la forme « reseaux.facebook »
    if (!ok) f.setErreurs((er) => Object.fromEntries(Object.entries(er).map(([k, v]) => [k.replace("reseaux.", ""), v])));
    else onSuivant();
  };

  return (
    <form className="carte formulaire" onSubmit={envoyer} noValidate>
      <h2>1. Identité et contact</h2>
      <Message type={f.message.type} texte={f.message.texte} />
      <div className="ligne-2-1">
        <ChampTexte f={f} nom="nomOfficiel" label="Nom officiel du club" obligatoire maxLength={100} aide="2 à 100 caractères." />
        <ChampTexte f={f} nom="acronyme" label="Nom court / acronyme" maxLength={20} />
      </div>
      <ChampZone f={f} nom="description" label="Description (page publique)" maxLength={2000} rows={4} aide="20 caractères minimum pour publier la page." />
      <Champ label="Logo" nom="logo" erreur={erreurLogo} aide="PNG, JPG ou WebP, 2 Mo maximum.">
        <div className="ligne-logo">
          <LogoClub logo={logo} taille={56} />
          <input id="logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={envoyerLogo} className="champ" />
        </div>
      </Champ>
      <div className="ligne-2">
        <ChampTexte f={f} nom="emailContact" label="Adresse e-mail officielle" type="email" obligatoire />
        <ChampTexte f={f} nom="telephone" label="Téléphone de contact" type="tel" aide="Format international, ex : +216 73 000 000" />
      </div>
      <ChampTexte f={f} nom="siteWeb" label="Site web" type="url" placeholder="https://" />
      <div className="ligne-3">
        <ChampTexte f={f} nom="facebook" label="Facebook" type="url" placeholder="https://" />
        <ChampTexte f={f} nom="instagram" label="Instagram" type="url" placeholder="https://" />
        <ChampTexte f={f} nom="linkedin" label="LinkedIn" type="url" placeholder="https://" />
      </div>
      <button className="bouton bouton-principal" disabled={f.enCours}>Enregistrer et continuer →</button>
    </form>
  );
}

// ---------- 2. Établissement ----------
function EtapeEtablissement({ club, referentiels, onSuivant, onReferentiel }) {
  const [ajout, setAjout] = useState(false);
  const f = useFormulaire({ pays: club.pays || "", ville: club.ville, etablissement: club.etablissement || "", faculte: club.faculte });
  const etab = referentiels.etablissements.find((e) => e._id === f.valeurs.etablissement);
  const envoyer = async (e) => {
    e.preventDefault();
    if (await f.envoyer(() => apiFetch("/club", { method: "PUT", body: { etape: 2, ...f.valeurs } }))) onSuivant();
  };
  return (
    <>
    <form className="carte formulaire" onSubmit={envoyer} noValidate>
      <h2>2. Établissement</h2>
      <Message type={f.message.type} texte={f.message.texte} />
      <div className="ligne-2">
        <ChampTexte f={f} nom="pays" label="Pays" obligatoire />
        <ChampTexte f={f} nom="ville" label="Ville" obligatoire />
      </div>
      {referentiels.etablissements.length === 0 && (
        <p className="message message-info">La liste des établissements est vide : ajoutez d&apos;abord votre université ou école.</p>
      )}
      <ChampListe f={f} nom="etablissement" label="Université / établissement" obligatoire
        onChange={(e) => f.setValeurs((v) => ({ ...v, etablissement: e.target.value, faculte: "" }))}
        options={referentiels.etablissements.map((e) => ({ valeur: e._id, texte: e.nom }))}
        aide="Absent de la liste ? Ajoutez-le avec le bouton ci-dessous." />
      <button type="button" className="bouton bouton-contour bouton-mini aligne-debut" onClick={() => setAjout(true)}>+ Ajouter un établissement</button>
      {etab && etab.facultes.length > 0 && (
        <ChampListe f={f} nom="faculte" label="Faculté / institut / école" obligatoire options={etab.facultes.map((x) => ({ valeur: x, texte: x }))}
          aide="Laissez la faculté vide seulement pour un club transversal rattaché directement à l'université." />
      )}
      <button className="bouton bouton-principal" disabled={f.enCours}>Enregistrer et continuer →</button>
    </form>
    {/* La fenêtre est en dehors du formulaire (pas de formulaire dans un formulaire) */}
    {ajout && <FormulaireEtablissement etab={{}} onFermer={() => setAjout(false)} onEnregistre={() => { setAjout(false); onReferentiel(); }} />}
    </>
  );
}

// ---------- 3. Année universitaire ----------
function EtapeAnnee({ club, referentiels, onSuivant }) {
  const a = new Date().getMonth() >= 8 ? new Date().getFullYear() : new Date().getFullYear() - 1;
  const f = useFormulaire({
    anneeDebut: club.anneeUniversitaire && club.anneeUniversitaire.debut ? String(club.anneeUniversitaire.debut) : String(a),
    anneeFin: club.anneeUniversitaire && club.anneeUniversitaire.fin ? String(club.anneeUniversitaire.fin) : String(a + 1),
    langue: club.langue || "fr",
    fuseauHoraire: club.fuseauHoraire || "Africa/Tunis",
  });
  const envoyer = async (e) => {
    e.preventDefault();
    if (await f.envoyer(() => apiFetch("/club", { method: "PUT", body: { etape: 3, ...f.valeurs } }))) onSuivant();
  };
  return (
    <form className="carte formulaire" onSubmit={envoyer} noValidate>
      <h2>3. Année universitaire, langue et fuseau horaire</h2>
      <Message type={f.message.type} texte={f.message.texte} />
      <div className="ligne-2">
        <ChampTexte f={f} nom="anneeDebut" label="Année de début" type="number" min={2000} max={2100} obligatoire />
        <ChampTexte f={f} nom="anneeFin" label="Année de fin" type="number" min={2000} max={2100} obligatoire aide="Ex : 2026 – 2027" />
      </div>
      <div className="ligne-2">
        <ChampListe f={f} nom="langue" label="Langue" obligatoire vide={null} options={referentiels.langues.map((l) => ({ valeur: l, texte: { fr: "Français", ar: "Arabe (à venir)", en: "Anglais (à venir)" }[l] }))} />
        <ChampListe f={f} nom="fuseauHoraire" label="Fuseau horaire" obligatoire vide={null} options={referentiels.fuseaux.map((x) => ({ valeur: x, texte: x }))} />
      </div>
      <button className="bouton bouton-principal" disabled={f.enCours}>Enregistrer et continuer →</button>
    </form>
  );
}

// ---------- 4. Mandats ----------
function EtapeMandats({ mandats, onChange, onSuivant }) {
  const f = useFormulaire({ libelle: "", dateDebut: "", dateFin: "" });
  const [message, setMessage] = useState({ type: "info", texte: "" });
  const creer = async (e) => {
    e.preventDefault();
    const ok = await f.envoyer(() => apiFetch("/club/mandats", { method: "POST", body: f.valeurs }), "Mandat créé.");
    if (ok) {
      f.setValeurs({ libelle: "", dateDebut: "", dateFin: "" });
      onChange();
    }
  };
  const activer = async (m) => {
    if (!window.confirm(`Passer au mandat « ${m.libelle} » ?\n\nLe mandat actuel sera archivé : les postes du bureau, des responsables et des assistants seront archivés et perdront leurs droits. Les simples membres resteront membres de leur département.`)) return;
    try {
      const r = await apiFetch(`/club/mandats/${m._id}/activer`, { method: "POST" });
      setMessage({ type: "succes", texte: r.message });
      onChange();
    } catch (err) {
      setMessage({ type: "erreur", texte: err.message });
    }
  };
  const couleurs = { en_cours: "vert", prevu: "bleu", archive: "gris" };
  const libelles = { en_cours: "En cours", prevu: "Prévu", archive: "Archivé" };
  return (
    <div className="grille-2">
      <section className="carte">
        <h2>4. Mandats</h2>
        <p className="aide">Un mandat = la période d&apos;un bureau. Les mandats ne peuvent pas se chevaucher.</p>
        <Message type={message.type} texte={message.texte} />
        <ul className="liste-simple">
          {mandats.length === 0 && <li className="vide">Aucun mandat : créez le premier (il sera « en cours »).</li>}
          {mandats.map((m) => (
            <li key={m._id}>
              <div><strong>{m.libelle}</strong><span className="sous-ligne">{formatDateCourte(m.dateDebut)} → {formatDateCourte(m.dateFin)}</span></div>
              <div className="actions">
                <Badge texte={libelles[m.statut]} couleur={couleurs[m.statut]} />
                {m.statut === "prevu" && <button className="bouton bouton-mini bouton-contour" onClick={() => activer(m)}>Activer (passage de mandat)</button>}
              </div>
            </li>
          ))}
        </ul>
        <button className="bouton bouton-principal marge-haut" onClick={onSuivant}>Continuer →</button>
      </section>
      <form className="carte formulaire" onSubmit={creer} noValidate>
        <h2>Nouveau mandat</h2>
        <Message type={f.message.type} texte={f.message.texte} />
        <ChampTexte f={f} nom="libelle" label="Libellé" obligatoire placeholder="Ex : 2027–2028" maxLength={50} />
        <div className="ligne-2">
          <ChampTexte f={f} nom="dateDebut" label="Début" type="date" obligatoire />
          <ChampTexte f={f} nom="dateFin" label="Fin" type="date" obligatoire min={f.valeurs.dateDebut} />
        </div>
        <button className="bouton bouton-principal" disabled={f.enCours}>Créer le mandat</button>
      </form>
    </div>
  );
}

// ---------- 5. Référentiel des établissements ----------
function EtapeReferentiel({ onChange, onSuivant }) {
  const [liste, setListe] = useState(null);
  const [edition, setEdition] = useState(null);
  const charger = useCallback(() => apiFetch("/club/etablissements").then(setListe), []);
  useEffect(() => { charger(); }, [charger]);
  if (!liste) return <Chargement />;
  return (
    <section className="carte">
      <div className="entete-section">
        <h2>5. Référentiel des établissements et facultés</h2>
        <button className="bouton bouton-principal" onClick={() => setEdition({})}>+ Ajouter</button>
      </div>
      <p className="aide">Cette liste alimente le formulaire de candidature. Les facultés dépendent de l&apos;établissement.</p>
      <ul className="liste-simple">
        {liste.map((e) => (
          <li key={e._id}>
            <div><strong>{e.nom}</strong> {!e.actif && <Badge texte="Inactif" couleur="gris" />}<span className="sous-ligne">{e.type} · {e.ville} · {e.facultes.length} faculté(s)</span></div>
            <button className="bouton bouton-mini bouton-contour" onClick={() => setEdition(e)}>Modifier</button>
          </li>
        ))}
      </ul>
      <button className="bouton bouton-principal marge-haut" onClick={onSuivant}>Continuer →</button>
      {edition && <FormulaireEtablissement etab={edition} onFermer={() => setEdition(null)} onEnregistre={() => { setEdition(null); charger(); onChange(); }} />}
    </section>
  );
}

function FormulaireEtablissement({ etab, onFermer, onEnregistre }) {
  const nouveau = !etab._id;
  const f = useFormulaire({ nom: etab.nom || "", type: etab.type || "université", ville: etab.ville || "", pays: etab.pays || "", facultes: (etab.facultes || []).join("\n"), actif: etab.actif !== false });
  const envoyer = async (e) => {
    e.preventDefault();
    const corps = { ...f.valeurs, facultes: f.valeurs.facultes.split("\n").map((x) => x.trim()).filter(Boolean) };
    if (await f.envoyer(() => apiFetch("/club/etablissements" + (nouveau ? "" : "/" + etab._id), { method: nouveau ? "POST" : "PUT", body: corps }))) onEnregistre();
  };
  return (
    <Modale titre={nouveau ? "Ajouter un établissement" : "Modifier l'établissement"} onFermer={onFermer}>
      <form className="formulaire" onSubmit={envoyer} noValidate>
        <Message type={f.message.type} texte={f.message.texte} />
        <ChampTexte f={f} nom="nom" label="Nom" obligatoire maxLength={150} />
        <div className="ligne-3">
          <ChampListe f={f} nom="type" label="Type" obligatoire vide={null} options={["université", "faculté", "institut", "école"].map((t) => ({ valeur: t, texte: t }))} />
          <ChampTexte f={f} nom="ville" label="Ville" />
          <ChampTexte f={f} nom="pays" label="Pays" />
        </div>
        <ChampZone f={f} nom="facultes" label="Facultés / instituts / écoles" rows={5} aide="Une par ligne." />
        {!nouveau && <label className="case"><input type="checkbox" name="actif" checked={f.valeurs.actif} onChange={f.changer} /> <span>Actif (proposé dans les formulaires)</span></label>}
        <button className="bouton bouton-principal" disabled={f.enCours}>Enregistrer</button>
      </form>
    </Modale>
  );
}

// ---------- 6. Publication ----------
function EtapePublication({ data, onChange }) {
  const [message, setMessage] = useState({ type: "info", texte: "" });
  const { verification, club } = data;
  const basculer = async (publie) => {
    try {
      await apiFetch("/club/publication", { method: "POST", body: { publie } });
      setMessage({ type: "succes", texte: publie ? "La page publique du club est en ligne." : "La page publique est masquée." });
      onChange();
    } catch (e) {
      setMessage({ type: "erreur", texte: e.message });
    }
  };
  return (
    <section className="carte">
      <h2>6. Vérification et publication</h2>
      <Message type={message.type} texte={message.texte} />
      <p>Statut actuel : {club.publie ? <Badge texte="Publié" couleur="vert" /> : <Badge texte="Non publié" couleur="orange" />}</p>
      {verification.manques.length > 0 ? (
        <>
          <p>Avant de publier, il manque :</p>
          <ul className="liste-croix">{verification.manques.map((m) => <li key={m}>{m}</li>)}</ul>
        </>
      ) : (
        <p className="message message-succes">✓ Toutes les informations obligatoires sont renseignées.</p>
      )}
      <p className="aide">Vérifiez aussi l&apos;organigramme (postes et responsables) avant la publication : <Link to="/app/organigramme">voir l&apos;organigramme</Link> · <Link to="/app/organisation">gérer les postes</Link>.</p>
      <div className="boutons-ligne">
        {club.publie ? (
          <button className="bouton bouton-contour" onClick={() => basculer(false)}>Masquer la page publique</button>
        ) : (
          <button className="bouton bouton-principal" disabled={!verification.peutPublier} onClick={() => basculer(true)}>Publier la page du club</button>
        )}
      </div>
    </section>
  );
}

EtapeIdentite.propTypes = { club: PropTypes.object.isRequired, onSuivant: PropTypes.func.isRequired };
EtapeEtablissement.propTypes = { club: PropTypes.object.isRequired, referentiels: PropTypes.object.isRequired, onSuivant: PropTypes.func.isRequired, onReferentiel: PropTypes.func.isRequired };
EtapeAnnee.propTypes = { club: PropTypes.object.isRequired, referentiels: PropTypes.object.isRequired, onSuivant: PropTypes.func.isRequired };
EtapeMandats.propTypes = { mandats: PropTypes.array.isRequired, onChange: PropTypes.func.isRequired, onSuivant: PropTypes.func.isRequired };
EtapeReferentiel.propTypes = { onChange: PropTypes.func.isRequired, onSuivant: PropTypes.func.isRequired };
FormulaireEtablissement.propTypes = { etab: PropTypes.object.isRequired, onFermer: PropTypes.func.isRequired, onEnregistre: PropTypes.func.isRequired };
EtapePublication.propTypes = { data: PropTypes.object.isRequired, onChange: PropTypes.func.isRequired };

export default Parametres;
