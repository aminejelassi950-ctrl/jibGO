import { NoAccess, PageTitle, Workspace } from "@/components/layouts/workspace";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";
import { merchantMenu } from "@/modules/merchant/service";
import { MenuEditor } from "@/modules/merchant/menu-editor";
export const metadata = { title: "Espace restaurant" };
export default async function Dashboard() {
  const user = await pageUser();
  if (!hasRole(user, "PROVIDER")) return <NoAccess user={user} />;
  return <Workspace user={user}><PageTitle title="Espace restaurant" description="Composez votre menu et gérez vos prix, vos options et vos disponibilités."/>
    <MenuEditor initial={await merchantMenu(user.id)} businessName={user.providerProfile?.businessName ?? ""}/>
  </Workspace>;
}
