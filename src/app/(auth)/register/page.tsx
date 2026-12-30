import { redirect } from "next/navigation";
import { redirectSignedInUser } from "@/modules/authorization/pages";
import { validCheckoutPath } from "@/modules/cart/paths";
import { accountType } from "@/modules/users/schema";
import { signupPath } from "@/modules/auth/signup-paths";

export default async function Register({ searchParams }: { searchParams: Promise<{ role?: string; retour?: string }> }) {
  await redirectSignedInUser();
  const params = await searchParams;
  const parsed = accountType.safeParse(params.role);
  const role = parsed.success ? parsed.data : "CLIENT";
  const returnTo = role === "CLIENT" ? validCheckoutPath(params.retour) : undefined;
  redirect(signupPath(role) + (returnTo ? `?retour=${encodeURIComponent(returnTo)}` : ""));
}
