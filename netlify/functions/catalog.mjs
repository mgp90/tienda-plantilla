/*
 * /api/catalog
 *   GET  (public) -> { sections, products, updatedAt }   or 404 if the admin has never saved (the shop then uses js/products.js)
 *   PUT  (admin)  { sections, products }                  -> saves after validation
 */
import { getStore } from "@netlify/blobs";
import { json, requireAdmin } from "../lib/auth.mjs";

const store = () => getStore("catalog", { consistency: "strong" });

const MAX_SECTIONS = 100;
const MAX_PRODUCTS = 2000;
const MAX_IMAGES = 12;
const MAX_OPTIONS = 40;

class Invalid extends Error {}

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const slug = (v) =>
  str(v, 80)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
// Only our own images: static files in /images or photos uploaded through the panel.
const IMAGE_RE = /^(images\/[a-z0-9._-]+\.(jpg|jpeg|png|webp)|\/api\/images\/[a-z0-9-]+\.(jpg|png|webp))$/i;
const image = (v) => {
  const s = str(v, 300);
  return IMAGE_RE.test(s) ? s : null;
};
const price = (v) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 100000) throw new Invalid("Hay un precio no válido.");
  return Math.round(n * 100) / 100;
};

function validate(input) {
  if (!input || !Array.isArray(input.sections) || !Array.isArray(input.products)) throw new Invalid("Formato no válido.");
  if (input.sections.length > MAX_SECTIONS || input.products.length > MAX_PRODUCTS) throw new Invalid("Demasiados elementos.");

  const sectionIds = new Set();
  const sections = input.sections.map((s) => {
    const id = slug(s.id);
    const name = str(s.name, 80);
    if (!id || !name) throw new Invalid("Cada sección necesita un nombre.");
    if (sectionIds.has(id)) throw new Invalid(`La sección "${name}" está repetida.`);
    sectionIds.add(id);
    return { id, name, description: str(s.description, 300), image: image(s.image) || "" };
  });

  const productIds = new Set();
  const products = input.products.map((p) => {
    const id = slug(p.id);
    const title = str(p.title, 120);
    if (!id || !title) throw new Invalid("Cada producto necesita un título.");
    if (productIds.has(id)) throw new Invalid(`El producto "${title}" está repetido.`);
    productIds.add(id);

    const sectionId = [...new Set([].concat(p.sectionId || []).map(slug))].filter((x) => sectionIds.has(x));
    if (!sectionId.length) throw new Invalid(`"${title}" debe estar al menos en una sección.`);

    const images = (Array.isArray(p.images) ? p.images : []).map(image).filter(Boolean).slice(0, MAX_IMAGES);
    const out = { id, sectionId, title, description: str(p.description, 2000), images };

    if (Array.isArray(p.options) && p.options.length) {
      out.options = p.options.slice(0, MAX_OPTIONS).map((o) => {
        const label = str(o.label, 120);
        if (!label) throw new Invalid(`Una opción de "${title}" no tiene nombre.`);
        const opt = { label, price: price(o.price) };
        const idx = Number(o.image);
        if (o.image !== undefined && o.image !== null && o.image !== "" && Number.isInteger(idx) && idx >= 0 && idx < images.length) opt.image = idx;
        return opt;
      });
    } else {
      out.price = price(p.price);
    }
    return out;
  });

  return { sections, products, updatedAt: new Date().toISOString() };
}

export default async (req) => {
  if (req.method === "GET") {
    const data = await store().get("catalog", { type: "json" });
    if (!data) return json({ error: "empty" }, 404);
    return json(data, 200, { "Cache-Control": "no-cache" });
  }

  if (req.method === "PUT") {
    if (!(await requireAdmin(req))) return json({ error: "Sesión caducada" }, 401);
    let body;
    try {
      body = await req.json();
    } catch {
      return json({ error: "Formato no válido." }, 400);
    }
    try {
      const catalog = validate(body);
      await store().setJSON("catalog", catalog);
      return json(catalog);
    } catch (e) {
      if (e instanceof Invalid) return json({ error: e.message }, 400);
      throw e;
    }
  }

  return json({ error: "Método no permitido" }, 405);
};

export const config = { path: "/api/catalog" };
