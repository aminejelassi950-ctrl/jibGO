"use client";
import { useT } from "@/modules/i18n/client";


import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, MapPin, X } from "lucide-react";
import { LoginForm, SignupForm } from "@/modules/auth/form";
import { Button } from "@/components/ui/button";
import { Field, FormError, Submit } from "@/components/shared/form";
import { api } from "@/lib/http-client";
import { readCart, writeCart, type BrowserCart } from "@/modules/cart/browser";
import { checkoutPath } from "@/modules/cart/paths";
import type { CartQuote } from "@/modules/cart/service";
import { quoteInput } from "@/modules/cart/use-cart-quote";
import { formatMillimes } from "@/modules/catalog/money";
import { LocationPicker, useLocationPicker, type MapConfiguration } from "@/modules/location/picker";
import type { LocationPoint } from "@/modules/location/schema";
import { phoneField } from "@/modules/users/schema";
import type { UserDto } from "@/modules/users/dto";
import type { DeliveryOrderInput } from "./schema";

export type CheckoutContext = {
  user: Pick<UserDto, "firstName" | "lastName" | "phone" | "onboardingComplete"> | null;
  google: boolean;
  maps: MapConfiguration | null;
  savedPoint: LocationPoint | null;
  storePoint?: LocationPoint;
  resume: boolean;
};

const titles = {
  login: "Connectez-vous pour commander",
  profile: "Vos coordonnées de livraison",
  phone: "Téléphone de livraison",
  location: "Choisir le lieu de livraison",
};

export function CheckoutDialog({ cart, quote, checkout, onClose }: {
  cart: BrowserCart;
  quote: CartQuote;
  checkout: CheckoutContext;
  onClose: () => void;
}) {
  const t=useT();
  const { user, google, maps, savedPoint, storePoint } = checkout;
  const [step, setStep] = useState<keyof typeof titles>(user ? user.onboardingComplete ? "phone" : "profile" : "login");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [phoneError, setPhoneError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const dialog = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);
  const picker = useLocationPicker(savedPoint);
  const queryClient = useQueryClient();

  useEffect(() => {
    const modal = dialog.current;
    if (modal && !modal.open) modal.showModal();
  }, []);

  const order = useMutation({
    mutationFn: (input: DeliveryOrderInput) => api<{ id: string }>("/api/orders", input),
    onSuccess: ({ id }, input) => {
      if (readCart(cart.store.id)?.checkoutId === input.requestId) writeCart(cart.store.id, null);
      window.location.replace(`/commandes/${id}`);
    },
    onError: () => {
      submitting.current = false;
      void queryClient.invalidateQueries({ queryKey: ["cart-quote", quoteInput(cart)] });
    },
  });
  function confirm() {
    if (!picker.point || picker.locating || submitting.current) return;
    const current = readCart(cart.store.id);
    if (!current || JSON.stringify(quoteInput(current)) !== JSON.stringify(quoteInput(cart))) {
      setSubmitError(t("Votre panier a changé. Fermez cette fenêtre et vérifiez vos articles."));
      return;
    }
    const requestId = current.checkoutId ?? crypto.randomUUID();
    if (!current.checkoutId) writeCart(current.store.id, { ...current, checkoutId: requestId });
    setSubmitError(undefined);
    submitting.current = true;
    order.mutate({ ...quoteInput(current), requestId, expectedTotalMillimes: quote.totalMillimes, phone, location: picker.point });
  }

  return <dialog ref={dialog} aria-labelledby="checkout-title" onClose={onClose}
    onCancel={(event) => { if (submitting.current) event.preventDefault(); }}
    className={`fixed inset-0 m-auto w-[calc(100%_-_1rem)] overflow-hidden rounded-[24px] border bg-white text-foreground shadow-2xl backdrop:bg-[#132820]/65 ${step === "location" ? "max-w-[820px]" : "max-w-[480px]"}`}>
    <div className="flex max-h-[92dvh] flex-col">
      <header className="flex shrink-0 items-start justify-between gap-3 border-b px-5 py-3 sm:px-6">
        <div className="min-w-0">
          <h2 id="checkout-title" className="text-xl leading-tight font-extrabold tracking-tight">{t(titles[step])}</h2>
          <p className="mt-1 text-sm font-semibold break-words text-muted-foreground">{cart.store.name}</p>
        </div>
        <Button type="button" variant="outline" size="icon" className="size-11 rounded-full"
          aria-label={t("Fermer la livraison")} disabled={order.isPending} onClick={() => dialog.current?.close()}><X aria-hidden /></Button>
      </header>
      <div className="min-h-0 overflow-y-auto px-5 py-5 sm:px-6">
        {step === "login" && <LoginForm google={google} error={false} compact returnTo={checkoutPath(cart.store.slug)} />}
        {step === "profile" && user && <SignupForm initialRole="CLIENT" user={user} onComplete={(profile) => {
          setPhone(profile.phone ?? "");
          setStep("location");
        }} />}
        {step === "phone" && <form className="grid gap-4" noValidate onSubmit={(event) => {
          event.preventDefault();
          const parsed = phoneField.safeParse(phone);
          if (!parsed.success) {
            setPhoneError(parsed.error.issues[0]?.message);
            return;
          }
          setPhone(parsed.data);
          setStep("location");
        }}>
          <Field id="delivery-phone" label={t("Téléphone tunisien")} type="tel" autoComplete="tel" maxLength={30}
            value={phone} placeholder="+216 22 345 678" error={phoneError} onChange={(event) => {
              setPhone(event.currentTarget.value);
              setPhoneError(undefined);
            }} />
          <Submit busy={false}>{t("Continuer vers la carte")}{" "}<ArrowRight aria-hidden /></Submit>
        </form>}
        {step === "location" && <form id="delivery-point" className="grid gap-4" onSubmit={(event) => {
          event.preventDefault();
          confirm();
        }}>
          <LocationPicker picker={picker} maps={maps} useCommunityMap center={storePoint} />
          {picker.point && <p className="flex items-center gap-2 text-sm font-semibold text-primary">
            <MapPin size={16} aria-hidden />{" "}{t("Point sélectionné")}{" "}<span className="tabular-nums">{picker.point.lat.toFixed(6)}, {picker.point.lng.toFixed(6)}</span>
          </p>}
          <FormError message={submitError ?? order.error?.message} />
        </form>}
      </div>
      {step === "location" && <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t bg-white px-5 py-3 sm:px-6">
        <Button type="button" variant="ghost" className="min-h-11 rounded-full" disabled={order.isPending} onClick={() => setStep("phone")}>
          <ArrowLeft aria-hidden />{" "}{t("Modifier le téléphone")}</Button>
        <Button type="submit" form="delivery-point" className="min-h-11 flex-1 rounded-full font-bold sm:flex-none"
          disabled={!picker.point || picker.locating || order.isPending}>
          {order.isPending ? t("Enregistrement…") : t("Confirmer ma commande · {0}", formatMillimes(quote.totalMillimes))}
        </Button>
      </div>}
    </div>
  </dialog>;
}
