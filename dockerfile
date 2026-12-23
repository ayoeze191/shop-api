# Stage 1: build
FROM node:24-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl        
COPY package.json package-lock.json ./
RUN npm ci                            
COPY . .
RUN npm run build                     

# Stage 2: run
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
RUN npm prune --omit=dev              
COPY --from=build /app/dist ./dist
USER node                             
EXPOSE 3000
CMD ["node", "dist/server.js"]