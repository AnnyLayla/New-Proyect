# Fénix K-pop by Analia

Landing page de muestra para una tienda de ropa y accesorios inspirada específicamente en BTS y ARMY.

## Contenido

- Navegación a Inicio, ropa BTS, Librería, Accesorios y Noticias, con enlaces a cada categoría.
- Catálogo conceptual BTS/ARMY de ropa, papelería y coleccionables, con contador de bolsa interactivo.
- Carrito con cantidades, subtotal y formulario para enviar pedidos por correo.
- Sección de novedades dedicada a BTS, BLACKPINK, Stray Kids y SEVENTEEN, con enlaces a sus páginas oficiales.
- Diseño adaptable a celular y escritorio.

## Personalización

Las fotos de ropa, accesorios y papelería BTS fueron proporcionadas por la usuaria y se conservan sin modificar en `img/`; la Librería reúne cuatro libretas y dos packs de stickers. Los mockups SVG de coleccionables son ilustraciones de muestra. Confirmá que las imágenes y marcas tengan autorización para uso comercial antes de vender; la tienda no está afiliada a BTS. BLACKPINK, Stray Kids y SEVENTEEN siguen necesitando sus diseños propios.

## Configuración de pedidos por correo

El envío de pedidos usa EmailJS desde el navegador. Vinculá tu Gmail como servicio y, en `htmletc/email-config.js`, completá `serviceId`, `publicKey`, `orderTemplateId` y `receiptTemplateId` con los datos públicos de tu cuenta. `shopEmail` ya está configurado como `atenciontecnologica78@gmail.com`. No pongas contraseñas ni claves privadas en el sitio.

Creá dos plantillas en EmailJS y configurá el campo **To Email** de ambas como `{{to_email}}`. La plantilla del negocio debe mostrar `{{order_number}}`, `{{order_date}}`, `{{customer_name}}`, `{{customer_email}}`, `{{customer_phone}}`, `{{delivery_address}}`, `{{order_items}}` y `{{order_total}}`. La plantilla del cliente usa `{{customer_name}}`, `{{order_number}}`, `{{order_items}}` y `{{order_total}}`. En **Attachments** de la plantilla del cliente, subí `img/tarjeta-de-agradecimiento.jpeg` como adjunto estático y agregá al HTML del mensaje `<img src="cid:tarjeta-de-agradecimiento.jpeg" alt="Gracias por tu compra">` para que se muestre dentro del correo.

Para enviar correos, abrí la tienda desde un servidor local o publicala en HTTPS; `file://` no permite procesar pedidos. La web registra pedidos por correo, pero no procesa pagos.

Para ver la página, abrí `index.html` en un navegador.
