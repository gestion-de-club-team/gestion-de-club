// Actualites.jsx : annonces publiques (§13 « Actualités / annonces publiques »)
import { useEffect, useState } from "react";
import { apiFetch } from "../../api";
import { Chargement, Message } from "../../components/Interface";
import { formatDate } from "../../outils";

function Actualites() {
  const [annonces, setAnnonces] = useState(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    apiFetch("/annonces/publiques").then(setAnnonces).catch((e) => setErreur(e.message));
  }, []);

  return (
    <div className="conteneur conteneur-moyen">
      <div className="entete-page">
        <h1>Actualités</h1>
        <p>Les dernières nouvelles du club.</p>
      </div>
      <Message type="erreur" texte={erreur} />
      {!annonces && !erreur && <Chargement />}
      {annonces && annonces.length === 0 && <p className="vide">Aucune actualité pour le moment.</p>}
      <div className="liste-annonces">
        {(annonces || []).map((a) => (
          <article key={a._id} className={"carte annonce" + (a.importante ? " importante" : "")}>
            <p className="petit-texte-gauche">{formatDate(a.publieeLe)}</p>
            <h2>{a.titre}</h2>
            <p className="texte-paragraphes">{a.contenu}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

export default Actualites;
