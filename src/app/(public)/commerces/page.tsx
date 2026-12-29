import { getT } from "@/modules/i18n/server";
import { MapPin } from "lucide-react";
import { listStores } from "@/modules/catalog/repository";
import { storeTypeSchema } from "@/modules/catalog/schema";
import { StoreDirectory } from "@/modules/catalog/store-directory";

export async function generateMetadata() { const t=await getT(); return { title: t("Restaurants et épiceries") }; }

export default async function StoresPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const t=await getT();
  const selection = storeTypeSchema.safeParse((await searchParams).type);
  const type = selection.success ? selection.data : undefined;
  const stores = await listStores(type);

  return <main id="contenu" className="mx-auto min-h-[65dvh] max-w-[1280px] px-5 pt-7 pb-16 md:px-12 md:pt-10">
    <section className="rounded-[28px] bg-[#f6f5ec] px-6 py-8 md:px-10 md:py-11">
      <p className="mb-3 flex items-center gap-2 text-sm font-bold text-primary"><MapPin size={16} aria-hidden />{" "}{t("La Marsa, Tunisie")}</p>
      <h1 className="text-[clamp(2rem,5vw,3.65rem)] leading-tight font-extrabold tracking-[-.055em]">{t("Restaurants et épiceries")}</h1>
    </section>
    <StoreDirectory stores={stores} type={type} />
  </main>;
}
