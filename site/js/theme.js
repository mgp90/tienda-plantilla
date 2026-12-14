/*
 * Ajustes de la marca: nombre, lema, email de contacto, logo y colores.
 * - DEFAULTS son los valores iniciales (se usan hasta que se guarden otros desde el panel → Apariencia).
 * - Los ajustes guardados vienen de /api/settings. Se recuerdan en el navegador para aplicar los colores
 *   al instante en la siguiente visita (sin parpadeo).
 * Este archivo se carga en el <head>, antes que el resto de la página.
 */
(function () {
  "use strict";

  const CACHE_KEY = "tienda-settings";

  const DEFAULTS = {
    shopName: "Mi Tienda",
    tagline: "Pon aquí el lema de tu tienda",
    email: "tu-email@ejemplo.com", // se sustituye por ORDER_EMAIL de Netlify o por el email guardado en el panel
    owner: "", // titular para la política de privacidad: nombre, NIF/DNI y dirección (opcional)
    logo: "images/logo.png",
    colors: {
      accent: "#4f8a2b", // botones, sección activa, precios
      dark: "#111311", // cabecera, pie y portada
      background: "#f6f2ec", // fondo de la página
    },
  };

  const HEX = /^#[0-9a-f]{6}$/i;

  function merge(s) {
    s = s && typeof s === "object" ? s : {};
    const c = s.colors && typeof s.colors === "object" ? s.colors : {};
    const pick = (v, d) => (typeof v === "string" && v.trim() ? v.trim() : d);
    const color = (v, d) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : d);
    return {
      shopName: pick(s.shopName, DEFAULTS.shopName),
      tagline: typeof s.tagline === "string" ? s.tagline : DEFAULTS.tagline,
      email: pick(s.email, DEFAULTS.email),
      owner: typeof s.owner === "string" ? s.owner.trim() : DEFAULTS.owner,
      logo: pick(s.logo, DEFAULTS.logo),
      colors: {
        accent: color(c.accent, DEFAULTS.colors.accent),
        dark: color(c.dark, DEFAULTS.colors.dark),
        background: color(c.background, DEFAULTS.colors.background),
      },
    };
  }

  /* ---------- Color helpers ---------- */
  const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const toHex = (rgb) => "#" + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
  const mix = (a, b, t) => {
    const x = toRgb(a);
    const y = toRgb(b);
    return toHex(x.map((v, i) => v + (y[i] - v) * t));
  };
  function luminance(hex) {
    const [r, g, b] = toRgb(hex).map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  /** White or near-black text, whichever reads better on `hex`. */
  const textOn = (hex) => (luminance(hex) > 0.4 ? "#161616" : "#ffffff");

  /** The CSS colour variables for a set of colours (also used by the admin preview). */
  const palette = (colors) => ({
    accent: colors.accent,
    "accent-dark": mix(colors.accent, "#000000", 0.22),
    "accent-light": mix(colors.accent, "#ffffff", 0.4),
    "on-accent": textOn(colors.accent),
    dark: colors.dark,
    bg: colors.background,
  });

  /** Sets the CSS colour variables (works before <body> exists). */
  function applyColors(colors) {
    const root = document.documentElement.style;
    for (const [k, v] of Object.entries(palette(colors))) root.setProperty(`--${k}`, v);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = colors.dark;
  }

  /** `base` prefixes relative image paths (e.g. "../" from /adminpanel/). */
  const resolve = (src, base = "") => (src && !src.startsWith("/") && !/^https?:/.test(src) ? base + src : src);

  /**
   * Applies everything to the page. Elements opt in with data attributes:
   *   data-shop="name" | "tagline" | "email" (text + mailto) | "logo" (img src) | "owner" (hidden when empty)
   */
  function apply(settings, base = "") {
    applyColors(settings.colors);
    if (!document.body) return;
    document.querySelectorAll('[data-shop="name"]').forEach((el) => (el.textContent = settings.shopName));
    document.querySelectorAll('[data-shop="tagline"]').forEach((el) => (el.textContent = settings.tagline));
    document.querySelectorAll('[data-shop="owner"]').forEach((el) => {
      el.textContent = settings.owner;
      const row = el.closest("[data-shop-row]");
      if (row) row.hidden = !settings.owner;
    });
    document.querySelectorAll('[data-shop="email"]').forEach((el) => {
      el.textContent = settings.email;
      if (el.tagName === "A") el.href = `mailto:${settings.email}`;
    });
    document.querySelectorAll('[data-shop="logo"]').forEach((el) => (el.src = resolve(settings.logo, base)));
    document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((el) => (el.href = resolve(settings.logo, base)));
  }

  function cached() {
    try {
      return merge(JSON.parse(localStorage.getItem(CACHE_KEY)));
    } catch {
      return merge(null);
    }
  }

  /** Fetches the saved settings (falls back to cache/defaults); remembers them for the next visit. */
  async function load() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetch("/api/settings", { signal: ctrl.signal, cache: "no-cache" });
      if (res.status === 404) {
        localStorage.removeItem(CACHE_KEY);
        return merge(null);
      }
      if (!res.ok) return cached();
      const s = merge(await res.json());
      localStorage.setItem(CACHE_KEY, JSON.stringify(s));
      return s;
    } catch {
      return cached();
    } finally {
      clearTimeout(timer);
    }
  }

  // Apply the remembered colours immediately (this runs in <head>, before the page is drawn).
  applyColors(cached().colors);

  window.ShopTheme = { DEFAULTS, merge, apply, applyColors, palette, load, cached, luminance, textOn, resolve, CACHE_KEY };
})();
