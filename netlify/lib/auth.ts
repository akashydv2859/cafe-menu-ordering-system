import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const COOKIE = "kc_admin";
const MAX_AGE = 12 * 60 * 60; // 12 hours

const env = (k: string) => (globalThis as any).Netlify?.env?.get(k) ?? process.env[k] ?? "";
const sha = (s: string) => createHash("sha256").update(s).digest();

// Signing key comes from the admin credentials, so changing the password logs everyone out.
const key = () => sha(`kc-session:${env("ADMIN_EMAIL").trim().toLowerCase()}:${env("ADMIN_PASSWORD")}`);

export function credentialsConfigured() {
  return !!env("ADMIN_EMAIL").trim() && !!env("ADMIN_PASSWORD");
}

export function checkCredentials(email: string, password: string) {
  if (!credentialsConfigured()) return false;
  const okEmail = timingSafeEqual(sha(String(email).trim().toLowerCase()), sha(env("ADMIN_EMAIL").trim().toLowerCase()));
  const okPass = timingSafeEqual(sha(String(password)), sha(env("ADMIN_PASSWORD")));
  return okEmail && okPass;
}

function sign(payload: string) {
  return createHmac("sha256", key()).update(payload).digest("base64url");
}

export function sessionCookie() {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const token = `${exp}.${sign(String(exp))}`;
  return `${COOKIE}=${token}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${MAX_AGE}`;
}

export const clearCookie = () => `${COOKIE}=; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export function isAdmin(req: Request) {
  if (!credentialsConfigured()) return false;
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return false;
  const [exp, sig] = m[1].split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(exp));
  return a.length === b.length && timingSafeEqual(a, b);
}
