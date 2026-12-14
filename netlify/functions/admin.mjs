/*
 * /api/admin/login     POST { user, password }               -> { token, user, isDefault }
 * /api/admin/session   GET  (Bearer token)                   -> { user, isDefault }
 * /api/admin/password  POST { current, user, password } (auth) -> { token, user, isDefault }
 */
import {
  checkCredentials,
  clearFailures,
  createToken,
  getAuth,
  json,
  lockedMinutesLeft,
  MIN_PASSWORD,
  registerFailure,
  requireAdmin,
  setCredentials,
} from "../lib/auth.mjs";

const NOT_CONFIGURED =
  `El panel aún no tiene contraseña. En Netlify → Project configuration → Environment variables, crea ADMIN_PASSWORD ` +
  `(mínimo ${MIN_PASSWORD} caracteres) y, si quieres, ADMIN_USER. Después vuelve a desplegar la web.`;

async function readBody(req) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

export default async (req, context) => {
  const action = new URL(req.url).pathname.split("/").pop();
  const ip = context.ip;

  if (action === "login" && req.method === "POST") {
    const locked = await lockedMinutesLeft(ip);
    if (locked) return json({ error: `Demasiados intentos. Prueba de nuevo en ${locked} min.` }, 429);
    const { user, password } = await readBody(req);
    const auth = await getAuth();
    if (!auth) return json({ error: NOT_CONFIGURED, setup: true }, 503);
    if (!checkCredentials(auth, user, password)) {
      const left = await registerFailure(ip);
      return json(
        { error: left ? `Usuario o contraseña incorrectos. Te quedan ${left} intentos.` : "Demasiados intentos. Prueba de nuevo en 15 min." },
        401
      );
    }
    await clearFailures(ip);
    return json({ token: createToken(auth), user: auth.user, isDefault: !!auth.isDefault });
  }

  if (action === "session" && req.method === "GET") {
    const auth = await requireAdmin(req);
    if (!auth) return json({ error: "Sesión caducada" }, 401);
    return json({ user: auth.user, isDefault: !!auth.isDefault });
  }

  if (action === "password" && req.method === "POST") {
    const auth = await requireAdmin(req);
    if (!auth) return json({ error: "Sesión caducada" }, 401);
    const { current, user, password } = await readBody(req);
    if (!checkCredentials(auth, auth.user, current)) return json({ error: "La contraseña actual no es correcta." }, 400);
    const newUser = String(user || "").trim();
    if (!/^[A-Za-z0-9._@-]{3,40}$/.test(newUser))
      return json({ error: "El usuario debe tener entre 3 y 40 caracteres (letras, números, . _ @ -)." }, 400);
    if (typeof password !== "string" || password.length < MIN_PASSWORD || password.length > 200)
      return json({ error: `La nueva contraseña debe tener al menos ${MIN_PASSWORD} caracteres.` }, 400);
    if (password === current) return json({ error: "La nueva contraseña debe ser distinta de la actual." }, 400);
    if (/^(.)\1+$/.test(password) || /^(0123456789|1234567890|abcdefghij|qwertyuiop|contraseña|password)/i.test(password))
      return json({ error: "Esa contraseña es demasiado fácil de adivinar. Elige otra." }, 400);
    const updated = await setCredentials(auth, newUser, password);
    return json({ token: createToken(updated), user: updated.user, isDefault: false });
  }

  return json({ error: "No encontrado" }, 404);
};

export const config = { path: "/api/admin/*" };
