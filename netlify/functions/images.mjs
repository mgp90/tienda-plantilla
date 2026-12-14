/*
 * Photos uploaded from the admin panel.
 *   POST /api/images  (admin) { full: <base64>, thumb: <base64>, format: "jpg" | "png" } -> { src: "/api/images/<id>.<ext>" }
 *        Product/section photos are JPEG; PNG is used for logos (keeps the transparent background).
 *   GET  /api/images/<id>.<ext>           full photo
 *   GET  /api/images/thumbs/<id>.<ext>    small photo for cards (same name, like /images/thumbs/)
 * The panel resizes photos in the browser before uploading, so they stay small.
 */
import { getStore } from "@netlify/blobs";
import { randomBytes } from "node:crypto";
import { json, requireAdmin } from "../lib/auth.mjs";

const store = () => getStore("images");
const MAX_FULL = 3 * 1024 * 1024;
const MAX_THUMB = 600 * 1024;

const FORMATS = {
  jpg: { type: "image/jpeg", check: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  png: { type: "image/png", check: (b) => b.length > 8 && b.toString("hex", 0, 8) === "89504e470d0a1a0a" },
  webp: { type: "image/webp", check: (b) => b.length > 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP" },
};

function decode(b64, max, format) {
  if (typeof b64 !== "string") return null;
  const buf = Buffer.from(b64.replace(/^data:image\/[a-z]+;base64,/, ""), "base64");
  return buf.length && buf.length <= max && FORMATS[format].check(buf) ? buf : null;
}

export default async (req) => {
  const path = new URL(req.url).pathname.replace(/^\/api\/images\/?/, "");

  if (req.method === "GET") {
    const m = path.match(/^(?:thumbs\/)?[a-z0-9-]+\.(jpg|png|webp)$/);
    if (!m) return new Response("Not found", { status: 404 });
    const data = await store().get(path, { type: "arrayBuffer" });
    if (!data) return new Response("Not found", { status: 404 });
    return new Response(data, {
      headers: {
        "Content-Type": FORMATS[m[1]].type,
        "Cache-Control": "public, max-age=31536000, immutable",
        // Photo files never change (a new photo gets a new name), so Netlify's CDN can keep them for good:
        // after the first view they are served from the nearest CDN server without running this function.
        "Netlify-CDN-Cache-Control": "public, max-age=31536000, immutable, durable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  }

  if (req.method === "POST" && path === "") {
    if (!(await requireAdmin(req))) return json({ error: "Sesión caducada" }, 401);
    let body;
    try {
      body = await req.json();
    } catch {
      return json({ error: "Formato no válido." }, 400);
    }
    const format = ["png", "webp"].includes(body.format) ? body.format : "jpg";
    const full = decode(body.full, MAX_FULL, format);
    const thumb = decode(body.thumb, MAX_THUMB, format);
    if (!full || !thumb) return json({ error: "La foto no es válida o es demasiado grande." }, 400);
    const id = `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;
    await store().set(`${id}.${format}`, full);
    await store().set(`thumbs/${id}.${format}`, thumb);
    return json({ src: `/api/images/${id}.${format}` });
  }

  return json({ error: "No encontrado" }, 404);
};

export const config = { path: ["/api/images", "/api/images/*"] };
