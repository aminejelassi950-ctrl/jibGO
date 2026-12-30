import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { getEnv } from "@/config/env";
import { db } from "@/lib/db";
import { authenticate } from "@/modules/auth/service";
import { loginSchema } from "@/modules/auth/schema";
import { googleIdentity } from "@/modules/auth/google";
import { accountType } from "@/modules/users/schema";
import { validCheckoutPath } from "@/modules/cart/paths";

export const { auth, handlers } = NextAuth(() => {
  const env = getEnv();
  const prisma = db();
  const base = PrismaAdapter(prisma);
  const google = googleIdentity();

  const config: NextAuthConfig = {
    secret: env.AUTH_SECRET,
    trustHost: true,
    useSecureCookies: env.AUTH_URL.protocol === "https:",
    session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
    pages: { signIn: "/login", error: "/login" },
    logger: {
      error: (error) => {
        const category = "type" in error && typeof error.type === "string" ? error.type : "AuthError";
        if (category !== "CredentialsSignin") console.error("[auth] request_failed", category);
      },
      warn: () => console.warn("[auth] warning"),
      debug: () => {},
    },
    adapter: { ...base, createUser: google.createUser, linkAccount: google.linkAccount },
    providers: [
      Credentials({
        credentials: { email: { type: "email" }, password: { type: "password" } },
        async authorize(input) {
          const result = loginSchema.safeParse(input);
          if (!result.success) return null;
          const { email, password } = result.data;
          return authenticate(email, password);
        },
      }),
      ...(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET ? [
        Google({
          clientId: env.AUTH_GOOGLE_ID, clientSecret: env.AUTH_GOOGLE_SECRET,
          allowDangerousEmailAccountLinking: false,
          checks: ["pkce", "state", "nonce"],
          profile(profile) {
            return {
              id: profile.sub, email: profile.email?.trim().toLowerCase(), name: profile.name,
              image: profile.picture?.startsWith("https://") ? profile.picture : null,
            };
          },
        }),
      ] : []),
    ],
    events: {
      async signOut(message) {
        if ("token" in message && message.token?.sub && typeof message.token.sessionVersion === "number") {
          await prisma.user.updateMany({
            where: { id: message.token.sub, sessionVersion: message.token.sessionVersion },
            data: { sessionVersion: { increment: 1 } },
          });
        }
      },
    },
    callbacks: {
      async signIn({ account, profile }) {
        if (account?.provider === "credentials") return true;
        return account?.provider === "google" && google.accept(profile, account.providerAccountId);
      },
      async jwt({ token, user, account }) {
        if (!token.sub) return null;
        const state = await prisma.user.findUnique({
          where: { id: token.sub }, select: { status: true, emailVerified: true, sessionVersion: true },
        });
        if (!state?.emailVerified || state.status !== "ACTIVE") return null;
        if (account?.provider === "credentials") {
          if (user.sessionVersion !== state.sessionVersion) return null;
          token.sessionVersion = user.sessionVersion;
        } else if (account?.provider === "google") {
          token.sessionVersion = state.sessionVersion;
        } else if (token.sessionVersion !== state.sessionVersion) {
          return null;
        }
        return token;
      },
      session({ session, token }) {
        return { expires: session.expires, user: { id: token.sub ?? "" } };
      },
      redirect({ url }) {
        try {
          const target = new URL(url, env.AUTH_URL);
          if (target.origin === env.AUTH_URL.origin) {
            const checkout = validCheckoutPath(target.pathname + target.search);
            if (checkout) return new URL(checkout, env.AUTH_URL).href;
            if (target.pathname === "/account/continue") {
              const role = accountType.safeParse(target.searchParams.get("role"));
              return new URL(role.success ? `/account/continue?role=${role.data}` : "/account/continue", env.AUTH_URL).href;
            }
            if (["/account", "/login", "/"].includes(target.pathname)) {
              return new URL(target.pathname, env.AUTH_URL).href;
            }
          }
        } catch {
          // An invalid callback uses the account page.
        }
        return new URL("/account", env.AUTH_URL).href;
      },
    },
  };
  return config;
});
