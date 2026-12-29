import { getT } from "@/modules/i18n/server";
import { PageTitle, Workspace } from "@/components/layouts/workspace";
import { pageUser } from "@/modules/authorization/pages";
import { CustomerOrders } from "@/modules/orders/order-lists";
import { listCustomerOrders } from "@/modules/orders/service";

export async function generateMetadata() { const t=await getT(); return { title: t("Mes commandes") }; }

export default async function OrdersPage() {
  const t=await getT();
  const user = await pageUser();
  const orders = await listCustomerOrders(user.id);
  return <Workspace user={user}>
    <div className="mx-auto max-w-3xl">
      <PageTitle title={t("Mes commandes")} />
      <CustomerOrders userId={user.id} initial={orders} />
    </div>
  </Workspace>;
}
