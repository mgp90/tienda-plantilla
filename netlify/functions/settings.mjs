/*
 * /api/settings — brand settings (name, tagline, contact email, owner for the privacy page, logo, colours)
 *   GET  (public) -> settings. If never saved: { email: ORDER_EMAIL } when that variable is set, else 404
 *                    (the site fills in the rest with the defaults in site/js/theme.js)
 *   PUT  (admin)  -> saves after validation
 */
import { getStore } from "@netlify/blobs";
import { json, requireAdmin } from "../lib/auth.mjs";

const store = () => getStore("catalog", { consistency: "strong" });

const HEX = /^#[0-9a-f]{6}$/i;
const EMAIL = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,255}\.[a-z]{2,}$/i;
const LOGO = /^(images\/[a-z0-9._-]+\.(png|jpg|jpeg|webp|svg)|\/api\/images\/[a-z0-9-]+\.(png|jpg))$/i;

function validate(s) {
  if (!s || typeof s !== "object") throw new Error("Formato no válido.");
  const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const shopName = str(s.shopName, 60);
  if (!shopName) throw new Error("Escribe el nombre de la marca.");
  const email = str(s.email, 254);
  if (!EMAIL.test(email)) throw new Error("El email no es válido.");
  const logo = str(s.logo, 300);
  if (!LOGO.test(logo)) throw new Error("El logo no es válido.");
  const c = s.colors || {};
  for (const k of ["accent", "dark", "background"]) if (!HEX.test(c[k] || "")) throw new Error("Hay un color no válido.");
  return {
    shopName,
    tagline: str(s.tagline, 120),
    email,
    owner: str(s.owner, 200),
    logo,
    colors: { accent: c.accent.toLowerCase(), dark: c.dark.toLowerCase(), background: c.background.toLowerCase() },
    updatedAt: new Date().toISOString(),
  };
}

export default async (req) => {
  if (req.method === "GET") {
    const data = await store().get("settings", { type: "json" });
    if (!data) {
      // Nothing saved from the panel yet: the shop shows the email from the ORDER_EMAIL variable, if set.
      const email = (process.env.ORDER_EMAIL || "").trim();
      if (EMAIL.test(email)) return json({ email }, 200, { "Cache-Control": "no-cache" });
      return json({ error: "empty" }, 404);
    }
    return json(data, 200, { "Cache-Control": "no-cache" });
  }
  if (req.method === "PUT") {
    if (!(await requireAdmin(req))) return json({ error: "Sesión caducada" }, 401);
    try {
      const settings = validate(await req.json());
      await store().setJSON("settings", settings);
      return json(settings);
    } catch (e) {
      return json({ error: e.message || "Formato no válido." }, 400);
    }
  }
  return json({ error: "Método no permitido" }, 405);
};

export const config = { path: "/api/settings" };
