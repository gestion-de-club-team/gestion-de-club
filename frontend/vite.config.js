import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Configuration de Vite (chapitre 2) : on active le plugin React
export default defineConfig({
  plugins: [react()],
});
