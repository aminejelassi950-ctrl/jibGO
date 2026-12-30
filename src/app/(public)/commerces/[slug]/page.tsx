import { getT } from "@/modules/i18n/server";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Navigation, Phone, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { findStore } from "@/modules/catalog/repository";
import { storeSlugSchema, storeTypeLabels } from "@/modules/catalog/schema";
import { StoreMenu } from "@/modules/catalog/store-menu";
import { googleMapsDirectionsLink } from "@/modules/location/schema";
import { currentUser } from "@/modules/authorization/server";
import { hasRole } from "@/modules/authorization/policy";

export async function generateMetadata() { const t=await getT(); return { title: t("Menu") }; }

export default async function StorePage({ params }: { params: Promise<{ slug: string }> }) {
  const t=await getT();
  const slug = storeSlugSchema.safeParse((await params).slug);
  if (!slug.success) notFound();
  const [data, user] = await Promise.all([findStore(slug.data), currentUser()]);
  if (!data) notFound();
  const { products, address, phone, latitude, longitude, ...store } = data;
  const canViewPickup = Boolean(user && (hasRole(user, "LIVREUR") || hasRole(user, "ADMIN")));
  const destination = latitude !== null && longitude !== null
    ? `${latitude},${longitude}`
    : address && `${store.name}, ${address}`;
  const phoneLabel = phone?.replace(/^\+216(\d{2})(\d{3})(\d{3})$/, "+216 $1 $2 $3");

  return <main id="contenu" className="mx-auto min-h-[70dvh] max-w-[1280px] px-5 pt-5 pb-24 md:px-12 md:pt-8 lg:pb-16">
    <Button asChild variant="ghost" className="mb-4 min-h-11 rounded-full">
      <Link href="/commerces"><ArrowLeft aria-hidden />{" "}{t("Tous les commerces")}</Link>
    </Button>

    <header className="mb-7 overflow-hidden rounded-[26px] border bg-white">
      {store.cover && <div className="relative h-44 bg-muted sm:h-60 lg:h-80">
        <Image unoptimized={store.cover.startsWith("/api/catalog/store-photo/")} src={store.cover} alt="" fill sizes="(min-width: 1280px) 1184px, 100vw" className="object-cover object-[center_25%]" />
      </div>}
      <div className="flex items-start gap-4 bg-[#f9faf7] p-5 sm:p-7">
        {store.logo ? <Image unoptimized={store.logo.startsWith("/api/catalog/store-photo/")} src={store.logo} alt="" width={64} height={64}
          className="size-16 shrink-0 rounded-[18px] border bg-white object-contain p-1" /> :
          <div className="grid size-16 shrink-0 place-items-center rounded-[18px] bg-secondary text-primary"><Store aria-hidden /></div>}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-primary">{t(storeTypeLabels[store.type])}</p>
          <h1 className="text-3xl leading-tight font-extrabold tracking-[-.045em] break-words md:text-4xl">{store.name}</h1>
          {store.description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{store.description}</p>}
        </div>
      </div>
      {canViewPickup && (address || phone || destination) && <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t px-5 py-4 sm:px-7">
        {address && <p className="flex items-start gap-2 text-sm font-semibold">
          <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>{address}</span>
        </p>}
        <div className="flex flex-wrap items-center gap-2">
          {phone && <Button asChild variant="outline" className="min-h-11 rounded-full">
            <a href={`tel:${phone}`} aria-label={t("Appeler {0} au {1}", store.name, phoneLabel)}>
              <Phone aria-hidden /> {phoneLabel}
            </a>
          </Button>}
          {destination && <Button asChild className="min-h-11 rounded-full">
            <a href={googleMapsDirectionsLink(destination)} target="_blank" rel="noopener noreferrer">
              <Navigation aria-hidden />{" "}{t("Itinéraire GPS")}</a>
          </Button>}
        </div>
      </div>}
    </header>
    <StoreMenu store={store} products={products} stickyHeader={Boolean(user)} />
  </main>;
}
