"use client";
import { useT } from "@/modules/i18n/client";


import { signOut } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Logout() {
  const t=useT();
  const [pending, setPending] = useState(false);
  return <Button variant="ghost" className="min-h-11 min-w-11 rounded-full font-bold max-sm:px-0 sm:px-4"
    aria-label={t("Quitter")} title={t("Quitter")} disabled={pending} onClick={async () => {
    setPending(true);
    try {
      await signOut({ redirectTo: "/" });
    } catch {
      toast.error(t("La déconnexion a échoué."));
      setPending(false);
    }
  }}><LogOut aria-hidden /><span className="hidden sm:inline">{t("Quitter")}</span></Button>;
}
