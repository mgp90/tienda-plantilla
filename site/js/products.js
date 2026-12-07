/*
 * CATÁLOGO INICIAL DE LA TIENDA (ejemplo)
 * ---------------------------------------
 * Son datos de ejemplo para que la tienda se vea completa nada más publicarla.
 * Lo normal es cambiarlos desde el panel (/adminpanel): en cuanto guardes el primer cambio,
 * el catálogo pasa a guardarse en Netlify y este archivo deja de usarse.
 *
 * SECCIONES
 *   id           sin espacios ni acentos (se usa en la URL)
 *   name         nombre visible
 *   description  frase corta bajo el título
 *   image        imagen de la tarjeta en la portada
 *
 * PRODUCTOS
 *   id           único, sin espacios ni acentos
 *   sectionId    id de su sección, o una lista si aparece en varias: ["hogar", "regalos"]
 *   title        nombre del producto
 *   description  texto del popup (puedes usar \n para saltar de línea)
 *   images       lista de fotos; la primera es la de la tarjeta
 *   price        precio en euros (número, p. ej. 2.5). Pon null si es "Consultar precio".
 *   options      (opcional) variantes con su propio precio, en lugar de price:
 *                  [{ label: "Pequeño", price: 10 }, { label: "Grande", price: 15, image: 1 }]
 *                  "image" (opcional) = posición de la foto en "images" (empezando en 0) que se muestra al elegirla.
 *
 * Las fotos van en la carpeta site/images (y su copia pequeña en site/images/thumbs).
 * El nombre de la tienda, el lema, el logo y los colores están en js/theme.js y en el panel → Apariencia.
 */

const FREE_SHIPPING_FROM = 50; // euros: pedidos desde este importe tienen envío gratis

const SECTIONS = [
  { id: "hogar", name: "Hogar", description: "Detalles para decorar tu casa.", image: "images/seccion-hogar.jpg" },
  { id: "regalos", name: "Regalos", description: "Ideas para sorprender a quien quieras.", image: "images/seccion-regalos.jpg" },
  { id: "accesorios", name: "Accesorios", description: "Pequeñas cosas útiles para el día a día.", image: "images/seccion-accesorios.jpg" },
];

const PRODUCTS = [
  {
    id: "lampara-de-mesa",
    sectionId: "hogar",
    title: "Lámpara de mesa",
    description: "Producto de ejemplo con un precio único.\nCambia este texto desde el panel de administración.",
    images: ["images/producto-1.jpg", "images/producto-2.jpg"],
    price: 24.9,
  },
  {
    id: "cojin-personalizado",
    sectionId: ["hogar", "regalos"],
    title: "Cojín personalizado",
    description: "Producto de ejemplo con varias opciones de precio y una foto para cada opción.\nAparece en dos secciones a la vez.",
    images: ["images/producto-3.jpg", "images/producto-4.jpg"],
    options: [
      { label: "Pequeño (30 × 30 cm)", price: 15, image: 0 },
      { label: "Grande (45 × 45 cm)", price: 22, image: 1 },
    ],
  },
  {
    id: "maceta-ceramica",
    sectionId: "hogar",
    title: "Maceta de cerámica",
    description: "Producto de ejemplo.",
    images: ["images/producto-5.jpg"],
    price: 12.5,
  },
  {
    id: "caja-regalo",
    sectionId: "regalos",
    title: "Caja regalo",
    description: "Producto de ejemplo con «Consultar precio»: el cliente lo pide y tú le dices el importe.",
    images: ["images/producto-6.jpg"],
    price: null,
  },
  {
    id: "taza-con-nombre",
    sectionId: "regalos",
    title: "Taza con nombre",
    description: "Producto de ejemplo. El cliente puede indicar el nombre en «Comentarios» al enviar el pedido.",
    images: ["images/producto-7.jpg", "images/producto-8.jpg"],
    price: 9.95,
  },
  {
    id: "llavero",
    sectionId: "accesorios",
    title: "Llavero",
    description: "Producto de ejemplo con opciones sin foto propia.",
    images: ["images/producto-9.jpg"],
    options: [
      { label: "Sin grabado", price: 3 },
      { label: "Con grabado", price: 4.5 },
    ],
  },
  {
    id: "bolsa-de-tela",
    sectionId: "accesorios",
    title: "Bolsa de tela",
    description: "Producto de ejemplo.",
    images: ["images/producto-10.jpg"],
    price: 7,
  },
];
