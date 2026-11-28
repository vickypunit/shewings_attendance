import { EncryptJWT, jwtDecrypt } from "jose";
import { config, TOKEN_MAX_AGE_SECONDS } from "./config";
import type { EmployeeUser } from "./normalize";
import { resolvePortalRole } from "./admin-access";

export type SessionData = {
  token: string; // Laravel API token. Lives only inside the encrypted HttpOnly cookie.
  user: EmployeeUser;
  role: "employee" | "admin" | "dual";
};

export function isSessionSecretConfigured(): boolean {
  const secret = process.env.SESSION_SECRET;
  return Boolean(secret && secret.length >= 32);
}

async function key(): Promise<Uint8Array> {
  const secret = process.env.SESSION_SECRET;
  if (!isSessionSecretConfigured() || !secret) {
    throw new Error("SESSION_SECRET must be set and at least 32 characters long.");
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return new Uint8Array(digest);
}

export async function encryptSession(data: SessionData, maxAgeSeconds = TOKEN_MAX_AGE_SECONDS) {
  return new EncryptJWT({ token: data.token, user: data.user as unknown as Record<string, unknown>, role: data.role, type: data.role, is_admin: data.user.isAdmin })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSeconds}s`)
    .encrypt(await key());
}

export async function decryptSession(value: string | undefined): Promise<SessionData | null> {
  if (!value) return null;
  try {
    const { payload } = await jwtDecrypt(value, await key());
    if (typeof payload.token !== "string") return null;
    const user = (payload.user ?? {}) as EmployeeUser;
    const previousAdminClaim = payload.role === "admin" || payload.role === "dual" || payload.type === "admin" || payload.type === "dual";
    const isAdmin = user.isAdmin === true || payload.is_admin === true || (user.isAdmin === undefined && previousAdminClaim);
    const hasEmployeeProfile = user.hasLinkedProfile === true || (user.hasLinkedProfile === undefined && (payload.role === "dual" || payload.type === "dual" || (!!user.employeeId && ["employee", "intern"].includes(user.employeeType ?? ""))));
    const role = resolvePortalRole(isAdmin, hasEmployeeProfile, config.allowDualPortal());
    return { token: payload.token, user, role };
  } catch {
    return null;
  }
}
