"use client";

import { skipToken, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/http-client";
import type { BrowserCart } from "./browser";
import type { CartQuote } from "./service";

export function quoteInput(cart: BrowserCart) {
  return {
    storeId: cart.store.id,
    items: cart.items.map(({ productId, quantity, customization }) => ({ productId, quantity, customization })),
  };
}

export function useCartQuote(cart: BrowserCart | null) {
  const input = cart ? quoteInput(cart) : null;
  return useQuery({
    queryKey: ["cart-quote", input],
    queryFn: input ? () => api<CartQuote>("/api/cart/quote", input) : skipToken,
  });
}
