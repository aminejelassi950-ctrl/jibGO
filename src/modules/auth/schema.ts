import { z } from "zod";
import { newProfile, checkAccountDetails, normalizedEmail } from "@/modules/users/schema";

export const passwordField = z.string().min(12, "Utilisez au moins 12 caractères.").max(128, "Utilisez au plus 128 caractères.");
const existingPassword = z.string().min(1, "Indiquez votre mot de passe.").max(128);
const passwords = { password: passwordField, confirmation: z.string().max(128) };
const passwordMatch = (input: { password: string; confirmation: string }, ctx: z.RefinementCtx) => {
  if (input.password !== input.confirmation) {
    ctx.addIssue({ code: "custom", path: ["confirmation"], message: "Les mots de passe ne correspondent pas." });
  }
};
const token = z.string().regex(/^[a-f0-9]{64}$/, "Ce lien est invalide ou a expiré.");

export const loginSchema = z.object({ email: normalizedEmail, password: existingPassword });
export const registerSchema = newProfile.extend({ email: normalizedEmail, ...passwords })
  .superRefine(checkAccountDetails).superRefine(passwordMatch);
export const forgotSchema = z.strictObject({ email: normalizedEmail });
export const resetSchema = z.strictObject({ token, ...passwords }).superRefine(passwordMatch);
export const verifySchema = z.strictObject({ token, password: existingPassword });
