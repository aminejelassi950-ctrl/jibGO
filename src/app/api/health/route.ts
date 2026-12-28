import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    await db().$queryRaw`SELECT 1::int FROM "User" LIMIT 1`;
    return NextResponse.json({ data: { status: "ok" } }, { headers });
  } catch {
    return NextResponse.json(
      { error: { code: "UNAVAILABLE", message: "Service temporairement indisponible." } },
      { status: 503, headers },
    );
  }
}
