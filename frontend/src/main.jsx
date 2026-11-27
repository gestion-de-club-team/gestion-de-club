// main.jsx : point d'entrée (chapitre 2)
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { AuthProvider } from "./contextes/AuthContext";
import { ClubProvider } from "./contextes/ClubContext";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthProvider>
      <ClubProvider>
        <App />
      </ClubProvider>
    </AuthProvider>
  </StrictMode>
);
