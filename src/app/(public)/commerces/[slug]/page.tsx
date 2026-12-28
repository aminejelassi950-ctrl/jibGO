import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { findStore } from "@/modules/catalog/repository";
import { storeSlugSchema, storeTypeLabels } from "@/modules/catalog/schema";
import { StoreMenu } from "@/modules/catalog/store-menu";

export const metadata = { title: "Menu" };

export default async function StorePage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = storeSlugSchema.safeParse((await params).slug);
  if (!slug.success) notFound();
  const data = await findStore(slug.data);
  if (!data) notFound();
  const { products, ...store } = data;

  return <main id="contenu" className="mx-auto min-h-[70dvh] max-w-[1280px] px-5 pt-5 pb-24 md:px-12 md:pt-8 lg:pb-16">
    <Button asChild variant="ghost" className="mb-4 min-h-11 rounded-full">
      <Link href="/commerces"><ArrowLeft aria-hidden /> Tous les commerces</Link>
    </Button>

    <header className="mb-7 overflow-hidden rounded-[26px] border bg-white">
      {store.cover && <div className="relative h-44 bg-muted sm:h-60 lg:h-80">
        <Image src={store.cover} alt="" fill sizes="(min-width: 1280px) 1184px, 100vw" className="object-cover object-[center_25%]" />
      </div>}
      <div className="flex items-start gap-4 bg-[#f9faf7] p-5 sm:p-7">
        {store.logo ? <Image src={store.logo} alt="" width={64} height={64}
          className="size-16 shrink-0 rounded-[18px] border bg-white object-contain p-1" /> :
          <div className="grid size-16 shrink-0 place-items-center rounded-[18px] bg-secondary text-primary"><Store aria-hidden /></div>}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-primary">{storeTypeLabels[store.type]}</p>
          <h1 className="text-3xl leading-tight font-extrabold tracking-[-.045em] break-words md:text-4xl">{store.name}</h1>
          {store.description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{store.description}</p>}
        </div>
      </div>
    </header>
    <StoreMenu store={store} products={products} />
  </main>;
}
