# ==============================
# Stage 1 : construction React
# ==============================
ARG NODE_VERSION=20-alpine
FROM node:${NODE_VERSION} AS construction

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# En Docker, l'API est sur le même domaine via nginx
ARG VITE_SERVEUR=""
ENV VITE_SERVEUR=${VITE_SERVEUR}

RUN npm run build

# ==============================
# Stage 2 : serveur nginx
# ==============================
FROM nginx:1.27-alpine AS production

# Copier le build React
COPY --from=construction /app/dist /usr/share/nginx/html

# Copier la configuration nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]