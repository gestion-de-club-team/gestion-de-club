// =============================================================
// Interface.jsx : petits composants réutilisables (chapitre 4 :
// chaque composant reçoit ses données par les props).
// =============================================================
import { useEffect } from "react";
import PropTypes from "prop-types";
import { SERVEUR } from "../api";
import { initiales } from "../outils";
import { Compteur } from "./Animations";

// Message de succès / erreur / info
export function Message({ type = "info", texte }) {
  if (!texte) return null;
  return (
    <div className={"message message-" + type} role={type === "erreur" ? "alert" : "status"}>
      {texte}
    </div>
  );
}
Message.propTypes = { type: PropTypes.oneOf(["info", "succes", "erreur", "alerte"]), texte: PropTypes.string };

export function Chargement({ texte = "Chargement…" }) {
  return <p className="vide">{texte}</p>;
}
Chargement.propTypes = { texte: PropTypes.string };

// Pastille de statut colorée
export function Badge({ texte, couleur = "gris" }) {
  return <span className={"badge badge-" + couleur}>{texte}</span>;
}
Badge.propTypes = { texte: PropTypes.string.isRequired, couleur: PropTypes.string };

// Chiffre clé du tableau de bord
export function CarteStat({ titre, valeur, icone, couleur = "bleu", detail }) {
  return (
    <div className={"carte-stat couleur-" + couleur}>
      <span className="carte-stat-icone" aria-hidden="true">
        {icone}
      </span>
      <div>
        <p className="carte-stat-valeur">
          <Compteur valeur={valeur} />
        </p>
        <p className="carte-stat-titre">{titre}</p>
        {detail && <p className="carte-stat-detail">{detail}</p>}
      </div>
    </div>
  );
}
CarteStat.propTypes = {
  titre: PropTypes.string.isRequired,
  valeur: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
  icone: PropTypes.string,
  couleur: PropTypes.oneOf(["bleu", "vert", "orange", "violet", "rouge"]),
  detail: PropTypes.string,
};

// En-tête de page de l'espace privé
export function EnTete({ titre, sousTitre, children }) {
  return (
    <div className="entete-espace-page">
      <div>
        <h1>{titre}</h1>
        {sousTitre && <p>{sousTitre}</p>}
      </div>
      {children && <div className="entete-actions">{children}</div>}
    </div>
  );
}
EnTete.propTypes = { titre: PropTypes.string.isRequired, sousTitre: PropTypes.string, children: PropTypes.node };

// Fenêtre par-dessus la page (Échap pour fermer : navigation clavier)
export function Modale({ titre, onFermer, children, large = false }) {
  useEffect(() => {
    const touche = (e) => e.key === "Escape" && onFermer();
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [onFermer]);
  return (
    <div className="fond-fenetre" onClick={onFermer}>
      <div className={"fenetre" + (large ? " fenetre-large" : "")} role="dialog" aria-modal="true" aria-label={titre} onClick={(e) => e.stopPropagation()}>
        <div className="fenetre-entete">
          <h2>{titre}</h2>
          <button className="bouton bouton-discret" onClick={onFermer} aria-label="Fermer">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
Modale.propTypes = { titre: PropTypes.string.isRequired, onFermer: PropTypes.func.isRequired, children: PropTypes.node, large: PropTypes.bool };

export function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <nav className="pagination" aria-label="Pagination">
      <button className="bouton bouton-mini bouton-contour" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ← Précédent
      </button>
      <span>
        Page {page} / {pages}
      </span>
      <button className="bouton bouton-mini bouton-contour" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Suivant →
      </button>
    </nav>
  );
}
Pagination.propTypes = { page: PropTypes.number.isRequired, pages: PropTypes.number.isRequired, onChange: PropTypes.func.isRequired };

export function Avatar({ prenom, nom, grand = false }) {
  return (
    <span className={"avatar" + (grand ? " avatar-grand" : "")} aria-hidden="true">
      {initiales(prenom, nom)}
    </span>
  );
}
Avatar.propTypes = { prenom: PropTypes.string, nom: PropTypes.string, grand: PropTypes.bool };

// Logo du club : celui des Paramètres, sinon un emblème par défaut
export function LogoClub({ logo, taille = 36 }) {
  if (logo) return <img src={SERVEUR + logo} alt="" width={taille} height={taille} className="logo-image" />;
  return (
    <svg width={taille} height={taille} viewBox="0 0 64 64" aria-hidden="true">
      {/* Emblème générique : trois membres réunis */}
      <rect width="64" height="64" rx="16" fill="#0f6cbd" />
      <circle cx="32" cy="22" r="7" fill="#fff" />
      <circle cx="17" cy="30" r="5.5" fill="#cfe3f7" />
      <circle cx="47" cy="30" r="5.5" fill="#cfe3f7" />
      <path d="M20 50c0-7 5.4-12 12-12s12 5 12 12z" fill="#fff" />
      <path d="M7 48c0-5 4-9 10-9 2.5 0 4.6.7 6.2 2-2.6 2.4-4 5.4-4.2 7z M57 48c0-5-4-9-10-9-2.5 0-4.6.7-6.2 2 2.6 2.4 4 5.4 4.2 7z" fill="#cfe3f7" />
      <circle cx="51" cy="13" r="4" fill="#ffb900" />
    </svg>
  );
}
LogoClub.propTypes = { logo: PropTypes.string, taille: PropTypes.number };

// Couleurs des statuts (le texte est toujours affiché : l'info ne passe pas QUE par la couleur — §12)
export const COULEURS = {
  a_faire: "gris",
  en_cours: "bleu",
  a_valider: "violet",
  terminee: "vert",
  bloquee: "rouge",
  annulee: "gris",
  soumise: "bleu",
  en_examen: "violet",
  entretien_prevu: "orange",
  complement_demande: "orange",
  acceptee: "vert",
  refusee: "rouge",
  retiree: "gris",
  invite: "orange",
  actif: "vert",
  suspendu: "rouge",
  archive: "gris",
  basse: "gris",
  normale: "bleu",
  haute: "orange",
  urgente: "rouge",
};
