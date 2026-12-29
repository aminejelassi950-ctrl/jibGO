import { frenchStorageState } from "./french-state";
import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { hash } from "@node-rs/argon2";
import { randomUUID } from "node:crypto";

const run = process.env.JIBGO_E2E_RUN!.replaceAll("-", "");
const origin = "http://localhost:3107";
const restaurant = { id: `cr${run}`, slug: `restaurant-test-${run}`, name: "Cuisine de test" };
const grocery = { id: `cg${run}`, slug: `epicerie-test-${run}`, name: "Épicerie de test" };
const brik = { id: `cb${run}`, name: "Brik de test", selling: 7_500 };
const harissa = { id: `ch${run}`, name: "Harissa de test", selling: 6_350 };
const demoPassword = `catalog-test-${run}!`;
const clientEmail = `catalog-client-${run}@jibgo.test`;
const courierEmail = `catalog-courier-${run}@jibgo.test`;
const clientId = `catalog-client-${run}`;
const courierId = `catalog-courier-${run}`;
const drink = { id: `cd${run}`, name: "Coca-Cola de test", selling: 3_500, image: "/catalog/mlewi-eljanoub/boissons/coca-cola.webp" };

async function fixtures(action: "create" | "delete") {
  const client = new Client({ connectionString: process.env.TEST_E2E_DATABASE_URL });
  await client.connect();
  try {
    if (action === "delete") {
      await client.query('DELETE FROM "DeliveryOrder" WHERE "storeId" = $1', [restaurant.id]);
      await client.query('DELETE FROM "User" WHERE id = ANY($1)', [[clientId, courierId]]);
      await client.query('DELETE FROM "Store" WHERE id = ANY($1)', [[restaurant.id, grocery.id]]);
      return;
    }
    await client.query(
      'INSERT INTO "Store" (id, slug, name, type, published) VALUES ($1, $2, $3, \'RESTAURANT\', true), ($4, $5, $6, \'GROCERY\', true)',
      [restaurant.id, restaurant.slug, restaurant.name, grocery.id, grocery.slug, grocery.name],
    );
    await client.query(
      'UPDATE "Store" SET phone = $2, address = $3, latitude = $4, longitude = $5 WHERE id = $1',
      [restaurant.id, "+21600000001", "1 avenue de test, Tunis", 36.8, 10.25],
    );
    await client.query(
      'INSERT INTO "Product" (id, "storeId", slug, name, category, "storePriceMillimes", "sellingPriceMillimes", description) VALUES ($1, $2, \'brik\', $3, \'Entrées\', 6000, $4, $9), ($5, $6, \'harissa\', $7, \'Épicerie\', NULL, $8, NULL)',
      [brik.id, restaurant.id, brik.name, brik.selling, harissa.id, grocery.id, harissa.name, harissa.selling, "Œuf grillé et thon."],
    );
    await client.query(
      'UPDATE "Product" SET ingredients = $2, "harissaDefault" = 50 WHERE id = $1',
      [brik.id, ["Œuf grillé", "Thon"]],
    );
    await client.query(
      'INSERT INTO "Product" (id, "storeId", slug, name, category, "sellingPriceMillimes", image) VALUES ($1, $2, \'coca-cola\', $3, \'Boissons\', $4, $5)',
      [drink.id, restaurant.id, drink.name, drink.selling, drink.image],
    );
    const digest = await hash(demoPassword);
    for (const [id, email] of [[clientId, clientEmail], [courierId, courierEmail]]) {
      await client.query(
        'INSERT INTO "User" (id, email, "firstName", "lastName", phone, "passwordHash", "emailVerified", "termsAcceptedAt", "privacyAcceptedAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, now(), now(), now(), now())',
        [id, email, "Démo", "Catalogue", "+21620000000", digest],
      );
      await client.query('INSERT INTO "ClientProfile" ("userId") VALUES ($1)', [id]);
      await client.query('INSERT INTO "UserRole" ("userId", role, approval, "updatedAt") VALUES ($1, \'CLIENT\', \'APPROVED\', now())', [id]);
    }
    await client.query('INSERT INTO "UserRole" ("userId", role, approval, "updatedAt") VALUES ($1, \'LIVREUR\', \'APPROVED\', now())', [courierId]);
    await client.query('INSERT INTO "LivreurProfile" ("userId", "vehicleType") VALUES ($1, \'MOTORCYCLE\')', [courierId]);
    for (let category = 1; category <= 8; category++) {
      for (let item = 1; item <= 3; item++) {
        await client.query(
          'INSERT INTO "Product" (id, "storeId", slug, name, category, "sellingPriceMillimes", "sortOrder") VALUES ($1, $2, $3, $4, $5, 1000, $6)',
          [`cat-${run}-${category}-${item}`, restaurant.id, `section-${category}-${item}`, `Test plat ${category}-${item}`, `Catégorie de test ${category}`, 100 + category * 3 + item],
        );
      }
    }
    await client.query(
      'INSERT INTO "ProductSupplement" ("productId", slug, name, "sellingPriceMillimes", "sortOrder") VALUES ($1, $2, $3, $4, 0)',
      [brik.id, "fromage", "Fromage", 2_000],
    );
  } finally {
    await client.end();
  }
}

