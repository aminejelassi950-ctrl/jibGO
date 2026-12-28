export async function api<T>(url: string, payload?: unknown, method = payload === undefined ? "GET" : "POST"): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    method,
    ...(payload === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message ?? "Une erreur est survenue.");
  return result.data;
}
