import { metricsMiddleware, register } from "./metrics.js";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma, productCacheKey, redis } from "./lib.js";
import { admin, authenticate, tokenFor } from "./auth.js";
import { getCart, saveCart } from "./services/cart.js";
import { checkout, CheckoutError } from "./services/checkout.js";
import { orderQueue } from "./queue.js";

const credentials = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});
const productInput = z.object({
  name: z.string().min(1),
  description: z.string().max(2000).nullable().optional(),
  price: z.number().int().nonnegative(),
  stock: z.number().int().nonnegative(),
});
const cartInput = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive().max(100),
});

async function loginLimit(req: Request, res: Response, next: NextFunction) {
  const key = `rate:login:${req.ip}`;
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, 60);
  if (count > 10)
    return res.status(429).json({ error: "too many login attempts" });
  next();
}
export function createApp() {
  const app = express();
  app.use(express.json());
  app.use(metricsMiddleware);

  app.get("/metrics", async (_req, res) => {
    res.set("Content-Type", register.contentType);
    res.end(await register.metrics());
  });
  app.get("/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/ready", async (_req, res) => {
    try {
      await Promise.all([prisma.$queryRaw`SELECT 1`, redis.ping()]);
      res.json({ status: "ready" });
    } catch {
      res.status(503).json({ status: "not ready" });
    }
  });
  app.post("/auth/register", async (req, res, next) => {
    try {
      const { email, password } = credentials.parse(req.body);

      const user = await prisma.user.create({
        data: {
          email,
          password: await bcrypt.hash(password, 12),
        },
      });

      res.status(201).json({
        token: tokenFor({ id: user.id, role: user.role }),
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
        },
      });
    } catch (e) {
      next(e);
    }
  });
  app.post("/auth/login", loginLimit, async (req, res, next) => {
    try {
      const { email, password } = credentials.parse(req.body);
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user || !(await bcrypt.compare(password, user.password)))
        return res.status(401).json({ error: "invalid credentials" });
      res.json({
        token: tokenFor({ id: user.id, role: user.role }),
        user: { id: user.id, email: user.email, role: user.role },
      });
    } catch (e) {
      next(e);
    }
  });
  app.get("/products", async (_req, res, next) => {
    try {
      const cached = await redis.get(productCacheKey);
      if (cached) return res.json(JSON.parse(cached));
      const products = await prisma.product.findMany({
        orderBy: { createdAt: "desc" },
      });
      await redis.set(productCacheKey, JSON.stringify(products), "EX", 60);
      res.json(products);
    } catch (e) {
      next(e);
    }
  });
  app.get("/products/:id", async (req, res, next) => {
    try {
      const p = await prisma.product.findUnique({
        where: { id: req.params.id },
      });
      if (!p) return res.status(404).json({ error: "not found" });
      res.json(p);
    } catch (e) {
      next(e);
    }
  });
  app.post("/products", authenticate, admin, async (req, res, next) => {
    try {
      const p = await prisma.product.create({
        data: productInput.parse(req.body),
      });
      await redis.del(productCacheKey);
      res.status(201).json(p);
    } catch (e) {
      next(e);
    }
  });
  app.patch("/products/:id", authenticate, admin, async (req, res, next) => {
    try {
      const p = await prisma.product.update({
        where: { id: String(req.params.id) },
        data: productInput.partial().parse(req.body),
      });
      await redis.del(productCacheKey);
      res.json(p);
    } catch (e) {
      next(e);
    }
  });
  app.get("/cart", authenticate, async (req, res, next) => {
    try {
      res.json(await getCart(redis, req.user!.id));
    } catch (e) {
      next(e);
    }
  });
  app.put("/cart/items", authenticate, async (req, res, next) => {
    try {
      const item = cartInput.parse(req.body);
      const items = await getCart(redis, req.user!.id);
      const index = items.findIndex((i) => i.productId === item.productId);
      if (index >= 0) items[index] = item;
      else items.push(item);
      await saveCart(redis, req.user!.id, items);
      res.json(items);
    } catch (e) {
      next(e);
    }
  });
  app.delete("/cart/items/:productId", authenticate, async (req, res, next) => {
    try {
      const items = (await getCart(redis, req.user!.id)).filter(
        (i) => i.productId !== req.params.productId,
      );
      await saveCart(redis, req.user!.id, items);
      res.json(items);
    } catch (e) {
      next(e);
    }
  });
  app.post("/checkout", authenticate, async (req, res, next) => {
    try {
      res
        .status(201)
        .json(await checkout(prisma, redis, orderQueue, req.user!.id));
    } catch (e) {
      next(e);
    }
  });
  app.get("/orders", authenticate, async (req, res, next) => {
    try {
      res.json(
        await prisma.order.findMany({
          where: { userId: req.user!.id },
          include: { items: { include: { product: true } } },
          orderBy: { createdAt: "desc" },
        }),
      );
    } catch (e) {
      next(e);
    }
  });
  // Express needs all four arguments to treat this as the error handler.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof CheckoutError)
      return res.status(err.status).json({ error: err.message });
    if (err instanceof z.ZodError)
      return res
        .status(400)
        .json({ error: "invalid request", details: err.issues });
    const known = err as { code?: string };
    if (known.code === "P2002")
      return res.status(409).json({ error: "already exists" });
    if (known.code === "P2034")
      return res.status(409).json({ error: "busy, please try again" });
    if (known.code === "P2025")
      return res.status(404).json({ error: "not found" });
    console.error(err);
    return res.status(500).json({ error: "internal server error" });
  });
  return app;
}
