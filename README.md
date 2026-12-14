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
4. **Configura tu email y la contraseña del panel** con las variables del apartado siguiente,
   y vuelve a desplegar.
5. **Entra en el panel**: `https://TU-WEB.netlify.app/adminpanel/` con el usuario `ADMIN_USER`
   (o **admin**) y la contraseña `ADMIN_PASSWORD`. En **Apariencia** pon tu nombre, logo, colores y el **titular** (para la política de privacidad).
   Haz un pedido de prueba (revisa también la carpeta de spam).

## Variables de Netlify (tu email y tu contraseña)

El email y la contraseña **no están escritos en el código**: se rellenan con variables en Netlify →
**Project configuration → Environment variables → Add a variable**.

| Variable | Obligatoria | Qué es |
|---|---|---|
| `ORDER_EMAIL` | Sí | Tu email. Ahí llegan los pedidos, y es el email de contacto que ve el cliente hasta que guardes otro en el panel → Apariencia. |
| `RESEND_API_KEY` | Sí | La clave de Resend para enviar los emails de pedidos (ver abajo). Márcala como secreta. |
| `RESEND_FROM` | No | Remitente si tienes dominio propio verificado en Resend, p. ej. `Mi Tienda <pedidos@mi-dominio.com>`. |
| `ADMIN_PASSWORD` | Sí | Contraseña para entrar al panel la primera vez (mínimo 10 caracteres). Sin ella **nadie puede entrar**: la plantilla no trae contraseña por defecto. Márcala como secreta. |
| `ADMIN_USER` | No | Usuario del panel. Si no la pones, es `admin`. |

Después de cambiar la contraseña desde el panel, `ADMIN_PASSWORD` ya no se usa (puedes borrarla).
Solo vuelve a usarse si recuperas el acceso (ver «Seguridad»).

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
| `site/privacidad.html` | Política de privacidad (usa el nombre, email y titular del panel) |
| `site/js/products.js` | Catálogo de ejemplo (se usa hasta el primer cambio guardado desde el panel) |
| `site/js/theme.js` | Nombre, lema, logo y colores iniciales |
| `site/js/app.js` | Lógica de la tienda |
| `site/css/styles.css` | Estilos |
| `site/images/` | Fotos de ejemplo (y `thumbs/`: copias pequeñas para el móvil; cada una con su copia `.webp`) |
| `scripts/crear-webp.py` | Crea las copias `.webp` de las fotos añadidas a mano |
| `site/adminpanel/` | Panel de administración |
| `site/gracias.html` | Página tras enviar el pedido |
| `netlify/functions/` | Servidor: login, catálogo, apariencia, fotos y email de pedidos (`submission-created.mjs`) |
| `netlify.toml` | Configuración de Netlify |

## Seguridad

- **Sin contraseña por defecto**: el panel solo se abre con la `ADMIN_PASSWORD` que tú pongas en Netlify.
- Contraseñas de **10 caracteres o más**; el panel rechaza las demasiado fáciles (1234567890, password…).
- La contraseña se guarda cifrada (hash), la sesión caduca a las 8 horas y tras 5 intentos fallidos
  el acceso se bloquea 15 minutos. Cambiar la contraseña cierra todas las sesiones abiertas.
- La dirección `/adminpanel/` no aparece enlazada en la tienda ni en buscadores.
- **Cabeceras de seguridad** (en `netlify.toml`): la web solo carga scripts, estilos e imágenes propios,
  no se puede mostrar dentro de otra página y siempre va por HTTPS. Si añades algo externo
  (Google Analytics, un mapa, un vídeo…), hay que permitirlo en la `Content-Security-Policy`.
- **Anti-spam de pedidos**: se ignoran envíos sin nombre o sin productos, y se mandan como máximo
  20 emails por hora y 90 al día (luego un aviso). Todos los pedidos quedan en **Forms → pedido**.
- **Copia de seguridad**: en el panel, **Copia de seguridad → Descargar copia** guarda un archivo con el
  catálogo y la apariencia; **Restaurar** lo vuelve a cargar. Hazla después de cambios importantes.
- **Si olvidas la contraseña**: pon una nueva en la variable `ADMIN_PASSWORD`, borra la clave `auth`
  del almacén `admin` en **Netlify → Blobs**, vuelve a desplegar y entra con ella.
- Activa la **verificación en dos pasos** en tus cuentas de GitHub, Netlify, Resend y email:
  quien entre en ellas controla la tienda.

## Probar en tu ordenador

La tienda sola (sin panel):

```powershell
python -m http.server 8000 -d site
```

La tienda **con el panel** (la primera vez ejecuta `npm install`, y crea un archivo `.env` con la línea
`ADMIN_PASSWORD=una-contraseña-de-prueba` para poder entrar; `.env` nunca se sube a GitHub):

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

Después crea sus copias `.webp`, un 30 % más ligeras (opcional: sin ellas la web usa las `.jpg`):

```powershell
python scripts/crear-webp.py
```

## Privacidad (RGPD)

- La página `site/privacidad.html` (enlazada en el pie y en el formulario) explica qué datos se recogen,
  para qué, quién más los trata (Netlify, Resend) y cómo pedir su borrado. Usa el nombre y el email de
  **Apariencia** y, si lo rellenas, el campo **Titular** (nombre o empresa, NIF/DNI y dirección).
  Rellénalo: la ley pide identificar al responsable de los datos.
- El formulario de pedido tiene una casilla obligatoria «He leído y acepto la política de privacidad».
  El email de cada pedido indica «Política de privacidad: Aceptada».
- La web no usa cookies ni analítica, así que no necesita aviso de cookies. Si añades Google Analytics,
  un píxel o un vídeo de YouTube, necesitarás un aviso de cookies y permitirlo en la `Content-Security-Policy`.
- Borra los pedidos antiguos de **Netlify → Forms → pedido** cuando ya no los necesites (y de tu email).
- Es un texto orientativo, no asesoramiento legal. Si vendes como empresa o autónomo, la ley (LSSI)
  pide además un aviso legal con tus datos; consúltalo con tu gestor.

## Velocidad

- **Catálogo al instante**: el navegador recuerda el último catálogo, así que al volver a entrar la tienda
  aparece sin esperar y comprueba los cambios en segundo plano (si hay alguno, la página se actualiza sola).
- **Fotos WebP**: las fotos de `site/images` tienen copia `.webp` y las que subes desde el panel se guardan
  en WebP (en navegadores que no pueden crearlo, en JPG).
- **Caché**: las fotos subidas desde el panel se sirven desde la red de Netlify (CDN) sin volver a ejecutar
  la función, y el navegador guarda las de `site/images` 1 día (si sustituyes una foto por otra con el
  mismo nombre, algún visitante puede ver la antigua hasta 1 día; mejor usa un nombre nuevo).
