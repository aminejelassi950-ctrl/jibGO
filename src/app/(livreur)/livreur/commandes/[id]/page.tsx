import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Phone } from "lucide-react";
import { NoAccess, Workspace } from "@/components/layouts/workspace";
import { Button } from "@/components/ui/button";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";
import { formatMillimes } from "@/modules/catalog/money";
import { googleMapsDirectionsLink } from "@/modules/location/schema";
import { CourierActions } from "@/modules/orders/courier-actions";
import { orderIdSchema } from "@/modules/orders/schema";
import { findCourierOrder } from "@/modules/orders/service";
import { OrderStatus } from "@/modules/orders/status";

export const metadata = { title: "Détails de la commande" };

export default async function CourierOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await pageUser();
  if (!hasRole(user, "LIVREUR")) return <NoAccess user={user} />;
  const id = orderIdSchema.safeParse((await params).id);
  const order = id.success ? await findCourierOrder(user.id, id.data) : null;
  if (!order) notFound();

  const pickup = order.pickup;
  const pickupDestination = pickup.latitude !== null && pickup.longitude !== null
    ? `${pickup.latitude},${pickup.longitude}`
    : pickup.address && `${pickup.name}, ${pickup.address}`;

  return <Workspace user={user}>
    <div className="mx-auto grid max-w-3xl gap-4">
      <Button asChild variant="ghost" className="min-h-11 justify-self-start rounded-full">
        <Link href="/livreur/commandes"><ArrowLeft aria-hidden /> Commandes à livrer</Link>
      </Button>
      <header className="flex flex-wrap items-start justify-between gap-3 rounded-[24px] border bg-white p-5">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight">{order.storeName}</h1>
          <p className="mt-2 text-sm text-muted-foreground break-all">Commande {order.id}</p>
        </div>
        <OrderStatus status={order.status} />
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-[24px] border bg-white p-5" aria-labelledby="courier-pickup">
          <h2 id="courier-pickup" className="text-lg font-extrabold">Retrait au restaurant</h2>
          <p className="mt-2 font-semibold">{pickup.name}</p>
          {pickup.address && <p className="mt-1 text-sm text-muted-foreground">{pickup.address}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {pickup.phone && <Button asChild variant="outline" className="min-h-11 rounded-full">
              <a href={`tel:${pickup.phone}`} aria-label={`Appeler le restaurant au ${pickup.phone}`}><Phone aria-hidden /> {pickup.phone}</a>
            </Button>}
            {pickupDestination && <DirectionsButton destination={pickupDestination}>GPS restaurant</DirectionsButton>}
          </div>
        </section>

        <section className="rounded-[24px] border bg-white p-5" aria-labelledby="courier-dropoff">
          <h2 id="courier-dropoff" className="text-lg font-extrabold">Livraison au client</h2>
          {order.customer ? <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild variant="outline" className="min-h-11 rounded-full">
              <a href={`tel:${order.customer.phone}`} aria-label={`Appeler le client au ${order.customer.phone}`}><Phone aria-hidden /> {order.customer.phone}</a>
            </Button>
            <DirectionsButton destination={`${order.customer.lat},${order.customer.lng}`}>GPS client</DirectionsButton>
          </div> : <p className="mt-2 text-sm text-muted-foreground">Le numéro et le point de livraison seront disponibles après acceptation.</p>}
        </section>
      </div>

      <section className="rounded-[24px] border bg-white p-5" aria-labelledby="courier-items">
        <h2 id="courier-items" className="text-lg font-extrabold">Articles</h2>
        <ul className="mt-2 divide-y">
          {order.items.map((item, index) => <li key={`${item.productId}-${index}`} className="py-2.5 text-sm">
            <p className="font-bold">{item.quantity} × {item.name}</p>
            {item.harissaLevel !== null && <p className="text-muted-foreground">Harissa · {item.harissaLevel} %</p>}
            {!!item.removedIngredients.length && <p className="text-muted-foreground">Sans {item.removedIngredients.join(", ")}</p>}
            {!!item.supplementNames.length && <p className="text-muted-foreground">+ {item.supplementNames.join(", ")}</p>}
          </li>)}
        </ul>
        <p className="mt-2 flex justify-between border-t pt-3 text-sm font-extrabold"><span>Total</span>{formatMillimes(order.totalMillimes)}</p>
      </section>
      <CourierActions key={order.status} orderId={order.id} courierId={user.id} status={order.status} />
    </div>
  </Workspace>;
}

function DirectionsButton({ destination, children }: { destination: string; children: React.ReactNode }) {
  return <Button asChild className="min-h-11 rounded-full">
    <a href={googleMapsDirectionsLink(destination)} target="_blank" rel="noreferrer"><MapPin aria-hidden /> {children}</a>
  </Button>;
}
