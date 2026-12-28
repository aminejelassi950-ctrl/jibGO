import { randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";

const options = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };
export const hashPassword = (value: string) => hash(value, options);
export const verifyPassword = (digest: string, value: string) => verify(digest, value);

let decoy: Promise<string> | undefined;
export async function checkPassword(password: string, storedHash: string | null | undefined) {
  decoy ??= hashPassword(randomBytes(32).toString("hex"));
  const dummyHash = await decoy;
  return (await verifyPassword(storedHash ?? dummyHash, password)) && Boolean(storedHash);
}
