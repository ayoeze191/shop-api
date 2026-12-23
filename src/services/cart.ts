export type CartItem = { productId: string; quantity: number };
export interface CartStore { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<unknown>; del(key: string): Promise<unknown> }
export const cartKey = (userId: string) => `cart:${userId}`;
export async function getCart(redis: CartStore, userId: string): Promise<CartItem[]> {
  const raw = await redis.get(cartKey(userId));
  return raw ? JSON.parse(raw) as CartItem[] : [];
}
export async function saveCart(redis: CartStore, userId: string, items: CartItem[]) { await redis.set(cartKey(userId), JSON.stringify(items)); }
