# Gestion de Club

Application web **générique** pour gérer **n'importe quel club étudiant** : nom, logo, établissement, départements, postes et mandats se règlent dans l'application. Aucun nom de club n'est écrit dans le code.

Application web **React** (frontend) + **Node.js / Express / MongoDB** (backend), comme dans le cours *Développement Web Avancé*.
Elle réalise la partie **« MVP — indispensable »** du cahier des charges (§16).

---

## 1. Ce qui est réalisé (MVP du §16)

| Module du cahier des charges | Où dans l'application |
|---|---|
| Configuration club / établissement / faculté (§3) | Premier lancement : page **Installation**, puis **Paramètres** : un assistant en 6 étapes qui garde la progression |
| Authentification (§11) | Connexion, mot de passe oublié, activation par lien, session qui expire après 2 h d'inactivité, blocage après 5 échecs |
| Rôles et permissions (§5) | Les droits viennent des **postes** (Président, Responsable…), et ils sont vérifiés **côté serveur** à chaque requête |
| Organigramme (§7.5) | **Organigramme** (vue en arbre ou en liste) et page publique **Le club** |
| Départements (§4.2, §4.3) | **Départements** : créer, renommer, désactiver, archiver. La suppression n'est possible que si le département n'a jamais été utilisé |
| Postes et mandats (§4.3) | **Postes et affectations** (catalogue des postes, nombre de titulaires) et **Paramètres → Mandats** (passage d'un mandat au suivant) |
| Membres (§7.3) | **Membres** : recherche, filtres, pagination, fiche membre avec l'historique, activer / suspendre / archiver |
| Recrutement (§7.4, §8.1) | Formulaire public **Rejoindre**, **suivi par code**, et côté club : examen, entretien, complément, acceptation ou refus, commentaires internes, CV protégé |
| Tableau de bord (§7.2) | Il s'adapte au rôle. Filtres par département et par période |
| Tâches (§7.6) | Vue **Kanban** ou liste, checklist, commentaires, historique, alertes de retard |
| Événements (§7.8) | Capacité, date limite, **liste d'attente**, public ou réservé aux membres, présences, bilan |
| Annonces (§7.10) | Annonce publique (page Actualités), pour tous les membres, ou pour un seul département. On les archive au lieu de les supprimer |
| Notifications (§7.15) | Cloche avec le nombre de notifications non lues, centre de notifications, préférences dans **Mon profil** |
| Journal d'audit (RG-12) | **Journal d'audit** : rôles, statuts, décisions, téléchargements de CV, connexions |

**Prévu pour plus tard (Versions 2 et 3 du §16)** : projets sur plusieurs départements, réunions et procès-verbaux, documents, rapports et exports, sponsors, ventes, messagerie, traductions arabe et anglais.

---

### Structure proposée au premier lancement (modifiable)
- **Bureau** : Président, Vice-président, Secrétaire général, Trésorier, Conseiller.
- **Départements** : Ressources humaines (traite le recrutement), Communication, Événementiel, Partenariats, Finances. Chacun a un Responsable, des Assistants et des Membres.
- Vous pouvez tout renommer, ajouter, désactiver ou archiver ensuite.

## 2. Installation (une seule fois)

1. Installez **Node.js** version 18 ou plus récente.
2. Installez **MongoDB Community Server**. Cochez aussi MongoDB Compass pour voir la base.

## 3. Lancer l'application (2 terminaux)

**Terminal 1 — le backend**
```bash
cd backend
npm install
npm run seed     # (facultatif) données FICTIVES de démonstration
npm start        # → http://localhost:5000
```

**Terminal 2 — le frontend**
```bash
cd frontend
npm install
npm run dev      # → http://localhost:5173
```

- **Sans `npm run seed`** : la base est vide. L'application ouvre alors la page **Installation** : vous créez le club et le premier administrateur, puis vous remplissez les Paramètres étape par étape.
- **Avec `npm run seed`** : des comptes de test sont créés pour chaque rôle. Le mot de passe est **`Club2026!`** pour tous.

| Rôle | E-mail |
|---|---|
| Administrateur (Club Administrator) | admin@club.test |
| Président | president@club.test |
| Vice-président | vp@club.test |
| Secrétaire général | sg@club.test |
| Responsable Ressources humaines (recrutement) | rh@club.test |
| Assistant Ressources humaines | rh.assistant@club.test |
| Responsable Communication | communication@club.test |
| Responsable Événementiel | evenementiel@club.test |
| Membre (Communication + Finances) | membre@club.test |
| Membres | membre2@club.test · membre3@club.test |
| Compte suspendu (ne peut pas se connecter) | suspendu@club.test |

---

## 4. Tests automatisés (§14)

```bash
cd backend
npm run seed     # repartir de données propres
npm start        # dans un autre terminal
npm test         # 55 tests → crée tests/rapport-recette.txt
```

Tests unitaires (sans serveur ni base) :
```bash
cd backend && npm run test:unitaires   # 24 tests des fonctions utilitaires
cd frontend && npm test                # 8 tests des fonctions de outils.js
```

👉 Pour réviser l'oral : lire **[GUIDE_ETUDIANT.md](GUIDE_ETUDIANT.md)** (explication de tout le code + questions/réponses).

Ces tests reprennent **T-01 à T-18** du cahier des charges, ainsi que les règles RG-01 à RG-12. Le fichier `tests/rapport-recette.txt` sert de **rapport de recette**.

- **T-06** (date de naissance dans le futur) : ce test ne s'applique pas. La date de naissance n'est pas demandée. À la place, le candidat déclare qu'il remplit les conditions d'adhésion (§8.2).
- **T-15** (export) : le module d'export fait partie de la Version 2. Un simple membre n'a déjà pas accès à la liste des membres.
- **T-16** (sauvegarde et restauration) : la procédure est manuelle (voir la section 8).

---

## 5. Organisation du code

```
backend/
├── server.js            ← express + cors + helmet + cookies + routes (chapitre 7)
├── config.js            ← port, MongoDB, durée de session, tailles de fichiers
├── seed.js              ← données fictives
├── models/              ← 14 modèles Mongoose (Club, User, Departement, Poste, Affectation, Mandat,
│                          Campagne, Candidature, Tache, Evenement, Annonce, Notification, Journal, Etablissement)
├── routes/              ← une route par module (installation, auth, club, organisation, membres,
│                          recrutement, taches, evenements, annonces, notifications, tableau, journal)
├── middleware/auth.js   ← lit le cookie de session, exige une connexion ou un droit
├── utils/
│   ├── validation.js    ← TOUS les contrôles de saisie côté serveur (§8.4) + messages du §8.5
│   ├── permissions.js   ← calcule les droits à partir des postes (matrice du §5.1)
│   ├── fichiers.js      ← envoi de fichiers sécurisé (vrai type vérifié, nom aléatoire)
│   ├── journal.js       ← journal d'audit
│   └── notifier.js      ← notifications (préférences, pas de doublon)
├── uploads/cv/          ← CV PRIVÉS (jamais servis publiquement)
└── tests/recette.js     ← tests automatisés

frontend/src/
├── App.jsx              ← toutes les routes (createBrowserRouter, Layout + Outlet)
├── api.js               ← fetch avec le cookie de session (credentials: "include")
├── contextes/           ← AuthContext (qui est connecté + droits), ClubContext (nom, logo…)
├── components/          ← PublicLayout, EspaceLayout, ProtectedRoute, Formulaire (champs + erreurs),
│                          FormulaireCandidature, FormulaireTache, FormulaireEvenement, CarteEvenement…
└── pages/
    ├── public/          ← Accueil, Le club, Événements, Actualités, Rejoindre, Suivi, Contact, Connexion…
    └── espace/          ← Tableau de bord, Organigramme, Membres, Recrutement, Tâches, Événements…
```

### Notions du cours utilisées
- **Chapitres 2 à 5** : composants, JSX, `map` et `key`, conditions, props et **PropTypes**, `useState`, `useEffect`, plus un **hook personnalisé** (`useFormulaire`).
- **Chapitre 6** : `createBrowserRouter`, deux **Layouts** avec `Outlet` (site public et espace privé), `NavLink`, `Navigate`, `useNavigate`, `useParams`, `useSearchParams` et **ProtectedRoute** avec un droit.
- **Chapitre 7** : Express, `cors`, `express.json`, Mongoose, routes GET / POST / PUT / DELETE, `fetch` depuis React.

### Ce qui va plus loin que le cours (à savoir expliquer)
| Notion | Pourquoi |
|---|---|
| Cookie **HttpOnly** + JWT | Le JavaScript de la page ne peut pas lire la session, ce qui protège contre le vol de session par XSS (§11) |
| **bcrypt** | Les mots de passe sont enregistrés sous forme hachée, jamais en clair |
| **helmet** | Ajoute des en-têtes de sécurité HTTP |
| **multer** + vérification de la « signature » | Un fichier `.exe` renommé en `.pdf` est refusé (T-08) |
| `optimisticConcurrency` (Mongoose) | Si deux personnes modifient la même tâche en même temps, la deuxième reçoit un message au lieu d'écraser le travail de la première (T-14) |
| `useContext` | Les droits et l'utilisateur connecté sont disponibles dans toutes les pages |

---

## 6. Règles importantes

- **Le serveur vérifie tout.** Le frontend cache les menus qui ne vous concernent pas, mais c'est seulement de l'affichage. Le serveur refuse quand même chaque action non autorisée (§5.2, T-09, T-10).
- **Un compte ne s'active que par le lien reçu** (RG-02). C'est la preuve que la personne possède bien l'adresse e-mail.
- **Le passage de mandat** (Paramètres → Mandats → « Activer ») archive les postes du bureau, des responsables et des assistants : ils perdent leurs droits. Les simples membres restent dans leur département (T-12).
- **On archive au lieu de supprimer** : membres, départements utilisés, annonces. Les tâches passent au statut « Annulée » (RG-11).

---

## 7. Limites connues (à prévoir pour la mise en production)

| Point du cahier des charges | État actuel |
|---|---|
| Envoi d'e-mails (§7.15, vérification de l'e-mail officiel du club) | Il n'y a **pas encore de service d'e-mail**. Les liens d'activation sont affichés au bureau, qui les envoie lui-même. Le lien « mot de passe oublié » s'affiche dans le terminal du serveur. |
| Argon2id (§11) | On utilise **bcrypt**. C'est un algorithme équivalent et reconnu. |
| Double authentification pour les admins | Elle n'est pas encore faite (c'est une option dans le cahier des charges). |
| Antivirus sur les fichiers envoyés | Le vrai type du fichier et sa taille sont vérifiés, mais il n'y a pas d'antivirus. |
| Import CSV des membres, exports | Prévus pour la Version 2. |
| Arabe / anglais | L'interface est en français. Les traductions sont prévues plus tard. |

---

## 8. Sauvegarde et restauration (§15)

```bash
# Sauvegarde
mongodump --db gestionDeClub --out sauvegarde-AAAA-MM-JJ
# Restauration
mongorestore --db gestionDeClub --drop sauvegarde-AAAA-MM-JJ/gestionDeClub
```
Pensez à sauvegarder aussi le dossier `backend/uploads/` (CV et logo).

---

## 9. Décisions à confirmer par le club (Annexe B)

Ces choix ne sont pas écrits dans le code : on les règle dans **Paramètres** ou dans **Postes et affectations**.
Il faut aussi faire valider par le bureau la **notice de confidentialité** (page « Confidentialité ») et les **durées de conservation**.
