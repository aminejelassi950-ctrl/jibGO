"use client";
import { useT } from "@/modules/i18n/client";


import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ExternalLink, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormError, Submit } from "@/components/shared/form";
import { api } from "@/lib/http-client";
import { LocationPicker, useLocationPicker, type MapConfiguration } from "./picker";
import { googleMapsLink, type LocationPoint } from "./schema";

const endpoint = "/api/users/me/location";

type LocationFormProps = {
  initialPoint: LocationPoint | null;
  maps: MapConfiguration | null;
  useCommunityMap?: boolean;
  onSaved?: (point: LocationPoint | null) => void;
};

export function LocationForm(props: LocationFormProps) {
  const picker = useLocationPicker(props.initialPoint);
  return <LocationEditor {...props} picker={picker} />;
}

export function LocationEditor({ initialPoint, maps, useCommunityMap = false, onSaved, picker }: LocationFormProps & {
  picker: ReturnType<typeof useLocationPicker>;
}) {
  const t=useT();
  const [saved, setSaved] = useState(initialPoint);
  const { point, locating } = picker;
  const unchanged = point && saved && point.lat === saved.lat && point.lng === saved.lng;

  const mutation = useMutation({
    mutationFn: (value: LocationPoint | null) =>
      value ? api<LocationPoint>(endpoint, value, "PUT") : api<null>(endpoint, undefined, "DELETE"),
    onSuccess: (value) => {
      setSaved(value);
      onSaved?.(value);
      if (!value) picker.clear();
      toast.success(value ? t("Localisation enregistrée.") : t("Localisation supprimée."));
    },
  });

  return <form className="grid gap-5 rounded-3xl border bg-white p-4 sm:p-6" onSubmit={(event) => {
    event.preventDefault();
    if (point && !unchanged && !mutation.isPending) mutation.mutate(point);
  }}>
    <LocationPicker picker={picker} maps={maps} useCommunityMap={useCommunityMap} primaryAction={
      <Submit busy={mutation.isPending} disabled={locating || !point || Boolean(unchanged)}>{t("Enregistrer la localisation")}</Submit>
    } />
    <FormError message={mutation.error?.message} />
    <div className="flex flex-wrap items-center gap-2">
      {point && <Button asChild variant="ghost" className="min-h-11 rounded-full">
        <a href={googleMapsLink(point)} target="_blank" rel="noreferrer"><ExternalLink aria-hidden />{" "}{t("Ouvrir dans Google Maps")}</a>
      </Button>}
      {saved && <Button type="button" variant="ghost" className="min-h-11 rounded-full text-destructive" disabled={mutation.isPending}
        onClick={() => {
          if (!window.confirm(t("Supprimer la localisation enregistrée ?"))) return;
          picker.stopLocating();
          mutation.mutate(null);
        }}>
        <Trash2 aria-hidden />{" "}{t("Supprimer la localisation")}</Button>}
    </div>
    <p className="text-xs text-muted-foreground">{t("Votre position est enregistrée uniquement lorsque vous confirmez.")}</p>
  </form>;
}
