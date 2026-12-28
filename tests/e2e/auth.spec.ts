import { execFileSync } from "node:child_process";
import { readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { Client } from "pg";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const origin = "http://localhost:3107";
const run = process.env.JIBGO_E2E_RUN!;
const outbox = process.env.JIBGO_E2E_OUTBOX!;
const email = `client-${run}@jibgo.test`;
const applicant = `applicant-${run}@jibgo.test`;
const admin = `admin-${run}@jibgo.test`;
const password = "Brik-et-citron-773!";
const newPassword = "Brik-citron-renouvelé-884!";
const bootstrapPassword = `test-bootstrap-${run}`;

async function mailLink(to: string, action: string) {
  let result: string | undefined;
  await expect.poll(async () => {
    for (const file of await readdir(outbox).catch(() => [] as string[])) {
      const raw = await readFile(join(outbox, file), "utf8");
      try {
        const message: { to: string; text: string } = JSON.parse(raw);
        if (message.to !== to) continue;
        result = message.text.match(new RegExp(`${origin}/${action}#token=[a-f0-9]{64}`))?.[0];
        if (result) return true;
      } catch {
        // A just-created outbox file may still be in the process of writing.
      }
    }
    return false;
  }, { timeout: 15_000 }).toBe(true);
  return result!;
}

async function signIn(page: Page, who: string, secret: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(who);
  await page.getByLabel("Mot de passe", { exact: true }).fill(secret);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

const me = (request: APIRequestContext) => request.get("/api/users/me");
const sameOrigin = { Origin: origin };

test.beforeAll(async () => {
  const env = {
    ...process.env,
    DATABASE_URL: process.env.TEST_E2E_DATABASE_URL!,
    AUTH_URL: origin,
    AUTH_SECRET: process.env.JIBGO_E2E_SECRET!,
    APP_ENV: "local", MAIL_TRANSPORT: "file", MAIL_FROM: "test@jibgo.test", AUTH_GOOGLE_ID: "", AUTH_GOOGLE_SECRET: "",
    ADMIN_EMAIL: admin, ADMIN_PASSWORD: bootstrapPassword, ADMIN_FIRST_NAME: "Salma", ADMIN_LAST_NAME: "Gestion", ADMIN_PHONE: "22876543",
  };
  const bootstrap = () => execFileSync("pnpm", ["admin:bootstrap"], { env, encoding: "utf8", timeout: 20_000 });
  expect(bootstrap()).toContain("Administrator created.");
  expect(bootstrap()).toContain("Administrator already configured.");
  const request = await import("@playwright/test").then(({ request }) => request.newContext({ baseURL: origin }));
  try {
    const response = await request.post("/api/auth/register", {
      headers: sameOrigin, data: {
        firstName: "Nour", lastName: "Marsa", email: applicant, phone: "22555555", password, confirmation: password,
        acceptTerms: true, acceptPrivacy: true, role: "CLIENT",
      },
    });
    expect(response.status()).toBe(202);
    const link = new URL(await mailLink(applicant, "verify-email"));
    const token = new URLSearchParams(link.hash.slice(1)).get("token");
    const verification = await request.post("/api/auth/verify-email", { headers: sameOrigin, data: { token, password } });
    expect(verification.status()).toBe(200);
  } finally {
    await request.dispose();
  }
});

test.afterAll(async () => {
  const client = new Client({ connectionString: process.env.TEST_E2E_DATABASE_URL });
  await client.connect();
  try {
    await client.query('DELETE FROM "AuditLog" WHERE "targetId" IN (SELECT id FROM "User" WHERE email = ANY($1))', [[email, admin, applicant]]);
    await client.query('DELETE FROM "VerificationToken" WHERE identifier = ANY($1)', [[email, applicant]]);
    await client.query('DELETE FROM "User" WHERE email = ANY($1)', [[email, admin, applicant]]);
  } finally {
    await client.end();
    await rm(outbox, { recursive: true, force: true });
  }
});

test("registers, verifies, logs in, owns the profile, resets, and revokes sessions on logout", async ({ page, browser }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("à votre porte");
  const adminApi = await page.request.get("/api/admin/users");
  expect(adminApi.status()).toBe(401);
  const protectedPage = await page.request.get("/account", { maxRedirects: 0 });
  expect(protectedPage.status()).toBe(307);
  expect(protectedPage.headers().location).toBe("/login");

  await page.getByRole("link", { name: "Créer mon compte" }).click();
  await page.getByLabel("Prénom").fill("Keïssa");
  await page.getByLabel("Nom", { exact: true }).fill("Marsa");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Téléphone tunisien").fill("22345678");
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByLabel("Confirmer le mot de passe").fill(password);
  await page.getByRole("checkbox", { name: /conditions/ }).check();
  await page.getByRole("checkbox", { name: /confidentialité/ }).check();
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByRole("heading", { name: "Consultez votre boîte e-mail" })).toBeVisible();

  const duplicate = await page.request.post("/api/auth/register", {
    headers: sameOrigin, data: {
      firstName: "Doublon", lastName: "Marsa", email, phone: "22345678", password, confirmation: password,
      acceptTerms: true, acceptPrivacy: true, role: "CLIENT",
    },
  });
  expect(duplicate.status()).toBe(202);

  await signIn(page, email, password);
  await expect(page.getByText(/Connexion impossible/)).toBeVisible();
  await page.goto(await mailLink(email, "verify-email"));
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Vérifier mon e-mail" }).click();
  await expect(page.getByRole("status").getByText("Votre adresse e-mail est vérifiée.")).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");

  await signIn(page, email, password);
  await expect(page).toHaveURL(/\/client\/dashboard$/);
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Mon profil" })).toHaveAttribute("href", "/account");
  await header.getByRole("link", { name: "JIBGO, accueil" }).click();
  await expect(header.getByRole("link", { name: "Mon profil" })).toContainText("KM");
  await expect(header.getByRole("link", { name: "Connexion" })).toHaveCount(0);
  await expect(page.locator("a[href^='/register']")).toHaveCount(0);
  await header.getByRole("link", { name: "Panier", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mes paniers" })).toBeVisible();
  await expect(page.getByText("Vos paniers sont vides.")).toBeVisible();
  await page.evaluate(() => {
    const item = { productId: "ccarttestitem", name: "Produit de test", quantity: 1, sellingPriceMillimes: 1_000 };
    for (const store of [{ id: "ccarttestshopone", slug: "boutique-test", name: "Boutique de test" },
      { id: "ccarttestshoptwo", slug: "restaurant-test", name: "Restaurant de test" }]) {
      localStorage.setItem(`jibgo.cart.v2:${store.id}`, JSON.stringify({ store, items: [item] }));
    }
    window.dispatchEvent(new Event("jibgo:cart"));
  });
  await expect(header.getByRole("link", { name: "Panier, 2 articles" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Boutique de test/ })).toHaveAttribute("href", "/commerces/boutique-test#panier");
  await expect(page.getByRole("link", { name: /Restaurant de test/ })).toHaveAttribute("href", "/commerces/restaurant-test#panier");

  for (const path of ["/login", "/register?role=PROVIDER"]) {
    const response = await page.request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toBe("/account");
  }
  const signedInRegistration = await page.request.post("/api/auth/register", {
    headers: sameOrigin, data: {
      firstName: "Autre", lastName: "Marsa", email, phone: "22345678", password, confirmation: password,
      acceptTerms: true, acceptPrivacy: true, role: "CLIENT",
    },
  });
  expect(signedInRegistration.status()).toBe(409);

  let profile = (await (await me(page.request)).json()).data;
  expect(profile).toMatchObject({ email, phone: "+21622345678", roles: [{ role: "CLIENT", approval: "APPROVED" }] });
  expect(profile).not.toHaveProperty("passwordHash");
  expect(profile).not.toHaveProperty("sessionVersion");
  expect((await page.request.get(`/api/admin/users/${profile.id}`)).status()).toBe(403);

  const roleEscalation = await page.request.post("/api/users/me/roles", { headers: sameOrigin, data: { role: "ADMIN" } });
  expect(roleEscalation.status()).toBe(400);
  const otherOwner = await page.request.patch("/api/users/me", {
    headers: sameOrigin, data: { id: "other-user", firstName: "Faux", lastName: "Compte", phone: "22888888" },
  });
  expect(otherOwner.status()).toBe(400);
  const crossOrigin = await page.request.patch("/api/users/me", {
    headers: { Origin: "https://other.example" }, data: { firstName: "Faux", lastName: "Compte", phone: "22888888" },
  });
  expect(crossOrigin.status()).toBe(403);

  await page.goto("/account");
  await page.getByLabel("Téléphone tunisien").fill("22888888");
  await page.getByRole("button", { name: "Enregistrer les modifications" }).click();
  await expect.poll(async () => (await (await me(page.request)).json()).data.phone).toBe("+21622888888");
  const oldContext = await browser.newContext({ storageState: await page.context().storageState(), baseURL: origin });
  await page.goto("/forgot-password");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByRole("button", { name: "Envoyer le lien de réinitialisation" }).click();
  await expect(page.getByText(/Si un compte éligible/)).toBeVisible();
  const reset = await mailLink(email, "reset-password");
  await page.goto(reset);
  await page.getByLabel("Nouveau mot de passe").fill(newPassword);
  await page.getByLabel("Confirmer le mot de passe").fill(newPassword);
  await page.getByRole("button", { name: "Enregistrer le mot de passe" }).click();
  await expect(page.getByText("Votre mot de passe a été modifié.")).toBeVisible();
  expect((await me(oldContext.request)).status()).toBe(401);
  await oldContext.close();
  expect((await page.request.post("/api/auth/reset-password", {
    headers: sameOrigin,
    data: { token: new URLSearchParams(new URL(reset).hash.slice(1)).get("token"), password, confirmation: password },
  })).status()).toBe(400);

  await signIn(page, email, newPassword);
  await expect(page).toHaveURL(/\/client\/dashboard$/);
  profile = (await (await me(page.request)).json()).data;
  expect(profile.phone).toBe("+21622888888");
  const signedOutContext = await browser.newContext({ storageState: await page.context().storageState(), baseURL: origin });
  await page.getByRole("button", { name: "Quitter" }).click();
  await expect(page).toHaveURL(`${origin}/`);
  await expect(header.getByRole("link", { name: "Mon profil" })).toHaveCount(0);
  await expect(header.getByRole("link", { name: "Connexion" })).toBeVisible();
  await expect(header.getByRole("link", { name: "Inscription" })).toBeVisible();
  expect((await me(signedOutContext.request)).status()).toBe(401);
  await signedOutContext.close();
});

test("approves and revokes a role, audits changes, and suspends an existing session", async ({ page, browser }) => {
  await signIn(page, applicant, password);
  await expect(page).toHaveURL(/\/client\/dashboard$/);
  await page.goto("/account");
  await page.getByLabel("Nom du restaurant").fill("La Table de Marsa");
  await page.getByRole("button", { name: "Envoyer la demande" }).click();
  await expect(page.getByText("En attente", { exact: true })).toBeVisible();

  await page.goto("/provider/dashboard");
  await expect(page.getByRole("heading", { name: "Accès réservé" })).toBeVisible();
  const context = await browser.newContext({ baseURL: origin });
  const adminPage = await context.newPage();
  await signIn(adminPage, admin, bootstrapPassword);
  await expect(adminPage).toHaveURL(/\/admin$/);
  await adminPage.goto("/admin/users");
  await adminPage.getByLabel("Rechercher").fill(applicant);
  await adminPage.getByRole("button", { name: "Rechercher" }).click();
  await adminPage.getByRole("link", { name: "Nour Marsa" }).click();
  await adminPage.getByRole("button", { name: "Approuver · Restaurant" }).click();
  await adminPage.getByRole("button", { name: "Confirmer" }).click();
  await expect(adminPage.getByRole("button", { name: "Révoquer · Restaurant" })).toBeVisible();

  await page.goto("/provider/dashboard");
  await expect(page.getByRole("heading", { name: "Espace restaurant" })).toBeVisible();
  await adminPage.getByRole("button", { name: "Révoquer · Restaurant" }).click();
  await adminPage.getByRole("button", { name: "Confirmer" }).click();
  await expect(adminPage.getByText("Révoqué", { exact: true })).toBeVisible();
  await page.goto("/provider/dashboard");
  await expect(page.getByRole("heading", { name: "Accès réservé" })).toBeVisible();

  await adminPage.getByRole("button", { name: "Suspendre le compte" }).click();
  await adminPage.getByRole("button", { name: "Confirmer" }).click();
  await expect(adminPage.getByText("Suspendu", { exact: true })).toBeVisible();
  expect((await me(page.request)).status()).toBe(401);
  await adminPage.goto("/admin/audit-logs");
  await expect(adminPage.getByText("Actif → Suspendu")).toBeVisible();
  await context.close();
});

test("picks a map point or permitted GPS location and saves it only on confirmation", async ({ page, context }) => {
  const locationApi = "/api/users/me/location";
  expect((await page.request.get(locationApi)).status()).toBe(401);
  await context.setGeolocation({ latitude: 36.875, longitude: 10.338, accuracy: 8 });
  await context.grantPermissions(["geolocation"], { origin });

  await page.route("https://maps.googleapis.com/maps/api/js?*", async (route) => {
    await route.fulfill({
      contentType: "application/javascript",
      body: `
        const ready = google.maps.__ib__;
        class TestMap {
          constructor(host, { center }) {
            this.host = host;
            this.panTo(center);
            const pin = document.createElement("button");
            pin.type = "button";
            pin.textContent = "Choisir un point de test";
            pin.onclick = () => this.click?.({ latLng: { toJSON: () => ({ lat: 36.8881, lng: 10.3321 }) } });
            host.append(pin);
          }
          panTo(point) { this.center = point; this.host.dataset.center = JSON.stringify(point); }
          getCenter() { return { toJSON: () => this.center }; }
          addListener(_name, callback) {
            this.click = callback;
            return { remove: () => { this.click = null; } };
          }
        }
        google.maps.importLibrary = async (name) => name === "maps"
          ? { Map: TestMap }
          : { AdvancedMarkerElement: class {} };
        ready();
      `,
    });
  });

  await signIn(page, admin, bootstrapPassword);
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/account");
  await page.getByRole("link", { name: "Choisir ma localisation" }).click();
  await expect(page).toHaveURL(/\/account\/location$/);
  const map = page.getByRole("region", { name: "Carte Google Maps" });
  const getSaved = async () => (await (await page.request.get(locationApi)).json()).data;

  await map.getByRole("button", { name: "Choisir un point de test" }).click();
  await expect(map).toHaveAttribute("data-center", '{"lat":36.8881,"lng":10.3321}');
  expect(await getSaved()).toBeNull();

  const geoButton = page.getByRole("button", { name: "Utiliser ma position actuelle" });
  await geoButton.click();
  await expect(page.getByText("Précision estimée à 8 m")).toBeVisible();
  await expect(map).toHaveAttribute("data-center", '{"lat":36.875,"lng":10.338}');
  expect(await getSaved()).toBeNull();
  await page.getByRole("button", { name: "Enregistrer la localisation" }).click();
  await expect.poll(getSaved).toEqual({ lat: 36.875, lng: 10.338 });

  const forbidden = await page.request.put(locationApi, {
    headers: { Origin: "https://other.example" }, data: { lat: 37, lng: 10 },
  });
  expect(forbidden.status()).toBe(403);
  const invalid = await page.request.put(locationApi, { headers: sameOrigin, data: { lat: 91, lng: 10 } });
  expect(invalid.status()).toBe(400);

  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_success, error) => {
      error?.({ code: 1 } as GeolocationPositionError);
    };
  });
  await page.reload();
  await expect(map).toHaveAttribute("data-center", '{"lat":36.875,"lng":10.338}');
  await geoButton.click();
  await expect(page.getByText("Autorisez l’accès à votre position dans le navigateur, puis réessayez.")).toBeVisible();
  expect(await getSaved()).toEqual({ lat: 36.875, lng: 10.338 });

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Supprimer la localisation" }).click();
  await expect.poll(getSaved).toBeNull();
});

test("provides an installable manifest and keeps private routes out of offline caches", async ({ page, context }) => {
  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ display: "standalone", start_url: "/", lang: "fr" });
  expect(manifest.icons).toContainEqual(expect.objectContaining({ purpose: "maskable" }));
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await page.goto("/login");
  const urls = await page.evaluate(async () => {
    const items = await (await caches.open("jibgo-public-v1")).keys();
    return items.map((item) => new URL(item.url).pathname).sort();
  });
  expect(urls).toEqual(["/jibgo-192.png", "/jibgo-512.png", "/jibgo-maskable.png", "/jibgo.svg", "/offline.html"]);
  await context.setOffline(true);
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Vous êtes hors connexion." })).toBeVisible();
});
