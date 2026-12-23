# Stage 1: build
FROM node:24-alpine AS build
WORKDIR /app
RUN apk upgrade --no-cache && apk add --no-cache openssl
COPY package.json package-lock.json ./
RUN npm ci                            
COPY . .
RUN npm run build                     

# Stage 2: run
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
RUN apk upgrade --no-cache
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
# remove build-only packages, then npm itself
RUN npm prune --omit=dev && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx   
COPY --from=build /app/dist ./dist
USER node                             
EXPOSE 3000
CMD ["node", "dist/server.js"]