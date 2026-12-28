import { json, reply, respond } from "@/lib/api";
import { cartQuoteSchema } from "@/modules/cart/schema";
import { quoteCart } from "@/modules/cart/service";

export function POST(request: Request) {
  return respond(async () => reply(await quoteCart(await json(request, cartQuoteSchema, 768 * 1024))));
}
