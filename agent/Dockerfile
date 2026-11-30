FROM node:24-bookworm-slim

RUN apt-get update -qq && apt-get install --no-install-recommends -y ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --chown=node:node src ./src
COPY --chown=node:node knowledge.md ./knowledge.md

USER node
CMD ["node", "src/main.ts", "start"]
