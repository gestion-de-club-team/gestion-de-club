# Guide de l'étudiant — comprendre tout le code en 30 minutes

Ce guide explique **comment le site fonctionne**, fichier par fichier, avec des mots simples.
À la fin, une liste de **questions que la prof peut poser**, avec les réponses.

---

## 1. L'idée générale en une image

```
 NAVIGATEUR (React, port 5173)            SERVEUR (Express, port 5000)          BASE (MongoDB)
 ┌─────────────────────────┐   fetch    ┌──────────────────────────┐  Mongoose  ┌───────────┐
 │ pages/  →  api.js       │ ─────────► │ server.js → routes/*.js  │ ─────────► │ users     │
 │ (affiche)  (apiFetch)   │ ◄───────── │ (vérifie + répond JSON)  │ ◄───────── │ taches... │
 └─────────────────────────┘    JSON    └──────────────────────────┘            └───────────┘
```

1. L'utilisateur clique dans une **page React**.
2. La page appelle `apiFetch("/taches")` (fichier `frontend/src/api.js`).
3. Le serveur Express reçoit `GET /api/taches`, vérifie **qui** demande et **s'il a le droit**.
4. Il lit MongoDB avec un **modèle Mongoose** (`models/Tache.js`) et renvoie du **JSON**.
5. React met le JSON dans un `useState` → la page se réaffiche.

---

## 2. Le backend (dossier `backend/`)

| Fichier | Rôle, en une phrase |
|---|---|
| `server.js` | Démarre Express, branche les protections, connecte MongoDB, déclare les routes, gère les erreurs. |
| `config.js` | Tous les réglages (port, adresse MongoDB, durée de session…). |
| `models/*.js` | La **forme** des données (un schéma Mongoose = une collection MongoDB). |
| `routes/*.js` | Les **URL de l'API** : une route = une action (lister, créer, modifier…). |
| `middleware/auth.js` | Lit le cookie de session, retrouve l'utilisateur, bloque si pas connecté / pas le droit. |
| `utils/validation.js` | Vérifie chaque champ reçu (ne jamais faire confiance au navigateur). |
| `utils/permissions.js` | Calcule les **droits** d'un utilisateur à partir de ses postes. |
| `utils/fichiers.js` | Reçoit un fichier (CV, logo) et vérifie son **vrai** type. |
| `utils/notifier.js`, `utils/journal.js` | Créent une notification / une ligne du journal d'audit. |
| `seed.js` | Remplit la base avec des données fictives de démonstration. |
| `tests/` | Les tests automatiques (voir section 5). |

### Le chemin d'une requête dans le serveur
```
requête → helmet → cors → express.json → cookieParser → lireSession → route → réponse
                                                         (req.user,      ↓ si erreur
                                                          req.droits)  gestionnaire d'erreurs
```
- **`lireSession`** (middleware) : si le cookie est valide, il met l'utilisateur dans `req.user` et ses droits dans `req.droits`.
- **`exigerConnexion`** : renvoie **401** si personne n'est connecté.
- **`exigerDroit("administrer")`** : renvoie **403** si l'utilisateur n'a pas ce droit.

### Une route typique (à savoir expliquer)
```js
router.post("/", async (req, res) => {
  const v = new Validateur(req.body);          // 1. on vérifie les champs
  const titre = v.texte("titre", { max: 120 });
  if (v.aDesErreurs()) return v.repondre(res); //    → 400 + message sous chaque champ

  if (!req.droits.peutGererDepartement(dep))   // 2. on vérifie le droit
    throw erreurHttp(403, "...");              //    → 403

  const tache = await Tache.create({ titre }); // 3. on enregistre dans MongoDB
  res.status(201).json(tache);                 // 4. on répond en JSON
});
```

### Les codes HTTP utilisés
| Code | Signification |
|---|---|
| 200 / 201 | OK / créé |
| 400 | Données invalides (validation) |
| 401 | Pas connecté (session expirée) |
| 403 | Connecté mais **pas le droit** |
| 404 | Introuvable |
| 409 | Conflit : quelqu'un a modifié la donnée en même temps |
| 500 | Erreur imprévue du serveur |

---

## 3. Le frontend (dossier `frontend/src/`)

