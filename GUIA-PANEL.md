# Guía del panel de administración

Desde el panel cambias la tienda sin tocar código: productos, secciones, fotos, precios, logo, colores,
nombre y email. Cada cambio se guarda al momento y se ve en la tienda al recargar la página.

El panel tiene tres pestañas:

| Pestaña | Para qué sirve |
| --- | --- |
| Productos | Crear, editar, ordenar y eliminar productos, con sus fotos y precios |
| Secciones | Crear, editar, ordenar y eliminar las categorías del menú |
| Apariencia | Nombre de la marca, lema, email de contacto, logo y colores |

Arriba a la derecha están siempre «Ver tienda ↗» (abre la tienda en otra pestaña), «Copia de seguridad», «Cambiar contraseña» y «Salir».

> La tienda viene con productos, fotos y logo **de ejemplo**. Lo primero es cambiarlos por los tuyos:
> Apariencia (nombre, logo, colores), luego Secciones y por último Productos.

## Entrar al panel

El panel está en la dirección de tu tienda seguida de **/adminpanel/**, por ejemplo
`https://TU-WEB.netlify.app/adminpanel/`. No aparece enlazado en la tienda ni en los buscadores: guárdala en favoritos.

1. Abre la dirección del panel.
2. Escribe tu usuario y contraseña y pulsa **Entrar**. La primera vez son los de las variables
   `ADMIN_USER` (si no la creaste, el usuario es **admin**) y `ADMIN_PASSWORD` que pusiste en Netlify.
   No hay contraseña por defecto: si el panel dice «El panel aún no tiene contraseña», crea
   `ADMIN_PASSWORD` en Netlify (mínimo 10 caracteres) y vuelve a desplegar.
3. Al terminar, pulsa **Salir**. Si no lo haces, la sesión se cierra sola a las 8 horas.

### Cambiar el usuario y la contraseña

Puedes cambiarlos cuando quieras. Al cambiarlos se cierran las sesiones abiertas en otros dispositivos.

1. Pulsa **Cambiar contraseña** (arriba a la derecha).
2. Escribe el usuario que quieras (de 3 a 40 caracteres: letras, números, punto, guion, guion bajo o @).
3. Escribe la contraseña actual y la nueva dos veces. La nueva debe tener al menos 10 caracteres,
   ser distinta de la actual y no ser demasiado fácil (por ejemplo 1234567890 o password).
4. Pulsa **Guardar**.

Si te equivocas 5 veces seguidas al entrar, el panel se bloquea 15 minutos. Si olvidas la contraseña,
mira «Problemas frecuentes» al final de esta guía.

## Productos

La pestaña **Productos** muestra la lista de productos en el mismo orden que la tienda. Con el
desplegable de arriba ves solo los de una sección.

### Crear un producto

1. Pulsa **+ Nuevo producto**.
2. Escribe el **Título** (obligatorio).
3. Marca una o varias **Secciones** donde debe aparecer (al menos una).
4. Escribe la **Descripción** que se verá en la ventana del producto. Puedes usar saltos de línea.
5. Pulsa **+ Añadir fotos** y elige una o varias fotos del móvil o del ordenador.
6. Elige el tipo de precio (ver la tabla de abajo).
7. Pulsa **Guardar**.

### Fotos

- La **primera foto** es la que se ve en la tarjeta del producto; tiene un borde de color.
- Usa **←** y **→** debajo de cada foto para cambiar el orden, y **✕** para quitarla.
- No hace falta reducir las fotos: el panel las ajusta solo para que carguen rápido.
- Funcionan fotos JPG y PNG. Si una foto no se sube, prueba a hacerle una captura y subir la captura.

### Tipos de precio

| Opción | Cuándo usarla | Qué ve el cliente |
| --- | --- | --- |
| Precio único | El producto tiene un solo precio | El precio, por ejemplo 2,50 € |
| Varias opciones | Hay variantes con distinto precio (tamaños, colores, con o sin grabado…) | «Desde» el precio más bajo y un desplegable para elegir |
| Consultar precio | El precio depende del encargo | «Consultar precio»; el pedido llega sin importe |

En **Varias opciones**, cada fila es una variante: escribe su nombre (por ejemplo «Grande») y su precio.
En «Foto» puedes elegir qué foto se muestra cuando el cliente elige esa opción. Pulsa **+ Añadir opción**
para añadir otra y **✕** para quitarla.

### Editar, ordenar y eliminar

- **Editar**: abre el producto con todos sus datos; cambia lo que quieras y pulsa **Guardar**.
- **↑ ↓**: sube o baja el producto en la lista. Es el orden en que aparece en la tienda.
- **Eliminar**: pide confirmación y **no se puede deshacer**.

## Secciones

Las secciones son las categorías del menú de la tienda y las tarjetas de la portada. El orden de la
lista es el orden del menú.

### Crear o editar una sección

1. Pulsa **+ Nueva sección**, o **Editar** en una sección existente.
2. Escribe el **Nombre** (obligatorio) y una **Descripción** corta, que se ve bajo el título.
3. Pulsa **Elegir imagen** para la foto de su tarjeta en la portada. Queda mejor una foto horizontal.
4. Pulsa **Guardar**.

Si cambias el nombre de una sección, su dirección web no cambia, así que los enlaces que hayas
compartido siguen funcionando.

### Ordenar y eliminar

- **↑ ↓**: cambia la posición de la sección en el menú y en la portada.
- **Eliminar**: solo se puede si ningún producto está únicamente en esa sección. Si el panel no te deja,
  mueve esos productos a otra sección (Editar producto → Secciones) o elimínalos primero.
- Para que una sección nueva tenga productos, edita cada producto y marca la sección.

## Apariencia

En **Apariencia** cambias la imagen de la marca. A la derecha (arriba en el móvil) hay una vista previa
que cambia mientras editas. Nada se aplica a la tienda hasta que pulsas **Guardar apariencia**;
mientras tanto aparece «Cambios sin guardar».

| Campo | Dónde se ve en la tienda |
| --- | --- |
| Nombre de la marca | Cabecera, portada, pie y título de la pestaña del navegador |
| Lema | Debajo del nombre en la portada |
| Email de contacto | Pie, «Cómo pedir», botón «Escríbenos» y política de privacidad |
| Titular | Solo en la política de privacidad: tu nombre o empresa, NIF/DNI y dirección. Opcional, pero recomendable |
| Logo | Cabecera, portada e icono de la pestaña del navegador |
| Color principal | Botones, sección activa del menú y precios |
| Cabecera y pie | Fondo de la cabecera, la portada y el pie (el texto encima es blanco) |
| Fondo | Fondo de toda la página |

### Cambiar el logo

1. Pulsa **Cambiar logo** y elige la imagen. Queda mejor un PNG con fondo transparente, cuadrado o casi.
2. Mira la vista previa y pulsa **Guardar apariencia**.

**Restaurar logo original** vuelve a poner el logo de la plantilla.

### Cambiar los colores

1. Pulsa el cuadrado de color de cada campo y elige el color.
2. Si un color hace que el texto se lea mal, sale un aviso amarillo: elige uno más oscuro para la
   cabecera o uno más claro para el fondo.
3. Pulsa **Guardar apariencia**.

El texto de los botones cambia solo a blanco o negro según el color principal.
**Restaurar colores originales** vuelve a los colores de la plantilla.

### El email de contacto y los pedidos

Al principio, el email de contacto es el de la variable `ORDER_EMAIL` de Netlify. Si guardas otro en
**Apariencia**, la tienda muestra ese. Los pedidos llegan siempre al email de `ORDER_EMAIL`: si cambias
de email, cámbialo también en Netlify (y vuelve a desplegar) y en tu cuenta de Resend.

## Copia de seguridad

Haz una copia después de cambios importantes: si borras algo por error, la restauras y vuelve todo.

1. Pulsa **Copia de seguridad** (arriba a la derecha).
2. Pulsa **Descargar copia**. Se guarda un archivo `copia-tienda-AAAA-MM-DD.json` con todas las secciones,
   productos (precios, opciones, descripciones) y la apariencia. Guárdalo en tu ordenador o en la nube.

Para **restaurar**: **Copia de seguridad → Elegir archivo de copia…**, elige el archivo y confirma.
Se sustituyen el catálogo y la apariencia actuales por los de la copia. Las fotos subidas siguen en la
web, y la contraseña no cambia.

## Pedidos

Los pedidos no se ven en el panel: llegan por email y quedan guardados en Netlify. En la tienda no se
paga nada; tú contactas al cliente para confirmar el pedido y el importe con el envío.

Para enviar un pedido, el cliente debe marcar «He leído y acepto la política de privacidad» (la página
está enlazada en el pie de la tienda). El email del pedido lo indica: «Política de privacidad: Aceptada».
Usa sus datos solo para ese pedido, y borra los pedidos antiguos de Netlify → Forms cuando ya no los necesites.

- **Por email**: cada pedido llega con el asunto «Nuevo pedido de …» e incluye nombre, teléfono, email,
  productos, total y comentarios. Pulsa **Responder** para escribir directamente al cliente.
- **En Netlify**: entra en app.netlify.com, abre tu web y ve a **Forms → pedido**. Ahí están todos los
  pedidos, aunque falle el email.

La personalización (texto, nombre, color…) la escribe el cliente en **Comentarios** al enviar el pedido.
Si un producto es «Consultar precio», el total llega como «… + a consultar».

## Problemas frecuentes y consejos

| Problema | Solución |
| --- | --- |
| No veo el cambio en la tienda | Recarga la página de la tienda. En el móvil, cierra la pestaña y vuelve a abrirla. |
| «Tu sesión ha caducado» | Han pasado 8 horas o cambiaste la contraseña en otro sitio. Vuelve a entrar; lo que no habías guardado se pierde. |
| «Demasiados intentos» al entrar | Espera 15 minutos y vuelve a probar. |
| Olvidé la contraseña | En Netlify → Project configuration → Environment variables pon una contraseña nueva en `ADMIN_PASSWORD` (mínimo 10 caracteres). Después borra la clave `auth` del almacén `admin` en Netlify → Blobs, vuelve a desplegar y entra con ella. |
| «El panel aún no tiene contraseña» | Falta la variable `ADMIN_PASSWORD` en Netlify (o tiene menos de 10 caracteres). Créala y vuelve a desplegar. |
| Borré algo por error | Copia de seguridad → Elegir archivo de copia… y elige la última copia que descargaste. |
| Una foto no se sube | Usa JPG o PNG. Las fotos HEIC del iPhone pueden fallar: haz una captura de la foto y sube la captura. |
| No puedo eliminar una sección | Tiene productos que solo están en ella. Muévelos a otra sección o elimínalos primero. |
| No llega el email de un pedido | Mira la carpeta de spam. Comprueba en Netlify que existen `ORDER_EMAIL` y `RESEND_API_KEY`, y mira Logs → Functions → submission-created. Si llegaron más de 20 pedidos en una hora o 90 en un día, se pausan los emails (recibes un aviso). El pedido está siempre en Forms → pedido. |
| El pie muestra tu-email@ejemplo.com | Falta la variable `ORDER_EMAIL` en Netlify, o guarda tu email en Apariencia. |

Consejos:

- Antes de eliminar un producto que quizá vuelvas a vender, muévelo a una sección poco visible:
  eliminar no se puede deshacer.
- Usa fotos con buena luz y el producto centrado: la primera foto es la que decide si el cliente abre el producto.
- Después de cambios grandes, pulsa **Ver tienda ↗** y revisa la tienda en el móvil.
