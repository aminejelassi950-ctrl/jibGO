"use client";
import { useT } from "@/modules/i18n/client";


import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bike, PackageCheck, CircleCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { CourierOrderCard } from "./service";
import { formatMillimes } from "@/modules/catalog/money";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/shared/form";
import type { DeliveryOrderStatus } from "@/generated/prisma/client";
import { api } from "@/lib/http-client";
import type { CourierOrderUpdate } from "./schema";

export function CourierActions({ orderId, courierId, status, restaurantCostMillimes, subtotalMillimes, totalMillimes }: { orderId: string; courierId: string; status: DeliveryOrderStatus; restaurantCostMillimes: number | null; subtotalMillimes: number; totalMillimes: number }) {
  const t=useT();
  const router = useRouter();
  const [cost, setCost] = useState("");
  const [confirming, setConfirming] = useState(false);
  const queryClient = useQueryClient();
  const queue = useQuery({
    queryKey: ["courier-orders", courierId],
    queryFn: () => api<CourierOrderCard[]>("/api/courier/orders"),
    staleTime: 3_000,
    refetchInterval: 5_000,
    enabled: status === "PENDING" || status === "ACCEPTED" || status === "PICKED_UP",
  });
  const liveStatus = queue.data?.find((order) => order.id === orderId)?.status;
  const unavailable = !!queue.data && !liveStatus && status === "PENDING";
  useEffect(() => {
    if (liveStatus && liveStatus !== status) router.refresh();
  }, [liveStatus, status, router]);

  const mutation = useMutation({
    mutationFn: (next: CourierOrderUpdate) => api<{ status: DeliveryOrderStatus }>(
      `/api/courier/orders/${orderId}`, { status: next, ...(next === "DELIVERED" && restaurantCostMillimes === null ? { restaurantCostMillimes: Math.round(Number(cost.replace(",", ".")) * 1000) } : {}) }, "PATCH",
    ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["courier-orders", courierId] }),
    onSuccess: () => router.refresh(),
  });

  if (status === "CANCELLED" || liveStatus === "CANCELLED") return <p role="status" className="rounded-2xl border bg-white p-4 text-sm font-semibold text-destructive">{t("Cette commande a été annulée par le client.")}</p>;
  if (status === "DELIVERED") return <p role="status" className="rounded-2xl bg-secondary p-4 text-sm font-semibold text-primary">{t("Livraison confirmée. Retrouvez cette course dans vos revenus.")}</p>;
  if (unavailable) return <p role="status" className="rounded-2xl border bg-white p-4 text-sm text-muted-foreground">{t("Cette commande n’est plus disponible.")}</p>;
  const accepting = status === "PENDING";
  const delivering = status === "PICKED_UP";
  const needsCost = delivering && restaurantCostMillimes === null;
  const parsedCost = Number(cost.replace(",", "."));
  const invalidCost = needsCost && (!/^\d+(?:[.,]\d{1,3})?$/.test(cost) || !Number.isFinite(parsedCost) || Math.round(parsedCost * 1000) > subtotalMillimes);
  return <div className="grid gap-3 rounded-[24px] border bg-white p-4">
    <FormError message={mutation.error?.message} />
    {delivering && <p className="text-sm font-semibold">{t("Montant à encaisser :")}{" "}{formatMillimes(totalMillimes)}</p>}
    {needsCost && <div className="grid gap-2">
      <label htmlFor="restaurant-cost" className="text-sm font-semibold">{t("Montant payé au commerce (DT)")}</label>
      <Input id="restaurant-cost" inputMode="decimal" value={cost} onChange={(event) => { setCost(event.target.value); setConfirming(false); }} placeholder={t("Ex. 20,500")} />
      <p className="text-xs text-muted-foreground">{t("Prix d’achat non renseigné. Saisissez le montant réellement payé au commerce pour calculer la commission.")}</p>
    </div>}
    {delivering && confirming && <p className="text-sm">{t("Confirmez uniquement après avoir remis la commande et encaissé le total auprès du client.")}</p>}
    <Button type="button" className="min-h-11 rounded-full font-bold sm:justify-self-start"
      disabled={mutation.isPending || mutation.isSuccess || invalidCost}
      onClick={() => {
        if (delivering && !confirming) { setConfirming(true); return; }
        mutation.mutate(accepting ? "ACCEPTED" : delivering ? "DELIVERED" : "PICKED_UP");
      }}>
      {accepting ? <Bike aria-hidden /> : delivering ? <CircleCheck aria-hidden /> : <PackageCheck aria-hidden />}
      {mutation.isPending ? t("Enregistrement…") : accepting ? t("Accepter la commande") : delivering ? (confirming ? t("Oui, confirmer la livraison") : t("Confirmer la livraison")) : t("Confirmer le retrait")}
    </Button>
  </div>;
}
