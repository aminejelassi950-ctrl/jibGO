import { db } from "@/lib/db";
import { currentUser } from "@/modules/authorization/server";
import { canManageRestaurant } from "@/modules/authorization/policy";
import { z } from "zod";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.cuid().safeParse((await params).id);
  if (!id.success) return new Response(null, { status: 404 });
  const product = await db().product.findUnique({ where: { id: id.data }, select: { photo: true, available: true, store: { select: { published: true, ownerId: true } } } });
  if (!product?.photo) return new Response(null, { status: 404 });
  if (!product.store.published || !product.available) {
    const user = await currentUser();
    if (!user || !canManageRestaurant(user) || user.id !== product.store.ownerId) return new Response(null,{ status: 404 });
  }
  return new Response(new Uint8Array(product.photo), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
