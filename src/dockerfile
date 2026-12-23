# Stage 1: build
FROM node:24-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl        # Prisma's migration tool uses it
COPY package.json package-lock.json ./
RUN npm ci                            # all packages, including build tools
COPY . .
RUN npm run build                     # TypeScript becomes JavaScript in dist/

# Stage 2: run
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
RUN npm prune --omit=dev              # remove build-only packages
COPY --from=build /app/dist ./dist
USER node                             # don't run as admin
EXPOSE 3000
CMD ["node", "dist/server.js"]