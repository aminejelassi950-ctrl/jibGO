import { getT } from "@/modules/i18n/server";
import { NoAccess, PageTitle, Workspace } from "@/components/layouts/workspace";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole, canManageRestaurant } from "@/modules/authorization/policy";
import { merchantMenu } from "@/modules/merchant/service";
import { getEnv } from "@/config/env";
import { MenuEditor } from "@/modules/merchant/menu-editor";
export async function generateMetadata() { const t=await getT(); return { title: t("Espace restaurant") }; }
export default async function Dashboard() {
  const t=await getT();
  const user = await pageUser();
  if (!canManageRestaurant(user)) return <NoAccess user={user} />;
  const { GOOGLE_MAPS_BROWSER_KEY, GOOGLE_MAPS_MAP_ID } = getEnv();
  const maps = GOOGLE_MAPS_BROWSER_KEY ? { apiKey: GOOGLE_MAPS_BROWSER_KEY, mapId: GOOGLE_MAPS_MAP_ID ?? "DEMO_MAP_ID" } : null;
  return <Workspace user={user}><PageTitle title={t("Espace restaurant")} description={t("Composez votre menu et gérez vos prix, vos options et vos disponibilités.")}/>
    <MenuEditor approved={hasRole(user, "PROVIDER")} maps={maps} initial={await merchantMenu(user.id)} businessName={user.providerProfile?.businessName ?? ""}/>
  </Workspace>;
}
