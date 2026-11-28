# ==============================
# Stage 1 : installation des dépendances
# ==============================
ARG NODE_VERSION=20-alpine
FROM node:${NODE_VERSION} AS dependances

WORKDIR /app

# Copier uniquement les fichiers de dépendances
COPY package*.json ./

# Installer seulement les dépendances de production
RUN npm ci --omit=dev

# ==============================
# Stage 2 : exécution
# ==============================
FROM node:${NODE_VERSION} AS execution

WORKDIR /app

# Copier les dépendances depuis le stage 1
COPY --from=dependances /app/node_modules ./node_modules

# Copier le code source
COPY . .

# Sécurité : utiliser un utilisateur non-root
USER node

# Variables d'environnement
ENV NODE_ENV=production
ENV TRUST_PROXY=1
ENV PORT=5000

EXPOSE 5000

# Vérification de santé
HEALTHCHECK --interval=30s --timeout=10s --retries=3 \
  CMD wget -qO- http://localhost:5000/api/sante || exit 1

CMD ["node", "server.js"]