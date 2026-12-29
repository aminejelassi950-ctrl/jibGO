import { getT } from "@/modules/i18n/server";
import { AdminLayout } from "@/components/layouts/admin";
import { NoAccess, PageTitle } from "@/components/layouts/workspace";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";
import { readPricing } from "@/modules/merchant/service";
import { PricingEditor } from "@/modules/merchant/pricing-editor";
export async function generateMetadata() { const t=await getT(); return { title: t("Marges JIBGO") }; }
export default async function PricingPage() {
  const t=await getT();
  const user = await pageUser();
  if (!hasRole(user,"ADMIN")) return <NoAccess user={user}/>;
  return <AdminLayout user={user}><PageTitle title={t("Marges JIBGO")} description={t("Règles de majoration automatiques sur les prix restaurant.")}/><PricingEditor initial={await readPricing()}/></AdminLayout>;
}
