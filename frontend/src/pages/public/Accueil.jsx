// Accueil.jsx : page d'accueil publique (§7.1)
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../../api";
import { useClub } from "../../contextes/ClubContext";
import { useAuth } from "../../contextes/AuthContext";
import CarteEvenement from "../../components/CarteEvenement";
import { formatDateCourte, estPasse } from "../../outils";

function Accueil() {
  const { infos, club, nom } = useClub();
  const { estConnecte } = useAuth();
  const [evenements, setEvenements] = useState([]);
  const [actus, setActus] = useState([]);

  useEffect(() => {
    apiFetch("/evenements/publics").then((d) => setEvenements(d.filter((e) => !estPasse(e.dateFin) && e.statut === "planifie").slice(0, 3))).catch(() => {});
    apiFetch("/annonces/publiques").then((d) => setActus(d.slice(0, 3))).catch(() => {});
  }, []);

  return (
    <>
      <section className="hero">
        <div className="hero-interieur">
          {club && <p className="surtitre">{club.faculte || club.etablissement}</p>}
          <h1>{nom}</h1>
          {club && club.description && <p className="hero-texte">{club.description}</p>}
          <div className="hero-boutons">
            {estConnecte ? (
              <Link to="/app" className="bouton bouton-principal bouton-grand">Aller à mon espace</Link>
            ) : infos && infos.recrutementOuvert ? (
              <Link to="/rejoindre" className="bouton bouton-jaune bouton-grand">Le recrutement est ouvert — postuler</Link>
            ) : (
              <Link to="/contact" className="bouton bouton-principal bouton-grand">Nous contacter</Link>
            )}
            <Link to="/club" className="bouton bouton-clair bouton-grand">Découvrir le club</Link>
          </div>
          {infos && infos.departements && (
            <div className="hero-chiffres">
              <div><strong>{infos.departements.length}</strong><span>départements</span></div>
              <div><strong>{infos.departements.reduce((s, d) => s + d.nombreMembres, 0)}</strong><span>membres actifs</span></div>
              {infos.mandat && <div><strong>{infos.mandat}</strong><span>mandat en cours</span></div>}
            </div>
          )}
        </div>
      </section>

      <div className="conteneur">
        <section className="section">
          <div className="entete-section">
            <h2 className="titre-section">Prochains événements</h2>
            <Link to="/evenements" className="lien-fleche">Tous les événements →</Link>
          </div>
          {evenements.length === 0 ? (
            <p className="vide">Aucun événement public prévu pour le moment.</p>
          ) : (
            <div className="grille-3">
              {evenements.map((e) => <CarteEvenement key={e._id} evenement={e} lien={"/evenements/" + e._id} />)}
            </div>
          )}
        </section>

        {actus.length > 0 && (
          <section className="section">
            <div className="entete-section">
              <h2 className="titre-section">Actualités</h2>
              <Link to="/actualites" className="lien-fleche">Toutes les actualités →</Link>
            </div>
            <div className="grille-3">
              {actus.map((a) => (
                <article key={a._id} className="carte">
                  <p className="petit-texte-gauche">{formatDateCourte(a.publieeLe)}</p>
                  <h3>{a.titre}</h3>
                  <p className="texte-doux texte-coupe">{a.contenu}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {infos && infos.departements && infos.departements.length > 0 && (
          <section className="section">
            <h2 className="titre-section">Nos départements</h2>
            <div className="grille-3">
              {infos.departements.map((d) => (
                <div key={d._id} className="carte carte-point">
                  <h3>{d.nom}</h3>
                  <p className="texte-doux">{d.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}

export default Accueil;
