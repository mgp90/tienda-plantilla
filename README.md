# Plantilla de tienda sin pagos

Tienda web lista para usar: portada, secciones, ventana de producto con fotos, carrito y formulario de pedido.
El cliente **no paga en la web**: envía su pedido (nombre, teléfono, email y productos) y te llega por email.
Incluye un **panel de administración oculto** (`/adminpanel/`) para cambiar productos, secciones, fotos,
logo, colores y textos sin tocar código.

Todo funciona en el **plan gratuito** de Netlify y de Resend.

- Cómo usar el panel: **[GUIA-PANEL.md](GUIA-PANEL.md)**
- Viene con productos, fotos y logo **de ejemplo**: cámbialos desde el panel.

## Tu tienda en 5 pasos

Necesitas una cuenta de [GitHub](https://github.com), de [Netlify](https://netlify.com) y de
[Resend](https://resend.com), todas gratis.

1. **Copia la plantilla.** En GitHub, pulsa **Use this template → Create a new repository**
   (o descarga el código y súbelo a un repositorio tuyo).
2. **Publícala en Netlify.** **Add new project → Import an existing project → GitHub** y elige tu repositorio.
   No cambies nada de la configuración (ya está en `netlify.toml`) y pulsa **Deploy**.
3. **Activa el formulario.** En Netlify → **Project configuration → Forms**, pulsa
   **Enable form detection**. Después **Deploys → Trigger deploy → Deploy project**.
   En **Forms** debe aparecer el formulario `pedido`.
4. **Configura tu email** (apartado siguiente) y vuelve a desplegar.
5. **Entra en el panel**: `https://TU-WEB.netlify.app/adminpanel/` con usuario **admin** y contraseña
   **1234**. **Cambia la contraseña enseguida**, y en **Apariencia** pon tu nombre, logo y colores.
   Haz un pedido de prueba (revisa también la carpeta de spam).

## Tu email: variables de Netlify

El email **no está escrito en el código**: se rellena con variables en Netlify →
**Project configuration → Environment variables → Add a variable**.

| Variable | Obligatoria | Qué es |
|---|---|---|
| `ORDER_EMAIL` | Sí | Tu email. Ahí llegan los pedidos, y es el email de contacto que ve el cliente hasta que guardes otro en el panel → Apariencia. |
| `RESEND_API_KEY` | Sí | La clave de Resend para enviar los emails de pedidos (ver abajo). Márcala como secreta. |
| `RESEND_FROM` | No | Remitente si tienes dominio propio verificado en Resend, p. ej. `Mi Tienda <pedidos@mi-dominio.com>`. |
| `ADMIN_USER`, `ADMIN_PASSWORD` | No | Usuario y contraseña iniciales del panel en lugar de admin / 1234. |

Después de añadir o cambiar variables, haz **Deploys → Trigger deploy → Deploy project**.

### Conseguir la clave de Resend

Las notificaciones por email de Netlify son de pago, así que la tienda envía el email ella misma
con [Resend](https://resend.com) (gratis: 3.000 emails al mes, 100 al día).

1. Crea la cuenta de Resend **con el mismo email que pongas en `ORDER_EMAIL`**: sin dominio propio,
   Resend solo entrega al email de tu cuenta.
2. En Resend → **API Keys → Create API Key**, con permiso «Sending access». Copia la clave (empieza por `re_`).
3. Pégala en Netlify como `RESEND_API_KEY`.

Cada pedido llega con nombre, teléfono, email, productos, total y comentarios; pulsa «Responder» para
escribir al cliente. Si el email no llega, en Netlify → **Logs → Functions → submission-created** sale
el motivo. Aunque falle el email, el pedido queda siempre guardado en **Forms → pedido**.

## Qué se cambia y dónde

| Qué | Dónde |
|---|---|
| Productos, secciones, fotos y precios | Panel → Productos / Secciones |
| Nombre, lema, email de contacto, logo y colores | Panel → Apariencia |
| Email que recibe los pedidos | Variable `ORDER_EMAIL` en Netlify |
| Textos fijos (portada, «Cómo pedir», página de gracias) | `site/js/app.js`, `site/index.html`, `site/gracias.html` |
| Importe para envío gratis | `FREE_SHIPPING_FROM` en `site/js/products.js` |

> Después del primer cambio guardado desde el panel, el catálogo se guarda en Netlify (Netlify Blobs)
> y `site/js/products.js` deja de usarse. A partir de ahí, edita siempre desde el panel.

## Estructura

| Archivo | Qué es |
|---|---|
| `site/` | **La web** (lo único que se publica) |
| `site/index.html` | Portada, secciones, ventana de producto, carrito y formulario de pedido |
| `site/js/products.js` | Catálogo de ejemplo (se usa hasta el primer cambio guardado desde el panel) |
| `site/js/theme.js` | Nombre, lema, logo y colores iniciales |
| `site/js/app.js` | Lógica de la tienda |
| `site/css/styles.css` | Estilos |
| `site/images/` | Fotos de ejemplo (y `thumbs/`: copias pequeñas para el móvil) |
| `site/adminpanel/` | Panel de administración |
| `site/gracias.html` | Página tras enviar el pedido |
| `netlify/functions/` | Servidor: login, catálogo, apariencia, fotos y email de pedidos (`submission-created.mjs`) |
| `netlify.toml` | Configuración de Netlify |

## Seguridad del panel

- La dirección `/adminpanel/` no aparece enlazada en la tienda ni en buscadores.
- La contraseña se guarda cifrada (hash), la sesión caduca a las 8 horas y tras 5 intentos fallidos
  el acceso se bloquea 15 minutos.
- Si olvidas la contraseña: crea las variables `ADMIN_USER` y `ADMIN_PASSWORD` en Netlify, borra la
  clave `auth` del almacén `admin` en **Netlify → Blobs** y entra con esos datos.

## Probar en tu ordenador

La tienda sola (sin panel):

```powershell
python -m http.server 8000 -d site
```

La tienda **con el panel** (la primera vez ejecuta `npm install`):

```powershell
npx netlify dev --offline --port 8888
```

Abre http://localhost:8888 (tienda) o http://localhost:8888/adminpanel/ (panel). Lo que guardes en local
se queda en tu ordenador (carpeta `.netlify/`). En local el pedido **no se envía**: el carrito muestra
el contenido que se mandaría.

## Plan gratuito de Netlify

Los envíos de formulario no gastan créditos. Tienes 300 créditos al mes para visitas, despliegues y
funciones, de sobra para una tienda pequeña. Si se agotan, la web se pausa hasta el mes siguiente
(Netlify avisa por email al 50 %, 75 % y 90 %).

## Fotos añadidas a mano

Las fotos subidas desde el panel se reducen y generan su miniatura solas. Si añades fotos a mano en
`site/images/`, crea sus miniaturas (si no, la web usa la foto grande, que carga más lento):

```powershell
python -c "from PIL import Image; import glob, os; [Image.open(f).convert('RGB').resize((440, round(440*Image.open(f).height/Image.open(f).width))).save('site/images/thumbs/'+os.path.basename(f), quality=78) for f in glob.glob('site/images/*.jpg') if not os.path.exists('site/images/thumbs/'+os.path.basename(f))]"
```
