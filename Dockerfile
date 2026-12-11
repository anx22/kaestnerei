# syntax=docker/dockerfile:1.7
# Ein Image für Hülle, Module und Server. Baut in einer Stufe, läuft schlank in der zweiten.
FROM node:22-bookworm-slim AS build
ENV CI=true
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/module-sdk/package.json packages/module-sdk/
COPY modules/splitter/package.json modules/splitter/
COPY modules/brandboards/package.json modules/brandboards/
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build && pnpm prune --prod --ignore-scripts=false

FROM node:22-bookworm-slim
# Fristen und Termine gelten in Berliner Zeit; Node bringt die Zonendaten über ICU mit.
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data TZ=Europe/Berlin
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/package.json ./
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/server/index.js"]
