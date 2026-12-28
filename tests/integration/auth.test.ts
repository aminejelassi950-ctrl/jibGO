import { createHash, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { authenticate, issuePasswordReset, register, resetPassword, verifyEmail } from "@/modules/auth/service";
import { changeRole, changeStatus, listAudit, listUsers } from "@/modules/admin/service";
import { googleIdentity } from "@/modules/auth/google";
import { limit } from "@/modules/auth/rate-limit";
import { hasRole } from "@/modules/authorization/policy";
import { submitApplication, updateProfile } from "@/modules/users/service";
import type { z } from "zod";
import type { registerSchema } from "@/modules/auth/schema";

const url = process.env.TEST_DATABASE_URL;
const batch = randomUUID();
const emails = new Set<string>();
const password = "Gourmand-le-jour-423";
const replacement = "Nouvelle-phrase-9876";

beforeAll(() => {
  if (!url) return;
  if (!new URL(url).pathname.endsWith("_test")) throw new Error("TEST_DATABASE_URL must end with _test");
  Object.assign(process.env, {
    DATABASE_URL: url, AUTH_URL: "http://localhost:3107", APP_ENV: "local",
    AUTH_SECRET: randomUUID(), MAIL_TRANSPORT: "file", MAIL_FROM: "mail@jibgo.test",
    AUTH_GOOGLE_ID: "", AUTH_GOOGLE_SECRET: "",
  });
});

afterAll(async () => {
  if (!url || emails.size === 0) return;
  const database = db();
  const victims = await database.user.findMany({ where: { email: { in: [...emails] } }, select: { id: true } });
  await database.auditLog.deleteMany({ where: { targetId: { in: victims.map(({ id }) => id) } } });
  await database.verificationToken.deleteMany({ where: { identifier: { in: [...emails] } } });
  await database.user.deleteMany({ where: { email: { in: [...emails] } } });
  await database.$disconnect();
});

function registration(key: string, extra: Partial<z.output<typeof registerSchema>> = {}): z.output<typeof registerSchema> {
  const email = `${key}-${batch}@jibgo.test`;
  emails.add(email);
  return {
    email, password, confirmation: password, firstName: "Sabrine", lastName: key, phone: "+21622412341",
    acceptTerms: true, acceptPrivacy: true, role: "CLIENT", ...extra,
  };
}

async function createVerified(input: z.output<typeof registerSchema>) {
  const token = await register(input);
  if (!token) throw new Error("Expected verification token");
  await verifyEmail({ token, password });
  const user = await authenticate(input.email, password);
  if (!user) throw new Error("Expected authenticated account");
  return user;
}

describe.skipIf(!url)("PostgreSQL authentication and administrative workflows", () => {
  it("persists one user for concurrent duplicate registrations, verifies ownership and authenticates", async () => {
    const input = registration("duplicate", { role: "PROVIDER", businessName: "La Table" });
    const tokens = await Promise.all([register(input), register({ ...input, firstName: "Duplicate" })]);
    expect(tokens.filter(Boolean)).toHaveLength(1);
    expect(await authenticate(input.email, password)).toBeNull();
    const token = tokens.find((value): value is string => value !== null)!;
    const stored = await db().verificationToken.findUnique({ where: { identifier: input.email } });
    expect(stored?.token).toBe(createHash("sha256").update(token).digest("hex"));
    await expect(verifyEmail({ token, password: replacement })).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    await verifyEmail({ token, password });
    await expect(verifyEmail({ token, password })).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    expect(await authenticate(input.email, replacement)).toBeNull();
    expect(await authenticate(input.email, password)).toMatchObject({ email: input.email });
    expect(await db().userRole.findMany({ where: { user: { email: input.email } } })).toEqual(expect.arrayContaining([
      expect.objectContaining({ role: "CLIENT", approval: "APPROVED" }),
      expect.objectContaining({ role: "PROVIDER", approval: "PENDING" }),
    ]));
  });

  it("expires tokens, invalidates superseded tokens and accepts exactly one concurrent reset", async () => {
    const user = await createVerified(registration("reset"));
    const expired = (await issuePasswordReset(user.email))!;
    await db().passwordResetToken.update({ where: { userId: user.id }, data: { expiresAt: new Date(0) } });
    await expect(resetPassword(expired, replacement)).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    const superseded = await issuePasswordReset(user.email);
    const current = await issuePasswordReset(user.email);
    await expect(resetPassword(superseded!, replacement)).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    const attempts = await Promise.allSettled([resetPassword(current!, replacement), resetPassword(current!, replacement)]);
    expect(attempts.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await authenticate(user.email, password)).toBeNull();
    expect(await authenticate(user.email, replacement)).toMatchObject({ sessionVersion: 1 });
    expect(await issuePasswordReset("absent@example.test")).toBeNull();
  });

  it("discards provisional profile information when the real mailbox owner recovers a signup", async () => {
    const input = registration("recovery", { role: "LIVREUR", vehicleType: "CAR" });
    const original = (await register(input))!;
    await resetPassword((await issuePasswordReset(input.email))!, replacement);
    await expect(verifyEmail({ token: original, password })).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    const user = (await authenticate(input.email, replacement))!;
    const dto = await updateProfile(user.id, { ...input, firstName: "Mariam", role: "CLIENT" });
    expect(dto).toMatchObject({ firstName: "Mariam", livreurProfile: null, roles: [{ role: "CLIENT", approval: "APPROVED" }] });
  });

  it("checks Google claims, stores only the provider identity, and prevents account linking", async () => {
    const input = registration("google");
    const google = googleIdentity();
    const verified = { sub: batch, email: input.email.toUpperCase(), email_verified: true, given_name: "Salma" };

    expect(await google.accept({ ...verified, email_verified: false }, batch)).toBe(false);
    expect(await google.accept(verified, "different-subject")).toBe(false);
    await expect(google.createUser({})).rejects.toThrow("Missing verified Google identity");
    expect(await google.accept(verified, batch)).toBe(true);
    const user = await google.createUser({ name: "Salma Marsa" });
    expect(user).toMatchObject({ email: input.email, firstName: "Salma", passwordHash: null, termsAcceptedAt: null });
    const identity = { userId: user.id, provider: "google", providerAccountId: batch };
    await expect(google.linkAccount(identity)).resolves.toBeUndefined();
    const credentialsUser = await createVerified(registration("existing-credentials"));
    await expect(google.linkAccount({ ...identity, userId: credentialsUser.id })).rejects.toThrow("Cannot link an existing account");
    const opts = { ...verified, sub: batch + "-different", email: credentialsUser.email };
    const collision = googleIdentity();
    expect(await collision.accept(opts, opts.sub)).toBe(true);
    await expect(collision.createUser({})).rejects.toMatchObject({ code: "P2002" });

    const onboarded = await updateProfile(user.id, { ...input, role: "LIVREUR", vehicleType: "BICYCLE" });
    expect(onboarded.roles).toContainEqual({ role: "LIVREUR", approval: "PENDING" });
    await db().user.update({ where: { id: user.id }, data: { status: "SUSPENDED" } });
    expect(await googleIdentity().accept(verified, batch)).toBe(false);
  });

  it("enforces identity rate limits without applying them to unrelated accounts", async () => {
    const request = new Request("http://localhost:3107");
    for (let attempt = 0; attempt < 10; attempt++) await limit("login", request, batch);
    await expect(limit("login", request, batch)).rejects.toMatchObject({ status: 429, retryAfter: expect.any(Number) });
    await expect(limit("login", request, batch + "-other")).resolves.toBeUndefined();
  });

  it("audits professional transitions, denies suspended sign-in and protects the last admin under concurrency", async () => {
    const founder = await createVerified(registration("founder"));
    const colleague = await createVerified(registration("colleague"));
    const applicant = await createVerified(registration("applicant"));
    await expect(changeStatus(applicant.id, applicant.id, "SUSPENDED")).rejects.toMatchObject({ status: 403 });
    await db().userRole.createMany({ data: [founder, colleague].map(({ id }) => ({ userId: id, role: "ADMIN", approval: "APPROVED" })) });
    const application = await submitApplication(applicant.id, { role: "PROVIDER", businessName: "Dar JIBGO" });
    expect(hasRole(application, "PROVIDER")).toBe(false);
    expect((await listUsers({ q: applicant.email, role: "CLIENT", approval: "PENDING", page: 1, size: 20 })).total).toBe(0);
    expect((await listUsers({ q: applicant.email, role: "PROVIDER", approval: "PENDING", page: 1, size: 20 })).total).toBe(1);
    const approved = await changeRole(founder.id, applicant.id, { role: "PROVIDER", approval: "APPROVED" });
    expect(hasRole(approved, "PROVIDER")).toBe(true);
    expect(hasRole(await changeRole(founder.id, applicant.id, { role: "PROVIDER", approval: "REVOKED" }), "PROVIDER")).toBe(false);
    await submitApplication(applicant.id, { role: "LIVREUR", vehicleType: "SCOOTER" });
    const rejected = await changeRole(founder.id, applicant.id, { role: "LIVREUR", approval: "REJECTED" });
    expect(rejected.roles).toContainEqual({ role: "LIVREUR", approval: "REJECTED" });
    await changeStatus(founder.id, applicant.id, "SUSPENDED");
    expect(await authenticate(applicant.email, password)).toBeNull();
    expect((await listAudit({ page: 1, size: 10 }, applicant.id)).total).toBe(6);

    const mutations = await Promise.allSettled([
      changeStatus(founder.id, founder.id, "SUSPENDED"),
      changeStatus(colleague.id, colleague.id, "SUSPENDED"),
    ]);
    expect(mutations.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
  });
});
