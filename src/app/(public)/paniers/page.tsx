import { CartOverview } from "@/modules/cart/overview";
import { listStores } from "@/modules/catalog/repository";

export const metadata = { title: "Mes paniers" };

export default async function CartsPage() {
  const stores = (await listStores()).map(({ id, logo }) => ({ id, logo }));
  return <main id="contenu" className="mx-auto min-h-[55vh] max-w-[760px] px-5 py-10 md:px-12">
    <h1 className="mb-6 text-3xl font-extrabold tracking-tight md:text-4xl">Mes paniers</h1>
    <CartOverview stores={stores} />
  </main>;
}
