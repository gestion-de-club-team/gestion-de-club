// =============================================================
// Rejoindre.jsx : Parcours B — candidature d'un étudiant (§6).
// Après l'envoi, on affiche le CODE DE SUIVI à conserver.
// =============================================================
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../../api";
import { Chargement, Message } from "../../components/Interface";
import FormulaireCandidature from "../../components/FormulaireCandidature";
import { formatDate } from "../../outils";

function Rejoindre() {
  const [referentiels, setReferentiels] = useState(null);
  const [campagne, setCampagne] = useState(undefined); // undefined = chargement, null = fermé
  const [code, setCode] = useState("");
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    Promise.all([apiFetch("/club/referentiels"), apiFetch("/recrutement/campagne")])
      .then(([r, c]) => {
        setReferentiels(r);
        setCampagne(c);
      })
      .catch((e) => setErreur(e.message));
  }, []);

  if (erreur) return <div className="conteneur conteneur-etroit"><Message type="erreur" texte={erreur} /></div>;
  if (!referentiels || campagne === undefined) return <Chargement />;

  if (code) {
    const lien = window.location.origin + "/candidature/" + code;
    return (
      <div className="conteneur conteneur-etroit">
        <div className="carte carte-centree">
          <span className="grande-icone">🎉</span>
          <h1>Candidature envoyée !</h1>
          <p>Conservez ce lien : il vous permet de suivre votre candidature et de la corriger tant qu&apos;elle n&apos;est pas examinée.</p>
          <p className="code-suivi">{lien}</p>
          <button className="bouton bouton-contour" onClick={() => navigator.clipboard && navigator.clipboard.writeText(lien)}>Copier le lien</button>{" "}
          <Link to={"/candidature/" + code} className="bouton bouton-principal">Voir ma candidature</Link>
        </div>
      </div>
    );
  }

  if (!campagne) {
    return (
      <div className="conteneur conteneur-etroit">
        <div className="carte carte-centree">
          <span className="grande-icone">📭</span>
          <h1>Le recrutement est fermé</h1>
          <p>Aucune campagne de recrutement n&apos;est ouverte pour le moment. Suivez nos actualités pour connaître la prochaine.</p>
          <Link to="/actualites" className="bouton bouton-principal">Voir les actualités</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="conteneur conteneur-moyen">
      <div className="entete-page">
        <h1>{campagne.titre}</h1>
        <p>{campagne.description} Candidatures ouvertes jusqu&apos;au {formatDate(campagne.dateFin, false)}.</p>
        <p className="texte-doux">
          Déjà candidat(e) ? <Link to="/candidature">Suivre ma candidature</Link>
        </p>
      </div>
      <FormulaireCandidature
        referentiels={referentiels}
        campagne={campagne}
        texteBouton="Envoyer ma candidature"
        onEnvoyer={async (donnees) => {
          const r = await apiFetch("/recrutement/candidatures", { method: "POST", body: donnees });
          setCode(r.codeSuivi);
          window.scrollTo(0, 0);
        }}
      />
    </div>
  );
}

export default Rejoindre;
