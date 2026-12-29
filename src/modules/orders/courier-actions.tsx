"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bike, PackageCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { CourierOrderCard } from "./service";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/shared/form";
import type { DeliveryOrderStatus } from "@/generated/prisma/client";
import { api } from "@/lib/http-client";
import type { CourierOrderUpdate } from "./schema";

export function CourierActions({ orderId, courierId, status }: { orderId: string; courierId: string; status: DeliveryOrderStatus }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const queue = useQuery({
    queryKey: ["courier-orders", courierId],
    queryFn: () => api<CourierOrderCard[]>("/api/courier/orders"),
    staleTime: 3_000,
    refetchInterval: 5_000,
    enabled: status === "PENDING" || status === "ACCEPTED",
  });
  const liveStatus = queue.data?.find((order) => order.id === orderId)?.status;
  const unavailable = !!queue.data && !liveStatus && status === "PENDING";
  useEffect(() => {
    if (liveStatus && liveStatus !== status) router.refresh();
  }, [liveStatus, status, router]);

  const mutation = useMutation({
    mutationFn: (next: CourierOrderUpdate) => api<{ status: DeliveryOrderStatus }>(
      `/api/courier/orders/${orderId}`, { status: next }, "PATCH",
    ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["courier-orders", courierId] }),
    onSuccess: () => router.refresh(),
  });

  if (status === "CANCELLED" || liveStatus === "CANCELLED") return <p role="status" className="rounded-2xl border bg-white p-4 text-sm font-semibold text-destructive">Cette commande a été annulée par le client.</p>;
  if (status === "PICKED_UP") return null;
  if (unavailable) return <p role="status" className="rounded-2xl border bg-white p-4 text-sm text-muted-foreground">Cette commande n’est plus disponible.</p>;
  const accepting = status === "PENDING";
  return <div className="grid gap-3 rounded-[24px] border bg-white p-4">
    <FormError message={mutation.error?.message} />
    <Button type="button" className="min-h-11 rounded-full font-bold sm:justify-self-start"
      disabled={mutation.isPending || mutation.isSuccess}
      onClick={() => mutation.mutate(accepting ? "ACCEPTED" : "PICKED_UP")}>
      {accepting ? <Bike aria-hidden /> : <PackageCheck aria-hidden />}
      {mutation.isPending ? "Enregistrement…" : accepting ? "Accepter la commande" : "Confirmer le retrait"}
    </Button>
  </div>;
}
