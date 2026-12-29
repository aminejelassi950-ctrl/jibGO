"use client";
import { useT } from "@/modules/i18n/client";


import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/shared/form";
import type { DeliveryOrderStatus } from "@/generated/prisma/client";
import { api } from "@/lib/http-client";
import type { OrderCard } from "./service";

export function CustomerOrderActions({ orderId, userId, status }: { orderId: string; userId: string; status: DeliveryOrderStatus }) {
  const t=useT();
  const [confirming, setConfirming] = useState(false);
  const queryClient = useQueryClient();
  const queryKey = ["customer-orders", userId];
  const mutation = useMutation({
    mutationFn: () => api<{ status: "CANCELLED" }>(`/api/orders/${orderId}`, { status: "CANCELLED" }, "PATCH"),
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: ({ status }) => {
      queryClient.setQueryData<OrderCard[]>(queryKey, (orders) =>
        orders?.map((order) => order.id === orderId ? { ...order, status } : order));
      setConfirming(false);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  if ((status !== "PENDING" && status !== "ACCEPTED") || mutation.isSuccess) return null;
  return <div className="mt-2 rounded-2xl border bg-white p-3">
    <FormError message={mutation.error?.message} />
    {confirming ? <div role="group" aria-label={t("Confirmer l’annulation")} className="grid gap-2">
      <p className="text-sm font-semibold">{t("Annuler cette commande ? Cette action est définitive.")}</p>
      {status === "ACCEPTED" && <p className="text-sm text-muted-foreground">{t("Le livreur a déjà accepté votre commande. Il verra son annulation.")}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="destructive" className="min-h-11 rounded-full" disabled={mutation.isPending}
          onClick={() => mutation.mutate()}>{mutation.isPending ? t("Annulation…") : t("Oui, annuler")}</Button>
        <Button type="button" variant="outline" className="min-h-11 rounded-full" disabled={mutation.isPending}
          onClick={() => { setConfirming(false); mutation.reset(); }}>{t("Garder la commande")}</Button>
      </div>
    </div> : <Button type="button" variant="outline" className="min-h-11 rounded-full border-destructive/40 text-destructive"
      onClick={() => setConfirming(true)}>{t("Annuler la commande")}</Button>}
  </div>;
}
