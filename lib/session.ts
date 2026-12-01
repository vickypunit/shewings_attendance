import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, TOKEN_MAX_AGE_SECONDS, config } from "./config";
import { decryptSession, encryptSession, type SessionData } from "./session-crypto";

export type { SessionData };

const cookieOptions = (maxAge?: number) => ({
  httpOnly: true,
  secure: config.cookieSecure(),
  sameSite: "lax" as const,
  path: "/",
  ...(maxAge === undefined ? {} : { maxAge }),
});

export async function getSession(): Promise<SessionData | null> {
  const store = await cookies();
  return decryptSession(store.get(SESSION_COOKIE)?.value);
}

export async function setSession(data: SessionData, maxAgeSeconds = TOKEN_MAX_AGE_SECONDS, rememberMe = true) {
  const store = await cookies();
  store.set(SESSION_COOKIE, await encryptSession(data, maxAgeSeconds), cookieOptions(rememberMe ? maxAgeSeconds : undefined));
}

export async function clearSession() {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", cookieOptions(0));
}
