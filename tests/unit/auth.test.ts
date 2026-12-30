import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/modules/auth/password";
import { loginSchema, registerSchema } from "@/modules/auth/schema";
import { destination, hasRole } from "@/modules/authorization/policy";
import type { UserDto } from "@/modules/users/dto";

const registration = {
  email: "  ALICE@example.test ", password: "Passphrase-example-123", confirmation: "Passphrase-example-123",
  firstName: "Alice", lastName: "Test", phone: "00216 22 222 222", acceptTerms: true, acceptPrivacy: true, role: "CLIENT",
};
const client: UserDto = {
  id: "test", email: "client@example.test", firstName: "Alice", lastName: "Test", phone: "+21622222222", image: null,
  status: "ACTIVE", emailVerified: true, onboardingComplete: true, createdAt: new Date().toISOString(),
  roles: [{ role: "CLIENT", approval: "APPROVED" }], providerProfile: null, livreurProfile: null,
};

describe("registration validation", () => {
  it("normalizes input and preserves case-sensitive passwords", () => {
    expect(registerSchema.parse(registration)).toMatchObject({
      email: "alice@example.test", phone: "+21622222222", password: registration.password,
    });
    expect(loginSchema.parse({ email: registration.email, password: "  keep spaces  " }).password).toBe("  keep spaces  ");
  });

  it("requires long matching passwords and both consents", () => {
    for (const invalid of [{ password: "123" }, { confirmation: "different" }, { acceptPrivacy: false }, { acceptTerms: false }, { phone: "foo" }]) {
      expect(registerSchema.safeParse({ ...registration, ...invalid }).success).toBe(false);
    }
  });

  it("rejects administrator access, injected properties and missing professional details", () => {
    for (const invalid of [{ role: "ADMIN" }, { status: "ACTIVE" }, { role: "PROVIDER" }, { role: "LIVREUR" }]) {
      expect(registerSchema.safeParse({ ...registration, ...invalid }).success).toBe(false);
    }
    expect(registerSchema.safeParse({ ...registration, role: "LIVREUR", vehicleType: "BICYCLE" }).success).toBe(true);
  });
});

describe("password storage", () => {
  it("uses salted Argon2id and rejects a different password", async () => {
    const digest = await hashPassword(registration.password);
    expect(digest).toMatch(/^\$argon2id\$/);
    expect(await hashPassword(registration.password)).not.toBe(digest);
    expect(await verifyPassword(digest, registration.password)).toBe(true);
    expect(await verifyPassword(digest, registration.password.toLowerCase())).toBe(false);
  });
});

describe("role policies", () => {
  it("requires approval and a verified, complete, active account", () => {
    expect(hasRole(client, "CLIENT")).toBe(true);
    expect(hasRole({ ...client, status: "SUSPENDED" }, "CLIENT")).toBe(false);
    expect(hasRole({ ...client, emailVerified: false }, "CLIENT")).toBe(false);
    expect(hasRole({ ...client, onboardingComplete: false }, "CLIENT")).toBe(false);
    expect(hasRole({ ...client, roles: [{ role: "PROVIDER", approval: "PENDING" }] }, "PROVIDER")).toBe(false);
  });

  it("routes incomplete, pending, and multi-role users to the appropriate space", () => {
    expect(destination(client)).toBe("/");
    expect(destination({ ...client, roles: [{ role: "LIVREUR", approval: "APPROVED" }] })).toBe("/livreur/commandes");
    expect(destination({ ...client, onboardingComplete: false })).toBe("/onboarding");
    expect(destination({ ...client, roles: [...client.roles, { role: "LIVREUR", approval: "PENDING" }] })).toBe("/account");
    expect(destination({ ...client, roles: [...client.roles, { role: "PROVIDER", approval: "PENDING" }] })).toBe("/provider/dashboard");
    expect(destination({ ...client, roles: [{ role: "LIVREUR", approval: "APPROVED" }, { role: "ADMIN", approval: "APPROVED" }] })).toBe("/admin");
  });
});
