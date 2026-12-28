"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ExternalLink, LocateFixed, MapPin, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FormError, Submit } from "@/components/shared/form";
import { api } from "@/lib/http-client";
import { GoogleMap } from "./google-map";
import { googleMapsLink, locationSchema, type LocationPoint } from "./schema";

const endpoint = "/api/users/me/location";
const emptyDraft = { lat: "", lng: "" };

function fields(point: LocationPoint | null) {
  return point ? { lat: point.lat.toFixed(6), lng: point.lng.toFixed(6) } : emptyDraft;
}

function parseCoordinate(value: string) {
  const cleaned = value.trim().replace(",", ".");
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(cleaned) ? Number(cleaned) : NaN;
}

export function LocationForm({ initialPoint, maps }: {
  initialPoint: LocationPoint | null;
  maps: { apiKey: string; mapId: string } | null;
}) {
  const [saved, setSaved] = useState(initialPoint);
  const [draft, setDraft] = useState(() => fields(initialPoint));
  const [locating, setLocating] = useState(false);
  const [accuracy, setAccuracy] = useState<number>();
  const [locationError, setLocationError] = useState<string>();
  const requestId = useRef(0);

  const point = useMemo(() => {
    const result = locationSchema.safeParse({ lat: parseCoordinate(draft.lat), lng: parseCoordinate(draft.lng) });
    return result.success ? result.data : null;
  }, [draft]);

  const mutation = useMutation({
    mutationFn: (value: LocationPoint | null) =>
      value ? api<LocationPoint>(endpoint, value, "PUT") : api<null>(endpoint, undefined, "DELETE"),
    onSuccess: (value) => {
      setSaved(value);
      if (!value) setDraft(emptyDraft);
      toast.success(value ? "Localisation enregistrée." : "Localisation supprimée.");
    },
  });

  const choose = useCallback((value: LocationPoint, meters?: number) => {
    requestId.current += 1;
    setLocating(false);
    setLocationError(undefined);
    setAccuracy(meters);
    setDraft(fields(value));
  }, []);

  function locate() {
    setLocationError(undefined);
    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationError("La position de l’appareil est indisponible. Ouvrez JIBGO en HTTPS et vérifiez les réglages de votre navigateur.");
      return;
    }

    const current = ++requestId.current;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (current === requestId.current) {
          choose({ lat: coords.latitude, lng: coords.longitude }, Math.ceil(coords.accuracy));
        }
      },
      ({ code }) => {
        if (current !== requestId.current) return;
        setLocating(false);
        setLocationError(code === 1
          ? "Autorisez l’accès à votre position dans le navigateur, puis réessayez."
          : "Position introuvable. Activez la localisation de votre appareil et réessayez, ou choisissez un point sur la carte.");
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 },
    );
  }

  function edit(name: keyof typeof emptyDraft, value: string) {
    requestId.current += 1;
    setLocating(false);
    setLocationError(undefined);
    setAccuracy(undefined);
    setDraft((current) => ({ ...current, [name]: value }));
  }

  const unchanged = point && saved && point.lat === saved.lat && point.lng === saved.lng;
  const coordinatesInvalid = Boolean(draft.lat.trim() || draft.lng.trim()) && !point;

  return <form className="grid gap-5 rounded-3xl border bg-white p-4 sm:p-6" onSubmit={(event) => {
    event.preventDefault();
    if (point && !unchanged && !mutation.isPending) mutation.mutate(point);
  }}>
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" className="min-h-11 rounded-full font-bold" onClick={locate} disabled={locating}>
        <LocateFixed aria-hidden /> {locating ? "Recherche de votre position…" : "Utiliser ma position actuelle"}
      </Button>
      {accuracy !== undefined && <p role="status" className="text-sm text-muted-foreground">Précision estimée à {accuracy} m</p>}
    </div>
    <FormError message={locationError} />

    {maps ? <div className="grid gap-2">
      <p className="text-sm text-muted-foreground">Touchez la carte pour déplacer le repère.</p>
      <GoogleMap apiKey={maps.apiKey} mapId={maps.mapId} point={point} onPick={choose} />
    </div> : <div className="flex items-start gap-3 rounded-2xl border bg-muted p-4">
      <MapPin className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
      <p className="text-sm text-muted-foreground">La carte interactive est indisponible. Vous pouvez utiliser votre position actuelle ou saisir vos coordonnées.</p>
    </div>}

    <details open={!maps || undefined} className="rounded-2xl border p-4">
      <summary className="cursor-pointer font-bold">Coordonnées du point</summary>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field id="latitude" label="Latitude" inputMode="decimal" value={draft.lat} placeholder="36,878200"
          onChange={(event) => edit("lat", event.target.value)} />
        <Field id="longitude" label="Longitude" inputMode="decimal" value={draft.lng} placeholder="10,324700"
          onChange={(event) => edit("lng", event.target.value)} />
      </div>
      {coordinatesInvalid && <p className="mt-3 text-sm text-destructive">Saisissez une latitude entre −90 et 90 et une longitude entre −180 et 180.</p>}
    </details>

    <FormError message={mutation.error?.message} />
    <div className="flex flex-wrap items-center gap-2">
      <Submit busy={mutation.isPending} disabled={locating || !point || Boolean(unchanged)}>Enregistrer la localisation</Submit>
      {point && <Button asChild variant="ghost" className="min-h-11 rounded-full">
        <a href={googleMapsLink(point)} target="_blank" rel="noreferrer"><ExternalLink aria-hidden /> Ouvrir dans Google Maps</a>
      </Button>}
      {saved && <Button type="button" variant="ghost" className="min-h-11 rounded-full text-destructive" disabled={mutation.isPending}
        onClick={() => {
          const removal = window.confirm("Supprimer la localisation enregistrée ?");
          if (!removal) return;
          requestId.current += 1;
          setLocating(false);
          setAccuracy(undefined);
          mutation.mutate(null);
        }}>
        <Trash2 aria-hidden /> Supprimer la localisation
      </Button>}
    </div>
    <p className="text-xs text-muted-foreground">Votre position est enregistrée uniquement lorsque vous confirmez.</p>
  </form>;
}
