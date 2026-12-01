# Emberfall game server (also used for the directory service and the backup sidecar in docker-compose.yml)
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY server.js ./
COPY server ./server
COPY public ./public
COPY tools/backup.mjs ./tools/backup.mjs
RUN mkdir -p /data /backups && chown -R node:node /data /backups
USER node
ENV PORT=3000 EMBERFALL_SQLITE=/data/emberfall.db
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--no-warnings", "server.js"]
