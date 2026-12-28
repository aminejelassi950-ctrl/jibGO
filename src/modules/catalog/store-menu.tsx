"use client";

import { useState } from "react";
import Image from "next/image";
import { skipToken, useQuery } from "@tanstack/react-query";
import { ChevronDown, CupSoda, Expand, Minus, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/http-client";
import { cartLineKey, maxCartLines, maxLineQuantity, type CartCustomization } from "@/modules/cart/schema";
import { cartItemCount, readCart, useCart, writeCart, type BrowserCart } from "@/modules/cart/browser";
import type { CartQuote } from "@/modules/cart/service";
import type { CatalogProduct, CatalogStore } from "./repository";
import { formatMillimes } from "./money";
import { ProductDetails } from "./product-details";
import { drinkCategory } from "./schema";

const roundButton = "size-11 rounded-full";
type BasketItem = BrowserCart["items"][number];

export function StoreMenu({ store, products }: { store: CatalogStore; products: CatalogProduct[] }) {
  const cart = useCart(store.id);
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
    const current = readCart(store.id);
    const items = current?.items ?? [];
    const key = cartLineKey(line);
    const previous = items.find((item) => cartLineKey(item) === key);
    if (previous?.quantity === maxLineQuantity || (!previous && items.length >= maxCartLines)) {
      toast.error("La limite de quantité de votre panier est atteinte.");
      return;
    }
    line.quantity += previous?.quantity ?? 0;
    writeCart(store.id, { store: reference, items: previous ? items.map((item) => item === previous ? line : item) : [...items, line] });
  }

  function addOrConfigure(product: CatalogProduct) {
    if (product.ingredients.length || product.harissaDefault !== null || product.supplements.length) setSelected(product);
    else add(product);
  }

  const count = cart ? cartItemCount(cart) : 0;

  return <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
    <div className="min-w-0">
      {!!groups.length && <nav aria-label="Catégories du menu" className="mb-6 flex gap-2 overflow-x-auto pb-2">
        {groups.map(([category], index) => <Button key={category} asChild variant="outline" className="min-h-11 shrink-0 rounded-full">
          <a href={`#menu-${index}`}>{category}</a>
        </Button>)}
      </nav>}
      {!groups.length && <p className="rounded-2xl border bg-muted p-5 text-muted-foreground">Le menu de ce commerce sera bientôt disponible.</p>}
      {groups.map(([category, entries], index) => <section key={category} id={`menu-${index}`} className="mb-8 scroll-mt-24">
        <h2 className="mb-3 text-2xl font-extrabold tracking-tight">{category}</h2>
        <ul className="grid gap-3 xl:grid-cols-2">
          {entries.map((product) => <li key={product.id} className="flex min-h-28 gap-3 rounded-[20px] border bg-white p-3.5 sm:p-4">
            {product.image && <button type="button" aria-label={`Voir les détails de ${product.name}`}
              className="group relative size-[84px] shrink-0 self-start overflow-hidden rounded-[14px] bg-muted sm:size-[104px]"
              onClick={() => setSelected(product)}>
              <Image src={product.image} alt="" fill sizes="(min-width: 640px) 104px, 84px"
                className={product.category === drinkCategory ? "object-contain p-1.5" : "object-cover"} />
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
                  aria-label={`Ajouter ${product.name}`} onClick={() => addOrConfigure(product)}>
                  <Plus aria-hidden />
                </Button>
              </div>
            </div>
          </li>)}
        </ul>
      </section>)}
    </div>

    <aside id="panier" aria-label="Panier" className="min-w-0 scroll-mt-24 lg:sticky lg:top-24">
      <Basket cart={cart} storeName={store.name} drinks={categories.get(drinkCategory) ?? []} onAddDrink={addOrConfigure} onQuantity={(key, delta) => {
        const current = readCart(store.id);
        if (!current) return;
        const items = current.items.map((line) => cartLineKey(line) === key
          ? { ...line, quantity: Math.min(maxLineQuantity, line.quantity + delta) } : line)
          .filter(({ quantity }) => quantity > 0);
        writeCart(store.id, items.length ? { ...current, items } : null);
      }} />
    </aside>
    {selected && <ProductDetails key={selected.id} product={selected} storeType={store.type} onClose={() => setSelected(undefined)} onAdd={add} />}
    {count > 0 && <a href="#panier" className="fixed inset-x-4 bottom-4 z-10 flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-bold text-white shadow-lg lg:hidden">
      <ShoppingBag size={18} aria-hidden /> Voir mon panier · {count}
    </a>}
  </div>;
}

function Basket({ cart, storeName, drinks, onAddDrink, onQuantity }: {
  cart: BrowserCart | null;
  storeName: string;
  drinks: CatalogProduct[];
  onAddDrink: (product: CatalogProduct) => void;
  onQuantity: (id: string, delta: number) => void;
}) {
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
    <p className="mt-2 text-sm font-semibold text-muted-foreground">{storeName}</p>
    {cart ?
      <ul aria-label="Articles du panier" className="mt-4 divide-y">
        {cart.items.map((item) => {
          const key = cartLineKey(item);
          const priced = quote.data?.lines.find(({ lineKey }) => lineKey === key);
          const { harissaLevel, removedIngredients = [] } = item.customization ?? {};
          const supplementNames = priced?.supplementNames ?? item.supplementNames ?? [];
          const image = drinks.find(({ id }) => id === item.productId)?.image;
          return <li key={key} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            {image && <Image src={image} alt="" width={40} height={40}
              className="size-10 shrink-0 rounded-lg border bg-white object-contain p-0.5" />}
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
      </ul> : <p className="mt-3 text-sm text-muted-foreground">Votre panier est vide.</p>}
    {!!drinks.length && <details className="group mt-4 overflow-hidden rounded-2xl border bg-muted">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm font-bold text-primary [&::-webkit-details-marker]:hidden">
        <CupSoda size={18} aria-hidden />
        <span className="flex-1">Ajouter une boisson</span>
        <ChevronDown size={16} aria-hidden className="group-open:rotate-180" />
      </summary>
      <ul aria-label="Boissons disponibles" className="max-h-64 divide-y overflow-y-auto overscroll-contain border-t bg-white px-3">
        {drinks.map((drink) => <li key={drink.id} className="flex min-h-14 items-center gap-2 py-1">
          {drink.image && <Image src={drink.image} alt="" width={40} height={40}
            className="size-10 shrink-0 rounded-lg border bg-white object-contain p-0.5" />}
          <p className="min-w-0 flex-1 text-sm font-semibold break-words">
            {drink.name}<span className="block font-normal text-muted-foreground">{formatMillimes(drink.sellingPriceMillimes)}</span>
          </p>
          <Button type="button" size="icon" variant="outline" className={roundButton}
            aria-label={`Ajouter ${drink.name} au panier`} onClick={() => onAddDrink(drink)}><Plus aria-hidden /></Button>
        </li>)}
      </ul>
    </details>}
    {cart && <>
      {quote.isError && <p role="alert" className="mt-3 text-sm text-destructive">{quote.error.message}</p>}
      {quote.isPending && <p role="status" className="mt-3 border-t pt-3 text-sm text-muted-foreground">Vérification des prix…</p>}
      {quote.data && <dl className="mt-3 space-y-2 border-t pt-3 text-sm">
        <div className="flex justify-between gap-3">
          <dt>Sous-total</dt><dd className="tabular-nums">{formatMillimes(quote.data.subtotalMillimes)}</dd>
        </div>
        <div className="flex justify-between gap-3 text-muted-foreground">
          <dt>Frais de service</dt><dd className="tabular-nums">{formatMillimes(quote.data.serviceFeeMillimes)}</dd>
        </div>
        <div className="flex justify-between gap-3 text-muted-foreground">
          <dt>Frais de livraison</dt><dd className="tabular-nums">{formatMillimes(quote.data.deliveryFeeMillimes)}</dd>
        </div>
        <div className="flex justify-between gap-3 border-t pt-2 text-base font-extrabold">
          <dt>Total</dt><dd className="tabular-nums">{formatMillimes(quote.data.totalMillimes)}</dd>
        </div>
      </dl>}
    </>}
  </div>;
}
