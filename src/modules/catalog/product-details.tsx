"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CartCustomization } from "@/modules/cart/schema";
import { formatMillimes } from "./money";
import type { CatalogProduct, CatalogStore } from "./repository";
import { drinkCategory, maxSelectedSupplements } from "./schema";

export function ProductDetails({ product, storeType, onClose, onAdd }: {
  product: CatalogProduct;
  storeType: CatalogStore["type"];
  onClose: () => void;
  onAdd: (product: CatalogProduct, customization: CartCustomization) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [harissa, setHarissa] = useState(product.harissaDefault);
  const [removedIngredients, setRemovedIngredients] = useState<string[]>([]);
  const [supplementSlugs, setSupplementSlugs] = useState<string[]>([]);
  const unitPrice = product.supplements.reduce((total, supplement) =>
    total + (supplementSlugs.includes(supplement.slug) ? supplement.sellingPriceMillimes : 0), product.sellingPriceMillimes);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  return <dialog ref={dialog} aria-labelledby="catalog-product-title" onClose={onClose}
    className="fixed inset-0 m-auto w-[calc(100%_-_2rem)] max-w-[480px] overflow-hidden rounded-[24px] border bg-white text-foreground shadow-xl backdrop:bg-[#132820]/65">
    <div className="flex max-h-[90dvh] flex-col">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b px-5 py-2.5">
        <h2 id="catalog-product-title" className="text-xl leading-tight font-extrabold tracking-tight">{product.name}</h2>
        <Button type="button" variant="outline" size="icon" className="size-11 shrink-0 rounded-full bg-white"
          aria-label="Fermer les détails du produit" onClick={() => dialog.current?.close()}>
          <X aria-hidden />
        </Button>
      </div>
      <div className="min-h-0 overflow-y-auto">
        {product.image && <div className="relative aspect-[4/3] bg-muted">
          <Image src={product.image} alt={product.name} fill sizes="(max-width: 520px) calc(100vw - 32px), 480px"
            className={product.category === drinkCategory ? "bg-white object-contain p-3" : "object-cover"} />
        </div>}
        <div className="space-y-5 p-5">
          {product.description && !product.ingredients.length && <div>
            <h3 className="text-sm font-extrabold">{storeType === "RESTAURANT" ? "Ingrédients" : "Description"}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{product.description}</p>
          </div>}
          {harissa !== null && <HarissaSlider level={harissa} onChange={setHarissa} />}
          {!!product.ingredients.length && <fieldset>
            <legend className="mb-1 text-base font-extrabold">Ingrédients</legend>
            <div className="divide-y">
              {product.ingredients.map((ingredient) => <label key={ingredient} className="flex min-h-11 cursor-pointer items-center gap-3 py-2 text-sm">
                <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={!removedIngredients.includes(ingredient)}
                  onChange={(event) => {
                    const included = event.currentTarget.checked;
                    setRemovedIngredients((current) => included ? current.filter((name) => name !== ingredient) : [...current, ingredient]);
                  }} />
                <span>{ingredient}</span>
              </label>)}
            </div>
          </fieldset>}
          {!!product.supplements.length && <fieldset>
            <legend className="mb-1 text-base font-extrabold">Suppléments</legend>
            {product.supplements.length > maxSelectedSupplements && <p className="text-sm text-muted-foreground">
              {supplementSlugs.length} sur {maxSelectedSupplements} sélectionnés
            </p>}
            <div className="divide-y">
              {product.supplements.map(({ slug, name, sellingPriceMillimes }) => {
                const selected = supplementSlugs.includes(slug);
                return <label key={slug} className="flex min-h-11 cursor-pointer items-center gap-3 py-2 text-sm has-disabled:cursor-default has-disabled:opacity-60">
                  <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={selected}
                    disabled={!selected && supplementSlugs.length >= maxSelectedSupplements}
                    onChange={(event) => {
                      const checked = event.currentTarget.checked;
                      setSupplementSlugs((current) => checked ? [...current, slug] : current.filter((value) => value !== slug));
                    }} />
                  <span className="flex-1">{name}</span>
                  <span className="shrink-0 font-bold tabular-nums">+{formatMillimes(sellingPriceMillimes)}</span>
                </label>;
              })}
            </div>
          </fieldset>}
        </div>
      </div>
      <div className="shrink-0 border-t bg-white p-4">
        <Button type="button" className="min-h-11 w-full rounded-full font-bold"
          onClick={() => {
            dialog.current?.close();
            onAdd(product, {
              harissaLevel: harissa !== null && harissa !== product.harissaDefault ? harissa : undefined,
              removedIngredients: removedIngredients.length ? removedIngredients : undefined,
              supplementSlugs: supplementSlugs.length ? supplementSlugs : undefined,
            });
          }}>
          <ShoppingBag aria-hidden /> Ajouter au panier · {formatMillimes(unitPrice)}
        </Button>
      </div>
    </div>
  </dialog>;
}

function HarissaSlider({ level, onChange }: { level: number; onChange: (level: number) => void }) {
  const intensity = level === 0 ? "Sans harissa" : level <= 25 ? "Doux" : level <= 60 ? "Moyen" : level < 85 ? "Piquant" : "Très piquant";
  const color = `color-mix(in oklab, #2563eb ${100 - level}%, #dc2626)`;
  return <div className="rounded-2xl border bg-muted p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label htmlFor="catalog-harissa" className="text-base font-extrabold">Harissa</label>
      <span className="font-bold tabular-nums" style={{ color }}>{intensity} · {level} %</span>
    </div>
    <input id="catalog-harissa" type="range" min={0} max={100} step={1} value={level}
      aria-valuetext={`${intensity}, ${level} %`} onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      className="catalog-harissa-slider block h-11 w-full cursor-pointer appearance-none bg-transparent"
      style={{ color }} />
    <div className="flex justify-between gap-2 text-xs font-semibold text-muted-foreground" aria-hidden="true">
      <span>Sans harissa</span>
      <span>Très piquant</span>
    </div>
  </div>;
}