| Fichier | Rôle |
|---|---|
| `main.jsx` | Point d'entrée : affiche `<App />` entouré des deux **Providers** (contextes). |
| `App.jsx` | **Toutes les routes** (`createBrowserRouter`) : site public `/` et espace privé `/app`. |
| `api.js` | Une seule fonction `apiFetch` pour parler au serveur (avec le cookie). |
| `outils.js` | Formatage des dates, libellés des statuts. |
| `contextes/AuthContext.jsx` | Qui est connecté + ses droits, disponible partout avec `useAuth()`. |
| `contextes/ClubContext.jsx` | Nom, logo, infos du club, disponibles partout avec `useClub()`. |
| `components/PublicLayout.jsx` | Barre de navigation + pied de page du site public, `<Outlet />` au milieu. |
| `components/EspaceLayout.jsx` | Menu latéral de l'espace membre (s'adapte aux droits). |
| `components/ProtectedRoute.jsx` | Redirige vers `/connexion` si pas connecté, affiche « 403 » si pas le droit. |
| `components/Formulaire.jsx` | Hook `useFormulaire` + composant `Champ` utilisés par tous les formulaires. |
| `components/Interface.jsx` | Petits composants : `Message`, `Badge`, `CarteStat`, `Modale`, `Pagination`… |
| `components/Animations.jsx` | `<Apparition>` (apparaît au défilement) et `<Compteur>` (nombre qui défile). |
| `pages/public/*` | Pages visibles par tout le monde. |
| `pages/espace/*` | Pages réservées aux membres connectés. |

### Le schéma d'une page React (toujours le même)
```jsx
function Taches() {
  const [taches, setTaches] = useState([]);      // 1. un état pour les données

  useEffect(() => {                              // 2. au premier affichage…
    apiFetch("/taches").then(setTaches);         //    …on demande au serveur
  }, []);                                        //    [] = une seule fois

  return (                                       // 3. on affiche avec map + key
    <ul>{taches.map((t) => <li key={t._id}>{t.titre}</li>)}</ul>
  );
}
```

---

## 4. La sécurité (souvent demandée à l'oral)

1. **Mot de passe haché avec bcrypt** : on ne stocke jamais le mot de passe en clair.
2. **Session = jeton JWT dans un cookie `HttpOnly`** : le JavaScript de la page ne peut pas le lire → protège contre le vol de session (XSS). `SameSite=Strict` protège contre le CSRF.
3. **Le serveur vérifie TOUT** : cacher un bouton dans React ne suffit pas, chaque route revérifie les droits.
4. **Validation côté serveur** (`Validateur`) : longueur, format, valeurs autorisées, balises HTML retirées.
5. **Fichiers** : on lit les premiers octets (« signature ») → un `.exe` renommé `.pdf` est refusé. Nom de fichier aléatoire.
6. **Blocage après 5 échecs de connexion** pendant 15 minutes.
7. **helmet** ajoute des en-têtes HTTP de sécurité, **cors** n'autorise que notre frontend.

---

## 5. Les tests

| Commande | Ce qui est testé | Besoin du serveur ? |
|---|---|---|
| `cd backend && npm run test:unitaires` | **24 tests** : chaque fonction de `validation.js`, `outils.js`, `fichiers.js`, `permissions.js` | Non |
| `cd frontend && npm test` | **8 tests** : chaque fonction de `outils.js` (dates, initiales…) | Non |
| `cd backend && npm test` | **55 tests** de l'API complète (scénarios T-01 à T-18 du cahier des charges) | Oui (`npm run seed` puis `npm start`) |

Les tests unitaires utilisent `node:test`, le module de test **intégré à Node.js** (rien à installer) :
```js
test("email : mis en minuscules", () => {
  const v = new Validateur({ email: " Admin@Club.TEST " });
  assert.equal(v.email("email"), "admin@club.test");
});
```

---

## 6. Les animations

