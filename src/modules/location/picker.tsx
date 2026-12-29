"use client";
import { useT } from "@/modules/i18n/client";


import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { LocateFixed, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/shared/form";
import { CommunityMap } from "./community-map";
import { GoogleMap } from "./google-map";
import { locationSchema, type LocationPoint } from "./schema";

export type MapConfiguration = { apiKey: string; mapId: string };
const emptyDraft = { lat: "", lng: "" };

function fields(point: LocationPoint | null) {
  return point ? { lat: point.lat.toFixed(6), lng: point.lng.toFixed(6) } : emptyDraft;
}

function parseCoordinate(value: string) {
  const cleaned = value.trim().replace(",", ".");
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(cleaned) ? Number(cleaned) : NaN;
}

export function useLocationPicker(initialPoint: LocationPoint | null) {
  const t=useT();
  const [draft, setDraft] = useState(() => fields(initialPoint));
  const [locating, setLocating] = useState(false);
  const [accuracy, setAccuracy] = useState<number>();
  const [locationError, setLocationError] = useState<string>();
  const requestId = useRef(0);

  const point = useMemo(() => {
    const result = locationSchema.safeParse({ lat: parseCoordinate(draft.lat), lng: parseCoordinate(draft.lng) });
    return result.success ? result.data : null;
  }, [draft]);

  const stopLocating = useCallback(() => {
    requestId.current += 1;
    setLocating(false);
    setLocationError(undefined);
    setAccuracy(undefined);
  }, []);

  const choose = useCallback((value: LocationPoint, meters?: number) => {
    stopLocating();
    setAccuracy(meters);
    setDraft(fields(value));
  }, [stopLocating]);

  function locate() {
    setLocationError(undefined);
    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationError(t("La position de l’appareil est indisponible. Ouvrez JIBGO en HTTPS et vérifiez les réglages de votre navigateur."));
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
          ? t("Autorisez l’accès à votre position dans le navigateur, puis réessayez.")
          : t("Position introuvable. Activez la localisation de votre appareil et réessayez, ou choisissez un point sur la carte."));
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 },
    );
  }

  function edit(name: keyof typeof emptyDraft, value: string) {
    stopLocating();
    setDraft((current) => ({ ...current, [name]: value }));
  }

  function clear() {
    stopLocating();
    setDraft(emptyDraft);
  }

  return { draft, point, locating, accuracy, locationError, choose, locate, edit, clear, stopLocating };
}

export function LocationPicker({ picker, maps, useCommunityMap = false, center, primaryAction }: {
  picker: ReturnType<typeof useLocationPicker>;
  maps: MapConfiguration | null;
  useCommunityMap?: boolean;
  center?: LocationPoint;
  primaryAction?: ReactNode;
}) {
  const t=useT();
  const { draft, point, locating, accuracy, locationError, choose, locate, edit } = picker;
  const focusZoom = accuracy === undefined ? undefined : accuracy <= 50 ? 18 : accuracy <= 250 ? 17 : 16;
  const coordinatesInvalid = Boolean(draft.lat.trim() || draft.lng.trim()) && !point;
  return <>
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" className="min-h-11 rounded-full font-bold" onClick={locate} disabled={locating}>
        <LocateFixed aria-hidden /> {locating ? t("Recherche de votre position…") : t("Utiliser ma position actuelle")}
      </Button>
      {primaryAction}
      {accuracy !== undefined && <p role="status" className="text-sm text-muted-foreground">{t("Précision estimée à")}{" "}{accuracy} m</p>}
    </div>
    <FormError message={locationError} />

    {maps || useCommunityMap ? <div className="grid gap-2">
      <p className="text-sm text-muted-foreground">{t("Touchez la carte pour déplacer le repère.")}</p>
      {maps ? <GoogleMap apiKey={maps.apiKey} mapId={maps.mapId} point={point} onPick={choose} center={center} focusZoom={focusZoom} />
        : <CommunityMap point={point} onPick={choose} center={center} focusZoom={focusZoom} />}
    </div> : <div className="flex items-start gap-3 rounded-2xl border bg-muted p-4">
      <MapPin className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
      <p className="text-sm text-muted-foreground">{t("La carte interactive est indisponible. Vous pouvez utiliser votre position actuelle ou saisir vos coordonnées.")}</p>
    </div>}

    <details open={(!maps && !useCommunityMap) || undefined} className="rounded-2xl border p-4">
      <summary className="cursor-pointer font-bold">{t("Coordonnées du point")}</summary>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field id="latitude" label={t("Latitude")} inputMode="decimal" value={draft.lat} placeholder="36,878200"
          onChange={(event) => edit("lat", event.target.value)} />
        <Field id="longitude" label={t("Longitude")} inputMode="decimal" value={draft.lng} placeholder="10,324700"
          onChange={(event) => edit("lng", event.target.value)} />
      </div>
      {coordinatesInvalid && <p className="mt-3 text-sm text-destructive">{t("Saisissez une latitude entre −90 et 90 et une longitude entre −180 et 180.")}</p>}
    </details>
  </>;
}
