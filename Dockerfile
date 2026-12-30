# Stage 1: install everything and build the React app and the server
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: a small image with only what the running app needs
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --omit=dev --workspace server
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/client/dist client/dist
COPY server/db server/db
USER node
EXPOSE 4000
CMD ["node", "server/dist/index.js"]
