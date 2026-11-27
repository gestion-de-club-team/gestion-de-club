// =============================================================
// utils/listes.js : les listes de valeurs autorisées (§8).
// Le serveur vérifie toujours que la valeur reçue est dans la liste.
// =============================================================
module.exports = {
  CYCLES: ["Licence", "Master", "Doctorat", "Ingénieur", "Autre"],
  ANNEES_ETUDE: [1, 2, 3, 4, 5],
  COMPETENCES: [
    "Développement web",
    "Développement mobile",
    "Design graphique",
    "Montage vidéo",
    "Photographie",
    "Rédaction",
    "Réseaux sociaux",
    "Organisation d'événements",
    "Prise de parole",
    "Analyse de données",
    "Négociation / vente",
  ],
  DISPONIBILITES: ["Semaine — matin", "Semaine — après-midi", "Semaine — soir", "Week-end"],
};
