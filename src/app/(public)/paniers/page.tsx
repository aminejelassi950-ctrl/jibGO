import { getT } from "@/modules/i18n/server";
import { CartOverview } from "@/modules/cart/overview";
import { listStores } from "@/modules/catalog/repository";
import { currentUser } from "@/modules/authorization/server";
import { hasRole } from "@/modules/authorization/policy";
import { CustomerOrders } from "@/modules/orders/order-lists";
import { listCustomerOrders } from "@/modules/orders/service";

export async function generateMetadata() { const t=await getT(); return { title: t("Mes paniers") }; }

export default async function CartsPage() {
  const t=await getT();
  const [catalog, user] = await Promise.all([listStores(), currentUser()]);
  const stores = catalog.map(({ id, logo }) => ({ id, logo }));
  const orders = user && hasRole(user, "CLIENT") ? await listCustomerOrders(user.id) : null;
  return <main id="contenu" className="mx-auto min-h-[55vh] max-w-[760px] px-5 py-10 md:px-12">
    <h1 className="mb-6 text-3xl font-extrabold tracking-tight md:text-4xl">{t("Mes paniers")}</h1>
    <CartOverview stores={stores} />
    {user && orders !== null && <section className="mt-10" aria-labelledby="basket-orders-title">
      <h2 id="basket-orders-title" className="mb-4 text-2xl font-extrabold">{t("Mes commandes")}</h2>
      <CustomerOrders userId={user.id} initial={orders} />
    </section>}
  </main>;
}
