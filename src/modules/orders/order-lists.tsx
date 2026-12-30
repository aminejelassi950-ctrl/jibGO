"use client";
import { useT } from "@/modules/i18n/client";


import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/http-client";
import { formatDate } from "@/config/site";
import type { DeliveryOrderStatus } from "@/generated/prisma/client";
import { formatMillimes } from "@/modules/catalog/money";
import type { CourierOrderCard, OrderCard } from "./service";
import { OrderStatus } from "./status";
import { CustomerOrderActions } from "./customer-actions";
import { useCustomerOrders } from "./use-customer-orders";

function OrderRow({ order, href, address, userId }: { order: OrderCard; href: string; address?: string | null; userId?: string }) {
  const t=useT();
  return <li>
    <Link href={href} className="flex items-center gap-3 rounded-[20px] border bg-white p-4 hover:border-brand sm:gap-4">
      {order.store.logo
        ? <Image unoptimized={order.store.logo.startsWith("/api/catalog/store-photo/")} src={order.store.logo} width={48} height={48} alt="" className="size-12 shrink-0 rounded-xl border object-contain p-1" />
        : <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary text-primary"><Package aria-hidden /></span>}
      <div className="min-w-0 flex-1">
        <p className="font-extrabold break-words">{order.storeName}</p>
        {address && <p className="mt-0.5 text-sm text-muted-foreground">{address}</p>}
        <p className="mt-1 text-xs text-muted-foreground">{formatDate(new Date(order.createdAt),t.locale)}</p>
        <p className="mt-1 text-sm font-bold text-primary">{formatMillimes(order.totalMillimes)}</p>
      </div>
      <OrderStatus status={order.status} />
      <ArrowRight size={16} className="hidden shrink-0 text-primary sm:block" aria-hidden />
    </Link>
    {userId && <CustomerOrderActions orderId={order.id} userId={userId} status={order.status} />}
  </li>;
}

export function CustomerOrders({ userId, initial }: { userId: string; initial: OrderCard[] }) {
  const t=useT();
  const orders = useCustomerOrders(userId, { initialData: initial });
  return <>
    {orders.isError && <p role="status" className="mb-3 text-sm text-destructive">{t("Impossible d’actualiser vos commandes.")}</p>}
    {orders.data?.length ? <ul className="grid gap-3">
      {orders.data.map((order) => <OrderRow key={order.id} order={order} href={`/commandes/${order.id}`} userId={userId} />)}
    </ul> : <div className="rounded-3xl border bg-white p-6">
      <p className="text-muted-foreground">{t("Vous n’avez pas encore de commande.")}</p>
      <Button asChild className="mt-4 min-h-11 rounded-full"><Link href="/commerces">{t("Voir les commerces")}</Link></Button>
    </div>}
  </>;
}

export function CustomerOrderStatus({ userId, id, initial }: { userId: string; id: string; initial: DeliveryOrderStatus }) {
  const orders = useCustomerOrders(userId);
  const status = orders.data?.find((order) => order.id === id)?.status ?? initial;
  return <div className="mt-3">
    <div role="status"><OrderStatus status={status} /></div>
    <CustomerOrderActions orderId={id} userId={userId} status={status} />
  </div>;
}

export function CourierOrderQueue({ courierId, initial }: { courierId: string; initial: CourierOrderCard[] }) {
  const t=useT();
  const queue = useQuery({
    queryKey: ["courier-orders", courierId],
    queryFn: () => api<CourierOrderCard[]>("/api/courier/orders"),
    initialData: initial,
    staleTime: 3_000,
    refetchInterval: 5_000,
  });
  const available = queue.data.filter((order) => order.status === "PENDING");
  const mine = queue.data.filter((order) => order.status !== "PENDING");
  return <>
    {queue.isError && <p role="status" className="mb-3 text-sm text-destructive">{t("Impossible d’actualiser la liste des commandes.")}</p>}
    <section className="mb-7" aria-labelledby="courier-available-title">
      <h2 id="courier-available-title" className="mb-3 text-lg font-extrabold">{t("À accepter")}</h2>
      {available.length ? <ul className="grid gap-3">
        {available.map((order) => <OrderRow key={order.id} order={order} address={order.pickupAddress} href={`/livreur/commandes/${order.id}`} />)}
      </ul> : <p className="rounded-2xl border bg-white p-4 text-sm text-muted-foreground">{t("Aucune commande disponible.")}</p>}
    </section>
    <section aria-labelledby="courier-assigned-title">
      <h2 id="courier-assigned-title" className="mb-3 text-lg font-extrabold">{t("Mes commandes")}</h2>
      {mine.length ? <ul className="grid gap-3">
        {mine.map((order) => <OrderRow key={order.id} order={order} address={order.pickupAddress} href={`/livreur/commandes/${order.id}`} />)}
      </ul> : <p className="rounded-2xl border bg-white p-4 text-sm text-muted-foreground">{t("Vous n’avez encore accepté aucune commande.")}</p>}
    </section>
  </>;
}
