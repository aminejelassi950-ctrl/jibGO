"use client";

import { signOut } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Logout() {
  const [pending, setPending] = useState(false);
  return <Button variant="ghost" className="min-h-11 min-w-11 rounded-full font-bold max-sm:px-0 sm:px-4"
    aria-label="Quitter" title="Quitter" disabled={pending} onClick={async () => {
    setPending(true);
    try {
      await signOut({ redirectTo: "/" });
    } catch {
      toast.error("La déconnexion a échoué.");
      setPending(false);
    }
  }}><LogOut aria-hidden /><span className="hidden sm:inline">Quitter</span></Button>;
}
