import { expect, test } from "@playwright/test";
import { Client } from "pg";

const run = process.env.JIBGO_E2E_RUN!.replaceAll("-", "");
const origin = "http://localhost:3107";
const restaurant = { id: `cr${run}`, slug: `restaurant-test-${run}`, name: "Cuisine de test" };
const grocery = { id: `cg${run}`, slug: `epicerie-test-${run}`, name: "Épicerie de test" };
const brik = { id: `cb${run}`, name: "Brik de test", selling: 7_500 };
const harissa = { id: `ch${run}`, name: "Harissa de test", selling: 6_350 };

async function fixtures(action: "create" | "delete") {
  const client = new Client({ connectionString: process.env.TEST_E2E_DATABASE_URL });
  await client.connect();
  try {
    if (action === "delete") {
      await client.query('DELETE FROM "Store" WHERE id = ANY($1)', [[restaurant.id, grocery.id]]);
      return;
    }
    await client.query(
      'INSERT INTO "Store" (id, slug, name, type, published) VALUES ($1, $2, $3, \'RESTAURANT\', true), ($4, $5, $6, \'GROCERY\', true)',
      [restaurant.id, restaurant.slug, restaurant.name, grocery.id, grocery.slug, grocery.name],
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
      'INSERT INTO "ProductSupplement" ("productId", slug, name, "sellingPriceMillimes", "sortOrder") VALUES ($1, $2, $3, $4, 0)',
      [brik.id, "fromage", "Fromage", 2_000],
    );
  } finally {
    await client.end();
  }
}

test.beforeAll(() => fixtures("create"));
test.afterAll(() => fixtures("delete"));

test("shops by type, uses supplied prices, and requires confirmation to switch stores", async ({ page }) => {
  await page.goto("/commerces");
  await expect(page.getByRole("link", { name: /Cuisine de test/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Épicerie de test/ })).toBeVisible();
  await page.getByRole("link", { name: "Restaurants", exact: true }).click();
  await expect(page.getByRole("link", { name: /Épicerie de test/ })).toHaveCount(0);
  await page.getByRole("link", { name: /Cuisine de test/ }).click();
  await page.getByRole("button", { name: brik.name, exact: true }).click();
  const details = page.getByRole("dialog", { name: brik.name });
  await expect(details.getByRole("checkbox", { name: "Œuf grillé" })).toBeChecked();
  await details.getByRole("button", { name: /Ajouter au panier/ }).click();
  await expect(details).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "Panier" }).getByText(brik.name)).toBeVisible();

  await page.goto(`/commerces/${grocery.slug}`);
  await page.getByRole("button", { name: `Ajouter ${harissa.name}`, exact: true }).click();
  await expect(page.getByText("Un seul commerce par panier")).toBeVisible();
  await page.getByRole("button", { name: "Garder mon panier" }).click();
  const cart = page.getByRole("complementary", { name: "Panier" });
  await expect(cart.getByText(brik.name)).toBeVisible();
  await expect(cart.getByText(harissa.name)).toHaveCount(0);

  await page.getByRole("button", { name: `Ajouter ${harissa.name}`, exact: true }).click();
  await page.getByRole("button", { name: "Remplacer mon panier" }).click();
  await expect(cart.getByText(harissa.name)).toBeVisible();
  await expect(cart.getByText(brik.name)).toHaveCount(0);
  await page.reload();
  await expect(cart.getByText(harissa.name)).toBeVisible();
  await expect(cart.getByText("Sous-total")).toBeVisible();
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
  expect(data.lines[0]).toMatchObject({ sellingPriceMillimes: brik.selling, quantity: 2 });
  expect(data.lines[0]).not.toHaveProperty("storePriceMillimes");

  const mixed = await request.post("/api/cart/quote", {
    headers: { Origin: origin },
    data: { storeId: restaurant.id, items: [{ productId: brik.id, quantity: 1 }, { productId: harissa.id, quantity: 1 }] },
  });
  expect(mixed.status()).toBe(409);
});
