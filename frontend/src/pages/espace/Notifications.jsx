// =============================================================
// Notifications.jsx : centre de notifications (§7.15) :
// liste, filtres, marquer comme lu. Les préférences sont dans « Mon profil ».
// =============================================================
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../../api";
import { Chargement, EnTete, Message } from "../../components/Interface";
import { formatDateHeure } from "../../outils";

const ICONES = { tache: "✅", evenement: "📅", annonce: "📢", candidature: "📝", compte: "👤", systeme: "⚙️" };
const TYPES = { tache: "Tâches", evenement: "Événements", annonce: "Annonces", candidature: "Candidatures", compte: "Compte" };

function Notifications() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [nonLues, setNonLues] = useState(false);
  const [type, setType] = useState("");
  const [erreur, setErreur] = useState("");

  const charger = useCallback(() => {
    const p = new URLSearchParams();
    if (nonLues) p.set("nonLues", "1");
    if (type) p.set("type", type);
    apiFetch("/notifications?" + p).then(setData).catch((e) => setErreur(e.message));
  }, [nonLues, type]);
  useEffect(charger, [charger]);

  const ouvrir = async (n) => {
    if (!n.luLe) await apiFetch(`/notifications/${n._id}/lu`, { method: "PUT" }).catch(() => {});
    if (n.lien) navigate(n.lien);
    else charger();
  };

  const toutLire = async () => {
    await apiFetch("/notifications/tout-lu", { method: "PUT" });
    charger();
  };

  return (
    <>
      <EnTete titre="Notifications" sousTitre={data ? `${data.nonLues} non lue(s)` : ""}>
        <button className="bouton bouton-contour" onClick={toutLire}>Tout marquer comme lu</button>
        <Link to="/app/profil#preferences" className="bouton bouton-discret">Préférences</Link>
      </EnTete>
      <div className="barre-filtres">
        <label className="case case-petite"><input type="checkbox" checked={nonLues} onChange={(e) => setNonLues(e.target.checked)} /> <span>Non lues seulement</span></label>
        <select className="champ" aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Tous les types</option>
          {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <Message type="erreur" texte={erreur} />
      {!data ? <Chargement /> : data.notifications.length === 0 ? <p className="vide">Aucune notification.</p> : (
        <ul className="liste-notifications">
          {data.notifications.map((n) => (
            <li key={n._id}>
              <button className={"notification" + (n.luLe ? "" : " non-lue")} onClick={() => ouvrir(n)}>
                <span className="notification-icone" aria-hidden="true">{ICONES[n.type]}</span>
                <span className="notification-texte">
                  <strong>{n.message}</strong>
                  <span className="sous-ligne">{formatDateHeure(n.createdAt)}{!n.luLe && " · non lue"}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default Notifications;
