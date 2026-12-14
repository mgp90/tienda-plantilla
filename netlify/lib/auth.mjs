/*
 * Admin login helpers (server side only — never sent to the browser).
 *
 * - Credentials live in Netlify Blobs (store "admin", key "auth"), with the password hashed (scrypt + salt).
 * - There is no built-in password. The first login uses the Netlify environment variables
 *   ADMIN_PASSWORD (at least MIN_PASSWORD characters) and ADMIN_USER (optional, default "admin").
 *   Until ADMIN_PASSWORD is set, nobody can log in. After the password is changed from the panel,
 *   the variables are no longer used (they are used again only if the "auth" record is deleted).
 *   Old records created with the former default password (admin / 1234) are not accepted any more.
 * - A successful login returns a signed token (HMAC) valid for SESSION_HOURS. Changing the password
 *   invalidates every existing token.
 * - After MAX_FAILS wrong attempts from the same IP, logins from it are blocked for LOCK_MINUTES.
 */
import { getStore } from "@netlify/blobs";
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const DEFAULT_USER = "admin";
export const MIN_PASSWORD = 10;
const SESSION_HOURS = 8;
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

export const adminStore = () => getStore("admin", { consistency: "strong" });

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers },
  });

function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  return { salt, hash: scryptSync(String(password), salt, 64).toString("hex") };
}

function safeEqual(a, b) {
  const ha = createHash("sha256").update(String(a)).digest();
  const hb = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

/** The first-login password from the Netlify variables, or "" if it is missing or too short. */
function envPassword() {
  const password = process.env.ADMIN_PASSWORD || "";
  return password.length >= MIN_PASSWORD ? password : "";
}

/**
 * Returns the stored auth record, creating it from ADMIN_USER / ADMIN_PASSWORD the first time.
 * Returns null while no valid password is configured (login is then impossible).
 */
export async function getAuth() {
  const store = adminStore();
  let auth = await store.get("auth", { type: "json" });
  if (auth && !auth.isDefault) return auth;
  // No record yet, or one made with the old public default password (admin / 1234): never accept it.
  const password = envPassword();
  if (!password) return null;
  const user = String(process.env.ADMIN_USER || DEFAULT_USER).trim() || DEFAULT_USER;
  auth = { user, ...hashPassword(password), secret: randomBytes(32).toString("hex"), version: 1, isDefault: false };
  await store.setJSON("auth", auth);
  return auth;
}

export function checkCredentials(auth, user, password) {
  const userOk = safeEqual(String(user || "").trim(), auth.user);
  const { hash } = hashPassword(password, auth.salt);
  const passOk = timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(auth.hash, "hex"));
  return userOk && passOk;
}

export async function setCredentials(auth, user, password) {
  const updated = {
    ...auth,
    user,
    ...hashPassword(password),
    secret: randomBytes(32).toString("hex"),
    version: (auth.version || 1) + 1,
    isDefault: false,
  };
  await adminStore().setJSON("auth", updated);
  return updated;
}

const b64url = (s) => Buffer.from(s).toString("base64url");
const sign = (secret, data) => createHmac("sha256", secret).update(data).digest("base64url");

export function createToken(auth) {
  const payload = b64url(JSON.stringify({ u: auth.user, v: auth.version, exp: Date.now() + SESSION_HOURS * 3600e3 }));
  return `${payload}.${sign(auth.secret, payload)}`;
}

/** Returns the auth record if the request carries a valid session token, otherwise null. */
export async function requireAdmin(req) {
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const auth = await getAuth();
  if (!auth || !safeEqual(signature, sign(auth.secret, payload))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (data.v !== auth.version || data.u !== auth.user || Date.now() > data.exp) return null;
    return auth;
  } catch {
    return null;
  }
}

/* ---------- Brute-force protection ---------- */
const ipKey = (ip) => `fails/${createHash("sha256").update(String(ip || "unknown")).digest("hex").slice(0, 32)}`;

export async function lockedMinutesLeft(ip) {
  const rec = await adminStore().get(ipKey(ip), { type: "json" });
  if (rec && rec.until && rec.until > Date.now()) return Math.ceil((rec.until - Date.now()) / 60000);
  return 0;
}

export async function registerFailure(ip) {
  const store = adminStore();
  const key = ipKey(ip);
  const rec = (await store.get(key, { type: "json" })) || { count: 0 };
  if (rec.until && rec.until <= Date.now()) rec.count = 0;
  rec.count += 1;
  rec.until = rec.count >= MAX_FAILS ? Date.now() + LOCK_MINUTES * 60000 : 0;
  await store.setJSON(key, rec);
  return Math.max(0, MAX_FAILS - rec.count);
}

export async function clearFailures(ip) {
  await adminStore().delete(ipKey(ip));
}
