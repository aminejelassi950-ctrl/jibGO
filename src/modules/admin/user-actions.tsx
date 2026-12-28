"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/shared/form";
import { api } from "@/lib/http-client";
import { approvalLabels, roleLabels, vehicleLabels } from "@/modules/users/labels";
import type { UserDto } from "@/modules/users/dto";
import type { RoleChange } from "./schema";

type Change = { status: "ACTIVE" | "SUSPENDED" } | RoleChange;
type Decision = { payload: Change; label: string };
type Grant = UserDto["roles"][number];
const confirmText = "Confirmez la modification du compte.";

function roleDecisions(grant: Grant): Decision[] {
  if (grant.role !== "PROVIDER" && grant.role !== "LIVREUR") return [];
  const { role, approval } = grant;
  if (approval === "PENDING") return [
    { payload: { role, approval: "APPROVED" }, label: `Approuver · ${roleLabels[role]}` },
    { payload: { role, approval: "REJECTED" }, label: `Refuser · ${roleLabels[role]}` },
  ];
  if (approval === "APPROVED") return [{ payload: { role, approval: "REVOKED" }, label: `Révoquer · ${roleLabels[role]}` }];
  return [];
}

export function UserActions({ user }: { user: UserDto }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState<Decision>();
  const mutation = useMutation({
    mutationFn: (payload: Change) => api<UserDto>(`/api/admin/users/${user.id}/${"status" in payload ? "status" : "roles"}`, payload, "PATCH"),
    onSuccess: () => {
      setConfirm(undefined);
      toast.success("Modification enregistrée.");
      router.refresh();
    },
  });
  const active = user.status === "ACTIVE";
  const decision: Decision = active ? { payload: { status: "SUSPENDED" }, label: "Suspendre le compte" }
    : { payload: { status: "ACTIVE" }, label: "Activer le compte" };
  const choose = (value: Decision) => {
    mutation.reset();
    setConfirm(value);
  };

  return <div className="grid gap-5">
    <Button variant="outline" className="min-h-11 justify-self-start rounded-full" onClick={() => choose(decision)}>{decision.label}</Button>
    {user.roles.map((grant) => <div key={grant.role} className="border-t pt-4">
      <h3 className="font-extrabold">{roleLabels[grant.role]} <span className="ms-1 text-sm font-normal text-muted-foreground">{approvalLabels[grant.approval]}</span></h3>
      {grant.role === "PROVIDER" && user.providerProfile && <p className="text-sm text-muted-foreground">{user.providerProfile.businessName}</p>}
      {grant.role === "LIVREUR" && user.livreurProfile && <p className="text-sm text-muted-foreground">{vehicleLabels[user.livreurProfile.vehicleType]}</p>}
      {user.emailVerified && user.onboardingComplete && <div className="flex flex-wrap gap-2">
        {roleDecisions(grant).map((action) => <Button key={action.label} variant="outline" className="mt-2 min-h-11 rounded-full" onClick={() => choose(action)}>{action.label}</Button>)}
      </div>}
    </div>)}
    {confirm && <section aria-label="Confirmation" className="rounded-xl border bg-muted p-4">
      <p className="font-bold">{confirm.label}</p><p className="mt-1 text-sm text-muted-foreground">{confirmText}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button className="min-h-11 rounded-full" disabled={mutation.isPending} onClick={() => mutation.mutate(confirm.payload)}>Confirmer</Button>
        <Button variant="ghost" className="min-h-11 rounded-full" disabled={mutation.isPending} onClick={() => setConfirm(undefined)}>Annuler</Button>
      </div>
      <div className="mt-2"><FormError message={mutation.error?.message} /></div>
    </section>}
  </div>;
}
