# Build stage
FROM node:22-alpine AS builder

WORKDIR /app

# Copy package files
COPY package.json yarn.lock ./
COPY prisma ./prisma/
COPY prisma.config.ts .

# Install dependencies
RUN yarn install --frozen-lockfile

# Copy source code
COPY . .

# Generate Prisma client and build TypeScript
RUN yarn build && cp src/schema.graphql dist/

# Production stage
FROM node:22-alpine AS runner

WORKDIR /app

# Copy package files and install production dependencies only
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --production

# Copy Prisma schema (needed for migrations)
COPY prisma ./prisma/
COPY prisma.config.ts .

# Copy built files from builder
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

# Copy prisma CLI from builder (needed for migrations at runtime)
COPY --from=builder /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder /app/node_modules/.bin/prisma ./node_modules/.bin/prisma

# Expose port (Apollo Server default is 4000)
EXPOSE 4000

# Run migrations and start the server
CMD ["sh", "-c", "yarn prisma migrate deploy && yarn start"]
