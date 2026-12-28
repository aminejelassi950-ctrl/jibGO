import { NoAccess, RoleDashboard } from "@/components/layouts/workspace";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";

export const metadata = { title: "Espace client" };

export default async function Dashboard() {
  const user = await pageUser();
  if (!hasRole(user, "CLIENT")) return <NoAccess user={user} />;
  return <RoleDashboard user={user} title="Espace client" description="Vos coordonnées sont enregistrées. La livraison de repas ouvrira prochainement à La Marsa." />;
}
