// =============================================================
// TableauDeBord.jsx : vue adaptée au rôle (§7.2).
//   - tout le monde : mes tâches, mes événements, annonces
//   - responsables / bureau : indicateurs de pilotage avec filtres
// =============================================================
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../../api";
import { useAuth } from "../../contextes/AuthContext";
import { Badge, CarteStat, Chargement, COULEURS, EnTete, Message } from "../../components/Interface";
import { formatDateCourte, formatDateHeure, STATUTS_TACHE, PRIORITES } from "../../outils";

function TableauDeBord() {
  const { user, droits } = useAuth();
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState("");
  const [filtres, setFiltres] = useState({ departement: "", du: "", au: "" });

  useEffect(() => {
    const p = new URLSearchParams(Object.entries(filtres).filter(([, v]) => v));
    apiFetch("/tableau?" + p).then(setData).catch((e) => setErreur(e.message));
  }, [filtres]);

  if (erreur) return <Message type="erreur" texte={erreur} />;
  if (!data) return <Chargement />;
  const { personnel, pilotage } = data;
  const changer = (e) => setFiltres({ ...filtres, [e.target.name]: e.target.value });

  return (
    <>
      <EnTete titre={`Bonjour ${user.prenom} 👋`} sousTitre="Voici ce qui vous attend." />

      {droits.administrer && <AlerteConfiguration />}

      <div className="grille-3">
        <CarteStat titre="Mes tâches ouvertes" valeur={personnel.tachesOuvertes} icone="✅" couleur="bleu" />
        <CarteStat titre="Mes tâches en retard" valeur={personnel.tachesEnRetard} icone="⏰" couleur={personnel.tachesEnRetard ? "rouge" : "vert"} />
        <CarteStat titre="Mes prochains événements" valeur={personnel.prochainsEvenements.length} icone="📅" couleur="violet" />
      </div>

      <div className="grille-2 marge-haut">
        <section className="carte">
          <div className="entete-section">
            <h2>Mes tâches</h2>
            <Link to="/app/taches?responsable=moi" className="lien-fleche">Toutes →</Link>
          </div>
          {personnel.mesTaches.length === 0 ? (
            <p className="vide">Aucune tâche en cours. 🎉</p>
          ) : (
            <ul className="liste-simple">
              {personnel.mesTaches.map((t) => (
                <li key={t._id}>
                  <div>
                    <Link to={"/app/taches/" + t._id}><strong>{t.titre}</strong></Link>
                    <span className="sous-ligne">{t.departement && t.departement.nom} · échéance {formatDateCourte(t.echeance)}{new Date(t.echeance) < new Date() && " ⚠ en retard"}</span>
                  </div>
                  <Badge texte={STATUTS_TACHE[t.statut]} couleur={COULEURS[t.statut]} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="carte">
          <div className="entete-section">
            <h2>Mes événements</h2>
            <Link to="/app/evenements" className="lien-fleche">Tous →</Link>
          </div>
          {personnel.prochainsEvenements.length === 0 ? (
            <p className="vide">Aucune inscription à venir.</p>
          ) : (
            <ul className="liste-simple">
              {personnel.prochainsEvenements.map((e) => (
                <li key={e._id}>
                  <div>
                    <Link to={"/app/evenements/" + e._id}><strong>{e.titre}</strong></Link>
                    <span className="sous-ligne">{formatDateHeure(e.dateDebut)} · {e.lieu}</span>
                  </div>
                  <Badge texte={e.statut === "attente" ? "Liste d'attente" : "Confirmé"} couleur={e.statut === "attente" ? "orange" : "vert"} />
                </li>
              ))}
            </ul>
          )}
          <h3 className="marge-haut">Dernières annonces</h3>
          <ul className="liste-simple">
            {personnel.annonces.map((a) => (
              <li key={a._id}>
                <Link to="/app/annonces">{a.importante && "📌 "}{a.titre}</Link>
                <span className="sous-ligne">{formatDateCourte(a.publieeLe)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {pilotage && (
        <section className="section-pilotage">
          <div className="entete-section">
            <h2 className="titre-section">Pilotage {pilotage.perimetre === "club" ? "du club" : "de mes départements"}</h2>
            <div className="filtres-ligne" role="group" aria-label="Filtres du tableau de bord">
              <label>Département
                <select name="departement" className="champ champ-mini" value={filtres.departement} onChange={changer}>
                  <option value="">{droits.vueGlobale ? "Tous" : "Mes départements"}</option>
                  {pilotage.departementsDisponibles.map((d) => <option key={d._id} value={d._id}>{d.nom}</option>)}
                </select>
              </label>
              <label>Du <input type="date" name="du" className="champ champ-mini" value={filtres.du} onChange={changer} /></label>
              <label>Au <input type="date" name="au" className="champ champ-mini" value={filtres.au} onChange={changer} /></label>
            </div>
          </div>
          <div className="grille-4">
            <CarteStat titre="Membres actifs" valeur={pilotage.membresActifs} icone="👥" couleur="bleu" />
            <CarteStat titre="Tâches en retard" valeur={pilotage.tachesEnRetard} icone="⏰" couleur={pilotage.tachesEnRetard ? "rouge" : "vert"} />
            <CarteStat titre="Événements à venir" valeur={pilotage.evenementsAVenir} icone="📅" couleur="violet" />
            {pilotage.candidaturesATraiter !== null ? (
              <CarteStat titre="Candidatures à traiter" valeur={pilotage.candidaturesATraiter} icone="📝" couleur="orange" />
            ) : (
              <CarteStat titre="Tâches à valider" valeur={pilotage.tachesParStatut.a_valider || 0} icone="🔎" couleur="orange" />
            )}
          </div>

          <div className="grille-2 marge-haut">
            <div className="carte">
              <h3>Tâches par statut</h3>
              {Object.entries(STATUTS_TACHE).map(([cle, libelle]) => {
                const n = pilotage.tachesParStatut[cle] || 0;
                const total = Object.values(pilotage.tachesParStatut).reduce((s, x) => s + x, 0) || 1;
                return (
                  <div className="ligne-barre" key={cle}>
                    <span className="ligne-barre-nom">{libelle}</span>
                    <div className="barre"><div className={"barre-remplie barre-" + COULEURS[cle]} style={{ width: (n / total) * 100 + "%" }} /></div>
                    <strong>{n}</strong>
                  </div>
                );
              })}
            </div>
            <div className="carte">
              <h3>Départements</h3>
              <table className="tableau tableau-compact">
                <thead><tr><th>Département</th><th>Membres</th><th>Tâches ouvertes</th></tr></thead>
                <tbody>
                  {pilotage.parDepartement.map((d) => (
                    <tr key={d._id}><td><Link to={"/app/departements/" + d._id}>{d.nom}</Link></td><td>{d.membres}</td><td>{d.tachesOuvertes}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grille-2 marge-haut">
            <div className="carte">
              <h3>⚠ Tâches en retard</h3>
              {pilotage.retards.length === 0 ? <p className="vide">Aucune tâche en retard.</p> : (
                <ul className="liste-simple">
                  {pilotage.retards.map((t) => (
                    <li key={t._id}>
                      <div>
                        <Link to={"/app/taches/" + t._id}><strong>{t.titre}</strong></Link>
                        <span className="sous-ligne">{t.responsable && `${t.responsable.prenom} ${t.responsable.nom}`} · {t.departement && t.departement.nom} · échéance {formatDateCourte(t.echeance)}</span>
                      </div>
                      <Badge texte={PRIORITES[t.priorite]} couleur={COULEURS[t.priorite]} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="carte">
              <h3>Remplissage des prochains événements</h3>
              {pilotage.remplissage.length === 0 ? <p className="vide">Aucun événement à venir.</p> : pilotage.remplissage.map((e) => {
                const pct = Math.round((e.confirmees / e.capacite) * 100);
                return (
                  <div className="ligne-evenement" key={e._id}>
                    <div><Link to={"/app/evenements/" + e._id}><strong>{e.titre}</strong></Link><span>{formatDateCourte(e.dateDebut)}</span></div>
                    <div className="barre"><div className={"barre-remplie" + (pct >= 90 ? " barre-orange" : "")} style={{ width: Math.min(100, pct) + "%" }} /></div>
                    <span className="petit-texte-gauche">{e.confirmees}/{e.capacite} confirmés ({pct} %){e.attente > 0 && ` · ${e.attente} en attente`}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </>
  );
}

// Rappel pour l'administrateur si la configuration n'est pas terminée
function AlerteConfiguration() {
  const [verif, setVerif] = useState(null);
  useEffect(() => {
    apiFetch("/club").then((d) => setVerif({ ...d.verification, publie: d.club.publie })).catch(() => {});
  }, []);
  if (!verif || verif.publie) return null;
  return (
    <div className="message message-alerte message-action">
      <span>⚙️ Le club n&apos;est pas encore publié.{verif.manques.length > 0 && " Il manque : " + verif.manques.join(", ") + "."}</span>
      <Link to="/app/parametres" className="bouton bouton-principal bouton-mini">Terminer la configuration</Link>
    </div>
  );
}

export default TableauDeBord;