test.beforeAll(() => fixtures("create"));
test.afterAll(() => fixtures("delete"));

test("shops by type and keeps a separately priced basket for each store", async ({ page }) => {
  await page.goto("/commerces");
  await expect(page.getByRole("link", { name: /Cuisine de test/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Épicerie de test/ })).toBeVisible();
  await page.getByRole("link", { name: "Restaurants", exact: true }).click();
  await expect(page.getByRole("link", { name: /Épicerie de test/ })).toHaveCount(0);
  await page.getByRole("link", { name: /Cuisine de test/ }).click();
  await expect(page.getByText("1 avenue de test, Tunis")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Appeler Cuisine de test/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Itinéraire GPS" })).toHaveCount(0);
  await page.getByRole("button", { name: brik.name, exact: true }).click();
  const details = page.getByRole("dialog", { name: brik.name });
  await expect(details.getByRole("checkbox", { name: "Œuf grillé" })).toBeChecked();
  await details.getByRole("button", { name: /Ajouter au panier/ }).click();
  await expect(details).toHaveCount(0);
  const cart = page.getByRole("complementary", { name: "Panier" });
  await expect(cart.getByText(brik.name)).toBeVisible();
  await expect(cart.locator("dl").getByText("11,000 DT", { exact: true })).toBeVisible();

  await page.goto(`/commerces/${grocery.slug}`);
  await expect(page.getByRole("link", { name: "Itinéraire GPS" })).toHaveCount(0);
  await expect(cart.getByText("Votre panier est vide.")).toBeVisible();
  await expect(cart.getByText("Frais de service")).toHaveCount(0);
  await page.getByRole("button", { name: `Ajouter ${harissa.name}`, exact: true }).click();
  await expect(cart.getByText(harissa.name)).toBeVisible();
  await expect(cart.getByText(brik.name)).toHaveCount(0);
  await expect(cart.locator("dl").getByText("9,850 DT", { exact: true })).toBeVisible();
  await page.reload();
  await expect(cart.getByText(harissa.name)).toBeVisible();

  await page.goto(`/commerces/${restaurant.slug}`);
  await expect(cart.getByText(brik.name)).toBeVisible();
  await expect(cart.getByText(harissa.name)).toHaveCount(0);
  await expect(cart.getByText("Frais de service")).toBeVisible();
  await expect(cart.locator("dl").getByText("1,500 DT", { exact: true })).toBeVisible();
  await expect(cart.getByText("Frais de livraison")).toBeVisible();
  await expect(cart.locator("dl").getByText("2,000 DT", { exact: true })).toBeVisible();
});

test("retains the previously saved basket when shopping in another store", async ({ page }) => {
  await page.goto(`/commerces/${grocery.slug}`);
  await page.evaluate(({ store, product }) => {
    localStorage.setItem("jibgo.cart.v1", JSON.stringify({
      store,
      items: [{ productId: product.id, name: product.name, quantity: 1, sellingPriceMillimes: product.selling }],
    }));
  }, { store: restaurant, product: brik });
  await page.getByRole("button", { name: `Ajouter ${harissa.name}`, exact: true }).click();

  await page.goto(`/commerces/${restaurant.slug}`);
  const cart = page.getByRole("complementary", { name: "Panier" });
  await expect(cart.getByText(brik.name)).toBeVisible();
  await cart.getByRole("button", { name: `Retirer un ${brik.name}` }).click();
  await page.reload();
  await expect(cart.getByText("Votre panier est vide.")).toBeVisible();

  await page.goto(`/commerces/${grocery.slug}`);
  await expect(cart.getByText(harissa.name)).toBeVisible();
});

test("adds a drink with its photo directly from the basket", async ({ page }) => {
  await page.goto(`/commerces/${restaurant.slug}`);
  const basket = page.getByRole("complementary", { name: "Panier" });
  const drinks = basket.getByRole("list", { name: "Boissons disponibles" });
  await basket.getByText("Ajouter une boisson", { exact: true }).click();
  await expect(drinks.locator("img")).toBeVisible();
  await drinks.getByRole("button", { name: `Ajouter ${drink.name} au panier` }).click();
  const items = basket.getByRole("list", { name: "Articles du panier" });
  await expect(items.getByText(drink.name)).toBeVisible();
  await expect(items.locator("img")).toHaveAttribute("src", /coca-cola\.webp/);
  await expect(basket.locator("dl").getByText("7,000 DT", { exact: true })).toBeVisible();
  await page.reload();
  await expect(items.getByText(drink.name)).toBeVisible();
  await expect(items.locator("img")).toBeVisible();
});

test("keeps customized items separate and charges only selected supplements", async ({ page }) => {
  await page.goto(`/commerces/${restaurant.slug}`);
  const product = page.getByRole("button", { name: brik.name, exact: true });
  const details = page.getByRole("dialog", { name: brik.name });
  const slider = details.getByRole("slider", { name: "Harissa" });
  const add = details.getByRole("button", { name: /Ajouter au panier/ });

  await page.getByRole("button", { name: `Ajouter ${brik.name}`, exact: true }).click();
  await expect(slider).toHaveValue("50");
  await slider.press("End");
  await expect(slider).toHaveAttribute("aria-valuetext", "Très piquant, 100 %");
  await slider.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", "Sans harissa, 0 %");
  await details.getByRole("checkbox", { name: "Thon", exact: true }).uncheck();
  const extra = details.getByRole("checkbox", { name: /Fromage/ });
  await expect(extra).not.toBeChecked();
  await extra.check();
  await expect(add).toHaveText(/9,500/);
  await add.click();

  await product.click();
  await expect(slider).toHaveValue("50");
  await expect(details.getByRole("checkbox", { name: "Thon", exact: true })).toBeChecked();
  await expect(extra).not.toBeChecked();
  await add.click();

  const basket = page.getByRole("complementary", { name: "Panier" });
  const customLine = basket.getByRole("listitem").filter({ hasText: "Sans harissa" });
  await expect(basket.getByRole("listitem")).toHaveCount(2);
  await expect(customLine).toContainText("Sans Thon");
  await expect(customLine).toContainText("+ Fromage");
  await expect(basket.getByText(/17,000/)).toBeVisible();
  await page.reload();
  await customLine.getByRole("button", { name: `Retirer un ${brik.name}` }).click();
  await expect(basket.getByRole("listitem")).toHaveCount(1);
});

test("quotes server-side selling prices and rejects mixed shops", async ({ request }) => {
  const quote = await request.post("/api/cart/quote", {
    headers: { Origin: origin },
    data: { storeId: restaurant.id, items: [{ productId: brik.id, quantity: 2 }] },
  });
  expect(quote.status()).toBe(200);
  const { data } = await quote.json();
  expect(data.subtotalMillimes).toBe(15_000);
  expect(data).toMatchObject({ serviceFeeMillimes: 1_500, deliveryFeeMillimes: 2_000, totalMillimes: 18_500 });
  expect(data.lines[0]).toMatchObject({ sellingPriceMillimes: brik.selling, quantity: 2 });
  expect(data.lines[0]).not.toHaveProperty("storePriceMillimes");
  expect(data).not.toHaveProperty("restaurantCostMillimes");
  expect(data.lines[0]).not.toHaveProperty("storeCostMillimes");

  const mixed = await request.post("/api/cart/quote", {
    headers: { Origin: origin },
    data: { storeId: restaurant.id, items: [{ productId: brik.id, quantity: 1 }, { productId: harissa.id, quantity: 1 }] },
  });
  expect(mixed.status()).toBe(409);
});


test("keeps category navigation sticky, centers the active category, and supports tapping categories", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/commerces/${restaurant.slug}`);
  const nav = page.getByRole("navigation", { name: "Catégories du menu" });
  await expect(nav.getByRole("link", { name: "Entrées" })).toHaveAttribute("aria-current", "location");
  const fourth = nav.getByRole("link", { name: "Catégorie de test 4", exact: true });
  await fourth.click();
  await expect(fourth).toHaveAttribute("aria-current", "location");
  await expect.poll(async () => Math.abs((await nav.boundingBox())!.y)).toBeLessThan(3);
  await expect.poll(async () => {
    const a = (await fourth.boundingBox())!;
    const b = (await nav.boundingBox())!;
    return Math.abs(a.x + a.width / 2 - b.x - b.width / 2);
  }).toBeLessThan(5);

  const sixth = nav.getByRole("link", { name: "Catégorie de test 6", exact: true });
  await page.getByRole("heading", { name: "Catégorie de test 6", exact: true }).evaluate((heading) => {
    heading.parentElement!.scrollIntoView({ block: "start", behavior: "instant" });
  });
  await expect(sixth).toHaveAttribute("aria-current", "location");
  await expect(fourth).not.toHaveAttribute("aria-current", "location");
  await expect(sixth).toHaveAttribute("data-variant", "default");
});

test("only approved pickup staff see restaurant phone, address and GPS; checkout does not expose pickup coordinates", async ({ browser }) => {
  for (const [email, canView] of [[clientEmail, false], [courierEmail, true]] as const) {
    const context = await browser.newContext({ storageState: frenchStorageState });
    try {
      const page = await context.newPage();
      await page.goto(`${origin}/login`);
      await page.getByLabel("Adresse e-mail").fill(email);
      await page.getByLabel("Mot de passe", { exact: true }).fill(demoPassword);
      await page.getByRole("button", { name: "Se connecter" }).click();
      await expect(page).toHaveURL(canView ? /\/livreur\/commandes$/ : origin + "/");
      if (canView) {
        await expect(page.getByRole("heading", { name: "Commandes à livrer" })).toBeVisible();
        await expect(page.getByRole("heading", { name: "À accepter" })).toBeVisible();
        await expect(page.getByRole("heading", { name: "Mes commandes" })).toBeVisible();
        await page.goto(`${origin}/livreur/dashboard`);
        await expect(page).toHaveURL(origin + "/livreur/commandes");
      }
      const response = await page.goto(`${origin}/commerces/${restaurant.slug}`);
      const gps = page.getByRole("link", { name: "Itinéraire GPS" });
      const phone = page.getByRole("link", { name: /Appeler Cuisine de test/ });
      if (canView) {
        await expect(gps).toHaveAttribute("href", "https://www.google.com/maps/dir/?api=1&destination=36.8%2C10.25&dir_action=navigate");
        await expect(phone).toHaveAttribute("href", "tel:+21600000001");
        await expect(page.getByText("1 avenue de test, Tunis")).toBeVisible();
      } else {
        await expect(gps).toHaveCount(0);
        await expect(phone).toHaveCount(0);
        const html = await response!.text();
        expect(html).not.toContain("1 avenue de test, Tunis");
        expect(html).not.toContain("+21600000001");
        const basket = await page.goto(`${origin}/paniers/${restaurant.slug}`);
        const body = await basket!.text();
        expect(body).not.toContain("1 avenue de test, Tunis");
        expect(body).not.toContain("+21600000001");
        expect(body).not.toContain("storePoint");
      }
    } finally { await context.close(); }
  }
});

test("cancels customer orders from Mes paniers and prevents pickup after cancellation", async ({ browser }) => {
  const ids = ["pending", "accepted", "picked"].map(() => `c${randomUUID().replaceAll("-", "")}`);
  const db = new Client({ connectionString: process.env.TEST_E2E_DATABASE_URL });
  await db.connect();
  try {
    for (const [index, status] of ["PENDING", "ACCEPTED", "PICKED_UP"].entries()) {
      await db.query(
        `INSERT INTO "DeliveryOrder" (id, "userId", "storeId", "requestId", "storeName", phone, latitude, longitude,
          items, "subtotalMillimes", "serviceFeeMillimes", "deliveryFeeMillimes", "totalMillimes", status, "courierId", "acceptedAt", "pickedUpAt")
          VALUES ($1,$2,$3,$4,$5,'+21620000000',36.8,10.2,'[]',7500,500,3000,11000,$6,$7,$8,$9)`,
        [ids[index], clientId, restaurant.id, randomUUID(), restaurant.name, status,
          index ? courierId : null, index ? new Date() : null, index === 2 ? new Date() : null],
      );
    }
  } finally { await db.end(); }

  const owner = await browser.newContext({ storageState: frenchStorageState, viewport: { width: 390, height: 844 } });
  const rider = await browser.newContext({ storageState: frenchStorageState });
  try {
    const page = await owner.newPage();
    const courierPage = await rider.newPage();
    for (const [session, email] of [[page, clientEmail], [courierPage, courierEmail]] as const) {
      await session.goto(`${origin}/login`);
      await session.getByLabel("Adresse e-mail").fill(email);
      await session.getByLabel("Mot de passe", { exact: true }).fill(demoPassword);
      await session.getByRole("button", { name: "Se connecter" }).click();
      await expect(session).toHaveURL(email === clientEmail ? origin + "/" : /\/livreur\/commandes$/);
    }
    await courierPage.goto(`${origin}/livreur/commandes/${ids[1]}`);
    await expect(courierPage.getByRole("button", { name: "Confirmer le retrait" })).toBeVisible();
    await page.goto(`${origin}/paniers`);
    const row = (id: string) => page.getByRole("listitem").filter({ has: page.locator(`a[href="/commandes/${id}"]`) });
    await expect(page.getByRole("heading", { name: "Mes commandes" })).toBeVisible();
    await expect(row(ids[2]).getByRole("button", { name: "Annuler la commande" })).toHaveCount(0);

    const pending = row(ids[0]);
    await pending.getByRole("button", { name: "Annuler la commande" }).click();
    await pending.getByRole("button", { name: "Garder la commande" }).click();
    await expect(pending.getByText("En attente")).toBeVisible();
    await pending.getByRole("button", { name: "Annuler la commande" }).click();
    await pending.getByRole("button", { name: "Oui, annuler" }).click();
    await expect(pending.getByText("Annulée")).toBeVisible();
    await expect(pending.getByRole("button", { name: "Annuler la commande" })).toHaveCount(0);

    await page.goto(`${origin}/commandes/${ids[1]}`);
    await page.getByRole("button", { name: "Annuler la commande" }).click();
    await page.getByRole("button", { name: "Oui, annuler" }).click();
    await expect(page.getByRole("status").getByText("Annulée")).toBeVisible();
    await expect(courierPage.getByText("Cette commande a été annulée par le client.")).toBeVisible({ timeout: 15_000 });
    await expect(courierPage.getByRole("button", { name: "Confirmer le retrait" })).toHaveCount(0);

    const denied = await page.request.patch(`${origin}/api/orders/${ids[2]}`, {
      headers: { Origin: origin }, data: { status: "CANCELLED" },
    });
    expect(denied.status()).toBe(409);
    const unauthorized = await courierPage.request.patch(`${origin}/api/courier/orders/${ids[1]}`, {
      headers: { Origin: origin }, data: { status: "PICKED_UP" },
    });
    expect(unauthorized.status()).toBe(409);
    await courierPage.goto(`${origin}/livreur/commandes`);
    await expect(courierPage.locator(`a[href="/livreur/commandes/${ids[0]}"]`)).toHaveCount(0);
    await expect(courierPage.locator(`a[href="/livreur/commandes/${ids[1]}"]`).getByText("Annulée")).toBeVisible();
  } finally {
    await owner.close();
    await rider.close();
  }
});

test("customer sign-in opens the mobile shopping homepage and saves delivery location there", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.setGeolocation({ latitude: 36.875, longitude: 10.338, accuracy: 8 });
  await context.grantPermissions(["geolocation"], { origin });
  await page.route("https://maps.googleapis.com/maps/api/js?*", route => route.fulfill({
    contentType: "application/javascript",
    body: `
      const ready = google.maps.__ib__;
      class TestMap {
        constructor(host, { center, zoom }) {
          this.host = host;
          this.setCenter(center);
          this.setZoom(zoom);
        }
        setCenter(point) { this.host.dataset.center = JSON.stringify(point); }
        panTo(point) { this.setCenter(point); }
        setZoom(zoom) { this.host.dataset.zoom = String(zoom); }
        addListener() { return { remove() {} }; }
      }
      google.maps.importLibrary = async (name) => name === "maps"
        ? { Map: TestMap }
        : { AdvancedMarkerElement: class {} };
      ready();
    `,
  }));
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(clientEmail);
  await page.getByLabel("Mot de passe", { exact: true }).fill(demoPassword);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(origin + "/");
  await expect(page.getByRole("heading", { name: "Restaurants et épiceries" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Cuisine de test/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Épicerie de test/ })).toBeVisible();
  const getSaved = async () => (await (await page.request.get("/api/users/me/location")).json()).data;
  const choose = page.getByRole("button", { name: /Choisir ma localisation/ });
  // GPS must start on the first click, not on page load or a second button.
  await page.evaluate(() => {
    const locate = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
    navigator.geolocation.getCurrentPosition = (...args) => {
      document.documentElement.dataset.gpsRequested = "true";
      setTimeout(() => locate(...args), 300);
    };
  });
  await expect(page.locator("html")).not.toHaveAttribute("data-gps-requested", "true");
  await choose.click();
  await expect(page.locator("html")).toHaveAttribute("data-gps-requested", "true");
  await expect(page.getByRole("button", { name: "Recherche de votre position…" })).toBeDisabled();
  await expect(page.getByText("Précision estimée à 8 m")).toBeVisible();
  const confirmLocation = page.getByRole("button", { name: "Enregistrer la localisation" });
  const map = page.getByRole("region", { name: "Carte Google Maps" });
  await expect(map).toHaveAttribute("data-center", '{"lat":36.875,"lng":10.338}');
  await expect(map).toHaveAttribute("data-zoom", "18");
  const buttonBox = await confirmLocation.boundingBox();
  const mapBox = await map.boundingBox();
  expect(buttonBox!.y + buttonBox!.height).toBeLessThan(mapBox!.y);
  expect(await getSaved()).toBeNull();
  await page.getByRole("button", { name: "Enregistrer la localisation" }).click();
  await expect(page.getByRole("button", { name: /Modifier ma localisation/ })).toHaveAttribute("aria-expanded", "false");
  await expect.poll(getSaved).toEqual({ lat: 36.875, lng: 10.338 });
  await expect(page.getByText(/Les commerces les plus proches/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /Modifier ma localisation/ })).toBeVisible();
  await page.getByRole("link", { name: "Restaurants", exact: true }).click();
  await expect(page).toHaveURL(origin + "/?type=RESTAURANT");
  await expect(page.getByRole("link", { name: /Épicerie de test/ })).toHaveCount(0);
  await page.getByRole("link", { name: /Cuisine de test/ }).click();
  await expect(page).toHaveURL(origin + "/commerces/" + restaurant.slug);
  await page.getByRole("link", { name: "JIBGO, accueil" }).first().click();
  await expect(page).toHaveURL(origin + "/");
  await page.getByRole("button", { name: /Modifier ma localisation/ }).click();
  await expect(page.getByText("Précision estimée à 8 m")).toBeVisible();
  await page.getByRole("button", { name: /Modifier ma localisation/ }).click();
  await page.evaluate(() => {
    navigator.geolocation.getCurrentPosition = (_success, error) => {
      error?.({ code: 1 } as GeolocationPositionError);
    };
  });
  await page.getByRole("button", { name: /Modifier ma localisation/ }).click();
  await expect(page.getByText("Autorisez l’accès à votre position dans le navigateur, puis réessayez.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Utiliser ma position actuelle" })).toBeEnabled();
  expect(await getSaved()).toEqual({ lat: 36.875, lng: 10.338 });
  await page.goto("/client/dashboard");
  await expect(page).toHaveURL(origin + "/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("combobox",{name:"Langue"}).selectOption("en");
  await expect(page.getByText("What can we deliver to you today?",{exact:true})).toBeVisible();
  await page.getByRole("combobox",{name:"Language"}).selectOption("tn");
  await expect(page.getByText("Chnowa t7eb nwassloulk lyoum?",{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByRole("combobox",{name:"Lou8a"})).toHaveValue("tn");
});
