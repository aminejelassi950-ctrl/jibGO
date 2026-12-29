export const initialPricing = { belowFour: 500, throughTen: 1000, throughFifteen: 1500, aboveFifteen: 2000 };
export type MenuPricing = typeof initialPricing;

export function sellingPrice(cost: number, pricing: MenuPricing): number {
  return cost + (cost < 4000 ? pricing.belowFour : cost <= 10000 ? pricing.throughTen : cost <= 15000 ? pricing.throughFifteen : pricing.aboveFifteen);
}
