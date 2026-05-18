# Build stage
FROM node:20-slim AS builder

WORKDIR /usr/src/app

# Install openssl and other necessary build tools
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

COPY package*.json tsconfig.json ./
COPY prisma ./prisma

RUN npm ci

# Copy the rest of the application source code
COPY src ./src

# Generate Prisma Client
RUN npx prisma generate

# Compile TypeScript
RUN npm run build

# Production stage
FROM node:20-slim

WORKDIR /usr/src/app

# Install openssl in production stage
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
COPY prisma ./prisma

RUN npm ci --only=production

# Copy built code and generated prisma client
COPY --from=builder /usr/src/app/dist ./dist
COPY --from=builder /usr/src/app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /usr/src/app/node_modules/@prisma/client ./node_modules/@prisma/client

EXPOSE 3000

CMD ["node", "dist/index.js"]
