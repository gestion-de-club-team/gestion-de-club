// Accueil.jsx : page d'accueil publique (§7.1)
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../../api";
import { useClub } from "../../contextes/ClubContext";
import { useAuth } from "../../contextes/AuthContext";
import CarteEvenement from "../../components/CarteEvenement";
import { Apparition, Compteur } from "../../components/Animations";
import { formatDateCourte, estPasse } from "../../outils";

function Accueil() {
  const { infos, club, nom } = useClub();
  const { estConnecte } = useAuth();
  const [evenements, setEvenements] = useState([]);
  const [actus, setActus] = useState([]);

  // Au premier affichage : on charge les événements et les actualités publiques
  useEffect(() => {
    apiFetch("/evenements/publics")
      .then((liste) => {
        // On garde seulement les événements à venir, 3 maximum
        const aVenir = liste.filter((e) => !estPasse(e.dateFin) && e.statut === "planifie");
        setEvenements(aVenir.slice(0, 3));
      })
      .catch(() => {}); // en cas d'erreur, la section reste simplement vide

    apiFetch("/annonces/publiques")
      .then((liste) => setActus(liste.slice(0, 3)))
      .catch(() => {});
  }, []);

  // Nombre total de membres = somme des membres de chaque département
  let totalMembres = 0;
  if (infos && infos.departements) {
    for (const d of infos.departements) totalMembres += d.nombreMembres;
  }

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
              <div><strong><Compteur valeur={infos.departements.length} /></strong><span>départements</span></div>
              <div><strong><Compteur valeur={totalMembres} /></strong><span>membres actifs</span></div>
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
          <Apparition>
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
          </Apparition>
        )}

        {infos && infos.departements && infos.departements.length > 0 && (
          <Apparition>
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
          </Apparition>
        )}
      </div>
    </>
  );
}

export default Accueil;
