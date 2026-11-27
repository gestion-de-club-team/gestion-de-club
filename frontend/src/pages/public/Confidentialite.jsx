// =============================================================
// Confidentialite.jsx : notice de confidentialité (§11).
// MODÈLE À FAIRE VALIDER par le bureau et l'établissement
// (durées de conservation : Annexe B « à définir »).
// =============================================================
import { useClub } from "../../contextes/ClubContext";

function Confidentialite() {
  const { club, nom } = useClub();
  return (
    <div className="conteneur conteneur-moyen">
      <div className="entete-page">
        <h1>Notice de confidentialité</h1>
        <p>Version 1.0 — modèle à valider par le bureau du club et l&apos;établissement.</p>
      </div>
      <div className="carte texte-long">
        <h2>Qui traite vos données ?</h2>
        <p>{nom}{club && club.etablissement ? `, club étudiant rattaché à ${club.etablissement}` : ""}. Contact : {club ? club.emailContact : "voir la page Contact"}.</p>
        <h2>Quelles données ?</h2>
        <p>Seulement ce qui est utile au fonctionnement du club : nom, prénom, e-mail, téléphone (facultatif), études, département souhaité, motivation, compétences, disponibilités et CV (facultatif). Nous ne demandons pas votre date de naissance.</p>
        <h2>Pourquoi ?</h2>
        <p>Pour étudier votre candidature, gérer votre adhésion, vous inscrire aux événements et organiser les activités du club.</p>
        <h2>Qui peut les voir ?</h2>
        <p>Les candidatures et les CV ne sont visibles que par les personnes chargées du recrutement. Vos coordonnées ne sont jamais affichées sur le site public.</p>
        <h2>Combien de temps ?</h2>
        <p>Les durées de conservation des candidatures, des comptes inactifs et des documents seront fixées par le bureau du club et l&apos;établissement.</p>
        <h2>Vos droits</h2>
        <p>Vous pouvez demander l&apos;accès, la rectification ou la suppression de vos données en écrivant au club, selon les lois applicables et les règles de l&apos;établissement.</p>
      </div>
    </div>
  );
}

export default Confidentialite;