Toutes dans `index.css` (section « ANIMATIONS ») + `components/Animations.jsx` :
- **Changement de page** : la page glisse vers le haut (`.transition-page`). L'astuce : `key={pathname}` force React à recréer la `div`, donc l'animation se rejoue.
- **Accueil** : fond en dégradé qui bouge, bulle lumineuse qui flotte, titre doré qui brille, textes qui arrivent un par un.
- **Chiffres** (accueil + tableau de bord) : ils comptent de 0 à la valeur (`<Compteur>` avec `requestAnimationFrame`).
- **Cartes** : apparaissent l'une après l'autre (`animation-delay`) et se soulèvent au survol.
- **Sections** : apparaissent quand on fait défiler (`<Apparition>` avec `IntersectionObserver`).
- **Boutons** : reflet lumineux au survol, le bouton « postuler » pulse.
- **Accessibilité** : si l'ordinateur demande « réduire les animations », tout est coupé (`prefers-reduced-motion`).

---

## 7. Questions probables de la prof (et réponses)

**Q : Quelle est la différence entre `useState` et `useEffect` ?**
`useState` garde une valeur qui, quand elle change, réaffiche le composant. `useEffect` exécute du code **après** l'affichage (par ex. charger des données). Le tableau `[]` à la fin dit « une seule fois ».

**Q : À quoi sert `key` dans un `map` ?**
À permettre à React de reconnaître chaque élément de la liste pour ne mettre à jour que ce qui change. On utilise l'`_id` MongoDB.

**Q : C'est quoi un Context ? Pourquoi l'utiliser ?**
Un moyen de partager une donnée (l'utilisateur connecté) avec **toutes** les pages sans la passer en props à chaque niveau. `AuthProvider` la fournit, `useAuth()` la lit.

**Q : Comment marche `ProtectedRoute` ?**
Il regarde `useAuth()` : pas connecté → `<Navigate to="/connexion" />` ; droit manquant → message 403 ; sinon il affiche `children`.

**Q : Que se passe-t-il si quelqu'un appelle l'API directement sans passer par le site ?**
Rien de grave : le serveur revérifie la session (`lireSession`) et les droits (`req.droits`) à chaque requête. Le frontend ne fait que cacher des boutons.

**Q : C'est quoi un middleware Express ?**
Une fonction `(req, res, next)` qui s'exécute avant la route. Elle peut modifier `req` (ajouter `req.user`) ou arrêter la requête (`res.status(401)`). `next()` passe à la suite.

**Q : Pourquoi un cookie HttpOnly plutôt que `localStorage` ?**
Un script malveillant injecté dans la page peut lire `localStorage`, mais pas un cookie HttpOnly. Le navigateur l'envoie tout seul grâce à `credentials: "include"`.

**Q : Pourquoi bcrypt ?**
Si la base est volée, les mots de passe ne sont pas lisibles : bcrypt est un hachage à sens unique, lent exprès, avec un « sel » différent par utilisateur.

**Q : C'est quoi Mongoose ? Un schéma ? `populate` ?**
Mongoose fait le lien entre Node et MongoDB. Un **schéma** décrit les champs et leurs types. `populate("responsable")` remplace un identifiant par le document complet (comme une jointure).

**Q : Comment évitez-vous que deux personnes écrasent la même tâche ?**
`optimisticConcurrency` de Mongoose : chaque document a un numéro de version. Si la version a changé entre la lecture et l'enregistrement, Mongoose lève `VersionError` → le serveur répond **409**.

**Q : Comment testez-vous l'application ?**
Trois niveaux : tests unitaires des fonctions (backend et frontend, avec `node:test`), puis 55 tests de l'API qui simulent de vrais utilisateurs (admin, membre, RH…) et vérifient qu'on refuse ce qui est interdit.

**Q : Comment fonctionne le `<Compteur>` animé ?**
`useEffect` démarre une boucle `requestAnimationFrame` (≈ 60 images/seconde). À chaque image, on calcule la progression (0 → 1) et on affiche `valeur × progression`. La fonction de nettoyage `cancelAnimationFrame` arrête la boucle si le composant disparaît.

**Q : Pourquoi `key={pathname}` sur la div autour de `<Outlet />` ?**
Quand la `key` change, React détruit l'ancienne div et en crée une nouvelle → l'animation CSS d'entrée se rejoue à chaque changement de page.

**Q : Comment lancer le projet ?**
Voir le `README.md` (2 terminaux : `npm start` dans `backend`, `npm run dev` dans `frontend`) ou `docker compose up --build`.
