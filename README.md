# Shop API

A small TypeScript/Express e-commerce API using PostgreSQL/Prisma for durable data and Redis for carts, cache, login throttling, and the order-confirmation queue. Monetary amounts are integer minor units (for example, `2500` = 25.00).

## Setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL`, `REDIS_URL`, and a strong `JWT_SECRET`.
2. Install dependencies: `npm install`, then generate the database client: `npx prisma generate`.
3. Apply the checked-in migration: `npm run migrate:deploy`.
4. Add sample data (including `admin@example.com` / `admin12345`): `npm run seed`.
5. Run the API with `npm run dev`. Build then run the worker separately with `npm run build && npm run start:worker`.

## Endpoints

- `GET /health` reports that the API process is running; `GET /ready` verifies PostgreSQL and Redis.
- `POST /auth/register`, `POST /auth/login` return a JWT. Login is limited to 10 attempts/IP/minute.
- `GET /products`, `GET /products/:id` are public. `POST /products`, `PATCH /products/:id` require an admin bearer token.
- `GET /cart`, `PUT /cart/items`, `DELETE /cart/items/:productId` require a customer bearer token. Cart bodies use `{ "productId": "...", "quantity": 1 }`.
- `POST /checkout` makes an order from the Redis cart. It conditionally decrements every product in a serializable PostgreSQL transaction, so a product cannot be oversold.
- `GET /orders` lists only the authenticated customer’s orders.

Product-list results are cached for 60 seconds; administrative product writes invalidate that cache. Checkout enqueues a Redis-backed job; the worker logs a fake email and changes the order to `CONFIRMED`.

## Scripts

`npm run dev`, `npm run build`, `npm start`, `npm run start:worker`, `npm run lint`, `npm test`, `npm run migrate:deploy`, and `npm run seed` are available. Both processes close HTTP/worker, Redis, and Prisma resources when sent SIGTERM or SIGINT.
