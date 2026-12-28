import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MapPin, Store, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listStores } from "@/modules/catalog/repository";
import { storeTypeLabels, storeTypeSchema } from "@/modules/catalog/schema";

export const metadata = { title: "Restaurants et épiceries" };

const filters = [
  { href: "/commerces", value: undefined, label: "Tous" },
  { href: "/commerces?type=RESTAURANT", value: "RESTAURANT", label: "Restaurants" },
  { href: "/commerces?type=GROCERY", value: "GROCERY", label: "Épiceries" },
] as const;

export default async function StoresPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const selection = storeTypeSchema.safeParse((await searchParams).type);
  const type = selection.success ? selection.data : undefined;
  const stores = await listStores(type);

  return <main id="contenu" className="mx-auto min-h-[65dvh] max-w-[1280px] px-5 pt-7 pb-16 md:px-12 md:pt-10">
    <section className="rounded-[28px] bg-[#f6f5ec] px-6 py-8 md:px-10 md:py-11">
      <p className="mb-3 flex items-center gap-2 text-sm font-bold text-primary"><MapPin size={16} aria-hidden /> La Marsa, Tunisie</p>
      <h1 className="text-[clamp(2rem,5vw,3.65rem)] leading-tight font-extrabold tracking-[-.055em]">Restaurants et épiceries</h1>
    </section>
    <nav aria-label="Types de commerce" className="my-5 flex flex-wrap gap-2">
      {filters.map(({ href, value, label }) => <Button key={href} asChild variant={value === type ? "default" : "outline"}
        className="min-h-11 rounded-full px-4 font-bold">
        <Link href={href} aria-current={value === type ? "page" : undefined}>{label}</Link>
      </Button>)}
    </nav>
    {stores.length ? <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {stores.map((store) => <li key={store.id}>
        <Link href={`/commerces/${store.slug}`} className="group block h-full overflow-hidden rounded-[24px] border bg-white hover:border-brand">
          {store.cover && <div className="relative aspect-[1.65] bg-muted">
            <Image src={store.cover} alt="" fill sizes="(min-width: 1024px) 35vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
          </div>}
          <div className="flex items-start gap-3 p-4">
            {store.logo ? <Image src={store.logo} alt="" width={48} height={48} className="size-12 shrink-0 rounded-[14px] border object-contain p-0.5" />
              : <div className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-secondary text-primary">
                {store.type === "RESTAURANT" ? <Utensils aria-hidden /> : <Store aria-hidden />}
              </div>}
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-extrabold break-words">{store.name}</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">{storeTypeLabels[store.type]}</p>
              {store.description && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{store.description}</p>}
            </div>
            <ArrowRight size={18} className="mt-1 shrink-0 text-primary transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden />
          </div>
        </Link>
      </li>)}
    </ul> : <p className="rounded-2xl border bg-muted p-5 text-sm text-muted-foreground">
      {type ? "Aucun commerce de ce type n’est disponible pour le moment." : "Les commerces de La Marsa seront bientôt disponibles."}
    </p>}
  </main>;
}
