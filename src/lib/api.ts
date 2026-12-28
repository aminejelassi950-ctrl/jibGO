import { NextResponse } from "next/server";
import type { z } from "zod";
import { getEnv } from "@/config/env";
import { AppError, forbidden } from "@/lib/errors";

const privateHeaders = { "Cache-Control": "private, no-store" };

export function reply<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status, headers: privateHeaders });
}

export function assertBrowserOrigin(request: Request) {
  if (request.headers.get("origin") !== getEnv().AUTH_URL.origin || request.headers.get("sec-fetch-site") === "cross-site") {
    throw forbidden();
  }
}

export async function respond(handler: () => Promise<Response> | Response) {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof AppError) {
      const headers = new Headers(privateHeaders);
      if (error.retryAfter) headers.set("Retry-After", String(error.retryAfter));
      return NextResponse.json(
        { error: { code: error.code, message: error.message } },
        { status: error.status, headers },
      );
    }
    console.error("[api] request_failed");
    return NextResponse.json(
      { error: { code: "INTERNAL", message: "Une erreur est survenue. Réessayez plus tard." } },
      { status: 500, headers: privateHeaders },
    );
  }
}

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new AppError(400, "VALIDATION", result.error.issues[0]?.message ?? "Requête invalide.");
  }
  return result.data;
}

export async function limitedBody(request: Request, maxBytes = 12_288) {
  const reader = request.body?.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let body = "";
  let size = 0;

  try {
    while (reader) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        void reader.cancel().catch(() => {});
        throw new AppError(413, "VALIDATION", "Requête trop volumineuse.");
      }
      body += decoder.decode(value, { stream: true });
    }
    return body + decoder.decode();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(400, "VALIDATION", "Requête invalide.");
  }
}

export async function json<T>(request: Request, schema: z.ZodType<T>, maxBytes?: number) {
  assertBrowserOrigin(request);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new AppError(415, "VALIDATION", "Format de requête invalide.");
  }
  const body = await limitedBody(request, maxBytes);
  try {
    return parse(schema, JSON.parse(body));
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(400, "VALIDATION", "Requête invalide.");
  }
}
