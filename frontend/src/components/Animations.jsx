// =============================================================
// Animations.jsx : deux petits composants d'animation.
//
//   <Apparition>  : le contenu glisse vers le haut et apparaît
//                   quand il arrive à l'écran (au défilement).
//   <Compteur>    : un nombre qui « compte » de 0 jusqu'à sa valeur.
//
// Notions utilisées : useState, useEffect, useRef (chapitre 5).
// Toutes les animations sont désactivées si l'utilisateur a choisi
// « réduire les animations » dans son système (accessibilité).
// =============================================================
import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";

// true si l'utilisateur préfère moins d'animations
const reduireAnimations = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Apparition({ children, delai = 0 }) {
  const ref = useRef(null); // useRef : accès direct à la <div> dans la page
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // IntersectionObserver prévient quand l'élément entre dans l'écran
    const observateur = new IntersectionObserver(([entree]) => {
      if (entree.isIntersecting) {
        setVisible(true);
        observateur.disconnect(); // on n'anime qu'une seule fois
      }
    });
    observateur.observe(ref.current);
    return () => observateur.disconnect(); // nettoyage quand le composant disparaît
  }, []);

  return (
    <div ref={ref} className={"apparition" + (visible ? " visible" : "")} style={{ transitionDelay: delai + "ms" }}>
      {children}
    </div>
  );
}
Apparition.propTypes = { children: PropTypes.node, delai: PropTypes.number };

export function Compteur({ valeur, duree = 1200 }) {
  const [affiche, setAffiche] = useState(0);

  useEffect(() => {
    // Si ce n'est pas un nombre (ex : « 2025-2026 »), on l'affiche tel quel
    if (typeof valeur !== "number" || reduireAnimations()) {
      setAffiche(valeur);
      return;
    }
    const debut = performance.now();
    let idImage;
    function etape(maintenant) {
      const progression = Math.min((maintenant - debut) / duree, 1); // de 0 à 1
      const adouci = 1 - Math.pow(1 - progression, 3); // ralentit à la fin
      setAffiche(Math.round(valeur * adouci));
      if (progression < 1) idImage = requestAnimationFrame(etape);
    }
    idImage = requestAnimationFrame(etape);
    return () => cancelAnimationFrame(idImage);
  }, [valeur, duree]);

  return <>{affiche}</>;
}
Compteur.propTypes = { valeur: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired, duree: PropTypes.number };
