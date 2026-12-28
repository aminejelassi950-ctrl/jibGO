"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { skipToken, useQuery } from "@tanstack/react-query";
import { Expand, Minus, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/http-client";
import { cartLineKey, maxCartLines, maxLineQuantity, type CartCustomization } from "@/modules/cart/schema";
import { readCart, useCart, writeCart, type BrowserCart } from "@/modules/cart/browser";
import type { CartQuote } from "@/modules/cart/service";
import type { CatalogProduct, CatalogStore } from "./repository";
import { formatMillimes } from "./money";
import { ProductDetails } from "./product-details";

const roundButton = "size-11 rounded-full";
type BasketItem = BrowserCart["items"][number];

export function StoreMenu({ store, products }: { store: CatalogStore; products: CatalogProduct[] }) {
  const cart = useCart();
  const [replacement, setReplacement] = useState<BasketItem>();
  const [selected, setSelected] = useState<CatalogProduct>();
  const categories = new Map<string, CatalogProduct[]>();
  for (const product of products) {
    const group = categories.get(product.category) ?? [];
    group.push(product);
    categories.set(product.category, group);
  }
  const groups = [...categories];
  const reference = { id: store.id, slug: store.slug, name: store.name };

  function add(product: CatalogProduct, customization?: CartCustomization) {
    const supplements = product.supplements.filter(({ slug }) => customization?.supplementSlugs?.includes(slug));
    const line: BasketItem = {
      productId: product.id,
      name: product.name,
      sellingPriceMillimes: supplements.reduce((total, option) => total + option.sellingPriceMillimes, product.sellingPriceMillimes),
      customization,
      supplementNames: supplements.map(({ name }) => name),
      quantity: 1,
    };
    const current = readCart();
    if (current && current.store.id !== store.id) {
      setReplacement(line);
      document.getElementById("panier")?.scrollIntoView({ block: "start" });
      return;
    }
    const items = current?.items ?? [];
    const key = cartLineKey(line);
    const previous = items.find((item) => cartLineKey(item) === key);
    if (previous?.quantity === maxLineQuantity || (!previous && items.length >= maxCartLines)) {
      toast.error("La limite de quantité de votre panier est atteinte.");
      return;
    }
    line.quantity += previous?.quantity ?? 0;
    writeCart({ store: reference, items: previous ? items.map((item) => item === previous ? line : item) : [...items, line] });
  }

  const count = cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  return <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
    <div className="min-w-0">
      {!!groups.length && <nav aria-label="Catégories du menu" className="mb-6 flex gap-2 overflow-x-auto pb-2">
        {groups.map(([category], index) => <Button key={category} asChild variant="outline" className="min-h-11 shrink-0 rounded-full">
          <a href={`#menu-${index}`}>{category}</a>
        </Button>)}
      </nav>}
      {!groups.length && <p className="rounded-2xl border bg-muted p-5 text-muted-foreground">Le menu de ce commerce sera bientôt disponible.</p>}
      {groups.map(([category, entries], index) => <section key={category} id={`menu-${index}`} className="mb-8 scroll-mt-6">
        <h2 className="mb-3 text-2xl font-extrabold tracking-tight">{category}</h2>
        <ul className="grid gap-3 xl:grid-cols-2">
          {entries.map((product) => <li key={product.id} className="flex min-h-28 gap-3 rounded-[20px] border bg-white p-3.5 sm:p-4">
            {product.image && <button type="button" aria-label={`Voir les détails de ${product.name}`}
              className="group relative size-[84px] shrink-0 self-start overflow-hidden rounded-[14px] bg-muted sm:size-[104px]"
              onClick={() => setSelected(product)}>
              <Image src={product.image} alt="" fill sizes="(min-width: 640px) 104px, 84px" className="object-cover" />
              <span className="absolute end-1 bottom-1 grid size-6 place-items-center rounded-full bg-white/90 text-foreground sm:opacity-0 sm:group-focus-visible:opacity-100 sm:group-hover:opacity-100">
                <Expand size={13} aria-hidden />
              </span>
            </button>}
            <div className="flex min-w-0 flex-1 flex-col">
              <h3 className="font-bold break-words">
                <button type="button" className="text-start hover:underline" onClick={() => setSelected(product)}>{product.name}</button>
              </h3>
              {product.description && <p className="mt-1 text-sm leading-snug text-muted-foreground">{product.description}</p>}
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                <p className="font-extrabold text-primary">{formatMillimes(product.sellingPriceMillimes)}</p>
                <Button type="button" variant="outline" size="icon" className={roundButton}
                  aria-label={`Ajouter ${product.name}`} onClick={() => {
                    if (product.ingredients.length || product.harissaDefault !== null || product.supplements.length) setSelected(product);
                    else add(product);
                  }}>
                  <Plus aria-hidden />
                </Button>
              </div>
            </div>
          </li>)}
        </ul>
      </section>)}
    </div>

    <aside id="panier" aria-label="Panier" className="min-w-0 scroll-mt-4 lg:sticky lg:top-6">
      {replacement && cart && cart.store.id !== store.id && <section aria-label="Changer de commerce" className="mb-4 rounded-2xl border border-[#e9cf92] bg-[#fff7e5] p-4">
        <h2 className="font-extrabold">Un seul commerce par panier</h2>
        <p className="mt-1 text-sm">Votre panier contient des produits de {cart.store.name}. Remplacez-le pour ajouter {replacement.name}.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" className="min-h-11 rounded-full" onClick={() => {
            writeCart({ store: reference, items: [replacement] });
            setReplacement(undefined);
          }}>Remplacer mon panier</Button>
          <Button type="button" variant="ghost" className="min-h-11 rounded-full" onClick={() => setReplacement(undefined)}>Garder mon panier</Button>
        </div>
      </section>}
      <Basket cart={cart} onQuantity={(key, delta) => {
        const current = readCart();
        if (!current) return;
        const items = current.items.map((line) => cartLineKey(line) === key
          ? { ...line, quantity: Math.min(maxLineQuantity, line.quantity + delta) } : line)
          .filter(({ quantity }) => quantity > 0);
        writeCart(items.length ? { ...current, items } : null);
        if (!items.length) setReplacement(undefined);
      }} />
    </aside>
    {selected && <ProductDetails key={selected.id} product={selected} storeType={store.type} onClose={() => setSelected(undefined)} onAdd={add} />}
    {count > 0 && <a href="#panier" className="fixed inset-x-4 bottom-4 z-10 flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-bold text-white shadow-lg lg:hidden">
      <ShoppingBag size={18} aria-hidden /> Voir mon panier · {count}
    </a>}
  </div>;
}

