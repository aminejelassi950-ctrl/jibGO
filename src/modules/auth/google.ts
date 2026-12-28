import { z } from "zod";
import { db } from "@/lib/db";
import { nameField, normalizedEmail } from "@/modules/users/schema";

const claims = z.object({
  sub: z.string().min(1).max(255),
  email: normalizedEmail,
  email_verified: z.literal(true),
  given_name: z.unknown().optional(),
  family_name: z.unknown().optional(),
});

export function googleIdentity() {
  let verified: z.output<typeof claims> | undefined;

  return {
    async accept(profile: unknown, accountId: string) {
      verified = undefined;
      const result = claims.safeParse(profile);
      if (!result.success || result.data.sub !== accountId) return false;
      const existing = await db().account.findUnique({
        where: { provider_providerAccountId: { provider: "google", providerAccountId: accountId } },
        select: { user: { select: { status: true } } },
      });
      if (existing) return existing.user.status === "ACTIVE";
      verified = result.data;
      return true;
    },
    async createUser(input: { name?: string | null; image?: string | null }) {
      if (!verified) throw new Error("Missing verified Google identity");
      return db().user.create({
        data: {
          email: verified.email, emailVerified: new Date(), name: input.name, image: input.image,
          firstName: nameField.safeParse(verified.given_name).data,
          lastName: nameField.safeParse(verified.family_name).data,
          accounts: { create: { provider: "google", providerAccountId: verified.sub, type: "oidc" } },
        },
      });
    },
    async linkAccount({ userId, provider, providerAccountId }: { userId: string; provider: string; providerAccountId: string }) {
      // Creation commits the OAuth identity and user atomically. Existing users cannot add an identity here.
      const linked = await db().account.findUnique({
        where: { provider_providerAccountId: { provider, providerAccountId } },
      });
      if (linked?.userId !== userId) throw new Error("Cannot link an existing account");
    },
  };
}
