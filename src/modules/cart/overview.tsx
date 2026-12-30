"use client";
import { useT } from "@/modules/i18n/client";


import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cartItemCount, useCarts, type BrowserCart } from "./browser";
import { formatMillimes } from "@/modules/catalog/money";
import { basketPath } from "./paths";
import { useCartQuote } from "./use-cart-quote";

export function CartOverview({ stores }: { stores: { id: string; logo: string | null }[] }) {
  const t=useT();
  const carts = useCarts();
  if (!carts.length) return <div className="rounded-[24px] border bg-white p-6">
    <p className="text-muted-foreground">{t("Vos paniers sont vides.")}</p>
    <Button asChild className="mt-4 min-h-11 rounded-full"><Link href="/commerces">{t("Voir les commerces")}</Link></Button>
  </div>;

  return <ul className="grid gap-3">
    {carts.map((cart) => <CartCard key={cart.store.id} cart={cart} logo={stores.find(({ id }) => id === cart.store.id)?.logo} />)}
  </ul>;
}

function CartCard({ cart, logo }: { cart: BrowserCart; logo?: string | null }) {
  const t=useT();
  const count = cartItemCount(cart);
  const quote = useCartQuote(cart);
  return <li>
        <a href={basketPath(cart.store.slug)} className="flex items-center gap-3 rounded-[20px] border bg-white p-4 hover:border-brand">
          {logo ? <Image unoptimized={logo.startsWith("/api/catalog/store-photo/")} src={logo} alt="" width={52} height={52} className="size-13 shrink-0 rounded-xl border object-contain p-1" /> :
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary"><ShoppingBag size={20} aria-hidden /></span>
          }
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold break-words">{cart.store.name}</span>
            <span className="block text-sm text-muted-foreground">{count} {count === 1 ? t("article") : t("articles")}</span>
          </span>
          <span className="shrink-0 text-end text-sm font-extrabold text-primary" aria-live="polite">
            {quote.data ? formatMillimes(quote.data.totalMillimes) : quote.isError ? t("À vérifier") : "…"}
          </span>
          <ArrowRight size={18} className="shrink-0 text-primary" aria-hidden />
        </a>
      </li>;
}
