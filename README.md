# Fénix K-pop by Analia

Landing page de muestra para una tienda de ropa y accesorios inspirada específicamente en BTS y ARMY.

## Contenido

- Navegación a Inicio, ropa BTS, Librería, Accesorios y Noticias, con enlaces a cada categoría.
- Catálogo conceptual BTS/ARMY de ropa, papelería y coleccionables, con contador de bolsa interactivo.
- Carrito con cantidades, subtotal y formulario para enviar pedidos por correo.
- Formulario de valoración de muestra, guardado solo en el navegador de quien lo completa.
- Sección de novedades dedicada a BTS, BLACKPINK, Stray Kids y SEVENTEEN, con enlaces a sus páginas oficiales.
- Diseño adaptable a celular y escritorio.

## Personalización

Las fotos de ropa, accesorios y papelería BTS fueron proporcionadas por la usuaria y se conservan sin modificar en `img/`; la Librería reúne cuatro libretas y dos packs de stickers. Los mockups SVG de coleccionables son ilustraciones de muestra. Confirmá que las imágenes y marcas tengan autorización para uso comercial antes de vender; la tienda no está afiliada a BTS. BLACKPINK, Stray Kids y SEVENTEEN siguen necesitando sus diseños propios.

## Configuración de pedidos por correo

El envío de pedidos usa EmailJS desde el navegador. Vinculá tu Gmail como servicio y, en `htmletc/email-config.js`, completá `serviceId`, `publicKey`, `orderTemplateId` y `receiptTemplateId` con los datos públicos de tu cuenta. `shopEmail` ya está configurado como `atenciontecnologica78@gmail.com`. No pongas contraseñas ni claves privadas en el sitio.

Creá dos plantillas en EmailJS y configurá el campo **To Email** de ambas como `{{to_email}}`. La plantilla del negocio debe mostrar `{{order_number}}`, `{{order_date}}`, `{{customer_name}}`, `{{customer_email}}`, `{{customer_phone}}`, `{{delivery_address}}`, `{{order_items}}` y `{{order_total}}`. La plantilla del cliente usa `{{customer_name}}`, `{{order_number}}`, `{{order_items}}` y `{{order_total}}`. En **Attachments** de la plantilla del cliente, subí `img/tarjeta-de-agradecimiento.jpeg` como adjunto estático y agregá al HTML del mensaje `<img src="cid:tarjeta-de-agradecimiento.jpeg" alt="Gracias por tu compra">` para que se muestre dentro del correo.

Para enviar correos, abrí la tienda desde un servidor local o publicala en HTTPS; `file://` no permite procesar pedidos. Los pagos se inician con el backend de Mercado Pago en `server-mp/`. En Render, configurá `MP_ACCESS_TOKEN` como variable secreta y `FRONTEND_URL` con la URL simple de la tienda (por ejemplo, `https://merch-bts-store.onrender.com`, sin corchetes ni formato de enlace). El backend usa ese origen para CORS y para las URLs de regreso del pago.

## Consulta temporal de productos Printful

En el servicio `fenix-mp-backend` de Render, configurá `PRINTFUL_API_KEY` como variable secreta y desplegá el backend. Las rutas `GET /printful-productos` y `GET /printful-productos/:id` permiten consultar productos y variantes de la tienda Printful. Usá el ID de producto devuelto por la primera ruta en la segunda para ver los `sync_variant_id` de cada talle. Estas rutas son públicas; quitá las rutas del backend cuando termines de recopilar los IDs.

El backend asocia los `sync_variant_id` XS–XL de `BTS Youth Black Tee` y `Life Goes On Tee`, y de 2XS–6XL de `ARMY Names Tee`; los envía como ID de artículo en la preferencia de Mercado Pago. Los talles XXL que todavía ofrece el catálogo para las primeras dos remeras no tienen un ID asociado.

## Webhook de pagos y borradores Printful

En Webhooks de Mercado Pago, activá el evento **Pagos** (`payment`). En Render, configurá `MP_WEBHOOK_SECRET` con la clave secreta de esa aplicación, además de `MP_ACCESS_TOKEN` y `PRINTFUL_API_KEY` (con permiso para crear órdenes). El endpoint `/webhooks/mercadopago` verifica la firma, consulta el pago y, si está aprobado, crea en Printful un borrador con `confirm: false` y un `external_id` basado en el ID del pago para evitar duplicados. Revisá y confirmá los borradores desde Printful cuando estés lista para producirlos.

El endpoint confirma la recepción con HTTP 200 antes del procesamiento. Si el procesamiento falla, el detalle queda en los logs de Render y Mercado Pago no reintentará esa notificación; revisá esos logs después de las pruebas.

## Valoraciones y Google Ads

La valoración actual es solo una demostración local: se guarda en el navegador de cada visitante, no se envía al negocio y no se conecta a Google Ads. Para Seller Ratings, Google requiere reseñas válidas obtenidas mediante sus programas o partners admitidos, además de las cuentas y verificaciones correspondientes. Esta web no tiene todavía una fuente centralizada de reseñas ni una compra confirmada que permita solicitar una reseña verificada; no se deben presentar valoraciones locales como reseñas de Google.

Para ver la página, abrí `index.html` en un navegador.
