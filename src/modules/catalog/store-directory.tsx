import { getT } from "@/modules/i18n/server";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Store, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CatalogStore } from "@/modules/catalog/repository";
import { storeTypeLabels, storeTypeSchema } from "@/modules/catalog/schema";
import type { z } from "zod";

const filters = [
  { value: undefined, label: "Tous" },
  { value: "RESTAURANT", label: "Restaurants" },
  { value: "GROCERY", label: "Épiceries" },
] as const;

export async function StoreDirectory({ stores, type, basePath = "/commerces" }: {
  stores: CatalogStore[];
  type?: z.output<typeof storeTypeSchema>;
  basePath?: "/" | "/commerces";
}) {
  const t=await getT();
  return <>
    <nav aria-label={t("Types de commerce")} className="my-5 flex flex-wrap gap-2">
      {filters.map(({ value, label }) => ({ href: value ? `${basePath}?type=${value}` : basePath, value, label })).map(({ href, value, label }) => <Button key={href} asChild variant={value === type ? "default" : "outline"}
        className="min-h-11 rounded-full px-4 font-bold">
        <Link href={href} aria-current={value === type ? "page" : undefined}>{t(label)}</Link>
      </Button>)}
    </nav>
    {stores.length ? <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {stores.map((store) => <li key={store.id}>
        <Link href={`/commerces/${store.slug}`} className="group block h-full overflow-hidden rounded-[24px] border bg-white hover:border-brand">
          {store.cover && <div className="relative aspect-[1.65] bg-muted">
            <Image unoptimized={store.cover.startsWith("/api/catalog/store-photo/")} src={store.cover} alt="" fill sizes="(min-width: 1024px) 35vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
          </div>}
          <div className="flex items-start gap-3 p-4">
            {store.logo ? <Image unoptimized={store.logo.startsWith("/api/catalog/store-photo/")} src={store.logo} alt="" width={48} height={48} className="size-12 shrink-0 rounded-[14px] border object-contain p-0.5" />
              : <div className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-secondary text-primary">
                {store.type === "RESTAURANT" ? <Utensils aria-hidden /> : <Store aria-hidden />}
              </div>}
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-extrabold break-words">{store.name}</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">{t(storeTypeLabels[store.type])}</p>
              {store.description && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{store.description}</p>}
            </div>
            <ArrowRight size={18} className="mt-1 shrink-0 text-primary transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden />
          </div>
        </Link>
      </li>)}
    </ul> : <p className="rounded-2xl border bg-muted p-5 text-sm text-muted-foreground">
      {type ? t("Aucun commerce de ce type n’est disponible pour le moment.") : t("Les commerces de La Marsa seront bientôt disponibles.")}
    </p>}
  </>;
}
