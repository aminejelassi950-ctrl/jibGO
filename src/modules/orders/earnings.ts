import { db } from "@/lib/db";
import { site } from "@/config/site";

const dateKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: site.timezone, year: "numeric", month: "2-digit", day: "2-digit",
});
export function tunisDate(date = new Date()) {
  return dateKey.format(date);
}

export function shiftDay(day: string, amount: number) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function validReportDay(value: string | string[] | undefined, today: string) {
  if (typeof value !== "string" || !/^20\d{2}-\d{2}-\d{2}$/.test(value) || value > today) return today;
  const date = new Date(value + "T12:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : today;
}

// Tunisia has used UTC+01:00 year-round since 2009. All JIBGO deliveries are newer.
export function tunisDayBounds(day: string) {
  return {
    gte: new Date(day + "T00:00:00+01:00"),
    lt: new Date(shiftDay(day, 1) + "T00:00:00+01:00"),
  };
}

export function earningsBreakdown(order: {
  subtotalMillimes: bigint; restaurantCostMillimes: bigint; courierCommissionMillimes: bigint;
  serviceFeeMillimes: number; deliveryFeeMillimes: number; totalMillimes: bigint;
}) {
  const restaurant = Number(order.restaurantCostMillimes);
  const commission = Number(order.subtotalMillimes - order.restaurantCostMillimes);
  const courierCommission = Number(order.courierCommissionMillimes);
  const income = courierCommission + order.deliveryFeeMillimes;
  const cash = Number(order.totalMillimes);
  return {
    restaurant, commission, courierCommission, income, cash,
    delivery: order.deliveryFeeMillimes, service: order.serviceFeeMillimes,
    due: cash - restaurant - income,
  };
}

export async function courierDayReport(courierId: string, day: string) {
  const rows = await db().deliveryOrder.findMany({
    where: { courierId, status: "DELIVERED", deliveredAt: tunisDayBounds(day) },
    select: {
      id: true, storeName: true, deliveredAt: true, totalMillimes: true, subtotalMillimes: true,
      restaurantCostMillimes: true, restaurantCostReported: true, courierCommissionMillimes: true,
      serviceFeeMillimes: true, deliveryFeeMillimes: true,
    },
    orderBy: [{ deliveredAt: "desc" }, { id: "desc" }],
  });
  const orders = rows.map((order) => {
    // Enforced by DeliveryOrder_financial_state and DeliveryOrder_dispatch_state.
    if (order.restaurantCostMillimes === null || order.courierCommissionMillimes === null || !order.deliveredAt) {
      throw new Error("Missing delivery financial snapshot");
    }
    return {
      id: order.id, storeName: order.storeName, deliveredAt: order.deliveredAt,
      costReported: order.restaurantCostReported,
      ...earningsBreakdown({ ...order, restaurantCostMillimes: order.restaurantCostMillimes, courierCommissionMillimes: order.courierCommissionMillimes }),
    };
  });
  const totals = orders.reduce((sum, row) => ({
    income: sum.income + row.income, due: sum.due + row.due, cash: sum.cash + row.cash,
    restaurant: sum.restaurant + row.restaurant, delivery: sum.delivery + row.delivery,
    commission: sum.commission + row.commission, courierCommission: sum.courierCommission + row.courierCommission,
    service: sum.service + row.service,
  }), { income: 0, due: 0, cash: 0, restaurant: 0, delivery: 0, commission: 0, courierCommission: 0, service: 0 });
  return { orders, totals };
}
