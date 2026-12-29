"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn, getCsrfToken } from "next-auth/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, Bike, ShoppingBag, Store } from "lucide-react";
import type { z } from "zod";
import { api } from "@/lib/http-client";
import { cn } from "@/lib/utils";
import { Field, FormError, FormTitle, selectClass, Submit } from "@/components/shared/form";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { forgotSchema, loginSchema, registerSchema, resetSchema, verifySchema } from "./schema";
import { onboardingSchema, vehicles } from "@/modules/users/schema";
import { vehicleLabels } from "@/modules/users/labels";
import type { UserDto } from "@/modules/users/dto";
import { destination } from "@/modules/authorization/policy";

const loginError = "Connexion impossible. Vérifiez vos identifiants et la validation de votre adresse e-mail.";
const primaryLink = "font-bold text-primary underline-offset-4 hover:underline";
const paired = "grid gap-4 sm:grid-cols-2";
const continueTo = "/account/continue";

function GoogleButton({ enabled, returnTo = continueTo }: { enabled: boolean; returnTo?: string }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function connect() {
    setPending(true);
    setError("");
    try {
      await signIn("google", { redirectTo: returnTo });
    } catch {
      setError("Connexion Google indisponible. Réessayez dans quelques instants.");
    } finally {
      setPending(false);
    }
  }
  return <div className="grid gap-3">
    <Button type="button" variant="outline" onClick={connect} disabled={!enabled || pending} className="h-11 w-full rounded-full border-input bg-white font-bold hover:bg-muted">
      <Image src="/google-g.png" width={18} height={18} alt="" className="size-[18px] shrink-0 object-contain" unoptimized />
      Continuer avec Google
    </Button>
    {!enabled && <p className="text-center text-xs text-muted-foreground">Connexion Google indisponible.</p>}
    <FormError message={error} />
    <div className="flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">ou par e-mail</div>
  </div>;
}

export function LoginForm({ google, error, returnTo, compact }: { google: boolean; error: boolean; returnTo?: string; compact?: boolean }) {
  const form = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });
  const mutation = useMutation({
    async mutationFn({ email, password }: z.output<typeof loginSchema>) {
      const csrfToken = await getCsrfToken();
      const response = await fetch("/api/auth/callback/credentials", {
        method: "POST", headers: { "X-Auth-Return-Redirect": "1" },
        body: new URLSearchParams({ email, password, csrfToken: csrfToken ?? "", callbackUrl: returnTo ?? continueTo }),
      });
      if (response.status === 429) throw new Error("Trop de tentatives. Veuillez réessayer dans quelques minutes.");
      const result = await response.json();
      if (!response.ok || !result.url || new URL(result.url, window.location.origin).searchParams.has("error")) {
        throw new Error(loginError);
      }
      window.location.replace(returnTo ?? continueTo);
    },
  });
  return <>
    {!compact && <FormTitle title="Bon retour !">Connectez-vous à votre espace JIBGO.</FormTitle>}
    <div className="grid gap-5">
      <GoogleButton enabled={google} returnTo={returnTo} />
      <form noValidate onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="grid gap-4">
        <Field id="email" label="Adresse e-mail" type="email" autoComplete="username" placeholder="vous@exemple.tn" error={form.formState.errors.email?.message} {...form.register("email")} />
        <Field id="password" label="Mot de passe" type="password" autoComplete="current-password" error={form.formState.errors.password?.message} {...form.register("password")} />
        <Link href="/forgot-password" className={`justify-self-end text-sm ${primaryLink}`}>Mot de passe oublié ?</Link>
        <FormError message={mutation.error?.message ?? (error ? loginError : undefined)} />
        <Submit busy={mutation.isPending} className="w-full">Se connecter <ArrowRight aria-hidden /></Submit>
      </form>
      <p className="text-center text-sm text-muted-foreground">Vous découvrez JIBGO ? <Link href={returnTo ? { pathname: "/register", query: { retour: returnTo } } : "/register"} className={primaryLink}>Créer un compte</Link></p>
    </div>
  </>;
}

type AccountRole = z.input<typeof onboardingSchema>["role"];
const options = [
  { role: "CLIENT", label: "Client", icon: ShoppingBag },
  { role: "PROVIDER", label: "Restaurant", icon: Store },
  { role: "LIVREUR", label: "Livreur", icon: Bike },
] as const;

