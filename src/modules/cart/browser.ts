"use client";

import { useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import { cartLineSchema, maxCartLines } from "./schema";
import { maxSelectedSupplements, maxSellingPriceMillimes, storeSlugSchema } from "@/modules/catalog/schema";

const key = "jibgo.cart.v1";
const changed = "jibgo:cart";
const browserCartSchema = z.strictObject({
  store: z.strictObject({ id: z.cuid(), slug: storeSlugSchema, name: z.string().max(120) }),
  items: z.array(cartLineSchema.extend({
    name: z.string().max(120),
    sellingPriceMillimes: z.number().int().min(1).max(maxSellingPriceMillimes * (1 + maxSelectedSupplements)),
    supplementNames: z.array(z.string().max(120)).max(maxSelectedSupplements).optional(),
  })).min(1).max(maxCartLines),
});

export type BrowserCart = z.output<typeof browserCartSchema>;
let temporary: string | null = null;

function snapshot(): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return temporary;
  }
}

function parse(snapshot: string | null): BrowserCart | null {
  if (!snapshot) return null;
  try {
    const parsed = browserCartSchema.safeParse(JSON.parse(snapshot));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function subscribe(callback: () => void) {
  function storage(event: StorageEvent) {
    if (event.key === key || event.key === null) callback();
  }
  window.addEventListener("storage", storage);
  window.addEventListener(changed, callback);
  return () => {
    window.removeEventListener("storage", storage);
    window.removeEventListener(changed, callback);
  };
}

export function readCart() {
  return parse(snapshot());
}

export function writeCart(cart: BrowserCart | null) {
  const value = cart ? JSON.stringify(cart) : null;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    temporary = value;
  }
  window.dispatchEvent(new Event(changed));
}

export function useCart() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  return useMemo(() => parse(raw), [raw]);
}
