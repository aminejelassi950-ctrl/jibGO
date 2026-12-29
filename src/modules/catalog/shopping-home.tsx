import { getT } from "@/modules/i18n/server";
import { MapPin } from "lucide-react";
import { getEnv } from "@/config/env";
import { getLocation } from "@/modules/location/service";
import { HomeLocation } from "@/modules/location/home-location";
import type { UserDto } from "@/modules/users/dto";
import { listStores } from "./repository";
import { storeTypeSchema } from "./schema";
import { StoreDirectory } from "./store-directory";

export async function ShoppingHome({ user, typeParam }: { user: UserDto; typeParam?: string }) {
  const t=await getT();
  const selection = storeTypeSchema.safeParse(typeParam);
  const type = selection.success ? selection.data : undefined;
  const point = await getLocation(user.id);
  const stores = await listStores(type, point);
  const env = getEnv();
  const maps = env.GOOGLE_MAPS_BROWSER_KEY
    ? { apiKey: env.GOOGLE_MAPS_BROWSER_KEY, mapId: env.GOOGLE_MAPS_MAP_ID ?? "DEMO_MAP_ID" }
    : null;
  return <main id="contenu" className="mx-auto min-h-[65dvh] max-w-[1280px] px-4 pt-5 pb-16 sm:px-5 md:px-12 md:pt-9">
    <section className="rounded-[28px] bg-[#f6f5ec] p-5 md:p-8">
      <p className="mb-2 flex items-center gap-2 text-sm font-bold text-primary"><MapPin size={16} aria-hidden />{" "}{t("La Marsa, Tunisie")}</p>
      <h1 className="text-3xl font-extrabold tracking-[-.055em] md:text-5xl">{t("Bonjour")}{user.firstName ? ` ${user.firstName}` : ""} !</h1>
      <p className="mt-2 text-sm text-muted-foreground md:text-base">{t("Qu’est-ce qu’on vous livre aujourd’hui ?")}</p>
      <HomeLocation initialPoint={point} maps={maps} />
    </section>
    <section aria-labelledby="commerces-titre" className="mt-7 md:mt-10">
      <h2 id="commerces-titre" className="text-2xl font-extrabold tracking-tight md:text-4xl">{t("Restaurants et épiceries")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{point ? t("Les commerces les plus proches en premier (lorsque leur position est connue).") : t("Découvrez les commerces disponibles sur JIBGO.")}</p>
      <StoreDirectory stores={stores} type={type} basePath="/" />
    </section>
  </main>;
}
