/* Panel de administración: login, secciones, productos y fotos. Every change is saved to /api/catalog. */
(function () {
  "use strict";

  const TOKEN_KEY = "tienda-admin-token";
  const $ = (id) => document.getElementById(id);
  const money = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const thumb = (src) => String(src || "").replace(/^(\/?(?:api\/)?images\/)(?!thumbs\/)([^/]+\.(?:jpg|webp))$/, "$1thumbs/$2");
  const imgUrl = (src) => (src && !src.startsWith("/") ? `../${src}` : src); // static paths are relative to the site root
  const slug = (v) =>
    String(v || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  let token = sessionStorage.getItem(TOKEN_KEY) || "";
  let catalog = { sections: [], products: [] };
  let settings = ShopTheme.cached(); // brand settings (Apariencia tab)
  ShopTheme.apply(settings, "../");

  /* ======================= API ======================= */
  class SessionExpired extends Error {}

  async function api(path, options = {}) {
    const res = await fetch(path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
    let data = {};
    try {
      data = await res.json();
    } catch {
      /* not JSON */
    }
    if (res.status === 401 && path !== "/api/admin/login") {
      logout("Tu sesión ha caducado. Vuelve a entrar.");
      throw new SessionExpired();
    }
    if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
    return data;
  }

  /* ======================= Toast ======================= */
  let toastTimer;
  function toast(text, isError = false) {
    const t = $("toast");
    $("toast-text").textContent = text;
    t.classList.toggle("error", isError);
    t.hidden = false;
    t.classList.remove("show");
    void t.offsetWidth;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), isError ? 6000 : 2500);
  }

  /* ======================= Login ======================= */
  function showLogin(message = "") {
    $("panel-view").hidden = true;
    $("login-view").hidden = false;
    $("login-error").textContent = message;
    $("login-error").hidden = !message;
    $("login-user").focus();
  }

  function logout(message = "") {
    token = "";
    sessionStorage.removeItem(TOKEN_KEY);
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    showLogin(message);
  }

  $("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("login-btn");
    btn.disabled = true;
    $("login-error").hidden = true;
    try {
      const data = await api("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({ user: $("login-user").value, password: $("login-pass").value }),
      });
      token = data.token;
      sessionStorage.setItem(TOKEN_KEY, token);
      $("login-pass").value = "";
      await startPanel(data);
    } catch (err) {
      $("login-error").textContent =
        err.message.startsWith("Error 404") || err instanceof TypeError
          ? "El panel solo funciona en la web publicada en Netlify (o con «netlify dev» en local)."
          : err.message;
      $("login-error").hidden = false;
    } finally {
      btn.disabled = false;
    }
  });

  $("logout").addEventListener("click", () => logout());

  /* ======================= Panel ======================= */
  async function startPanel(session) {
    $("pw-user").value = session.user;
    try {
      const res = await fetch("/api/catalog", { cache: "no-store" });
      if (res.ok) {
        catalog = await res.json();
        $("seed-info").hidden = true;
      } else {
        // Nothing saved yet: start from the initial catalog in js/products.js
        catalog = clone({ sections: SECTIONS, products: PRODUCTS });
        $("seed-info").hidden = false;
      }
    } catch {
      catalog = clone({ sections: SECTIONS, products: PRODUCTS });
      $("seed-info").hidden = false;
    }
    catalog.products.forEach((p) => (p.sectionId = [].concat(p.sectionId)));
    settings = await ShopTheme.load();
    ShopTheme.apply(settings, "../");
    document.title = `Panel de administración · ${settings.shopName}`;
    $("login-view").hidden = true;
    $("panel-view").hidden = false;
    renderAll();
    fillAppearance(settings);
  }

  /** Saves the whole catalog. `next` is the modified copy; on success it becomes the current catalog. */
  async function save(next, message = "Guardado ✓") {
    try {
      const saved = await api("/api/catalog", { method: "PUT", body: JSON.stringify(next) });
      catalog = saved;
      $("seed-info").hidden = true;
      renderAll();
      toast(message);
      return true;
    } catch (err) {
      if (!(err instanceof SessionExpired)) toast(err.message, true);
      return false;
    }
  }

  function renderAll() {
    renderFilter();
    renderProducts();
    renderSections();
  }

  // Tabs
  document.querySelectorAll("[data-tab]").forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      document.querySelectorAll("[data-tab]").forEach((x) => x.classList.toggle("active", x === a));
      for (const tab of ["products", "sections", "appearance"]) $(`tab-${tab}`).hidden = a.dataset.tab !== tab;
    })
  );

  const sectionName = (id) => catalog.sections.find((s) => s.id === id)?.name || id;

  function priceText(p) {
    if (Array.isArray(p.options) && p.options.length) {
      const prices = p.options.map((o) => o.price).filter((n) => typeof n === "number");
      if (!prices.length) return "Consultar precio";
      const min = Math.min(...prices);
      return `${p.options.length} opciones · desde ${money.format(min)}`;
    }
    return typeof p.price === "number" ? money.format(p.price) : "Consultar precio";
  }

  /** Moves item at index i to the position of the neighbour within `visible` (array of indexes). */
  function moved(list, i, dir, visible) {
    const pos = visible.indexOf(i);
    const j = visible[pos + dir];
    if (j === undefined) return null;
    const copy = list.slice();
    [copy[i], copy[j]] = [copy[j], copy[i]];
    return copy;
  }

  /* ---------- Products list ---------- */
  function renderFilter() {
    const sel = $("filter-section");
    const current = sel.value;
    sel.innerHTML =
      `<option value="">Todas las secciones (${catalog.products.length})</option>` +
      catalog.sections
        .map((s) => {
          const n = catalog.products.filter((p) => p.sectionId.includes(s.id)).length;
          return `<option value="${esc(s.id)}">${esc(s.name)} (${n})</option>`;
        })
        .join("");
    sel.value = catalog.sections.some((s) => s.id === current) ? current : "";
  }
  $("filter-section").addEventListener("change", renderProducts);

  function visibleProductIndexes() {
    const f = $("filter-section").value;
    return catalog.products.map((p, i) => (!f || p.sectionId.includes(f) ? i : -1)).filter((i) => i >= 0);
  }

  function renderProducts() {
    const visible = visibleProductIndexes();
    $("product-list").innerHTML = visible.length
      ? visible
          .map((i, pos) => {
            const p = catalog.products[i];
            const img = p.images[0]
              ? `<img src="${esc(imgUrl(thumb(p.images[0])))}" alt="" loading="lazy">`
              : `<span class="no-img">Sin foto</span>`;
            return `
          <div class="admin-row">
            ${img}
            <div>
              <p class="row-title">${esc(p.title)}</p>
              <p class="row-meta">${esc(priceText(p))} · ${esc(p.sectionId.map(sectionName).join(", "))}</p>
            </div>
            <div class="row-actions">
              <button data-up="${i}" title="Subir" ${pos === 0 ? "disabled" : ""}>↑</button>
              <button data-down="${i}" title="Bajar" ${pos === visible.length - 1 ? "disabled" : ""}>↓</button>
              <button data-edit="${i}">Editar</button>
              <button data-delete="${i}" class="danger">Eliminar</button>
            </div>
          </div>`;
          })
          .join("")
      : `<p class="empty-list">No hay productos en esta sección.</p>`;
  }

  $("product-list").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const visible = visibleProductIndexes();
    if (b.dataset.up || b.dataset.down) {
      const i = Number(b.dataset.up ?? b.dataset.down);
      const products = moved(catalog.products, i, b.dataset.up ? -1 : 1, visible);
      if (products) save({ ...catalog, products }, "Orden guardado ✓");
    } else if (b.dataset.edit) {
      openProductEditor(Number(b.dataset.edit));
    } else if (b.dataset.delete) {
      const i = Number(b.dataset.delete);
      const p = catalog.products[i];
      if (confirm(`¿Eliminar «${p.title}»? Esta acción no se puede deshacer.`)) {
        save({ ...catalog, products: catalog.products.filter((_, j) => j !== i) }, "Producto eliminado");
      }
    }
  });

  /* ---------- Sections list ---------- */
  function renderSections() {
    const all = catalog.sections.map((_, i) => i);
    $("section-list").innerHTML = catalog.sections.length
      ? catalog.sections
          .map((s, i) => {
            const n = catalog.products.filter((p) => p.sectionId.includes(s.id)).length;
            const img = s.image
              ? `<img src="${esc(imgUrl(thumb(s.image)))}" alt="" loading="lazy">`
              : `<span class="no-img">Sin foto</span>`;
            return `
          <div class="admin-row">
            ${img}
            <div>
              <p class="row-title">${esc(s.name)}</p>
              <p class="row-meta">${n} producto${n === 1 ? "" : "s"} · ${esc(s.description)}</p>
            </div>
            <div class="row-actions">
              <button data-up="${i}" title="Subir" ${i === 0 ? "disabled" : ""}>↑</button>
              <button data-down="${i}" title="Bajar" ${i === all.length - 1 ? "disabled" : ""}>↓</button>
              <button data-edit="${i}">Editar</button>
              <button data-delete="${i}" class="danger">Eliminar</button>
            </div>
          </div>`;
          })
          .join("")
      : `<p class="empty-list">No hay secciones.</p>`;
  }

  $("section-list").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const all = catalog.sections.map((_, i) => i);
    if (b.dataset.up || b.dataset.down) {
      const i = Number(b.dataset.up ?? b.dataset.down);
      const sections = moved(catalog.sections, i, b.dataset.up ? -1 : 1, all);
      if (sections) save({ ...catalog, sections }, "Orden guardado ✓");
    } else if (b.dataset.edit) {
      openSectionEditor(Number(b.dataset.edit));
    } else if (b.dataset.delete) {
      const s = catalog.sections[Number(b.dataset.delete)];
      const only = catalog.products.filter((p) => p.sectionId.length === 1 && p.sectionId[0] === s.id);
      if (only.length) {
        toast(`No se puede eliminar: «${s.name}» tiene ${only.length} producto(s) que solo están en esta sección. Muévelos o elimínalos primero.`, true);
        return;
      }
      if (!confirm(`¿Eliminar la sección «${s.name}»?`)) return;
      const products = catalog.products.map((p) => ({ ...p, sectionId: p.sectionId.filter((x) => x !== s.id) }));
      save({ sections: catalog.sections.filter((x) => x.id !== s.id), products }, "Sección eliminada");
    }
  });

  /* ======================= Photos ======================= */
  /** Resizes to at most `max` px. JPEG for photos (transparent parts become white); PNG keeps transparency (logo). */
  async function resize(file, max, quality, format = "jpg") {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (format === "png") {
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/png").split(",")[1];
    }
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    if (format === "webp") {
      const url = canvas.toDataURL("image/webp", quality);
      // Browsers that can't create WebP (older Safari) return PNG instead: then use JPEG.
      if (url.startsWith("data:image/webp")) return url.split(",")[1];
      return null;
    }
    return canvas.toDataURL("image/jpeg", quality).split(",")[1];
  }

  async function uploadPhoto(file) {
    if (!file.type.startsWith("image/")) throw new Error(`«${file.name}» no es una imagen.`);
    let full, small, format = "webp";
    try {
      // WebP is about 25% lighter than JPEG; fall back to JPEG where the browser can't create it.
      full = await resize(file, 1000, 0.8, "webp");
      small = full && (await resize(file, 440, 0.75, "webp"));
      if (!full || !small) {
        format = "jpg";
        full = await resize(file, 1000, 0.82);
        small = await resize(file, 440, 0.78);
      }
    } catch {
      throw new Error(`No se pudo leer «${file.name}». Prueba con una foto JPG o PNG.`);
    }
    const { src } = await api("/api/images", { method: "POST", body: JSON.stringify({ full, thumb: small, format }) });
    return src;
  }

  async function uploadMany(files, statusEl) {
    const out = [];
    for (let k = 0; k < files.length; k++) {
      statusEl.textContent = `Subiendo foto ${k + 1} de ${files.length}…`;
      out.push(await uploadPhoto(files[k]));
    }
    statusEl.textContent = "";
    return out;
  }

  /* ======================= Product editor ======================= */
  const pDialog = $("product-dialog");
  let editIndex = null; // null = new product
  let draft = null;

  function openProductEditor(index) {
    editIndex = index;
    const base =
      index === null
        ? { id: "", title: "", description: "", sectionId: [$("filter-section").value].filter(Boolean), images: [], price: null }
        : clone(catalog.products[index]);
    draft = base;
    $("product-dialog-title").textContent = index === null ? "Nuevo producto" : "Editar producto";
    $("p-title").value = base.title;
    $("p-description").value = base.description || "";
    $("p-sections").innerHTML = catalog.sections
      .map(
        (s) =>
          `<label><input type="checkbox" value="${esc(s.id)}" ${base.sectionId.includes(s.id) ? "checked" : ""}> ${esc(s.name)}</label>`
      )
      .join("");
    const mode = Array.isArray(base.options) && base.options.length ? "options" : typeof base.price === "number" || index === null ? "single" : "ask";
    document.querySelector(`input[name="price-mode"][value="${mode}"]`).checked = true;
    $("p-price").value = typeof base.price === "number" ? base.price : "";
    draft.options = Array.isArray(base.options) && base.options.length ? base.options : [{ label: "", price: "" }];
    $("p-upload-status").textContent = "";
    $("product-error").hidden = true;
    renderPriceMode();
    renderOptions();
    renderImages();
    pDialog.showModal();
    $("p-title").focus();
  }

  $("new-product").addEventListener("click", () => {
    if (!catalog.sections.length) return toast("Crea primero una sección.", true);
    openProductEditor(null);
  });

  function renderPriceMode() {
    const mode = document.querySelector('input[name="price-mode"]:checked').value;
    $("price-single").hidden = mode !== "single";
    $("price-options").hidden = mode !== "options";
  }
  document.querySelectorAll('input[name="price-mode"]').forEach((r) => r.addEventListener("change", renderPriceMode));

  function readOptions() {
    return [...$("p-options").querySelectorAll(".option-row")].map((row) => ({
      label: row.querySelector("[data-label]").value,
      price: row.querySelector("[data-price]").value,
      image: row.querySelector("[data-image]").value,
    }));
  }

  function renderOptions() {
    const imgChoices = (sel) =>
      `<option value="">Foto: la que esté</option>` +
      draft.images.map((_, i) => `<option value="${i}" ${String(sel) === String(i) ? "selected" : ""}>Foto ${i + 1}</option>`).join("");
    $("p-options").innerHTML = draft.options
      .map(
        (o, i) => `
      <div class="option-row">
        <input data-label placeholder="Nombre (ej. Con logo)" value="${esc(o.label)}" maxlength="120" aria-label="Nombre de la opción">
        <input data-price type="number" min="0" step="0.01" inputmode="decimal" placeholder="€" value="${esc(o.price ?? "")}" aria-label="Precio">
        <select data-image aria-label="Foto de la opción">${imgChoices(o.image)}</select>
        <button type="button" data-remove-option="${i}" aria-label="Quitar opción">✕</button>
      </div>`
      )
      .join("");
  }

  $("add-option").addEventListener("click", () => {
    draft.options = readOptions();
    draft.options.push({ label: "", price: "" });
    renderOptions();
    $("p-options").querySelector(".option-row:last-child [data-label]").focus();
  });
  $("p-options").addEventListener("click", (e) => {
    const b = e.target.closest("[data-remove-option]");
    if (!b) return;
    draft.options = readOptions().filter((_, i) => i !== Number(b.dataset.removeOption));
    if (!draft.options.length) draft.options.push({ label: "", price: "" });
    renderOptions();
  });

  function renderImages() {
    $("p-images").innerHTML = draft.images
      .map(
        (src, i) => `
      <div class="image-item">
        <img src="${esc(imgUrl(thumb(src)))}" alt="Foto ${i + 1}">
        <span class="image-num">${i + 1}</span>
        <div class="image-tools">
          <button type="button" data-img-left="${i}" ${i === 0 ? "disabled" : ""} aria-label="Mover a la izquierda">←</button>
          <button type="button" data-img-del="${i}" aria-label="Quitar foto">✕</button>
          <button type="button" data-img-right="${i}" ${i === draft.images.length - 1 ? "disabled" : ""} aria-label="Mover a la derecha">→</button>
        </div>
      </div>`
      )
      .join("");
  }

  $("p-images").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    draft.options = readOptions();
    const imgs = draft.images;
    // Keep option→photo links pointing at the same photo after moving/removing
    const remap = (fn) => draft.options.forEach((o) => {
      if (o.image === "" || o.image === undefined || o.image === null) return;
      const r = fn(Number(o.image));
      o.image = r === null ? "" : r;
    });
    if (b.dataset.imgDel !== undefined) {
      const i = Number(b.dataset.imgDel);
      imgs.splice(i, 1);
      remap((x) => (x === i ? null : x > i ? x - 1 : x));
    } else {
      const i = Number(b.dataset.imgLeft ?? b.dataset.imgRight);
      const j = b.dataset.imgLeft !== undefined ? i - 1 : i + 1;
      [imgs[i], imgs[j]] = [imgs[j], imgs[i]];
      remap((x) => (x === i ? j : x === j ? i : x));
    }
    renderImages();
    renderOptions();
  });

  $("p-upload").addEventListener("change", async (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length) return;
    $("save-product").disabled = true;
    try {
      draft.options = readOptions();
      const srcs = await uploadMany(files, $("p-upload-status"));
      draft.images.push(...srcs);
      renderImages();
      renderOptions();
    } catch (err) {
      $("p-upload-status").textContent = "";
      if (!(err instanceof SessionExpired)) toast(err.message, true);
    } finally {
      $("save-product").disabled = false;
    }
  });

  $("product-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = (m) => {
      $("product-error").textContent = m;
      $("product-error").hidden = false;
    };
    $("product-error").hidden = true;
    const title = $("p-title").value.trim();
    const sectionId = [...$("p-sections").querySelectorAll("input:checked")].map((c) => c.value);
    if (!title) return err("Escribe un título.");
    if (!sectionId.length) return err("Elige al menos una sección.");

    const product = { id: draft.id, title, sectionId, description: $("p-description").value.trim(), images: draft.images.slice() };
    const mode = document.querySelector('input[name="price-mode"]:checked').value;
    if (mode === "single") {
      const v = $("p-price").value;
      if (v === "" || Number(v) < 0) return err("Escribe el precio (o elige «Consultar precio»).");
      product.price = Number(v);
    } else if (mode === "ask") {
      product.price = null;
    } else {
      const options = readOptions().filter((o) => o.label.trim() || o.price !== "");
      if (!options.length) return err("Añade al menos una opción.");
      for (const o of options) {
        if (!o.label.trim()) return err("Cada opción necesita un nombre.");
        if (o.price === "" || Number(o.price) < 0) return err(`Escribe el precio de «${o.label.trim()}».`);
      }
      product.options = options.map((o) => {
        const out = { label: o.label.trim(), price: Number(o.price) };
        if (o.image !== "") out.image = Number(o.image);
        return out;
      });
    }

    const products = catalog.products.slice();
    if (editIndex === null) {
      let id = slug(title) || "producto";
      const taken = new Set(products.map((p) => p.id));
      for (let n = 2; taken.has(id); n++) id = `${slug(title) || "producto"}-${n}`;
      product.id = id;
      products.push(product);
    } else {
      products[editIndex] = product;
    }
    $("save-product").disabled = true;
    const ok = await save({ ...catalog, products }, editIndex === null ? "Producto creado ✓" : "Producto guardado ✓");
    $("save-product").disabled = false;
    if (ok) pDialog.close();
  });

  /* ======================= Section editor ======================= */
  const sDialog = $("section-dialog");
  let sectionIndex = null;
  let sectionImage = "";

  function openSectionEditor(index) {
    sectionIndex = index;
    const s = index === null ? { name: "", description: "", image: "" } : catalog.sections[index];
    $("section-dialog-title").textContent = index === null ? "Nueva sección" : "Editar sección";
    $("s-name").value = s.name;
    $("s-description").value = s.description || "";
    sectionImage = s.image || "";
    showSectionImage();
    $("s-upload-status").textContent = "";
    $("section-error").hidden = true;
    sDialog.showModal();
    $("s-name").focus();
  }

  function showSectionImage() {
    const img = $("s-image-preview");
    img.hidden = !sectionImage;
    if (sectionImage) img.src = imgUrl(sectionImage);
  }

  $("new-section").addEventListener("click", () => openSectionEditor(null));

  $("s-upload").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    $("save-section").disabled = true;
    try {
      [sectionImage] = await uploadMany([file], $("s-upload-status"));
      showSectionImage();
    } catch (err) {
      $("s-upload-status").textContent = "";
      if (!(err instanceof SessionExpired)) toast(err.message, true);
    } finally {
      $("save-section").disabled = false;
    }
  });

  $("section-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("s-name").value.trim();
    if (!name) {
      $("section-error").textContent = "Escribe un nombre.";
      $("section-error").hidden = false;
      return;
    }
    const sections = catalog.sections.slice();
    const data = { name, description: $("s-description").value.trim(), image: sectionImage };
    if (sectionIndex === null) {
      let id = slug(name) || "seccion";
      const taken = new Set(sections.map((s) => s.id));
      for (let n = 2; taken.has(id); n++) id = `${slug(name) || "seccion"}-${n}`;
      sections.push({ id, ...data });
    } else {
      // The id (used in the web address) stays the same when renaming, so old links keep working.
      sections[sectionIndex] = { ...sections[sectionIndex], ...data };
    }
    $("save-section").disabled = true;
    const ok = await save({ ...catalog, sections }, sectionIndex === null ? "Sección creada ✓" : "Sección guardada ✓");
    $("save-section").disabled = false;
    if (ok) sDialog.close();
  });

  /* ======================= Appearance (brand settings) ======================= */
  let look = null; // the settings being edited

  function fillAppearance(s) {
    look = clone(s);
    $("a-name").value = s.shopName;
    $("a-tagline").value = s.tagline;
    $("a-email").value = s.email;
    $("a-owner").value = s.owner;
    $("a-accent").value = s.colors.accent;
    $("a-dark").value = s.colors.dark;
    $("a-background").value = s.colors.background;
    $("appearance-error").hidden = true;
    renderLook();
  }

  function readLook() {
    look.shopName = $("a-name").value;
    look.tagline = $("a-tagline").value;
    look.email = $("a-email").value;
    look.owner = $("a-owner").value;
    look.colors = { accent: $("a-accent").value, dark: $("a-dark").value, background: $("a-background").value };
    return look;
  }

  function renderLook() {
    const s = readLook();
    const pv = $("preview-shop").style;
    for (const [k, v] of Object.entries(ShopTheme.palette(s.colors))) pv.setProperty(`--pv-${k}`, v);
    $("a-logo-preview").src = imgUrl(s.logo);
    $("pv-logo").src = imgUrl(s.logo);
    $("pv-name").textContent = s.shopName.trim() || "Nombre";
    $("pv-name2").textContent = s.shopName.trim() || "Nombre";
    $("pv-tagline").textContent = s.tagline;
    $("pv-email").textContent = s.email.trim();
    $("a-logo-reset").hidden = s.logo === ShopTheme.DEFAULTS.logo;

    const warn = [];
    if (ShopTheme.luminance(s.colors.dark) > 0.35) warn.push("El color de cabecera y pie es muy claro: el texto blanco se leerá mal.");
    if (ShopTheme.luminance(s.colors.background) < 0.3) warn.push("El fondo es oscuro: los textos de la página se leerán mal.");
    $("a-color-warn").textContent = warn.join(" ");
    $("a-color-warn").hidden = !warn.length;

    const clean = (x) => JSON.stringify(ShopTheme.merge({ ...x, shopName: x.shopName.trim(), email: x.email.trim(), tagline: x.tagline.trim(), owner: x.owner.trim() }));
    $("appearance-dirty").hidden = clean(s) === clean(settings);
  }

  $("appearance-form").addEventListener("input", renderLook);

  $("a-colors-reset").addEventListener("click", () => {
    const d = ShopTheme.DEFAULTS.colors;
    $("a-accent").value = d.accent;
    $("a-dark").value = d.dark;
    $("a-background").value = d.background;
    renderLook();
  });

  $("a-logo-reset").addEventListener("click", () => {
    look.logo = ShopTheme.DEFAULTS.logo;
    renderLook();
  });

  $("a-logo-upload").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const status = $("a-logo-status");
    const hint = status.textContent;
    $("save-appearance").disabled = true;
    try {
      if (!file.type.startsWith("image/")) throw new Error(`«${file.name}» no es una imagen.`);
      let full, small;
      try {
        full = await resize(file, 512, 1, "png");
        small = await resize(file, 200, 1, "png");
      } catch {
        throw new Error(`No se pudo leer «${file.name}». Prueba con un PNG o JPG.`);
      }
      status.textContent = "Subiendo logo…";
      const { src } = await api("/api/images", { method: "POST", body: JSON.stringify({ full, thumb: small, format: "png" }) });
      look.logo = src;
      renderLook();
      status.textContent = "Logo subido. Pulsa «Guardar apariencia» para aplicarlo.";
    } catch (err) {
      status.textContent = hint;
      if (!(err instanceof SessionExpired)) toast(err.message, true);
    } finally {
      $("save-appearance").disabled = false;
    }
  });

  $("appearance-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = (m) => {
      $("appearance-error").textContent = m;
      $("appearance-error").hidden = false;
    };
    $("appearance-error").hidden = true;
    const s = readLook();
    if (!s.shopName.trim()) return err("Escribe el nombre de la marca.");
    if (!$("a-email").checkValidity() || !s.email.trim()) return err("Escribe un email válido.");
    $("save-appearance").disabled = true;
    try {
      const saved = await api("/api/settings", { method: "PUT", body: JSON.stringify(s) });
      settings = ShopTheme.merge(saved);
      localStorage.setItem(ShopTheme.CACHE_KEY, JSON.stringify(settings));
      ShopTheme.apply(settings, "../");
      document.title = `Panel de administración · ${settings.shopName}`;
      fillAppearance(settings);
      $("a-logo-status").textContent = "Mejor en PNG con fondo transparente, cuadrado o casi.";
      toast("Apariencia guardada ✓");
    } catch (e2) {
      if (!(e2 instanceof SessionExpired)) err(e2.message);
    } finally {
      $("save-appearance").disabled = false;
    }
  });

  /* ======================= Backup ======================= */
  const bDialog = $("backup-dialog");
  const showBackupError = (m) => {
    $("backup-error").textContent = m;
    $("backup-error").hidden = !m;
  };
  $("open-backup").addEventListener("click", () => {
    showBackupError("");
    bDialog.showModal();
  });

  $("backup-download").addEventListener("click", () => {
    const backup = { type: "tienda-backup", version: 1, exportedAt: new Date().toISOString(), catalog, settings };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `copia-tienda-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Copia descargada ✓");
  });

  $("backup-restore").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    showBackupError("");
    let backup;
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error();
      backup = JSON.parse(await file.text());
      if (backup.type !== "tienda-backup" || !Array.isArray(backup.catalog?.sections) || !Array.isArray(backup.catalog?.products))
        throw new Error();
    } catch {
      return showBackupError("Ese archivo no es una copia de seguridad de la tienda.");
    }
    const c = backup.catalog;
    const when = backup.exportedAt ? new Date(backup.exportedAt).toLocaleString("es-ES") : "fecha desconocida";
    if (!confirm(`¿Restaurar la copia del ${when}? (${c.sections.length} secciones, ${c.products.length} productos)\n\nSe sustituirán el catálogo y la apariencia actuales.`))
      return;
    try {
      catalog = await api("/api/catalog", { method: "PUT", body: JSON.stringify({ sections: c.sections, products: c.products }) });
      catalog.products.forEach((p) => (p.sectionId = [].concat(p.sectionId)));
      if (backup.settings) {
        settings = ShopTheme.merge(await api("/api/settings", { method: "PUT", body: JSON.stringify(ShopTheme.merge(backup.settings)) }));
        localStorage.setItem(ShopTheme.CACHE_KEY, JSON.stringify(settings));
        ShopTheme.apply(settings, "../");
        fillAppearance(settings);
      }
      $("seed-info").hidden = true;
      renderAll();
      bDialog.close();
      toast("Copia restaurada ✓");
    } catch (err) {
      if (!(err instanceof SessionExpired)) showBackupError(`No se pudo restaurar: ${err.message}`);
    }
  });

  /* ======================= Password ======================= */
  const pwDialog = $("password-dialog");
  function openPassword() {
    ["pw-current", "pw-new", "pw-repeat"].forEach((id) => ($(id).value = ""));
    $("password-error").hidden = true;
    pwDialog.showModal();
    $("pw-current").focus();
  }
  $("open-password").addEventListener("click", openPassword);

  $("password-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = (m) => {
      $("password-error").textContent = m;
      $("password-error").hidden = false;
    };
    if ($("pw-new").value.length < 10) return err("La nueva contraseña debe tener al menos 10 caracteres.");
    if ($("pw-new").value !== $("pw-repeat").value) return err("Las contraseñas nuevas no coinciden.");
    $("save-password").disabled = true;
    try {
      const data = await api("/api/admin/password", {
        method: "POST",
        body: JSON.stringify({ current: $("pw-current").value, user: $("pw-user").value, password: $("pw-new").value }),
      });
      token = data.token;
      sessionStorage.setItem(TOKEN_KEY, token);
      $("pw-user").value = data.user;
      pwDialog.close();
      toast("Usuario y contraseña actualizados ✓");
    } catch (e2) {
      if (!(e2 instanceof SessionExpired)) err(e2.message);
    } finally {
      $("save-password").disabled = false;
    }
  });

  // Cancel buttons in all dialogs
  document.querySelectorAll("dialog [data-cancel]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));

  /* ======================= Start ======================= */
  (async () => {
    if (!token) return showLogin();
    try {
      const session = await api("/api/admin/session");
      await startPanel(session);
    } catch (err) {
      if (!(err instanceof SessionExpired)) showLogin();
    }
  })();
})();
