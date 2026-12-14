/* Página de privacidad: nombre, email, titular, logo y colores guardados en el panel → Apariencia. */
(function () {
  function show(s) {
    ShopTheme.apply(s);
    document.title = "Política de privacidad · " + s.shopName;
  }
  show(ShopTheme.cached());
  ShopTheme.load().then(show);
})();
