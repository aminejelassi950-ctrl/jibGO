import { getT } from "@/modules/i18n/server";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getEnv } from "@/config/env";
import { currentUser } from "@/modules/authorization/server";
import { findStore } from "@/modules/catalog/repository";
import { storeSlugSchema } from "@/modules/catalog/schema";
import { StoreMenu } from "@/modules/catalog/store-menu";
import { getLocation } from "@/modules/location/service";

export async function generateMetadata() { const t=await getT(); return { title: t("Panier et livraison") }; }

export default async function BasketPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ checkout?: string }>;
}) {
  const t=await getT();
  const slug = storeSlugSchema.safeParse((await params).slug);
  if (!slug.success) notFound();
  const [data, user, query] = await Promise.all([findStore(slug.data), currentUser(), searchParams]);
  if (!data) notFound();

  const { products, id, name, slug: storeSlug, type, description, logo, cover } = data;
  const store = { id, name, slug: storeSlug, type, description, logo, cover };
  const env = getEnv();
  const savedPoint = user ? await getLocation(user.id) : null;

  return <main id="contenu" className="mx-auto min-h-[65vh] max-w-[760px] px-4 py-6 sm:px-8 md:py-9">
    <Button asChild variant="ghost" className="mb-4 min-h-11 rounded-full"><Link href="/paniers"><ArrowLeft aria-hidden />{" "}{t("Mes paniers")}</Link></Button>
    <header className="mb-4 flex items-center gap-4 rounded-[24px] border bg-white p-4 sm:p-5">
      {store.logo ? <Image src={store.logo} width={56} height={56} alt="" className="size-14 shrink-0 rounded-2xl border object-contain p-1" />
        : <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-secondary text-primary"><Store aria-hidden /></span>}
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl leading-tight font-extrabold tracking-tight break-words">{store.name}</h1>
        <Link href={`/commerces/${store.slug}`} className="mt-1 inline-block text-sm font-bold text-primary hover:underline">{t("Voir le menu")}</Link>
      </div>
    </header>
    <StoreMenu store={store} products={products} checkout={{
      user: user ? { firstName: user.firstName, lastName: user.lastName, phone: user.phone, onboardingComplete: user.onboardingComplete } : null,
      google: Boolean(env.AUTH_GOOGLE_ID),
      maps: env.GOOGLE_MAPS_BROWSER_KEY ? { apiKey: env.GOOGLE_MAPS_BROWSER_KEY, mapId: env.GOOGLE_MAPS_MAP_ID ?? "DEMO_MAP_ID" } : null,
      savedPoint,
      resume: query.checkout === "1",
    }} />
  </main>;
}
