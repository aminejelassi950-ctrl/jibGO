"use client";

import Link from "next/link";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cartItemCount, useCarts } from "./browser";

export function CartOverview() {
  const carts = useCarts();
  if (!carts.length) return <div className="rounded-[24px] border bg-white p-6">
    <p className="text-muted-foreground">Vos paniers sont vides.</p>
    <Button asChild className="mt-4 min-h-11 rounded-full"><Link href="/commerces">Voir les commerces</Link></Button>
  </div>;

  return <ul className="grid gap-3">
    {carts.map((cart) => {
      const count = cartItemCount(cart);
      return <li key={cart.store.id}>
        <Link href={`/commerces/${cart.store.slug}#panier`} className="flex items-center gap-3 rounded-[20px] border bg-white p-4 hover:border-brand">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary"><ShoppingBag size={20} aria-hidden /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold break-words">{cart.store.name}</span>
            <span className="block text-sm text-muted-foreground">{count} {count === 1 ? "article" : "articles"}</span>
          </span>
          <ArrowRight size={18} className="shrink-0 text-primary" aria-hidden />
        </Link>
      </li>;
    })}
  </ul>;
}
