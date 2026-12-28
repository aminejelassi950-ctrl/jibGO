"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/http-client";
import type { OrderCard } from "./service";

export function useCustomerOrders(userId: string, options?: { enabled?: boolean; initialData?: OrderCard[] }) {
  return useQuery({
    queryKey: ["customer-orders", userId],
    queryFn: () => api<OrderCard[]>("/api/orders"),
    staleTime: 3_000,
    refetchInterval: 5_000,
    ...options,
  });
}