export function SignupForm({ google, initialRole, user, returnTo, onComplete }: {
  google?: boolean;
  initialRole: AccountRole;
  user?: Pick<UserDto, "firstName" | "lastName" | "phone">;
  returnTo?: string;
  onComplete?: (user: UserDto) => void;
}) {
  const router = useRouter();
  const registerMode = !user;
  const schema = registerMode ? registerSchema : onboardingSchema;
  type Signup = z.input<typeof registerSchema>;
  const [role, setRole] = useState(initialRole);
  const form = useForm<Signup>({
    shouldUnregister: true,
    defaultValues: {
      role: initialRole, firstName: user?.firstName ?? "", lastName: user?.lastName ?? "",
      phone: user?.phone ?? "", email: "", password: "", confirmation: "",
    },
  });
  const mutation = useMutation({
    async mutationFn(input: Signup | z.output<typeof onboardingSchema>) {
      if (registerMode) return api<{ message: string }>("/api/auth/register", input);
      const updated = await api<UserDto>("/api/users/me", input, "PATCH");
      toast.success("Votre profil est prêt.");
      if (onComplete) onComplete(updated);
      else if (destination(updated) === "/") {
        // Reapply the homepage document permissions for the location picker.
        window.location.replace("/");
        return null;
      } else router.replace(destination(updated));
      router.refresh();
      return null;
    },
  });
  const validateAndSubmit = form.handleSubmit((values) => {
    const parsed = schema.safeParse(values);
    if (parsed.success) {
      mutation.mutate(parsed.data);
      return;
    }
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as keyof Signup | undefined;
      if (field) form.setError(field, { message: issue.message });
      else form.setError("root", { message: issue.message });
    }
  });
  const { errors } = form.formState;
  const loginHref = returnTo ? { pathname: "/login", query: { retour: returnTo } } : "/login";

  if (registerMode && mutation.data) return <>
    <FormTitle title="Consultez votre boîte e-mail">{mutation.data.message}</FormTitle>
    <p className="mb-5 text-sm text-muted-foreground">Un compte existe déjà à cette adresse ? Utilisez la connexion ou la réinitialisation du mot de passe.</p>
    <Button asChild className="min-h-11 rounded-full px-5"><Link href={loginHref}>Retour à la connexion</Link></Button>
  </>;

  return <>
    {!onComplete && <FormTitle title={registerMode ? "Créer mon compte" : "Complétez votre profil"}>
      {registerMode ? "Choisissez l’espace que vous souhaitez rejoindre." : "Renseignez vos coordonnées et choisissez votre espace."}
    </FormTitle>}
    <form noValidate onSubmit={validateAndSubmit} className="grid gap-4">
      {onComplete ? <input type="hidden" {...form.register("role")} value="CLIENT" /> : <fieldset>
        <legend className="mb-2 text-sm font-bold">Type de compte</legend>
        <div className="grid grid-cols-3 gap-2">
          {options.map(({ role: value, label, icon: Icon }) => <label key={value} className="relative">
            <input type="radio" value={value} className="peer sr-only" {...form.register("role", { onChange: () => setRole(value) })} />
            <span className={cn("flex min-h-[72px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-1 text-xs font-bold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring sm:text-sm",
              role === value && "border-primary bg-[#e8f5ef] text-primary")}>
              <Icon size={20} aria-hidden />{label}
            </span>
          </label>)}
        </div>
      </fieldset>}
      <div className={paired}>
        <Field id="firstName" label="Prénom" autoComplete="given-name" error={errors.firstName?.message} {...form.register("firstName")} />
        <Field id="lastName" label="Nom" autoComplete="family-name" error={errors.lastName?.message} {...form.register("lastName")} />
      </div>
      {registerMode && <Field id="email" label="Adresse e-mail" type="email" autoComplete="email" error={errors.email?.message} {...form.register("email")} />}
      <Field id="phone" label="Téléphone tunisien" type="tel" autoComplete="tel" placeholder="+216 22 345 678" error={errors.phone?.message} {...form.register("phone")} />
      {role === "PROVIDER" && <Field id="businessName" label="Nom du restaurant" autoComplete="organization" error={errors.businessName?.message} {...form.register("businessName")} />}
      {role === "LIVREUR" && <div className="grid gap-1.5">
        <Label htmlFor="vehicleType" className="font-bold">Type de véhicule</Label>
        <select id="vehicleType" className={selectClass} aria-invalid={Boolean(errors.vehicleType)} aria-describedby={errors.vehicleType && "vehicle-error"} {...form.register("vehicleType")}>
          <option value="">Choisir un véhicule</option>
          {vehicles.map((vehicle) => <option value={vehicle} key={vehicle}>{vehicleLabels[vehicle]}</option>)}
        </select>
        {errors.vehicleType && <p id="vehicle-error" className="text-sm text-destructive">{errors.vehicleType.message}</p>}
      </div>}
      {registerMode && <div className={paired}>
        <Field id="password" label="Mot de passe" type="password" autoComplete="new-password" placeholder="12 caractères minimum" error={errors.password?.message} {...form.register("password")} />
        <Field id="confirmation" label="Confirmer le mot de passe" type="password" autoComplete="new-password" error={errors.confirmation?.message} {...form.register("confirmation")} />
      </div>}
      <div className="grid gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" className="size-4 accent-primary" aria-describedby={errors.acceptTerms && "terms-error"} {...form.register("acceptTerms")} />
          <span>J’accepte les <Link href="/conditions" target="_blank" className={primaryLink}>conditions d’utilisation</Link>.</span>
        </label>
        {errors.acceptTerms && <p id="terms-error" className="text-destructive">{errors.acceptTerms.message}</p>}
        <label className="flex items-center gap-2">
          <input type="checkbox" className="size-4 accent-primary" aria-describedby={errors.acceptPrivacy && "privacy-error"} {...form.register("acceptPrivacy")} />
          <span>J’accepte la <Link href="/confidentialite" target="_blank" className={primaryLink}>politique de confidentialité</Link>.</span>
        </label>
        {errors.acceptPrivacy && <p id="privacy-error" className="text-destructive">{errors.acceptPrivacy.message}</p>}
      </div>
      <FormError message={mutation.error?.message ?? errors.root?.message} />
      <Submit busy={mutation.isPending} className="w-full">{registerMode ? "Créer mon compte" : onComplete ? "Continuer vers la livraison" : "Enregistrer mon profil"} <ArrowRight aria-hidden /></Submit>
    </form>
    {registerMode && <div className="mt-5 grid gap-4">
      <GoogleButton enabled={Boolean(google)} returnTo={returnTo} />
      <p className="text-center text-sm text-muted-foreground">Vous avez déjà un compte ? <Link href={loginHref} className={primaryLink}>Se connecter</Link></p>
    </div>}
  </>;
}

