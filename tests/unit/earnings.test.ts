import { describe, expect, it } from "vitest";
import { earningsBreakdown, shiftDay, tunisDate, tunisDayBounds, validReportDay } from "@/modules/orders/earnings";

describe("Daily courier earnings", () => {
  it("reconciles collected cash, restaurant cost, courier income, and company dues to the millime", () => {
    expect(earningsBreakdown({
      subtotalMillimes: 30001n, restaurantCostMillimes: 25000n, courierCommissionMillimes: 2500n,
      serviceFeeMillimes: 1500, deliveryFeeMillimes: 2000, totalMillimes: 33501n,
    })).toEqual({ restaurant: 25000, commission: 5001, courierCommission: 2500, income: 4500,
      cash: 33501, due: 4001, delivery: 2000, service: 1500 });
  });
  it("uses the delivery date in Tunisia, even around UTC midnight", () => {
    expect(tunisDate(new Date("2026-12-28T23:00:00Z"))).toBe("2026-12-29");
    expect(tunisDayBounds("2026-12-29")).toEqual({
      gte: new Date("2026-12-28T23:00:00Z"), lt: new Date("2026-12-29T23:00:00Z"),
    });
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
    expect(validReportDay("2026-02-30", "2026-12-29")).toBe("2026-12-29");
    expect(validReportDay("2026-12-30", "2026-12-29")).toBe("2026-12-29");
  });
});
