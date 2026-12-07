// =============================================================
// App.jsx : toutes les routes (chapitre 6 : createBrowserRouter,
// Layout + Outlet, routes protégées).
//   /            → site public (PublicLayout)
//   /app/...     → espace privé (EspaceLayout), réservé aux membres
// =============================================================
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import PublicLayout from "./components/PublicLayout";
import EspaceLayout from "./components/EspaceLayout";
import ProtectedRoute from "./components/ProtectedRoute";

// ----- Pages publiques -----
import Accueil from "./pages/public/Accueil";
import LeClub from "./pages/public/LeClub";
import EvenementsPublics from "./pages/public/EvenementsPublics";
import EvenementPublic from "./pages/public/EvenementPublic";
import Actualites from "./pages/public/Actualites";
import Rejoindre from "./pages/public/Rejoindre";
import SuiviCandidature from "./pages/public/SuiviCandidature";
import Contact from "./pages/public/Contact";
import Confidentialite from "./pages/public/Confidentialite";
import Connexion from "./pages/public/Connexion";
import MotDePasseOublie from "./pages/public/MotDePasseOublie";
import Activation from "./pages/public/Activation";
import Installation from "./pages/public/Installation";
import PageIntrouvable from "./pages/public/PageIntrouvable";

// ----- Espace privé -----
import TableauDeBord from "./pages/espace/TableauDeBord";
import Organigramme from "./pages/espace/Organigramme";
import Departements from "./pages/espace/Departements";
import FicheDepartement from "./pages/espace/FicheDepartement";
import Membres from "./pages/espace/Membres";
import FicheMembre from "./pages/espace/FicheMembre";
import Recrutement from "./pages/espace/Recrutement";
import FicheCandidature from "./pages/espace/FicheCandidature";
import Taches from "./pages/espace/Taches";
import FicheTache from "./pages/espace/FicheTache";
import Evenements from "./pages/espace/Evenements";
import FicheEvenement from "./pages/espace/FicheEvenement";
import Annonces from "./pages/espace/Annonces";
import Notifications from "./pages/espace/Notifications";
import Profil from "./pages/espace/Profil";
import Parametres from "./pages/espace/Parametres";
import Organisation from "./pages/espace/Organisation";
import Journal from "./pages/espace/Journal";

const router = createBrowserRouter(
  [
    {
      path: "/",
      element: <PublicLayout />,
      children: [
        { index: true, element: <Accueil /> },
        { path: "club", element: <LeClub /> },
        { path: "evenements", element: <EvenementsPublics /> },
        { path: "evenements/:id", element: <EvenementPublic /> },
        { path: "actualites", element: <Actualites /> },
        { path: "rejoindre", element: <Rejoindre /> },
        { path: "candidature", element: <SuiviCandidature /> },
        { path: "candidature/:code", element: <SuiviCandidature /> },
        { path: "contact", element: <Contact /> },
        { path: "confidentialite", element: <Confidentialite /> },
        { path: "connexion", element: <Connexion /> },
        { path: "mot-de-passe-oublie", element: <MotDePasseOublie /> },
        { path: "activation/:jeton", element: <Activation /> },
        { path: "installation", element: <Installation /> },
        { path: "*", element: <PageIntrouvable /> },
      ],
    },
    {
      path: "/app",
      element: (
        <ProtectedRoute>
          <EspaceLayout />
        </ProtectedRoute>
      ),
      children: [
        { index: true, element: <TableauDeBord /> },
        { path: "organigramme", element: <Organigramme /> },
        { path: "departements", element: <Departements /> },
        { path: "departements/:id", element: <FicheDepartement /> },
        { path: "membres", element: <Membres /> },
        { path: "membres/:id", element: <FicheMembre /> },
        { path: "recrutement", element: <ProtectedRoute droit="recruter"><Recrutement /></ProtectedRoute> },
        { path: "recrutement/:id", element: <ProtectedRoute droit="recruter"><FicheCandidature /></ProtectedRoute> },
        { path: "taches", element: <Taches /> },
        { path: "taches/:id", element: <FicheTache /> },
        { path: "evenements", element: <Evenements /> },
        { path: "evenements/:id", element: <FicheEvenement /> },
        { path: "annonces", element: <Annonces /> },
        { path: "notifications", element: <Notifications /> },
        { path: "profil", element: <Profil /> },
        { path: "parametres", element: <ProtectedRoute droit="administrer"><Parametres /></ProtectedRoute> },
        { path: "organisation", element: <ProtectedRoute droit="administrer"><Organisation /></ProtectedRoute> },
        { path: "journal", element: <ProtectedRoute droit="administrer"><Journal /></ProtectedRoute> },
        { path: "*", element: <PageIntrouvable /> },
      ],
    },
  ],
  // Options « future » : activent dès maintenant le comportement de React Router v7
  // (cela évite seulement des avertissements dans la console, rien d'autre).
  {
    future: { v7_relativeSplatPath: true, v7_fetcherPersist: true, v7_normalizeFormMethod: true, v7_partialHydration: true, v7_skipActionErrorRevalidation: true },
  }
);

function App() {
  return <RouterProvider router={router} future={{ v7_startTransition: true }} />;
}

export default App;
