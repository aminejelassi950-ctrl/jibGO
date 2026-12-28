import { describe, expect, it } from "vitest";
import { catalogImportSchema } from "../../src/modules/catalog/schema";

const draft = {
  slug: "restaurant-test",
  name: "Restaurant de test",
  type: "RESTAURANT",
};

const product = { slug: "brik", name: "Brik", category: "Entrées" };

describe("catalog prices", () => {
  it("keeps a supplied selling price when the store cost is unknown", () => {
    const result = catalogImportSchema.parse({
      ...draft, products: [{ ...product, price: { sellingPriceMillimes: 7_500 } }],
    });
    expect(result.products[0].price).toEqual({ sellingPriceMillimes: 7_500, storePriceMillimes: undefined });
  });

  it("adds the commission to a known store price in integer millimes", () => {
    const result = catalogImportSchema.parse({
      ...draft, products: [{ ...product, price: { storePriceMillimes: 6_500, commissionMillimes: 1_250 } }],
    });
    expect(result.products[0].price).toEqual({ sellingPriceMillimes: 7_750, storePriceMillimes: 6_500 });
  });

  it.each([
    { storePriceMillimes: 6_000, commissionMillimes: 1_000, sellingPriceMillimes: 7_001 },
    { storePriceMillimes: 6_000, sellingPriceMillimes: 5_000 },
    { commissionMillimes: 1_000 },
    { sellingPriceMillimes: 1.5001 },
  ])("rejects inconsistent or non-integer pricing", (price) => {
    expect(catalogImportSchema.safeParse({ ...draft, products: [{ ...product, price }] }).success).toBe(false);
  });
});
