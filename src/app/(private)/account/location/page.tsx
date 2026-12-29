import { getT } from "@/modules/i18n/server";
import { ArrowLeft } from "lucide-react";
import { PageTitle, Workspace } from "@/components/layouts/workspace";
import { Button } from "@/components/ui/button";
import { getEnv } from "@/config/env";
import { pageUser } from "@/modules/authorization/pages";
import { LocationForm } from "@/modules/location/form";
import { getLocation } from "@/modules/location/service";

export async function generateMetadata() { const t=await getT(); return { title: t("Ma localisation") }; }

export default async function LocationPage() {
  const t=await getT();
  const user = await pageUser();
  const point = await getLocation(user.id);
  const { GOOGLE_MAPS_BROWSER_KEY, GOOGLE_MAPS_MAP_ID } = getEnv();
  const maps = GOOGLE_MAPS_BROWSER_KEY
    ? { apiKey: GOOGLE_MAPS_BROWSER_KEY, mapId: GOOGLE_MAPS_MAP_ID ?? "DEMO_MAP_ID" }
    : null;

  return <Workspace user={user}>
    <div className="mx-auto max-w-3xl">
      <Button asChild variant="ghost" className="mb-3 min-h-11 rounded-full">
        {/* A document navigation reapplies the account page's browser policies. */}
        <a href="/account"><ArrowLeft aria-hidden />{" "}{t("Mon compte")}</a>
      </Button>
      <PageTitle title={t("Ma localisation")} description={t("Choisissez un point sur la carte ou utilisez la position de votre appareil.")} />
      <LocationForm initialPoint={point} maps={maps} />
    </div>
  </Workspace>;
}
