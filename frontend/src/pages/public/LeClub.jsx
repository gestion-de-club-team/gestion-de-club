// LeClub.jsx : présentation, bureau exécutif, départements (§7.1, §13)
import { Link } from "react-router-dom";
import { useClub } from "../../contextes/ClubContext";
import { Avatar, Chargement } from "../../components/Interface";

function LeClub() {
  const { infos, club, nom } = useClub();
  if (!infos) return <Chargement />;

  return (
    <div className="conteneur">
      <div className="entete-page">
        <h1>{nom}</h1>
        {club && <p>{[club.faculte, club.etablissement, club.ville, club.pays].filter(Boolean).join(" · ")}</p>}
      </div>

      {club && club.description && (
        <section className="carte">
          <h2>Présentation</h2>
          <p className="texte-paragraphes">{club.description}</p>
          {club.anneeUniversitaire && club.anneeUniversitaire.debut && (
            <p className="texte-doux">
              Année universitaire {club.anneeUniversitaire.debut}–{club.anneeUniversitaire.fin}
              {infos.mandat && <> · Mandat {infos.mandat}</>}
            </p>
          )}
        </section>
      )}

      <section className="section">
        <h2 className="titre-section">Bureau exécutif</h2>
        {infos.bureau && infos.bureau.length > 0 ? (
          <div className="grille-4">
            {infos.bureau.map((m, i) => (
              <div className="carte carte-membre" key={i}>
                <Avatar prenom={m.prenom} nom={m.nom} grand />
                <h3>{m.prenom} {m.nom}</h3>
                <p>{m.poste}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="vide">Le bureau n&apos;est pas encore renseigné.</p>
        )}
      </section>

      <section className="section">
        <h2 className="titre-section">Départements</h2>
        <div className="grille-3">
          {(infos.departements || []).map((d) => (
            <div className="carte" key={d._id}>
              <h3>{d.nom}</h3>
              <p className="texte-doux">{d.description}</p>
              <p className="petit-texte-gauche">
                {d.responsables.length > 0 ? "Responsable : " + d.responsables.join(", ") : "Responsable à nommer"} · {d.nombreMembres} membre(s)
              </p>
            </div>
          ))}
        </div>
      </section>

      {infos.recrutementOuvert && (
        <section className="bandeau-cta">
          <div>
            <h2>Le recrutement est ouvert</h2>
            <p>Choisissez le département qui vous correspond et envoyez votre candidature.</p>
          </div>
          <Link to="/rejoindre" className="bouton bouton-jaune bouton-grand">Postuler</Link>
        </section>
      )}
    </div>
  );
}

export default LeClub;
