import { describe, expect, it } from 'vitest';
import { checkout, CheckoutError } from './checkout.js';

describe('checkout', () => {
  it('rejects an order when stock is insufficient and does not create it', async () => {
    const redis = { get: async () => JSON.stringify([{ productId: 'p1', quantity: 2 }]), set: async () => undefined, del: async () => undefined };
    let created = false;
    const tx = {
      product: { findMany: async () => [{ id: 'p1', name: 'Widget', price: 100, stock: 1 }], updateMany: async () => ({ count: 0 }) },
      order: { create: async () => { created = true; return {}; } }
    };
    const db = { $transaction: async (fn: (value: typeof tx) => unknown) => fn(tx) };
    await expect(checkout(db as never, redis, { add: async () => undefined }, 'u1')).rejects.toMatchObject<Partial<CheckoutError>>({ message: 'insufficient stock for Widget', status: 400 });
    expect(created).toBe(false);
  });
  it('clears the cart and queues confirmation after a successful transaction', async () => {
    let cleared = false; let queued = '';
    const redis = { get: async () => JSON.stringify([{ productId: 'p1', quantity: 2 }]), set: async () => undefined, del: async () => { cleared = true; } };
    const tx = { product: { findMany: async () => [{ id: 'p1', name: 'Widget', price: 100, stock: 2 }], updateMany: async () => ({ count: 1 }) }, order: { create: async () => ({ id: 'o1', total: 200, items: [] }) } };
    const db = { $transaction: async (fn: (value: typeof tx) => unknown) => fn(tx) };
    const result = await checkout(db as never, redis, { add: async (_name, data) => { queued = data.orderId; } }, 'u1');
    expect(result.id).toBe('o1'); expect(cleared).toBe(true); expect(queued).toBe('o1');
  });
});
