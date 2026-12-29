"use client";
import { useT } from "@/modules/i18n/client";
import type { DeliveryOrderStatus } from "@/generated/prisma/client";

const statusLabels: Record<DeliveryOrderStatus, string> = {
  PENDING: "En attente",
  ACCEPTED: "Acceptée",
  PICKED_UP: "Récupérée",
  DELIVERED: "Livrée",
  CANCELLED: "Annulée",
};

const statusStyles: Record<DeliveryOrderStatus, string> = {
  PENDING: "bg-[#fff2d4] text-[#664700]",
  ACCEPTED: "bg-[#deedff] text-[#24427e]",
  PICKED_UP: "bg-secondary text-secondary-foreground",
  DELIVERED: "bg-[#def5e6] text-[#176b37]",
  CANCELLED: "bg-[#fff0f1] text-destructive",
};

export function OrderStatus({ status }: { status: DeliveryOrderStatus }) {
  const t=useT();
  return <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${statusStyles[status]}`}>
    <span className="size-1.5 rounded-full bg-current" aria-hidden />{t(statusLabels[status])}
  </span>;
}
