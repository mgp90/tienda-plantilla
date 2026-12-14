/* Lógica de la tienda: rutas, popup de producto, carrito y envío del pedido. */
(function () {
  "use strict";

  const CART_KEY = "tienda-cart-v2";
  const app = document.getElementById("app");
  const money = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
  const fmt = (n) => money.format(n);

  // The catalog starts as js/products.js and is replaced by the one saved from the admin panel (/api/catalog).
  const catalog = { sections: SECTIONS, products: PRODUCTS };
  // Name, slogan, email, logo and colours (js/theme.js), replaced by the ones saved in the admin panel → Apariencia.
  let settings = ShopTheme.cached();

  const productById = (id) => catalog.products.find((p) => p.id === id);
  const sectionById = (id) => catalog.sections.find((s) => s.id === id);
  const inSection = (p, id) => [].concat(p.sectionId).includes(id);

  const esc = (str) =>
    String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const hasOptions = (p) => Array.isArray(p.options) && p.options.length > 0;

  /** Lighter WebP copy of a photo in site/images (made with the command in the README). If one is missing,
   *  the error listener at the end falls back to the .jpg. Photos uploaded from the panel are used as they are. */
  const webp = (src) => String(src || "").replace(/^(\/?images\/[^?#]+)\.jpg$/, "$1.webp");
  /** Small version of a photo (images/thumbs/… or /api/images/thumbs/…) for cards and lists; faster on phones. */
  const thumb = (src) => webp(String(src || "").replace(/^(\/?(?:api\/)?images\/)(?!thumbs\/)([^/]+\.(?:jpg|webp))$/, "$1thumbs/$2"));

  /** Price of a product for a given option index; null means "consultar precio". */
  function unitPrice(p, opt) {
    if (hasOptions(p)) {
      const o = p.options[opt] || p.options[0];
      return typeof o.price === "number" ? o.price : null;
    }
    return typeof p.price === "number" ? p.price : null;
  }

  /** Text shown on product cards. */
  function cardPriceLabel(p) {
    if (hasOptions(p)) {
      const prices = p.options.map((o) => o.price).filter((n) => typeof n === "number");
      if (!prices.length) return "Consultar precio";
      const min = Math.min(...prices);
      return prices.every((n) => n === min) ? fmt(min) : `Desde ${fmt(min)}`;
    }
    return typeof p.price === "number" ? fmt(p.price) : "Consultar precio";
  }

  /* ======================= Cart ======================= */
  // Each line: { id, opt (option index or null), qty }. Product data always comes from products.js.
  const lineKey = (l) => `${l.id}|${l.opt}`;

  function loadCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(CART_KEY)) || [];
      const lines = raw.filter((l) => {
        const p = productById(l.id);
        if (!p || !(l.qty > 0)) return false;
        if (hasOptions(p) && !p.options[l.opt]) return false;
        return true;
      });
      // Merge lines that only differed by an old personalisation note
      const merged = [];
      for (const l of lines) {
        const same = merged.find((m) => lineKey(m) === lineKey(l));
        if (same) same.qty = Math.min(99, same.qty + l.qty);
        else merged.push({ id: l.id, opt: l.opt, qty: l.qty });
      }
      return merged;
    } catch {
      return [];
    }
  }
  let cart = [];

  function saveCart() {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    renderCart();
  }

  function addToCart(line) {
    const existing = cart.find((l) => lineKey(l) === lineKey(line));
    if (existing) existing.qty = Math.min(99, existing.qty + line.qty);
    else cart.push(line);
    saveCart();
  }

  function setQty(key, qty) {
    if (qty <= 0) cart = cart.filter((l) => lineKey(l) !== key);
    else {
      const l = cart.find((x) => lineKey(x) === key);
      if (l) l.qty = Math.min(99, qty);
    }
    saveCart();
  }

  const linePrice = (l) => unitPrice(productById(l.id), l.opt);
  const cartTotal = () => cart.reduce((sum, l) => sum + (linePrice(l) ?? 0) * l.qty, 0);
  const cartCount = () => cart.reduce((sum, l) => sum + l.qty, 0);
  const hasUnpriced = () => cart.some((l) => linePrice(l) === null);
  const optionLabel = (l) => {
    const p = productById(l.id);
    return hasOptions(p) && p.options[l.opt] ? p.options[l.opt].label : "";
  };

  /* ======================= Pages ======================= */
  function renderNav(active) {
    document.getElementById("main-nav").innerHTML =
      `<a href="#/" class="${active === "home" ? "active" : ""}">Inicio</a>` +
      catalog.sections.map(
        (s) => `<a href="#/seccion/${esc(s.id)}" class="${s.id === active ? "active" : ""}">${esc(s.name)}</a>`
      ).join("") +
      `<a href="#/como-pedir" class="${active === "como-pedir" ? "active" : ""}">Cómo pedir</a>`;
    const activeLink = document.querySelector("#main-nav a.active");
    document.getElementById("nav-current").textContent = activeLink ? activeLink.textContent : "Elige una sección";
    setNavOpen(false);
  }

  // Phone menu: "Secciones ▾" button opens/closes the list
  const navToggle = document.getElementById("nav-toggle");
  const navEl = document.getElementById("main-nav");
  function setNavOpen(open) {
    navEl.classList.toggle("open", open);
    navToggle.setAttribute("aria-expanded", String(open));
  }
  navToggle.addEventListener("click", () => setNavOpen(!navEl.classList.contains("open")));
  navEl.addEventListener("click", (e) => {
    if (e.target.closest("a")) setNavOpen(false);
  });
  document.addEventListener("click", (e) => {
    if (navEl.classList.contains("open") && !e.target.closest(".shop-nav-wrap")) setNavOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && navEl.classList.contains("open")) {
      setNavOpen(false);
      navToggle.focus();
    }
  });

  function productCard(p) {
    return `
      <button class="card product-card" data-product="${esc(p.id)}">
        <img src="${esc(thumb(p.images[0]))}" alt="${esc(p.title)}" loading="lazy" decoding="async">
        <div class="card-body">
          <h3 class="card-title">${esc(p.title)}</h3>
          <p class="card-price">${esc(cardPriceLabel(p))}</p>
        </div>
      </button>`;
  }

  const customCta = () => `
    <section class="cta">
      <h2>¿No tenemos lo que buscas?</h2>
      <p>¿Quieres darle un toque extra a nuestros productos? Contacta con nosotros y realizaremos un diseño a tu gusto.</p>
      <a class="btn btn-light" href="mailto:${esc(settings.email)}">Escríbenos</a>
    </section>`;

  const infoStrip = `
    <section class="info-strip">
      <div><strong>Hecho a mano</strong><span>Cada artículo se prepara cuando haces el pedido.</span></div>
      <div><strong>Sin pago en la web</strong><span>Envías el pedido y te contactamos para confirmarlo.</span></div>
      <div><strong>Envío gratis desde ${fmt(FREE_SHIPPING_FROM)}</strong><span>Envío a domicilio; te confirmamos el precio con el pedido.</span></div>
      <div><strong>Personalizable</strong><span>Indica en «Comentarios» cómo lo quieres al enviar el pedido.</span></div>
    </section>`;

  function renderHome() {
    renderNav("home");
    document.title = `${settings.shopName} · Tienda`;
    app.innerHTML = `
      <section class="hero">
        <img src="${esc(settings.logo)}" alt="" class="hero-logo">
        <div>
          <h1>${esc(settings.shopName)}</h1>
          <p>${esc(settings.tagline)}</p>
          <a href="#secciones" class="btn btn-primary" id="hero-cta">¿Qué te interesa?</a>
        </div>
      </section>
      <h2 class="section-title" id="secciones">¿Qué te interesa?</h2>
      <p class="section-subtitle">Explora nuestro catálogo por categorías.</p>
      <div class="grid section-grid">
        ${catalog.sections.map(
          (s) => `
          <a class="card section-card" href="#/seccion/${esc(s.id)}">
            <img src="${esc(thumb(s.image))}" alt="" loading="lazy" decoding="async">
            <div class="card-body">
              <h3 class="card-title">${esc(s.name)}</h3>
              <p class="card-text">${esc(s.description)}</p>
            </div>
          </a>`
        ).join("")}
      </div>
      ${infoStrip}
      ${customCta()}`;
    document.getElementById("hero-cta").addEventListener("click", (e) => {
      e.preventDefault();
      document.getElementById("secciones").scrollIntoView({ behavior: "smooth" });
    });
  }

  function renderSection(id) {
    const section = sectionById(id);
    if (!section) return renderNotFound();
    renderNav(id);
    document.title = `${section.name} · ${settings.shopName}`;
    const products = catalog.products.filter((p) => inSection(p, id));
    app.innerHTML = `
      <p class="breadcrumb"><a href="#/">Inicio</a> / ${esc(section.name)}</p>
      <h1 class="section-title">${esc(section.name)}</h1>
      <p class="section-subtitle">${esc(section.description)}</p>
      ${
        products.length
          ? `<div class="grid">${products.map(productCard).join("")}</div>`
          : `<p class="empty">Todavía no hay productos en esta sección.</p>`
      }
      ${customCta()}`;
  }

  function renderHowTo() {
    renderNav("como-pedir");
    document.title = `Cómo pedir · ${settings.shopName}`;
    app.innerHTML = `
      <p class="breadcrumb"><a href="#/">Inicio</a> / Cómo pedir</p>
      <h1 class="section-title">¿Cómo realizar mi pedido?</h1>
      <div class="howto">
        <div class="howto-step"><span class="step-num">1</span><div>
          <h3>Elige tus productos</h3>
          <p>Abre cualquier producto, elige la opción que quieras y añádelo al carrito. Si quieres personalización (letra, logo, nombre…), indícalo en «Comentarios» al enviar el pedido.</p>
        </div></div>
        <div class="howto-step"><span class="step-num">2</span><div>
          <h3>Envía tu pedido</h3>
          <p>Abre el carrito, rellena tu nombre, teléfono y email, y pulsa «Enviar pedido». No se realiza ningún pago en la web.</p>
        </div></div>
        <div class="howto-step"><span class="step-num">3</span><div>
          <h3>¿Y ahora?</h3>
          <p>Contactaremos contigo con la confirmación del pedido y el importe total.</p>
        </div></div>
        <div class="howto-step"><span class="step-num">4</span><div>
          <h3>¿Cómo lo recibo?</h3>
          <p>Disponemos de servicio de mensajería a domicilio; te informaremos del precio según la dirección de envío. En pedidos superiores a ${fmt(FREE_SHIPPING_FROM)} el envío es gratuito.</p>
        </div></div>
      </div>
      <p class="muted">¿Prefieres escribirnos directamente? <a href="mailto:${esc(settings.email)}">${esc(settings.email)}</a></p>`;
  }

  function renderNotFound() {
    renderNav(null);
    app.innerHTML = `<div class="thanks"><h1>Página no encontrada</h1><p>La sección que buscas no existe.</p><a class="btn btn-primary" href="#/">Volver al inicio</a></div>`;
  }

  function router() {
    const hash = location.hash || "#/";
    const match = hash.match(/^#\/seccion\/([^/?]+)/);
    if (match) renderSection(decodeURIComponent(match[1]));
    else if (hash === "#/como-pedir") renderHowTo();
    else if (hash === "#/" || hash === "#" || hash === "") renderHome();
    else if (hash.startsWith("#/")) renderNotFound();
    else if (!app.innerHTML.trim()) renderHome();
    else return; // in-page anchors (e.g. #secciones) don't re-render
    window.scrollTo(0, 0);
  }

  // Product cards open the popup
  app.addEventListener("click", (e) => {
    const card = e.target.closest("[data-product]");
    if (card) openProduct(card.dataset.product);
  });

  /* ======================= Product popup ======================= */
  const modal = document.getElementById("product-modal");
  const galleryImage = document.getElementById("gallery-image");
  const thumbs = document.getElementById("gallery-thumbs");
  const qtyInput = document.getElementById("modal-qty");
  const optionRow = document.getElementById("option-row");
  const optionSelect = document.getElementById("modal-option");
  const priceEl = document.getElementById("modal-price");
  const addPriceEl = document.getElementById("add-price");
  let current = null;
  let imageIndex = 0;
  let lastFocus = null;

  function updateModalPrice() {
    const price = unitPrice(current, hasOptions(current) ? Number(optionSelect.value) : null);
    priceEl.textContent = price === null ? "Consultar precio" : fmt(price);
    addPriceEl.textContent = price === null ? "a consultar" : fmt(price * clampQty(qtyInput.value));
  }

  function openProduct(id) {
    const p = productById(id);
    if (!p) return;
    current = p;
    lastFocus = document.activeElement;
    document.getElementById("modal-title").textContent = p.title;
    document.getElementById("modal-description").textContent = p.description || "";
    qtyInput.value = 1;

    optionRow.hidden = !hasOptions(p);
    optionSelect.innerHTML = hasOptions(p)
      ? p.options
          .map((o, i) => `<option value="${i}">${esc(o.label)}${typeof o.price === "number" ? ` — ${fmt(o.price)}` : ""}</option>`)
          .join("")
      : "";

    const multi = p.images.length > 1;
    document.getElementById("gallery-prev").hidden = !multi;
    document.getElementById("gallery-next").hidden = !multi;
    thumbs.innerHTML = multi
      ? p.images
          .map((src, i) => `<button data-index="${i}" aria-label="Imagen ${i + 1}"><img src="${esc(thumb(src))}" alt=""></button>`)
          .join("")
      : "";
    showImage(0);
    updateModalPrice();
    modal.hidden = false;
    document.body.classList.add("no-scroll");
    modal.querySelector(".modal-dialog").scrollTop = 0;
    modal.querySelector(".modal-close").focus({ preventScroll: true });
    pushOverlay();
  }

  function showImage(i) {
    const n = current.images.length;
    imageIndex = (i + n) % n;
    galleryImage.src = webp(current.images[imageIndex]);
    galleryImage.alt = `${current.title} (imagen ${imageIndex + 1} de ${n})`;
    thumbs.querySelectorAll("button").forEach((b, j) => b.classList.toggle("active", j === imageIndex));
  }

  /*
   * Back button support (Android / iOS swipe back): opening the popup or the cart adds a history entry,
   * so "back" closes it instead of leaving the page.
   */
  let overlayInHistory = false;
  function pushOverlay() {
    if (!overlayInHistory) {
      history.pushState({ overlay: true }, "");
      overlayInHistory = true;
    }
  }
  function popOverlay() {
    if (overlayInHistory) {
      overlayInHistory = false;
      history.back();
    }
  }
  window.addEventListener("popstate", () => {
    overlayInHistory = false;
    if (!modal.hidden) closeProduct({ fromHistory: true });
    if (!drawer.hidden) closeCart({ fromHistory: true });
  });

  function closeProduct({ fromHistory = false, keepHistory = false } = {}) {
    if (modal.hidden) return;
    modal.hidden = true;
    current = null;
    document.body.classList.remove("no-scroll");
    if (lastFocus) lastFocus.focus({ preventScroll: true });
    if (!fromHistory && !keepHistory) popOverlay();
  }

  optionSelect.addEventListener("change", () => {
    if (!current) return;
    const o = current.options[Number(optionSelect.value)];
    if (o && typeof o.image === "number") showImage(o.image);
    updateModalPrice();
  });

  modal.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) closeProduct();
    const thumb = e.target.closest("[data-index]");
    if (thumb) showImage(Number(thumb.dataset.index));
  });
  document.getElementById("gallery-prev").addEventListener("click", () => showImage(imageIndex - 1));
  document.getElementById("gallery-next").addEventListener("click", () => showImage(imageIndex + 1));

  function clampQty(v) {
    return Math.max(1, Math.min(99, parseInt(v, 10) || 1));
  }
  function setModalQty(v) {
    qtyInput.value = clampQty(v);
    updateModalPrice();
  }
  document.getElementById("qty-minus").addEventListener("click", () => setModalQty(qtyInput.value - 1));
  document.getElementById("qty-plus").addEventListener("click", () => setModalQty(+qtyInput.value + 1));
  qtyInput.addEventListener("change", () => setModalQty(qtyInput.value));

  // Swipe left/right on the photo to change image (phones)
  const galleryMain = document.querySelector(".gallery-main");
  let touchX = null;
  let touchY = null;
  galleryMain.addEventListener("touchstart", (e) => {
    touchX = e.touches[0].clientX;
    touchY = e.touches[0].clientY;
  }, { passive: true });
  galleryMain.addEventListener("touchend", (e) => {
    if (touchX === null || !current || current.images.length < 2) return;
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) showImage(imageIndex + (dx < 0 ? 1 : -1));
    touchX = null;
  });

  /* Toast "añadido al carrito" */
  const toast = document.getElementById("toast");
  let toastTimer = null;
  function showToast() {
    toast.hidden = false;
    toast.classList.remove("show");
    void toast.offsetWidth; // restart animation
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.hidden = true), 3000);
    const badge = document.getElementById("cart-count");
    badge.classList.remove("bump");
    void badge.offsetWidth;
    badge.classList.add("bump");
  }
  document.getElementById("toast-cart").addEventListener("click", () => {
    toast.hidden = true;
    openCart();
  });

  document.getElementById("add-to-cart").addEventListener("click", () => {
    if (!current) return;
    addToCart({
      id: current.id,
      opt: hasOptions(current) ? Number(optionSelect.value) : null,
      qty: clampQty(qtyInput.value),
    });
    closeProduct();
    showToast();
  });

  /* ======================= Cart drawer ======================= */
  const drawer = document.getElementById("cart-drawer");
  const itemsEl = document.getElementById("cart-items");
  const form = document.getElementById("order-form");

  function shippingText(total) {
    if (total >= FREE_SHIPPING_FROM) return "¡Tu pedido tiene envío gratis!";
    return `Envío a domicilio según dirección. Te faltan ${fmt(FREE_SHIPPING_FROM - total)} para el envío gratis.`;
  }

  function renderCart() {
    const total = cartTotal();
    document.getElementById("cart-count").textContent = cartCount();
    document.getElementById("cart-total").textContent = fmt(total) + (hasUnpriced() ? " *" : "");
    document.getElementById("cart-note").textContent =
      shippingText(total) + (hasUnpriced() ? " * Hay artículos con precio a consultar." : "") + " Te confirmaremos el importe final.";
    const empty = cart.length === 0;
    document.getElementById("cart-total-row").hidden = empty;
    document.getElementById("cart-note").hidden = empty;
    form.hidden = empty;
    itemsEl.innerHTML = empty
      ? `<p class="cart-empty">Tu carrito está vacío.</p>`
      : cart
          .map((l) => {
            const p = productById(l.id);
            const price = linePrice(l);
            const key = esc(lineKey(l));
            const opt = optionLabel(l);
            return `
            <div class="cart-item">
              <img src="${esc(thumb(p.images[0]))}" alt="">
              <div>
                <p class="cart-item-title">${esc(p.title)}</p>
                ${opt ? `<p class="cart-item-meta">${esc(opt)}</p>` : ""}
                <p class="cart-item-price">${price === null ? "Precio a consultar" : `${fmt(price)} / ud.`}</p>
                <div class="qty-control">
                  <button type="button" data-dec="${key}" aria-label="Menos">−</button>
                  <span>${l.qty}</span>
                  <button type="button" data-inc="${key}" aria-label="Más">+</button>
                </div>
              </div>
              <div class="cart-item-right">
                <p class="cart-item-subtotal">${price === null ? "—" : fmt(price * l.qty)}</p>
                <button type="button" class="remove-btn" data-remove="${key}">Eliminar</button>
              </div>
            </div>`;
          })
          .join("");
  }

  function openCart() {
    if (!modal.hidden) closeProduct({ keepHistory: true });
    renderCart();
    drawer.hidden = false;
    document.body.classList.add("no-scroll");
    drawer.querySelector("[data-close-cart].icon-button").focus({ preventScroll: true });
    pushOverlay();
  }

  function closeCart({ fromHistory = false } = {}) {
    if (drawer.hidden) return;
    drawer.hidden = true;
    document.body.classList.remove("no-scroll");
    if (!fromHistory) popOverlay();
  }

  document.getElementById("cart-button").addEventListener("click", openCart);

  drawer.addEventListener("click", (e) => {
    if (e.target.closest("[data-close-cart]")) return closeCart();
    const t = e.target.closest("[data-inc],[data-dec],[data-remove]");
    if (!t) return;
    const key = t.dataset.inc || t.dataset.dec || t.dataset.remove;
    const line = cart.find((l) => lineKey(l) === key);
    if (!line) return;
    if (t.dataset.inc) setQty(key, line.qty + 1);
    else if (t.dataset.dec) setQty(key, line.qty - 1);
    else setQty(key, 0);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!modal.hidden) closeProduct();
    else if (!drawer.hidden) closeCart();
  });

  /* ======================= Order submit ======================= */
  const errorEl = document.getElementById("form-error");

  function orderSummary() {
    const lines = cart.map((l) => {
      const p = productById(l.id);
      const price = linePrice(l);
      const opt = optionLabel(l);
      let line = `${l.qty} × ${p.title}${opt ? ` [${opt}]` : ""}`;
      line += price === null ? " = precio a consultar" : ` (${fmt(price)}) = ${fmt(price * l.qty)}`;
      return line;
    });
    const total = cartTotal();
    let summary = `${lines.join("\n")}\n\nTOTAL PRODUCTOS: ${fmt(total)}`;
    if (hasUnpriced()) summary += " (+ artículos con precio a consultar)";
    summary += total >= FREE_SHIPPING_FROM ? "\nEnvío: gratis" : "\nEnvío: a calcular según dirección";
    return summary;
  }

  function validate() {
    const errors = [];
    form.querySelectorAll("input[required]").forEach((input) => {
      if (input.type === "checkbox") {
        input.closest(".field").classList.toggle("invalid", !input.checked);
        if (!input.checked) errors.push("Debes aceptar la política de privacidad.");
        return;
      }
      let ok = input.value.trim() !== "" && input.checkValidity();
      // Phone: only digits, spaces, +, -, ( ) and at least 9 digits
      if (ok && input.type === "tel") {
        const v = input.value.trim();
        ok = /^[0-9+()\s-]+$/.test(v) && v.replace(/\D/g, "").length >= 9;
      }
      input.classList.toggle("invalid", !ok);
      if (!ok) {
        const label = form.querySelector(`label[for="${input.id}"]`).textContent.replace("*", "").trim();
        errors.push(input.value.trim() ? `${label} no es válido.` : `${label} es obligatorio.`);
      }
    });
    if (cart.length === 0) errors.push("El carrito está vacío.");
    return errors;
  }

  form.addEventListener("input", (e) => {
    if (e.target.type === "checkbox") e.target.closest(".field").classList.toggle("invalid", !e.target.checked);
    else if (e.target.classList.contains("invalid") && e.target.value.trim()) e.target.classList.remove("invalid");
  });

  const isLocal = ["localhost", "127.0.0.1", "[::1]", ""].includes(location.hostname) || location.protocol === "file:";

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errors = validate();
    if (errors.length) {
      errorEl.textContent = errors.join("\n");
      errorEl.hidden = false;
      return;
    }
    errorEl.hidden = true;
    document.getElementById("order-summary").value = orderSummary();
    document.getElementById("order-total").value = fmt(cartTotal()) + (hasUnpriced() ? " + a consultar" : "");

    const data = new URLSearchParams(new FormData(form)).toString();

    // Netlify Forms only works once the site is deployed. Locally we just show what would be sent.
    if (isLocal) {
      const fields = Object.fromEntries(new URLSearchParams(data));
      itemsEl.innerHTML = `<p><strong>Modo local:</strong> en Netlify este pedido se enviaría por email. Contenido:</p>
        <div class="local-preview">Nombre: ${esc(fields.nombre)}\nTeléfono: ${esc(fields.telefono)}\nEmail: ${esc(fields.email)}\nComentarios: ${esc(fields.comentarios || "-")}\n\n${esc(fields.pedido)}</div>`;
      form.hidden = true;
      document.getElementById("cart-total-row").hidden = true;
      document.getElementById("cart-note").hidden = true;
      return;
    }

    const btn = document.getElementById("submit-order");
    btn.disabled = true;
    btn.textContent = "Enviando…";
    try {
      const res = await fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: data,
      });
      if (!res.ok) throw new Error(res.status);
      cart = [];
      localStorage.removeItem(CART_KEY);
      location.href = "gracias.html";
    } catch (err) {
      errorEl.textContent = `No se pudo enviar el pedido. Inténtalo de nuevo o escríbenos a ${settings.email}.`;
      errorEl.hidden = false;
      btn.disabled = false;
      btn.textContent = "Enviar pedido";
    }
  });

  // Missing copies (e.g. a photo added by hand): WebP → JPG, then thumbnail → full-size image.
  document.addEventListener(
    "error",
    (e) => {
      const img = e.target;
      if (img.tagName !== "IMG") return;
      const url = new URL(img.src, location.href);
      if (url.origin !== location.origin) return;
      if (/^\/images\/.+\.webp$/.test(url.pathname)) img.src = url.pathname.replace(/\.webp$/, ".jpg");
      else if (url.pathname.includes("/images/thumbs/")) img.src = url.pathname.replace("/images/thumbs/", "/images/");
    },
    true
  );

  /* ======================= Init ======================= */
  ShopTheme.apply(settings);
  document.getElementById("year").textContent = new Date().getFullYear();
  /*
   * Catalog loading, fastest first:
   * - The last catalog seen is remembered in the browser, so returning visitors get the page at once
   *   and the fresh catalog (/api/catalog) is checked in the background; if it changed, the page updates.
   * - First visit: waits for /api/catalog (max 5 s). No saved catalog (404): js/products.js.
   */
  const CATALOG_KEY = "tienda-catalog-v1";
  const validCatalog = (c) => c && Array.isArray(c.sections) && Array.isArray(c.products);

  function cachedCatalog() {
    try {
      const c = JSON.parse(localStorage.getItem(CATALOG_KEY));
      return validCatalog(c) ? c : null;
    } catch {
      return null;
    }
  }

  /** Returns the saved catalog, null if none was ever saved (404), or undefined if it couldn't be reached. */
  async function fetchCatalog() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetch("/api/catalog", { signal: ctrl.signal, cache: "no-cache" });
      if (res.status === 404) return null;
      if (!res.ok) return undefined;
      const data = await res.json();
      return validCatalog(data) ? { sections: data.sections, products: data.products } : undefined;
    } catch {
      return undefined; // offline or not deployed
    } finally {
      clearTimeout(timer);
    }
  }

  /** Puts `next` in place; returns true if anything changed. */
  function useCatalog(next) {
    const c = next || { sections: SECTIONS, products: PRODUCTS };
    if (JSON.stringify(c.sections) === JSON.stringify(catalog.sections) && JSON.stringify(c.products) === JSON.stringify(catalog.products))
      return false;
    catalog.sections = c.sections;
    catalog.products = c.products;
    return true;
  }

  function remember(fresh) {
    try {
      if (fresh) localStorage.setItem(CATALOG_KEY, JSON.stringify(fresh));
      else localStorage.removeItem(CATALOG_KEY);
    } catch {
      /* storage full or blocked: no cache, the page still works */
    }
  }

  function start() {
    cart = loadCart();
    window.addEventListener("hashchange", router);
    app.innerHTML = "";
    router();
    renderCart();
  }

  /** Re-draws the current page after a background update, keeping the scroll position. */
  function refreshView() {
    const y = window.scrollY;
    cart = loadCart();
    router();
    window.scrollTo(0, y);
    renderCart();
  }

  ShopTheme.load().then((saved) => {
    const changed = JSON.stringify(saved) !== JSON.stringify(settings);
    settings = saved;
    ShopTheme.apply(settings);
    if (changed && app.querySelector(".hero, .cta, .howto")) refreshView(); // texts that use the name/email
  });

  const cached = cachedCatalog();
  if (cached) {
    useCatalog(cached);
    start();
    fetchCatalog().then((fresh) => {
      if (fresh === undefined) return; // keep showing the remembered catalog
      remember(fresh);
      if (useCatalog(fresh)) refreshView();
    });
  } else {
    app.innerHTML = `<p class="loading">Cargando…</p>`;
    fetchCatalog().then((fresh) => {
      if (fresh !== undefined) remember(fresh);
      if (fresh) useCatalog(fresh);
      start();
    });
  }
})();
