import { describe, expect, it } from 'vitest';
import { cartKey, getCart, saveCart } from './cart.js';

describe('Redis cart storage', () => {
  it('round-trips a customer cart under an isolated key', async () => {
    const values = new Map<string, string>();
    const store = { get: async (key: string) => values.get(key) ?? null, set: async (key: string, value: string) => { values.set(key, value); }, del: async (key: string) => { values.delete(key); } };
    await saveCart(store, 'customer-1', [{ productId: 'shirt', quantity: 2 }]);
    expect(cartKey('customer-1')).toBe('cart:customer-1');
    await expect(getCart(store, 'customer-1')).resolves.toEqual([{ productId: 'shirt', quantity: 2 }]);
  });
});
