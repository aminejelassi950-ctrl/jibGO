import { NoAccess, PageTitle, Workspace } from "@/components/layouts/workspace";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";
import { CourierOrderQueue } from "@/modules/orders/order-lists";
import { listCourierOrders } from "@/modules/orders/service";

export const metadata = { title: "Commandes livreur" };

export default async function CourierOrdersPage() {
  const user = await pageUser();
  if (!hasRole(user, "LIVREUR")) return <NoAccess user={user} />;
  const orders = await listCourierOrders(user.id);
  return <Workspace user={user}>
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Commandes à livrer" />
      <CourierOrderQueue courierId={user.id} initial={orders} />
    </div>
  </Workspace>;
}
