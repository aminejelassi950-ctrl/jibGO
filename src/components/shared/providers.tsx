"use client";

import { useEffect, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LocaleProvider } from "@/modules/i18n/client";
import type { Locale } from "@/modules/i18n/locale";
import { Toaster } from "sonner";

export function Providers({ children, locale }: { children: ReactNode; locale: Locale }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));

  useEffect(() => {
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  return <QueryClientProvider client={queryClient}>
    <LocaleProvider initialLocale={locale}>{children}</LocaleProvider>
    <Toaster position="top-center" richColors closeButton />
  </QueryClientProvider>;
}
