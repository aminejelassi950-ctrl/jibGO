import { PageTitle, Workspace } from "@/components/layouts/workspace";
import { pageUser } from "@/modules/authorization/pages";
import { CustomerOrders } from "@/modules/orders/order-lists";
import { listCustomerOrders } from "@/modules/orders/service";

export const metadata = { title: "Mes commandes" };

export default async function OrdersPage() {
  const user = await pageUser();
  const orders = await listCustomerOrders(user.id);
  return <Workspace user={user}>
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Mes commandes" />
      <CustomerOrders userId={user.id} initial={orders} />
    </div>
  </Workspace>;
}