export function ForgotForm() {
  const form = useForm({ resolver: zodResolver(forgotSchema) });
  const mutation = useMutation({ mutationFn: (input: z.output<typeof forgotSchema>) => api<{ message: string }>("/api/auth/forgot-password", input) });
  return <>
    <FormTitle title="Mot de passe oublié ?">Indiquez l’adresse associée à votre compte.</FormTitle>
    {mutation.data
      ? <p role="status" className="mb-5 rounded-xl bg-[#e8f5ef] p-4 text-sm">{mutation.data.message}</p>
      : <form noValidate onSubmit={form.handleSubmit((data) => mutation.mutate(data))} className="mb-5 grid gap-4">
          <Field id="email" label="Adresse e-mail" type="email" autoComplete="email" error={form.formState.errors.email?.message} {...form.register("email")} />
          <FormError message={mutation.error?.message} />
          <Submit busy={mutation.isPending}>Envoyer le lien de réinitialisation</Submit>
        </form>}
    <Link href="/login" className={`text-sm ${primaryLink}`}>Retour à la connexion</Link>
  </>;
}

function useLinkToken() {
  const [token, setToken] = useState("");
  // Strip the fragment immediately after reading it. It never goes to the server.
  const readToken = (element: HTMLElement | null) => {
    if (!element || token) return;
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (value) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
      setToken(value);
    }
  };
  return { token, readToken };
}

export function TokenForm({ mode }: { mode: "reset-password" | "verify-email" }) {
  const { token, readToken } = useLinkToken();
  const verify = mode === "verify-email";
  type Input = z.input<typeof resetSchema>;
  const form = useForm<Omit<Input, "token">>({ shouldUnregister: true });
  const mutation = useMutation({
    mutationFn: (input: Omit<Input, "token">) => {
      const parsed = (verify ? verifySchema : resetSchema).parse({ ...input, token });
      return api<{ message: string }>(`/api/auth/${mode}`, parsed);
    },
  });

  const submit = form.handleSubmit((input) => {
    const parsed = (verify ? verifySchema : resetSchema).safeParse({ ...input, token });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] === "confirmation" ? "confirmation" : issue.path[0] === "password" ? "password" : "root";
        form.setError(key, { message: issue.message });
      }
      return;
    }
    mutation.mutate(input);
  });

  return <div ref={readToken}>
    <FormTitle title={verify ? "Vérifiez votre adresse" : "Nouveau mot de passe"}>
      {verify ? "Confirmez le mot de passe choisi lors de votre inscription." : "Choisissez un nouveau mot de passe pour votre compte."}
    </FormTitle>
    {mutation.data ? <p role="status" className="mb-5 rounded-xl bg-[#e8f5ef] p-4 text-sm">{mutation.data.message}</p>
      : token ? <form noValidate onSubmit={submit} className="mb-5 grid gap-4">
        <Field id="password" label={verify ? "Mot de passe" : "Nouveau mot de passe"} type="password"
          autoComplete={verify ? "current-password" : "new-password"} error={form.formState.errors.password?.message} {...form.register("password")} />
        {!verify && <Field id="confirmation" label="Confirmer le mot de passe" type="password" autoComplete="new-password"
          error={form.formState.errors.confirmation?.message} {...form.register("confirmation")} />}
        <FormError message={mutation.error?.message ?? form.formState.errors.root?.message} />
        <Submit busy={mutation.isPending}>{verify ? "Vérifier mon e-mail" : "Enregistrer le mot de passe"}</Submit>
      </form> : <p className="mb-5 text-sm text-muted-foreground">Ouvrez le lien envoyé par e-mail ou <Link href="/forgot-password" className={primaryLink}>demandez un nouveau lien</Link>.</p>}
    <Link href="/login" className={`text-sm ${primaryLink}`}>Retour à la connexion</Link>
  </div>;
}
