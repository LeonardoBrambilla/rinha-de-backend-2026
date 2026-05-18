FROM node:20-bullseye-slim
WORKDIR /app

RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --omit=dev

COPY dist ./dist
COPY labels.bin hnsw.dat ./

ENV NODE_ENV=production
EXPOSE 3000
# Dockerfile — remove --max-semi-space-size que estava causando GC mais frequente
CMD ["node", "--max-old-space-size=140", "dist/index.js"]
