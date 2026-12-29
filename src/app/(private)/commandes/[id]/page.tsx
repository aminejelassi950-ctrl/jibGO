import { getT } from "@/modules/i18n/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheck, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Workspace } from "@/components/layouts/workspace";
import { pageUser } from "@/modules/authorization/pages";
import { formatMillimes } from "@/modules/catalog/money";
import { googleMapsLink } from "@/modules/location/schema";
import { CustomerOrderStatus } from "@/modules/orders/order-lists";
import { orderIdSchema } from "@/modules/orders/schema";
import { findOrderReceipt } from "@/modules/orders/service";

export async function generateMetadata() { const t=await getT(); return { title: t("Commande enregistrée") }; }

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const t=await getT();
  const user = await pageUser();
  const id = orderIdSchema.safeParse((await params).id);
  const delivery = id.success ? await findOrderReceipt(user.id, id.data) : null;
  if (!delivery) notFound();

  return <Workspace user={user}>
    <section className="mx-auto max-w-xl rounded-[28px] border bg-white p-6 sm:p-8">
      <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-secondary text-primary"><CircleCheck aria-hidden /></div>
      <h1 className="text-3xl font-extrabold tracking-tight">{t("Commande enregistrée")}</h1>
      <p className="mt-2 font-semibold text-muted-foreground">{delivery.storeName}</p>
      <CustomerOrderStatus id={delivery.id} userId={user.id} initial={delivery.status} />
      <dl className="mt-6 space-y-3 border-t pt-5 text-sm">
        <div className="flex flex-wrap justify-between gap-1">
          <dt>{t("Numéro de commande")}</dt><dd className="font-bold">{delivery.id}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>{t("Téléphone de livraison")}</dt><dd className="font-bold">{delivery.phone}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>{t("Point de livraison")}</dt>
          <dd><a href={googleMapsLink({ lat: delivery.latitude, lng: delivery.longitude })} target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-1 font-bold text-primary hover:underline"><MapPin size={15} aria-hidden />{" "}{t("Voir sur la carte")}</a></dd>
        </div>
        <div className="flex justify-between gap-3 border-t pt-3 text-base font-extrabold">
          <dt>{t("Total")}</dt><dd>{formatMillimes(Number(delivery.totalMillimes))}</dd>
        </div>
      </dl>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button asChild className="min-h-11 rounded-full"><Link href="/commandes">{t("Mes commandes")}</Link></Button>
        <Button asChild variant="outline" className="min-h-11 rounded-full"><Link href="/paniers">{t("Retour à mes paniers")}</Link></Button>
      </div>
    </section>
  </Workspace>;
}
