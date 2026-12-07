/*
 * Emails each new order to the shop, using Resend (https://resend.com, free plan).
 *
 * Netlify runs this function by itself every time someone sends the "pedido" form
 * (only for submissions that passed Netlify's spam filter). It can't be called from the web.
 *
 * Environment variables (Netlify → Project configuration → Environment variables):
 *   RESEND_API_KEY  (required) the API key from resend.com → API Keys
 *   ORDER_EMAIL     (required) where orders are sent; the shop also shows it as contact email until
 *                   another one is saved in the panel → Apariencia. If missing, the panel's email is used.
 *   RESEND_FROM     (optional) sender. Default: "<shop name> <onboarding@resend.dev>"
 *                   onboarding@resend.dev only delivers to the email of your Resend account,
 *                   so create the Resend account with ORDER_EMAIL. To send from your own domain,
 *                   verify it in Resend and set e.g. "Mi Tienda <pedidos@your-domain.com>".
 * If anything fails, the order is still saved in Netlify → Forms → pedido.
 */
import { connectLambda, getStore } from "@netlify/blobs";

const DEFAULT_NAME = "Mi Tienda";
const EMAIL = /^[^\s@<>"',]{1,64}@[^\s@<>"',]{1,255}\.[a-z]{2,}$/i;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const clean = (s, max = 4000) => String(s ?? "").replace(/\r/g, "").trim().slice(0, max);
const oneLine = (s, max) => clean(s, max).replace(/[\n\t]+/g, " ");

/** Shop name and contact email saved in the panel → Apariencia (if any). */
async function savedSettings(event) {
  try {
    connectLambda(event);
    const s = (await getStore("catalog").get("settings", { type: "json" })) || {};
    return {
      name: (typeof s.shopName === "string" && s.shopName.trim()) || DEFAULT_NAME,
      email: typeof s.email === "string" ? s.email.trim() : "",
    };
  } catch {
    return { name: DEFAULT_NAME, email: "" };
  }
}

export const handler = async (event) => {
  let payload;
  try {
    ({ payload } = JSON.parse(event.body || "{}"));
  } catch {
    return { statusCode: 400, body: "Bad request" };
  }
  if (!payload || payload.form_name !== "pedido") return { statusCode: 200, body: "Ignored" };

  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error("Order email not sent: RESEND_API_KEY is not set. The order is saved in Netlify Forms.");
    return { statusCode: 200, body: "No email configured" };
  }

  const d = payload.data || {};
  const order = {
    nombre: oneLine(d.nombre, 120),
    telefono: oneLine(d.telefono, 40),
    email: oneLine(d.email, 254),
    comentarios: clean(d.comentarios, 3000),
    pedido: clean(d.pedido, 8000),
    total: oneLine(d.total, 60),
  };
  const saved = await savedSettings(event);
  const name = saved.name;
  const to = (process.env.ORDER_EMAIL || saved.email).trim();
  if (!EMAIL.test(to)) {
    console.error("Order email not sent: set ORDER_EMAIL in Netlify. The order is saved in Netlify Forms.");
    return { statusCode: 200, body: "No email configured" };
  }
  const from = (process.env.RESEND_FROM || `${name.replace(/[<>"]/g, "")} <onboarding@resend.dev>`).trim();
  const when = new Date(payload.created_at || Date.now()).toLocaleString("es-ES", { timeZone: "Europe/Madrid" });

  const text = [
    `Nuevo pedido en ${name}`,
    `Fecha: ${when}`,
    "",
    `Nombre: ${order.nombre}`,
    `Teléfono: ${order.telefono}`,
    `Email: ${order.email}`,
    "",
    "Pedido:",
    order.pedido,
    "",
    `Total productos: ${order.total}`,
    "",
    `Comentarios: ${order.comentarios || "(ninguno)"}`,
    "",
    "Responde a este email para escribir directamente al cliente.",
  ].join("\n");

  const row = (label, value) =>
    `<tr><td style="padding:4px 12px 4px 0;color:#666;vertical-align:top">${label}</td><td style="padding:4px 0">${value}</td></tr>`;
  const phone = order.telefono.replace(/[^\d+]/g, "");
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#222;max-width:600px">
  <h2 style="margin:0 0 4px">Nuevo pedido</h2>
  <p style="margin:0 0 16px;color:#666">${esc(name)} · ${esc(when)}</p>
  <table style="border-collapse:collapse;margin-bottom:16px">
    ${row("Nombre", `<strong>${esc(order.nombre)}</strong>`)}
    ${row("Teléfono", phone ? `<a href="tel:${esc(phone)}">${esc(order.telefono)}</a>` : esc(order.telefono))}
    ${row("Email", EMAIL.test(order.email) ? `<a href="mailto:${esc(order.email)}">${esc(order.email)}</a>` : esc(order.email))}
  </table>
  <h3 style="margin:0 0 6px">Pedido</h3>
  <pre style="font-family:inherit;white-space:pre-wrap;background:#f6f2ec;padding:12px;border-radius:8px;margin:0 0 10px">${esc(order.pedido)}</pre>
  <p style="margin:0 0 16px"><strong>Total productos: ${esc(order.total)}</strong></p>
  <h3 style="margin:0 0 6px">Comentarios</h3>
  <p style="white-space:pre-wrap;margin:0 0 16px">${esc(order.comentarios || "(ninguno)")}</p>
  <p style="color:#666;font-size:13px">Responde a este email para escribir directamente al cliente.</p>
</div>`;

  const body = {
    from,
    to: [to],
    subject: `Nuevo pedido de ${order.nombre || "un cliente"}${order.total ? ` · ${order.total}` : ""}`,
    text,
    html,
  };
  if (EMAIL.test(order.email)) body.reply_to = order.email;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      console.error(`Order email failed (${res.status}): ${(await res.text()).slice(0, 500)}`);
      return { statusCode: 200, body: "Email failed" };
    }
  } catch (err) {
    console.error("Order email failed:", err);
    return { statusCode: 200, body: "Email failed" };
  }
  return { statusCode: 200, body: "Sent" };
};
