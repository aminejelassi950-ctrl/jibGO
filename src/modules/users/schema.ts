import { z } from "zod";

export const roles = ["CLIENT", "PROVIDER", "LIVREUR", "ADMIN"] as const;
export const statuses = ["ACTIVE", "SUSPENDED", "DISABLED"] as const;
export const approvals = ["PENDING", "APPROVED", "REJECTED", "REVOKED"] as const;
export const vehicles = ["MOTORCYCLE", "SCOOTER", "BICYCLE", "CAR"] as const;

export const nameField = z.string().trim().min(1, "Indiquez votre nom.").max(80);
export const phoneField = z.string().max(30).transform((value) => value.replace(/[\s().-]/g, ""))
  .pipe(z.string().regex(/^(?:\+216|00216)?[2-9]\d{7}$/, "Saisissez un numéro tunisien de 8 chiffres."))
  .transform((value) => `+216${value.slice(-8)}`);
export const emailField = z.email("Saisissez une adresse e-mail valide.").max(254);
export const normalizedEmail = z.string().trim().toLowerCase().pipe(emailField);

const identity = { firstName: nameField, lastName: nameField, phone: phoneField };
const consent = {
  acceptTerms: z.literal(true, "Acceptez les conditions d’utilisation."),
  acceptPrivacy: z.literal(true, "Acceptez la politique de confidentialité."),
};

export const accountType = z.enum(["CLIENT", "PROVIDER", "LIVREUR"]);
const businessName = z.string().trim().min(2, "Indiquez le nom de votre restaurant.").max(120);
export const vehicleType = z.enum(vehicles, "Choisissez un type de véhicule.");

export const professionalApplication = z.discriminatedUnion("role", [
  z.strictObject({ role: z.literal("PROVIDER"), businessName }),
  z.strictObject({ role: z.literal("LIVREUR"), vehicleType }),
]);

// Optional inputs keep the type suitable for a form that changes by account type.
export const newProfile = z.strictObject({
  ...identity, ...consent, role: accountType,
  businessName: z.string().trim().max(120).optional(),
  vehicleType: vehicleType.optional(),
});
export function checkAccountDetails(input: z.output<typeof newProfile>, ctx: z.RefinementCtx) {
  if (input.role === "PROVIDER" && !businessName.safeParse(input.businessName).success) {
    ctx.addIssue({ code: "custom", path: ["businessName"], message: "Indiquez le nom de votre restaurant." });
  }
  if (input.role === "LIVREUR" && !input.vehicleType) {
    ctx.addIssue({ code: "custom", path: ["vehicleType"], message: "Choisissez un type de véhicule." });
  }
}
export const onboardingSchema = newProfile.superRefine(checkAccountDetails);

export const profileUpdate = z.strictObject(identity);

export type ProfessionalApplication = z.output<typeof professionalApplication>;
export type ProfileUpdate = z.output<typeof profileUpdate>;
export type NewProfile = z.output<typeof onboardingSchema>;
