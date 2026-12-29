"use client";
import { useT } from "@/modules/i18n/client";


import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/shared/form";
import { api } from "@/lib/http-client";
import { approvalLabels, roleLabels, vehicleLabels } from "@/modules/users/labels";
import type { UserDto } from "@/modules/users/dto";
import type { Translation } from "@/modules/i18n/dictionaries";
import type { RoleChange } from "./schema";

type Change = { status: "ACTIVE" | "SUSPENDED" } | RoleChange;
type Decision = { payload: Change; label: string };
type Grant = UserDto["roles"][number];
const confirmText = "Confirmez la modification du compte.";

function roleDecisions(grant: Grant, t: Translation): Decision[] {
  if (grant.role !== "PROVIDER" && grant.role !== "LIVREUR") return [];
  const { role, approval } = grant;
  if (approval === "PENDING") return [
    { payload: { role, approval: "APPROVED" }, label: t("Approuver · {0}",t(roleLabels[role])) },
    { payload: { role, approval: "REJECTED" }, label: t("Refuser · {0}",t(roleLabels[role])) },
  ];
  if (approval === "APPROVED") return [{ payload: { role, approval: "REVOKED" }, label: t("Révoquer · {0}",t(roleLabels[role])) }];
  return [];
}

export function UserActions({ user }: { user: UserDto }) {
  const t=useT();
  const router = useRouter();
  const [confirm, setConfirm] = useState<Decision>();
  const mutation = useMutation({
    mutationFn: (payload: Change) => api<UserDto>(`/api/admin/users/${user.id}/${"status" in payload ? "status" : "roles"}`, payload, "PATCH"),
    onSuccess: () => {
      setConfirm(undefined);
      toast.success(t("Modification enregistrée."));
      router.refresh();
    },
  });
  const active = user.status === "ACTIVE";
  const decision: Decision = active ? { payload: { status: "SUSPENDED" }, label: t("Suspendre le compte") }
    : { payload: { status: "ACTIVE" }, label: t("Activer le compte") };
  const choose = (value: Decision) => {
    mutation.reset();
    setConfirm(value);
  };

  return <div className="grid gap-5">
    <Button variant="outline" className="min-h-11 justify-self-start rounded-full" onClick={() => choose(decision)}>{decision.label}</Button>
    {user.roles.map((grant) => <div key={grant.role} className="border-t pt-4">
      <h3 className="font-extrabold">{t(roleLabels[grant.role])} <span className="ms-1 text-sm font-normal text-muted-foreground">{t(approvalLabels[grant.approval])}</span></h3>
      {grant.role === "PROVIDER" && user.providerProfile && <p className="text-sm text-muted-foreground">{user.providerProfile.businessName}</p>}
      {grant.role === "LIVREUR" && user.livreurProfile && <p className="text-sm text-muted-foreground">{t(vehicleLabels[user.livreurProfile.vehicleType])}</p>}
      {user.emailVerified && user.onboardingComplete && <div className="flex flex-wrap gap-2">
        {roleDecisions(grant,t).map((action) => <Button key={action.label} variant="outline" className="mt-2 min-h-11 rounded-full" onClick={() => choose(action)}>{action.label}</Button>)}
      </div>}
    </div>)}
    {confirm && <section aria-label={t("Confirmation")} className="rounded-xl border bg-muted p-4">
      <p className="font-bold">{confirm.label}</p><p className="mt-1 text-sm text-muted-foreground">{t(confirmText)}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button className="min-h-11 rounded-full" disabled={mutation.isPending} onClick={() => mutation.mutate(confirm.payload)}>{t("Confirmer")}</Button>
        <Button variant="ghost" className="min-h-11 rounded-full" disabled={mutation.isPending} onClick={() => setConfirm(undefined)}>{t("Annuler")}</Button>
      </div>
      <div className="mt-2"><FormError message={mutation.error?.message} /></div>
    </section>}
  </div>;
}
