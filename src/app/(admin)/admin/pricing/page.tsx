import { AdminLayout } from "@/components/layouts/admin";
import { NoAccess, PageTitle } from "@/components/layouts/workspace";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";
import { readPricing } from "@/modules/merchant/service";
import { PricingEditor } from "@/modules/merchant/pricing-editor";
export const metadata = { title: "Marges JIBGO" };
export default async function PricingPage() {
  const user = await pageUser();
  if (!hasRole(user,"ADMIN")) return <NoAccess user={user}/>;
  return <AdminLayout user={user}><PageTitle title="Marges JIBGO" description="Règles de majoration automatiques sur les prix restaurant."/><PricingEditor initial={await readPricing()}/></AdminLayout>;
}
