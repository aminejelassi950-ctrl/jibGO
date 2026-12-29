import { getT } from "@/modules/i18n/server";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Package, Phone, Store } from "lucide-react";
import { NoAccess, Workspace } from "@/components/layouts/workspace";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/config/site";
import { pageUser } from "@/modules/authorization/pages";
import { hasRole } from "@/modules/authorization/policy";
import { formatMillimes } from "@/modules/catalog/money";
import { googleMapsDirectionsLink } from "@/modules/location/schema";
import { CourierActions } from "@/modules/orders/courier-actions";
import { orderIdSchema } from "@/modules/orders/schema";
import { findCourierOrder, type CourierOrder } from "@/modules/orders/service";
import { OrderStatus } from "@/modules/orders/status";

export async function generateMetadata() { const t=await getT(); return { title: t("Détails de la commande") }; }

export default async function CourierOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const t=await getT();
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
    <div className="mx-auto grid max-w-5xl gap-4">
      <Button asChild variant="ghost" className="min-h-11 justify-self-start rounded-full">
        <Link href="/livreur/commandes"><ArrowLeft aria-hidden />{" "}{t("Commandes à livrer")}</Link>
      </Button>
      <header className="rounded-[24px] border bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          {pickup.logo
            ? <Image src={pickup.logo} width={56} height={56} alt="" className="size-14 shrink-0 rounded-xl border object-contain p-1" />
            : <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-secondary text-primary"><Store aria-hidden /></span>}
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-extrabold tracking-tight break-words">{order.storeName}</h1>
            <time dateTime={order.createdAt} className="mt-1 block text-sm text-muted-foreground">
              {formatDate(new Date(order.createdAt),t.locale)}
            </time>
          </div>
          <OrderStatus status={order.status} />
        </div>
        <dl className="mt-4 flex flex-wrap gap-x-7 gap-y-3 border-t pt-3 text-sm">
          <div>
            <dt className="text-muted-foreground">{t("Numéro de commande")}</dt>
            <dd className="mt-0.5 font-semibold break-all">{order.id}</dd>
          </div>
          {order.acceptedAt && <div>
            <dt className="text-muted-foreground">{t("Acceptée le")}</dt>
            <dd className="mt-0.5 font-semibold"><time dateTime={order.acceptedAt.toISOString()}>{formatDate(order.acceptedAt,t.locale)}</time></dd>
          </div>}
          {order.deliveredAt && <div>
            <dt className="text-muted-foreground">{t("Livrée le")}</dt>
            <dd className="mt-0.5 font-semibold"><time dateTime={order.deliveredAt.toISOString()}>{formatDate(order.deliveredAt,t.locale)}</time></dd>
          </div>}
          {order.pickedUpAt && <div>
            <dt className="text-muted-foreground">{t("Retrait confirmé le")}</dt>
            <dd className="mt-0.5 font-semibold"><time dateTime={order.pickedUpAt.toISOString()}>{formatDate(order.pickedUpAt,t.locale)}</time></dd>
          </div>}
        </dl>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <OrderItems items={order.items} />
        <div className="grid gap-4">
          <OrderTotals order={order} />
          <section className="rounded-[24px] border bg-white p-5" aria-labelledby="courier-pickup">
            <h2 id="courier-pickup" className="text-lg font-extrabold">{t("Retrait au restaurant")}</h2>
            <p className="mt-2 font-semibold">{pickup.name}</p>
            {pickup.address && <p className="mt-1 text-sm text-muted-foreground">{pickup.address}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {pickup.phone && <Button asChild variant="outline" className="min-h-11 rounded-full">
                <a href={`tel:${pickup.phone}`} aria-label={t("Appeler le restaurant au {0}", pickup.phone)}><Phone aria-hidden /> {pickup.phone}</a>
              </Button>}
              {pickupDestination && <DirectionsButton destination={pickupDestination}>{t("GPS restaurant")}</DirectionsButton>}
            </div>
          </section>

          <section className="rounded-[24px] border bg-white p-5" aria-labelledby="courier-dropoff">
            <h2 id="courier-dropoff" className="text-lg font-extrabold">{t("Livraison au client")}</h2>
            {order.status === "CANCELLED" ? <p className="mt-2 text-sm text-muted-foreground">{t("Commande annulée : aucune livraison à effectuer.")}</p> : order.status === "DELIVERED" ? <p className="mt-2 text-sm text-muted-foreground">{t("Livraison terminée.")}</p> : order.customer ? <div className="mt-3 flex flex-wrap gap-2">
              <Button asChild variant="outline" className="min-h-11 rounded-full">
                <a href={`tel:${order.customer.phone}`} aria-label={t("Appeler le client au {0}", order.customer.phone)}><Phone aria-hidden /> {order.customer.phone}</a>
              </Button>
              <DirectionsButton destination={`${order.customer.lat},${order.customer.lng}`}>{t("GPS client")}</DirectionsButton>
            </div> : <p className="mt-2 text-sm text-muted-foreground">{t("Le numéro et le point de livraison seront disponibles après acceptation.")}</p>}
          </section>
          <CourierActions key={order.status} orderId={order.id} courierId={user.id} status={order.status} restaurantCostMillimes={order.restaurantCostMillimes} subtotalMillimes={order.subtotalMillimes} totalMillimes={order.totalMillimes} />
        </div>
      </div>
    </div>
  </Workspace>;
}

