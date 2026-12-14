/* Página de gracias: vacía el carrito y aplica la apariencia guardada. */
// Si se llegó aquí por el envío sin JavaScript, vaciamos igualmente el carrito.
try { localStorage.removeItem("tienda-cart-v2"); } catch (e) {}
// Nombre, logo y colores guardados en el panel → Apariencia.
(function () {
  var s = ShopTheme.cached();
  ShopTheme.apply(s);
  document.title = "¡Pedido enviado! · " + s.shopName;
  ShopTheme.load().then(function (fresh) { ShopTheme.apply(fresh); document.title = "¡Pedido enviado! · " + fresh.shopName; });
})();