function Basket({ cart, onQuantity }: { cart: BrowserCart | null; onQuantity: (id: string, delta: number) => void }) {
  const input = cart ? { storeId: cart.store.id, items: cart.items.map(({ productId, quantity, customization }) => ({ productId, quantity, customization })) } : null;
  const quote = useQuery({
    queryKey: ["cart-quote", input],
    queryFn: input ? () => api<CartQuote>("/api/cart/quote", input) : skipToken,
  });

  return <div className="rounded-[24px] border bg-white p-5">
    <div className="flex items-center gap-2">
      <ShoppingBag className="text-primary" size={20} aria-hidden />
      <h2 className="text-xl font-extrabold">Mon panier</h2>
    </div>
    {cart ? <>
      <Link href={`/commerces/${cart.store.slug}`} className="mt-2 inline-block text-sm font-semibold text-primary hover:underline">{cart.store.name}</Link>
      <ul className="mt-4 divide-y">
        {cart.items.map((item) => {
          const key = cartLineKey(item);
          const priced = quote.data?.lines.find(({ lineKey }) => lineKey === key);
          const { harissaLevel, removedIngredients = [] } = item.customization ?? {};
          const supplementNames = priced?.supplementNames ?? item.supplementNames ?? [];
          return <li key={key} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-bold break-words">{item.name}</p>
              {harissaLevel !== undefined && <p className="break-words text-muted-foreground">
                {harissaLevel === 0 ? "Sans harissa" : `Harissa · ${harissaLevel} %`}
              </p>}
              {!!removedIngredients.length && <p className="break-words text-muted-foreground">Sans {removedIngredients.join(", ")}</p>}
              {!!supplementNames.length && <p className="break-words text-muted-foreground">+ {supplementNames.join(", ")}</p>}
              <p className="text-muted-foreground">{formatMillimes(priced?.subtotalMillimes ?? item.quantity * item.sellingPriceMillimes)}</p>
            </div>
            <div className="flex items-center gap-1">
              <Button type="button" size="icon" variant="ghost" className={roundButton}
                aria-label={`Retirer un ${item.name}`} onClick={() => onQuantity(key, -1)}><Minus aria-hidden /></Button>
              <span aria-label="Quantité">{item.quantity}</span>
              <Button type="button" size="icon" variant="ghost" className={roundButton} disabled={item.quantity === maxLineQuantity}
                aria-label={`Ajouter un ${item.name}`} onClick={() => onQuantity(key, 1)}><Plus aria-hidden /></Button>
            </div>
          </li>;
        })}
      </ul>
      {quote.isError && <p role="alert" className="mt-3 text-sm text-destructive">{quote.error.message}</p>}
      {quote.isPending && <p role="status" className="mt-3 border-t pt-3 text-sm text-muted-foreground">Vérification des prix…</p>}
      {quote.data && <p className="mt-3 flex justify-between gap-3 border-t pt-3 font-extrabold">
        <span>Sous-total</span>
        <span>{formatMillimes(quote.data.subtotalMillimes)}</span>
      </p>}
    </> : <p className="mt-3 text-sm text-muted-foreground">Ajoutez des produits d’un commerce pour préparer votre panier.</p>}
  </div>;
}
