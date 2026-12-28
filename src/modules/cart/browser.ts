"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import { cartLineSchema, maxCartLines } from "./schema";
import { maxSelectedSupplements, maxSellingPriceMillimes, storeSlugSchema } from "@/modules/catalog/schema";

const legacyKey = "jibgo.cart.v1";
const cartKeyPrefix = "jibgo.cart.v2:";
const changed = "jibgo:cart";
const browserCartSchema = z.strictObject({
  store: z.strictObject({ id: z.cuid(), slug: storeSlugSchema, name: z.string().max(120) }),
  checkoutId: z.uuid().optional(),
  items: z.array(cartLineSchema.extend({
    name: z.string().max(120),
    sellingPriceMillimes: z.number().int().min(1).max(maxSellingPriceMillimes * (1 + maxSelectedSupplements)),
    supplementNames: z.array(z.string().max(120)).max(maxSelectedSupplements).optional(),
  })).min(1).max(maxCartLines),
});

export type BrowserCart = z.output<typeof browserCartSchema>;
const temporary = new Map<string, string | null>();

function snapshot(storeId: string): string | null {
  if (temporary.has(storeId)) return temporary.get(storeId) ?? null;
  try {
    return window.localStorage.getItem(cartKeyPrefix + storeId) ?? window.localStorage.getItem(legacyKey);
  } catch {
    return null;
  }
}

function parse(snapshot: string | null, storeId?: string): BrowserCart | null {
  if (!snapshot) return null;
  try {
    const parsed = browserCartSchema.safeParse(JSON.parse(snapshot));
    return parsed.success && (storeId === undefined || parsed.data.store.id === storeId) ? parsed.data : null;
  } catch {
    return null;
  }
}

function subscribe(callback: () => void) {
  function storage(event: StorageEvent) {
    if (event.key === null || event.key === legacyKey || event.key.startsWith(cartKeyPrefix)) callback();
  }
  window.addEventListener("storage", storage);
  window.addEventListener(changed, callback);
  return () => {
    window.removeEventListener("storage", storage);
    window.removeEventListener(changed, callback);
  };
}

export function readCart(storeId: string) {
  return parse(snapshot(storeId), storeId);
}

export function writeCart(storeId: string, cart: BrowserCart | null) {
  const key = cartKeyPrefix + storeId;
  const value = cart ? JSON.stringify({ ...cart, checkoutId: cart.checkoutId ?? crypto.randomUUID() }) : null;
  try {
    const storage = window.localStorage;
    const legacy = parse(storage.getItem(legacyKey), storeId);
    if (value !== null) storage.setItem(key, value);
    if (legacy) storage.removeItem(legacyKey);
    if (value === null) storage.removeItem(key);
    temporary.delete(storeId);
  } catch {
    temporary.set(storeId, value);
  }
  window.dispatchEvent(new Event(changed));
}

export function useCart(storeId: string) {
  const getSnapshot = useCallback(() => snapshot(storeId), [storeId]);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => null);
  return useMemo(() => parse(raw, storeId), [raw, storeId]);
}

function collectionSnapshot() {
  const stores = new Map<string, string | null>();
  let legacy = null;
  try {
    const storage = window.localStorage;
    legacy = storage.getItem(legacyKey);
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (key?.startsWith(cartKeyPrefix)) {
        stores.set(key.slice(cartKeyPrefix.length), storage.getItem(key));
      }
    }
  } catch {
    // In-memory baskets still work when the browser blocks local storage.
  }
  for (const [storeId, value] of temporary) stores.set(storeId, value);
  return JSON.stringify({ legacy, entries: [...stores] });
}

export function useCarts() {
  const raw = useSyncExternalStore(subscribe, collectionSnapshot, () => "");
  return useMemo(() => {
    if (!raw) return [];
    const { legacy, entries } = JSON.parse(raw) as { legacy: string | null; entries: [string, string | null][] };
    const carts = entries.flatMap(([storeId, value]) => {
      const cart = parse(value, storeId);
      return cart ? [cart] : [];
    });
    const previous = parse(legacy);
    if (previous && !entries.some(([storeId]) => storeId === previous.store.id)) carts.push(previous);
    return carts;
  }, [raw]);
}

export function cartItemCount(cart: BrowserCart) {
  return cart.items.reduce((sum, item) => sum + item.quantity, 0);
}
