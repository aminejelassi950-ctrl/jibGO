"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMillimes } from "./money";
import type { CatalogProduct, CatalogStore } from "./repository";

export function ProductDetails({ product, storeType, onClose, onAdd }: {
  product?: CatalogProduct;
  storeType: CatalogStore["type"];
  onClose: () => void;
  onAdd: (product: CatalogProduct) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (product && element && !element.open) element.showModal();
  }, [product]);

  return <dialog ref={dialog} aria-labelledby="catalog-product-title" onClose={onClose}
    className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-[480px] overflow-y-auto rounded-[24px] border bg-white text-foreground shadow-xl backdrop:bg-[#132820]/65">
    {product && <>
      <div className="relative">
        {product.image && <div className="relative aspect-square bg-muted">
          <Image src={product.image} alt={product.name} fill sizes="(max-width: 520px) calc(100vw - 32px), 480px" className="object-cover" />
        </div>}
        <Button type="button" variant="outline" size="icon" className="absolute end-3 top-3 size-11 rounded-full bg-white shadow-sm"
          aria-label="Fermer les détails du produit" onClick={() => dialog.current?.close()}>
          <X aria-hidden />
        </Button>
      </div>
      <div className="p-5">
        <h2 id="catalog-product-title" className={`text-2xl leading-tight font-extrabold tracking-tight ${product.image ? "" : "pe-12"}`}>{product.name}</h2>
        {product.description && <div className="mt-3">
          <h3 className="text-sm font-extrabold">{storeType === "RESTAURANT" ? "Ingrédients" : "Description"}</h3>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{product.description}</p>
        </div>}
        <Button type="button" className="mt-5 min-h-11 w-full rounded-full font-bold"
          onClick={() => {
            dialog.current?.close();
            onAdd(product);
          }}>
          <ShoppingBag aria-hidden /> Ajouter au panier · {formatMillimes(product.sellingPriceMillimes)}
        </Button>
      </div>
    </>}
  </dialog>;
}
