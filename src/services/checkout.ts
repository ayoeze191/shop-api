import type { PrismaClient } from '@prisma/client';
import type { CartItem, CartStore } from './cart.js';
import { cartKey, getCart } from './cart.js';

export class CheckoutError extends Error { constructor(message: string, public status = 400) { super(message); } }
type Queue = { add(name: string, data: { orderId: string }): Promise<unknown> };
export async function checkout(prisma: PrismaClient, redis: CartStore, queue: Queue, userId: string) {
  const cart = await getCart(redis, userId);
  if (!cart.length) throw new CheckoutError('cart is empty');
  const merged = new Map<string, number>();
  for (const item of cart) merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.quantity);
  const items: CartItem[] = [...merged].map(([productId, quantity]) => ({ productId, quantity }));
  const order = await prisma.$transaction(async (tx) => {
    const products = await tx.product.findMany({ where: { id: { in: items.map(i => i.productId) } } });
    if (products.length !== items.length) throw new CheckoutError('a product no longer exists');
    let total = 0;
    for (const item of items) {
      const product = products.find(p => p.id === item.productId)!;
      const changed = await tx.product.updateMany({ where: { id: product.id, stock: { gte: item.quantity } }, data: { stock: { decrement: item.quantity } } });
      if (changed.count !== 1) throw new CheckoutError(`insufficient stock for ${product.name}`);
      total += product.price * item.quantity;
    }
    return tx.order.create({ data: { userId, total, items: { create: items.map(i => ({ productId: i.productId, quantity: i.quantity, price: products.find(p => p.id === i.productId)!.price })) } }, include: { items: true } });
  }, { isolationLevel: 'Serializable' });
  await redis.del(cartKey(userId));
  await queue.add('confirm-order', { orderId: order.id });
  return order;
}
