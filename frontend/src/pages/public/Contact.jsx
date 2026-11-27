// Contact.jsx : coordonnées officielles du club (§7.1)
import { useClub } from "../../contextes/ClubContext";
import { Chargement } from "../../components/Interface";

function Contact() {
  const { club, nom } = useClub();
  if (!club) return <Chargement />;
  const reseaux = Object.entries(club.reseaux || {}).filter(([, url]) => url);

  return (
    <div className="conteneur conteneur-moyen">
      <div className="entete-page">
        <h1>Contact</h1>
        <p>Une question sur {nom} ? Écrivez-nous.</p>
      </div>
      <div className="grille-2">
        <div className="carte">
          <h2>Coordonnées</h2>
          <dl className="profil">
            <dt>E-mail</dt><dd><a href={"mailto:" + club.emailContact}>{club.emailContact}</a></dd>
            {club.telephone && (<><dt>Téléphone</dt><dd>{club.telephone}</dd></>)}
            {club.siteWeb && (<><dt>Site web</dt><dd><a href={club.siteWeb} target="_blank" rel="noreferrer">{club.siteWeb}</a></dd></>)}
            <dt>Adresse</dt><dd>{[club.faculte, club.etablissement, club.ville, club.pays].filter(Boolean).join(", ")}</dd>
          </dl>
        </div>
        <div className="carte">
          <h2>Réseaux sociaux</h2>
          {reseaux.length === 0 ? (
            <p className="texte-doux">Pas encore renseignés.</p>
          ) : (
            <ul className="liste-liens">
              {reseaux.map(([nomReseau, url]) => (
                <li key={nomReseau}><a href={url} target="_blank" rel="noreferrer">{nomReseau[0].toUpperCase() + nomReseau.slice(1)}</a></li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export default Contact;
