import { frenchStorageState } from "./french-state";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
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
const secondCourier = `coursier-${run}@jibgo.test`;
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
    await client.query('DELETE FROM "AuditLog" WHERE "targetId" IN (SELECT id FROM "User" WHERE email = ANY($1))', [[email, admin, applicant, secondCourier]]);
    await client.query('DELETE FROM "VerificationToken" WHERE identifier = ANY($1)', [[email, applicant, secondCourier]]);
    await client.query('DELETE FROM "User" WHERE email = ANY($1)', [[email, admin, applicant, secondCourier]]);
  } finally {
    await client.end();
    await rm(outbox, { recursive: true, force: true });
  }
});

test("uses dedicated signup routes on a touch screen and honors legacy links", async ({ browser }) => {
  const context = await browser.newContext({ storageState: frenchStorageState, baseURL: origin, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    await page.goto("/register");
    await expect(page).toHaveURL(origin + "/register/client");
    await expect(page.locator('input[name="role"]')).toHaveValue("CLIENT");
    await expect(page.getByRole("radio")).toHaveCount(0);
    await expect(page.getByLabel("Nom du restaurant")).toHaveCount(0);
    await expect(page.getByLabel("Type de véhicule")).toHaveCount(0);
    await page.goto("/");
    await page.locator('a[href="/register/restaurant"]').tap();
    await expect(page).toHaveURL(origin + "/register/restaurant");
    await expect(page.getByRole("radio")).toHaveCount(0);
    await expect(page.getByLabel("Nom du restaurant")).toBeVisible();
    await page.goto("/");
    await page.locator('a[href="/register/livreur"]').tap();
    await expect(page).toHaveURL(origin + "/register/livreur");
    await expect(page.getByRole("radio")).toHaveCount(0);
    await expect(page.getByLabel("Type de véhicule")).toBeVisible();
    await expect(page.getByLabel("Nom du restaurant")).toHaveCount(0);
    await page.goto("/register?role=PROVIDER");
    await expect(page).toHaveURL(origin + "/register/restaurant");
    await expect(page.getByLabel("Nom du restaurant")).toBeVisible();
    await expect(page.locator('input[name="role"]')).toHaveValue("PROVIDER");
    expect((await page.request.get("/register/admin")).status()).toBe(404);
    // Exercise real form validation and serialized role; intercept submission to avoid creating extra accounts.
    for (const type of ["PROVIDER", "LIVREUR"] as const) {
      await page.goto(type === "PROVIDER" ? "/register/restaurant" : "/register/livreur");
      await page.getByLabel("Prénom").fill("Test");
      await page.getByLabel("Nom", { exact: true }).fill("Marsa");
      await page.getByLabel("Adresse e-mail").fill("test-route@jibgo.test");
      await page.getByLabel("Téléphone tunisien").fill("22345678");
      await page.getByLabel("Mot de passe", { exact: true }).fill(password);
      await page.getByLabel("Confirmer le mot de passe").fill(password);
      if (type === "PROVIDER") await page.getByLabel("Nom du restaurant").fill("Test restaurant");
      else await page.getByLabel("Type de véhicule").selectOption("SCOOTER");
      await page.getByRole("checkbox", { name: /conditions/ }).check();
      await page.getByRole("checkbox", { name: /confidentialité/ }).check();
      await page.route("**/api/auth/register", route => route.fulfill({status:202,json:{data:{message:"Inscription test"}}}));
      const requestPromise = page.waitForRequest(request => request.url().endsWith("/api/auth/register") && request.method() === "POST");
      await page.getByRole("button", { name: "Créer mon compte" }).click();
      const body = (await requestPromise).postDataJSON();
      expect(body.role).toBe(type);
      expect(body[type === "PROVIDER" ? "businessName" : "vehicleType"]).toBe(type === "PROVIDER" ? "Test restaurant" : "SCOOTER");
      expect(body).not.toHaveProperty(type === "PROVIDER" ? "vehicleType" : "businessName");
      await page.unroute("**/api/auth/register");
    }
  } finally {
    await context.close();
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
  await expect(page).toHaveURL(origin + "/");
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
  await expect(page.getByRole("link", { name: /Boutique de test/ })).toHaveAttribute("href", "/paniers/boutique-test");
  await expect(page.getByRole("link", { name: /Restaurant de test/ })).toHaveAttribute("href", "/paniers/restaurant-test");

  for (const path of ["/login", "/register?role=PROVIDER", "/register/restaurant", "/register/client", "/register/livreur"]) {
    const response = await page.request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toBe("/");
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
  await expect(page).toHaveURL(origin + "/");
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

test("edits one restaurant basket and places a single delivery after signing in", async ({ page, context, browser }) => {
  const slug = `livraison-test-${run}`;
  const suffix = run.replaceAll("-", "");
  const storeId = `cds${suffix}`;
  const productId = `cdp${suffix}`;
  const drinkId = `cdd${suffix}`;
  const client = new Client({ connectionString: process.env.TEST_E2E_DATABASE_URL });
  await client.connect();
  try {
    await client.query(
      'INSERT INTO "Store" (id, slug, name, type, published, logo) VALUES ($1, $2, $3, \'RESTAURANT\', true, $4)',
      [storeId, slug, "Livraison de test", "/catalog/mlewi-eljanoub/logo.webp"],
    );
    await client.query(
      `INSERT INTO "Product" (id, "storeId", slug, name, category, "sellingPriceMillimes", ingredients, "harissaDefault")
       VALUES ($1, $2, 'mlewi', 'Mlewi de livraison', 'Mlewis', 7500, ARRAY['Olives'], 50),
              ($3, $2, 'boisson', 'Boisson de livraison', 'Boissons', 1500, ARRAY[]::TEXT[], NULL)`,
      [productId, storeId, drinkId],
    );
    await context.setGeolocation({ latitude: 36.85372, longitude: 10.25989, accuracy: 10 });
    await context.grantPermissions(["geolocation"], { origin });
    await page.route("https://maps.googleapis.com/maps/api/js?*", (route) => route.abort());
    await page.goto(`/commerces/${slug}`);
    await page.getByRole("button", { name: "Ajouter Mlewi de livraison", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: /Ajouter au panier/ }).click();
    await page.getByRole("link", { name: "Ouvrir le panier" }).click();
    await expect(page).toHaveURL(`${origin}/paniers/${slug}`);

    const basket = page.getByRole("complementary", { name: "Panier" });
    await basket.getByRole("button", { name: "Modifier Mlewi de livraison" }).click();
    const editor = page.getByRole("dialog", { name: "Mlewi de livraison" });
    await editor.getByRole("checkbox", { name: "Olives" }).uncheck();
    await editor.getByRole("slider", { name: "Harissa" }).press("Home");
    await editor.getByRole("button", { name: "Augmenter la quantité" }).click();
    await editor.getByRole("button", { name: /Enregistrer/ }).click();
    await expect(basket.getByText("Sans Olives")).toBeVisible();
    await basket.getByText("Ajouter une boisson", { exact: true }).click();
    await basket.getByRole("button", { name: "Ajouter Boisson de livraison au panier" }).click();
    await expect(basket.locator("dl").getByText("20,000 DT", { exact: true })).toBeVisible();

    await basket.getByRole("button", { name: "Continuer vers la livraison" }).click();
    const login = page.getByRole("dialog", { name: "Connectez-vous pour commander" });
    await expect(login.getByRole("button", { name: "Continuer avec Google" })).toBeVisible();
    await login.getByLabel("Adresse e-mail").fill(applicant);
    await login.getByLabel("Mot de passe", { exact: true }).fill(password);
    await login.getByRole("button", { name: "Se connecter" }).click();
    await expect(page).toHaveURL(`${origin}/paniers/${slug}?checkout=1`);
    const phone = page.getByRole("dialog", { name: "Téléphone de livraison" });
    await expect(phone.getByLabel("Téléphone tunisien")).toHaveValue("+21622555555");
    await phone.getByLabel("Téléphone tunisien").fill("22667788");
    await phone.getByRole("button", { name: "Continuer vers la carte" }).click();
    const map = page.getByRole("dialog", { name: "Choisir le lieu de livraison" });
    await expect(map.getByRole("button", { name: /Confirmer ma commande/ })).toBeDisabled();
    await map.getByRole("button", { name: "Utiliser ma position actuelle" }).click();
    await expect(map.getByText(/36\.853720, 10\.259890/)).toBeVisible();
    const created = page.waitForResponse((response) => response.url() === `${origin}/api/orders` && response.request().method() === "POST");
    await map.getByRole("button", { name: /Confirmer ma commande/ }).click();
    const response = await created;
    expect(response.status()).toBe(201);
    const orderInput = response.request().postDataJSON();
    await expect(page).toHaveURL(/\/commandes\/c[a-z0-9]+$/);
    const orderId = new URL(page.url()).pathname.split("/").at(-1);
    await expect(page.getByRole("heading", { name: "Commande enregistrée" })).toBeVisible();
    await expect(page.getByRole("status").getByText("En attente", { exact: true })).toBeVisible();
    const orderLink = page.getByRole("banner").getByRole("link", { name: "Mes commandes, 1 en attente" });
    await expect(orderLink).toBeVisible();
    const customerOrders = await page.request.get("/api/orders");
    expect((await customerOrders.json()).data).toContainEqual(expect.objectContaining({ id: orderId, status: "PENDING" }));
    const retry = await page.request.post("/api/orders", { headers: sameOrigin, data: orderInput });
    expect((await retry.json()).data.id).toBe(orderId);
    const rows = (await client.query('SELECT * FROM "DeliveryOrder" WHERE "storeId" = $1', [storeId])).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ phone: "+21622667788", latitude: 36.85372, longitude: 10.25989, totalMillimes: "20000", status: "PENDING" });
    expect(rows[0].items[0]).toMatchObject({ quantity: 2, harissaLevel: 0, removedIngredients: ["Olives"] });
    await page.getByRole("link", { name: "Retour à mes paniers" }).click();
    await expect(page.getByText("Vos paniers sont vides.")).toBeVisible();

    const guest = await browser.newContext({ storageState: frenchStorageState, baseURL: origin });
    try {
      expect((await guest.request.get(`/commandes/${orderId}`, { maxRedirects: 0 })).headers().location).toBe("/login");
    } finally {
      await guest.close();
    }
  } finally {
    await client.query('DELETE FROM "DeliveryOrder" WHERE "storeId" = $1', [storeId]);
    await client.query('DELETE FROM "Store" WHERE id = $1', [storeId]);
    await client.end();
  }
});

test("assigns a pending order once and shows pickup to the customer", async ({ page, browser }) => {
  const suffix = run.replaceAll("-", "");
  const storeId = `cps${suffix}`;
  const productId = `cpp${suffix}`;
  const cataloguePhoto = "/catalog/mlewi-eljanoub/mlewi-thon.webp";
  const courierContext = await browser.newContext({ storageState: frenchStorageState, baseURL: origin, viewport: { width: 390, height: 844 } });
  const otherContext = await browser.newContext({ storageState: frenchStorageState, baseURL: origin });
  const client = new Client({ connectionString: process.env.TEST_E2E_DATABASE_URL });
  await client.connect();
  try {
    const signup = await otherContext.request.post("/api/auth/register", { headers: sameOrigin, data: {
      firstName: "Omar", lastName: "Marsa", email: secondCourier, phone: "22445678", password, confirmation: password,
      acceptTerms: true, acceptPrivacy: true, role: "CLIENT",
    } });
    expect(signup.status()).toBe(202);
    const link = new URL(await mailLink(secondCourier, "verify-email"));
    const token = new URLSearchParams(link.hash.slice(1)).get("token");
    expect((await otherContext.request.post("/api/auth/verify-email", { headers: sameOrigin, data: { token, password } })).status()).toBe(200);
    await client.query(
      `INSERT INTO "UserRole" ("userId", role, approval, "updatedAt")
       SELECT id, 'LIVREUR', 'APPROVED', CURRENT_TIMESTAMP FROM "User" WHERE email = ANY($1)`,
      [[admin, secondCourier]],
    );
    await client.query(
      `INSERT INTO "Store" (id, slug, name, type, published, phone, address, latitude, longitude)
       VALUES ($1, $2, 'Cuisine à livrer', 'RESTAURANT', true, '+21653100000', '13 avenue de test', 36.85, 10.25)`,
      [storeId, `course-test-${run}`],
    );
    await client.query(
      `INSERT INTO "Product" (id, "storeId", slug, name, category, "sellingPriceMillimes", "storePriceMillimes", image, ingredients, "harissaDefault")
       VALUES ($1, $2, 'mlewi', 'Mlewi à livrer', 'Mlewis', 7500, 6500, $3, ARRAY['Thon', 'Olives'], 50)`,
      [productId, storeId, cataloguePhoto],
    );
    await client.query(
      `INSERT INTO "ProductSupplement" ("productId", slug, name, "sellingPriceMillimes", "storePriceMillimes", "sortOrder")
       VALUES ($1, 'fromage', 'Fromage', 1000, 500, 0)`, [productId],
    );

    await signIn(page, applicant, password);
    await expect(page).toHaveURL(origin + "/");
    const place = async () => {
      const response = await page.request.post("/api/orders", { headers: sameOrigin, data: {
        storeId, items: [{ productId, quantity: 2, customization: { harissaLevel: 0, removedIngredients: ["Olives"], supplementSlugs: ["fromage"] } }],
        requestId: randomUUID(), expectedTotalMillimes: 20_500,
        phone: "22667788", location: { lat: 36.85372, lng: 10.25989 },
      } });
      expect(response.status()).toBe(201);
      return (await response.json()).data.id as string;
    };
    const orderId = await place();
    await client.query('UPDATE "Product" SET image = NULL, ingredients = ARRAY[\'Cheddar\'] WHERE id = $1', [productId]);
    const action = `/api/courier/orders/${orderId}`;
    const update = (actor: APIRequestContext, url: string, status: string) =>
      actor.patch(url, { headers: sameOrigin, data: { status } });
    expect((await update(page.request, action, "ACCEPTED")).status()).toBe(403);

    await page.goto(`/commandes/${orderId}`);
    const customerStatus = page.getByRole("status");
    await expect(customerStatus.getByText("En attente", { exact: true })).toBeVisible();
    const courier = await courierContext.newPage();
    const rival = await otherContext.newPage();
    await Promise.all([signIn(courier, admin, bootstrapPassword), signIn(rival, secondCourier, password)]);
    await expect(rival).toHaveURL(/\/livreur\/commandes$/);
    await expect(rival.getByRole("heading", { name: "Commandes à livrer" })).toBeVisible();
    await courier.goto("/livreur/commandes");
    await courier.getByRole("link", { name: /Cuisine à livrer.*En attente/ }).click();
    const articles = courier.getByRole("region", { name: "Articles commandés" });
    await expect(articles.getByRole("img", { name: "Mlewi à livrer" })).toHaveAttribute("src", /mlewi-thon\.webp/);
    await expect(articles.getByText("2 × 8,500 DT")).toBeVisible();
    await expect(articles.getByText("17,000 DT", { exact: true })).toBeVisible();
    await expect(articles.getByText("Ingrédients · Thon", { exact: true })).toBeVisible();
    await expect(articles.getByText("Sans Olives", { exact: true })).toBeVisible();
    await expect(articles.getByText("+ Fromage · 1,000 DT par article", { exact: true })).toBeVisible();
    const totals = courier.getByRole("region", { name: "Récapitulatif" });
    await expect(totals.getByText("Frais de service")).toBeVisible();
    await expect(totals.getByText("Frais de livraison")).toBeVisible();
    await expect(totals.getByText("20,500 DT", { exact: true })).toBeVisible();
    await expect(courier.getByRole("link", { name: /Appeler le restaurant/ })).toHaveAttribute("href", "tel:+21653100000");
    await expect(courier.getByRole("link", { name: "GPS restaurant" })).toHaveAttribute("href", /destination=36\.85%2C10\.25/);
    await expect(courier.getByRole("link", { name: "GPS client" })).toHaveCount(0);
    expect(await (await courier.request.get(courier.url())).text()).not.toContain("+21622667788");
    expect((await update(courier.request, action, "PICKED_UP")).status()).toBe(409);
    await courier.getByRole("button", { name: "Accepter la commande" }).click();
    await expect(courier.getByRole("link", { name: /Appeler le client/ })).toHaveAttribute("href", "tel:+21622667788");
    await expect(courier.getByRole("link", { name: "GPS client" })).toHaveAttribute("href", /destination=36\.85372%2C10\.25989/);
    expect((await rival.request.get(`/livreur/commandes/${orderId}`)).status()).toBe(404);
    await expect(customerStatus.getByText("Acceptée", { exact: true })).toBeVisible({ timeout: 10_000 });
    await courier.getByRole("button", { name: "Confirmer le retrait" }).click();
    await expect(courier.getByText("Récupérée", { exact: true })).toBeVisible();
    await expect(customerStatus.getByText("Récupérée", { exact: true })).toBeVisible({ timeout: 10_000 });
    // Price changes after checkout must not affect the delivery settlement.
    await client.query('UPDATE "Product" SET "storePriceMillimes" = 7000 WHERE id = $1', [productId]);
    await courier.getByRole("button", { name: "Confirmer la livraison", exact: true }).click();
    await courier.getByRole("button", { name: "Oui, confirmer la livraison" }).click();
    await expect(courier.getByText("Livrée", { exact: true })).toBeVisible();
    await expect(customerStatus.getByText("Livrée", { exact: true })).toBeVisible({ timeout: 10_000 });
    await courier.getByRole("link", { name: "Revenus", exact: true }).click();
    await expect(courier.getByRole("heading", { name: "Mes revenus" })).toBeVisible();
    const delivered = courier.getByRole("region", { name: "Livraisons du jour" });
    await expect(delivered.getByRole("link", { name: "Cuisine à livrer" })).toBeVisible();
    await expect(delivered.getByText("+ 3,500 DT", { exact: true })).toBeVisible();
    await expect(delivered.getByText("3,000 DT", { exact: true }).first()).toBeVisible();
    await courier.getByRole("combobox",{name:"Langue"}).selectOption("en");
    await expect(courier.getByRole("heading",{name:"My earnings"})).toBeVisible();
    await courier.getByRole("combobox",{name:"Language"}).selectOption("fr");
    await expect(courier.getByRole("heading",{name:"Mes revenus"})).toBeVisible();
    await rival.goto("/livreur/revenus");
    await expect(rival.getByRole("region", { name: "Livraisons du jour" }).getByText("Aucune livraison terminée ce jour.")).toBeVisible();
    await page.goto("/livreur/revenus");
    await expect(page.getByRole("heading", { name: "Accès réservé" })).toBeVisible();

    await client.query('UPDATE "Product" SET image = $2, ingredients = ARRAY[\'Thon\', \'Olives\'] WHERE id = $1', [productId, cataloguePhoto]);
    const legacyOrderId = await place();
    await client.query(
      `UPDATE "DeliveryOrder" SET items = (SELECT jsonb_agg(item - 'image' - 'ingredients' - 'supplements') FROM jsonb_array_elements(items) AS item)
       WHERE id = $1`, [legacyOrderId],
    );
    await courier.goto(`/livreur/commandes/${legacyOrderId}`);
    await expect(articles.getByRole("img", { name: "Mlewi à livrer" })).toHaveAttribute("src", /mlewi-thon\.webp/);
    await expect(articles.getByText("Ingrédients du menu · Thon", { exact: true })).toBeVisible();
    const race = `/api/courier/orders/${legacyOrderId}`;
    const responses = await Promise.all([update(courier.request, race, "ACCEPTED"), update(rival.request, race, "ACCEPTED")]);
    expect(responses.map((res) => res.status()).sort()).toEqual([200, 409]);
  } finally {
    await courierContext.close();
    await otherContext.close();
    await client.query('DELETE FROM "DeliveryOrder" WHERE "storeId" = $1', [storeId]);
    await client.query('DELETE FROM "Store" WHERE id = $1', [storeId]);
    await client.end();
  }
});

test("approves and revokes a role, audits changes, and suspends an existing session", async ({ page, browser }) => {
  await signIn(page, applicant, password);
  await expect(page).toHaveURL(origin + "/");
  await page.goto("/account");
  await page.getByLabel("Nom du restaurant").fill("La Table de Marsa");
  await page.getByRole("button", { name: "Envoyer la demande" }).click();
  await expect(page.getByText("En attente", { exact: true })).toBeVisible();

  await page.goto("/provider/dashboard");
  await expect(page.getByRole("heading", { name: "Présentation du restaurant" })).toBeVisible();
  await expect(page.getByText("Votre demande restaurant est en cours de validation.",{exact:false})).toBeVisible();
  const context = await browser.newContext({ storageState: frenchStorageState, baseURL: origin });
  const adminPage = await context.newPage();
  await signIn(adminPage, admin, bootstrapPassword);
  await expect(adminPage).toHaveURL(/\/admin$/);
  await adminPage.goto("/admin/users");
  await adminPage.getByRole("combobox",{name:"Langue"}).selectOption("en");
  await expect(adminPage.getByRole("heading",{name:"Users"})).toBeVisible();
  await adminPage.getByRole("combobox",{name:"Language"}).selectOption("fr");
  await expect(adminPage.getByRole("heading",{name:"Utilisateurs"})).toBeVisible();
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
            this.setZoom(15);
            const pin = document.createElement("button");
            pin.type = "button";
            pin.textContent = "Choisir un point de test";
            pin.onclick = () => this.click?.({ latLng: { toJSON: () => ({ lat: 36.8881, lng: 10.3321 }) } });
            host.append(pin);
          }
          panTo(point) { this.center = point; this.host.dataset.center = JSON.stringify(point); }
          setCenter(point) { this.panTo(point); }
          setZoom(zoom) { this.host.dataset.zoom = String(zoom); }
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
  await expect(map).toHaveAttribute("data-zoom", "18");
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
    const items = await (await caches.open("jibgo-public-v3")).keys();
    return items.map((item) => new URL(item.url).pathname).sort();
  });
  expect(urls).toEqual(["/jibgo-192.png", "/jibgo-512.png", "/jibgo-maskable.png", "/jibgo.svg", "/offline.html"]);
  await context.setOffline(true);
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Vous êtes hors connexion." })).toBeVisible();
});
