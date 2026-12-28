export type ErrorCode =
  | "VALIDATION" | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND"
  | "CONFLICT" | "RATE_LIMITED" | "INVALID_TOKEN" | "INTERNAL";

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly retryAfter?: number,
  ) {
    super(message);
  }
}

export const forbidden = () => new AppError(403, "FORBIDDEN", "Vous n’avez pas accès à cette ressource.");
export const unauthenticated = () => new AppError(401, "UNAUTHENTICATED", "Veuillez vous connecter.");
export const conflict = (message: string) => new AppError(409, "CONFLICT", message);
export const invalidToken = () => new AppError(400, "INVALID_TOKEN", "Ce lien est invalide ou a expiré.");