async function OrderItems({ items }: { items: CourierOrder["items"] }) {
  const t=await getT();
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  return <section className="rounded-[24px] border bg-white p-4 sm:p-5" aria-labelledby="courier-items">
    <div className="mb-1 flex items-baseline justify-between gap-2 pb-2">
      <h2 id="courier-items" className="text-lg font-extrabold">{t("Articles commandés")}</h2>
      <span className="text-sm font-semibold text-muted-foreground">{quantity} {quantity === 1 ? t("article") : t("articles")}</span>
    </div>
    {items.length ? <ul className="divide-y">
      {items.map((item, index) => {
        const ingredients = item.ingredients ?? item.menuIngredients;
        return <li key={`${item.productId}-${index}`} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 py-3 sm:gap-4 sm:py-4">
          {item.image
            ? <Image unoptimized={item.image.startsWith("/api/catalog/photo/")} src={item.image} alt={item.name} width={96} height={96}
              className="size-18 rounded-2xl border bg-muted object-contain p-1 sm:size-24" />
            : <span className="grid size-18 place-items-center rounded-2xl bg-muted text-muted-foreground sm:size-24"><Package aria-hidden /></span>}
          <div className="min-w-0 text-sm">
            <h3 className="text-base font-extrabold break-words">{item.name}</h3>
            <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
              <p className="tabular-nums text-muted-foreground">{item.quantity} × {formatMillimes(item.sellingPriceMillimes)}</p>
              <p className="font-extrabold tabular-nums text-primary">{formatMillimes(item.quantity * item.sellingPriceMillimes)}</p>
            </div>
            {!!ingredients?.length && <p className="mt-2 leading-relaxed text-muted-foreground">
              <span className="font-bold text-foreground">{item.ingredients ? t("Ingrédients") : t("Ingrédients du menu")}</span> · {ingredients.join(", ")}
            </p>}
            {item.harissaLevel !== null && <p className="mt-1 text-muted-foreground">
              {item.harissaLevel === 0 ? t("Sans harissa") : t("Harissa · {0} %", item.harissaLevel)}
            </p>}
            {!!item.removedIngredients.length && <p className="mt-1 text-muted-foreground">{t("Sans")}{" "}{item.removedIngredients.join(", ")}</p>}
            {item.supplements?.length
              ? <ul className="mt-1 space-y-0.5 text-muted-foreground">
                {item.supplements.map((supplement, supplementIndex) => <li key={`${supplement.name}-${supplementIndex}`}>
                  + {supplement.name} · {formatMillimes(supplement.sellingPriceMillimes)}{" "}{t("par article")}</li>)}
              </ul>
              : !!item.supplementNames.length && <p className="mt-1 text-muted-foreground">+ {item.supplementNames.join(", ")}</p>}
          </div>
        </li>;
      })}
    </ul> : <p className="py-2 text-sm text-muted-foreground">{t("Détail des articles indisponible.")}</p>}
  </section>;
}

async function OrderTotals({ order }: { order: CourierOrder }) {
  const t=await getT();
  return <section className="rounded-[24px] border bg-white p-5" aria-labelledby="courier-order-total">
    <h2 id="courier-order-total" className="text-lg font-extrabold">{t("Récapitulatif")}</h2>
    <dl className="mt-3 grid gap-2 text-sm tabular-nums">
      <div className="flex justify-between gap-3"><dt>{t("Sous-total")}</dt><dd>{formatMillimes(order.subtotalMillimes)}</dd></div>
      <div className="flex justify-between gap-3 text-muted-foreground"><dt>{t("Frais de service")}</dt><dd>{formatMillimes(order.serviceFeeMillimes)}</dd></div>
      <div className="flex justify-between gap-3 text-muted-foreground"><dt>{t("Frais de livraison")}</dt><dd>{formatMillimes(order.deliveryFeeMillimes)}</dd></div>
      <div className="mt-1 flex justify-between gap-3 border-t pt-3 text-base font-extrabold"><dt>{t("Total")}</dt><dd>{formatMillimes(order.totalMillimes)}</dd></div>
    </dl>
  </section>;
}

function DirectionsButton({ destination, children }: { destination: string; children: React.ReactNode }) {
  return <Button asChild className="min-h-11 rounded-full">
    <a href={googleMapsDirectionsLink(destination)} target="_blank" rel="noreferrer"><MapPin aria-hidden /> {children}</a>
  </Button>;
}
