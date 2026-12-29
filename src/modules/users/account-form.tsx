"use client";
import { useT } from "@/modules/i18n/client";


import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Field, FormError, selectClass, Submit } from "@/components/shared/form";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/http-client";
import { approvalLabels, roleLabels, vehicleLabels } from "./labels";
import { profileUpdate, professionalApplication, vehicles, type ProfessionalApplication, type ProfileUpdate } from "./schema";
import type { UserDto } from "./dto";

export function ProfileEditor({ user }: { user: UserDto }) {
  const t=useT();
  const router = useRouter();
  const form = useForm({
    resolver: zodResolver(profileUpdate),
    defaultValues: { firstName: user.firstName ?? "", lastName: user.lastName ?? "", phone: user.phone ?? "" },
  });
  const mutation = useMutation({
    mutationFn: (input: ProfileUpdate) => api<UserDto>("/api/users/me", input, "PATCH"),
    onSuccess: (updated) => {
      form.reset({ firstName: updated.firstName ?? "", lastName: updated.lastName ?? "", phone: updated.phone ?? "" });
      toast.success(t("Profil mis à jour."));
      router.refresh();
    },
  });
  const { errors } = form.formState;
  return <form className="grid gap-4" noValidate onSubmit={form.handleSubmit((input) => mutation.mutate(input))}>
    <div className="grid gap-4 sm:grid-cols-2">
      <Field id="firstName" label={t("Prénom")} autoComplete="given-name" error={errors.firstName?.message} {...form.register("firstName")} />
      <Field id="lastName" label={t("Nom de famille")} autoComplete="family-name" error={errors.lastName?.message} {...form.register("lastName")} />
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      <Field id="email" label={t("Adresse e-mail vérifiée")} value={user.email} readOnly />
      <Field id="phone" label={t("Téléphone tunisien")} type="tel" autoComplete="tel" error={errors.phone?.message} {...form.register("phone")} />
    </div>
    <FormError message={mutation.error?.message} />
    <Submit busy={mutation.isPending} className="justify-self-start">{t("Enregistrer les modifications")}</Submit>
  </form>;
}

export function RoleApplication({ user }: { user: UserDto }) {
  const t=useT();
  const router = useRouter();
  const choices = (["PROVIDER", "LIVREUR"] as const).filter((role) =>
    !user.roles.some(({ role: current, approval }) => current === role && (approval === "APPROVED" || approval === "PENDING")));
  const [selected, setSelected] = useState<ProfessionalApplication["role"]>();
  const role = selected && choices.includes(selected) ? selected : choices[0];
  const [validation, setValidation] = useState<string>();
  const mutation = useMutation({
    mutationFn: (input: ProfessionalApplication) => api<UserDto>("/api/users/me/roles", input),
    onSuccess: () => {
      toast.success(t("Votre demande a été envoyée."));
      router.refresh();
    },
  });

  return <div className="grid gap-5">
    <ul className="grid gap-2.5">
      {user.roles.map(({ role, approval }) => <li key={role} className="flex items-center justify-between gap-3 rounded-xl bg-muted px-3 py-2.5 text-sm">
        <span className="font-bold">{t(roleLabels[role])}</span>
        <span className={approval === "PENDING" ? "rounded-full bg-[#fff1cc] px-2.5 py-1 text-[#684900]" : "text-muted-foreground"}>{t(approvalLabels[approval])}</span>
      </li>)}
    </ul>
    {role && <form className="grid gap-4 border-t pt-5" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const input = professionalApplication.safeParse(Object.fromEntries(form));
      setValidation(input.success ? undefined : input.error.issues[0]?.message);
      if (input.success) mutation.mutate(input.data);
    }}>
      <h3 className="text-lg font-extrabold">{t("Déposer une candidature")}</h3>
      <div className="grid gap-1.5">
        <Label htmlFor="role">{t("Rôle demandé")}</Label>
        <select id="role" name="role" className={selectClass} value={role} onChange={(event) => {
          setSelected(event.target.value as ProfessionalApplication["role"]);
          setValidation(undefined);
          mutation.reset();
        }}>
          {choices.map((option) => <option key={option} value={option}>{t(roleLabels[option])}</option>)}
        </select>
      </div>
      {role === "PROVIDER" ? <Field id="businessName" name="businessName" label={t("Nom du restaurant")} defaultValue={user.providerProfile?.businessName} />
        : <div className="grid gap-1.5">
          <Label htmlFor="vehicleType">{t("Type de véhicule")}</Label>
          <select id="vehicleType" name="vehicleType" className={selectClass} defaultValue={user.livreurProfile?.vehicleType ?? ""}>
            <option value="">{t("Choisir un véhicule")}</option>
            {vehicles.map((vehicle) => <option key={vehicle} value={vehicle}>{t(vehicleLabels[vehicle])}</option>)}
          </select>
        </div>}
      <FormError message={validation ?? mutation.error?.message} />
      <Submit busy={mutation.isPending} className="justify-self-start">{t("Envoyer la demande")}</Submit>
    </form>}
  </div>;
}
