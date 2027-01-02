const menuToggle = document.querySelector('.menu-toggle');
const menu = document.querySelector('.main-nav');
const cartOpen = document.querySelector('#cart-open');
const cartDialog = document.querySelector('#cart-dialog');
const cartClose = document.querySelector('#cart-close');
const cartCount = document.querySelector('.cart-count');
const cartItemsElement = document.querySelector('#cart-items');
const cartEmpty = document.querySelector('#cart-empty');
const cartTotalRow = document.querySelector('#cart-total-row');
const cartTotal = document.querySelector('#cart-total');
const checkoutForm = document.querySelector('#checkout-form');
const checkoutSubmit = document.querySelector('#checkout-submit');
const checkoutStatus = document.querySelector('#checkout-status');
const orderSuccess = document.querySelector('#order-success');
const orderSuccessMessage = document.querySelector('#order-success-message');
const continueShopping = document.querySelector('#continue-shopping');
const toast = document.querySelector('.toast');
const ratingForm = document.querySelector('#rating-form');
const ratingStatus = document.querySelector('#rating-status');
const emailConfig = window.FENIX_EMAIL_CONFIG || {};
const cart = new Map();
let orderComplete = false;
let toastTimeout;

document.querySelectorAll('[data-product-gallery]').forEach((gallery) => {
    const imageLink = gallery.querySelector('.product-image');
    const frontImage = gallery.querySelector('.product-photo-front');
    const backImage = gallery.querySelector('.product-photo-back');
    const frontSource = imageLink.dataset.front;

    frontImage.src = frontSource;
    backImage.src = imageLink.dataset.back || frontSource;

    gallery.querySelectorAll('[data-image-view]').forEach((button) => {
        button.addEventListener('click', () => {
            const selectedView = button.dataset.imageView;
            gallery.dataset.view = selectedView;

            gallery.querySelectorAll('[data-image-view]').forEach((viewButton) => {
                viewButton.setAttribute('aria-pressed', String(viewButton.dataset.imageView === selectedView));
            });
        });
    });
});

const ratingStorageKey = 'fenix-page-rating';

const currency = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0
});

function setRatingStatus(message, isError) {
    ratingStatus.textContent = message;
    ratingStatus.classList.toggle('is-error', Boolean(isError));
}

try {
    const savedRating = JSON.parse(window.localStorage.getItem(ratingStorageKey) || 'null');
    if (savedRating && Number.isInteger(savedRating.rating) && savedRating.rating >= 1 && savedRating.rating <= 5) {
        const selectedRating = ratingForm.querySelector(`input[name="rating"][value="${savedRating.rating}"]`);
        if (selectedRating) selectedRating.checked = true;
        ratingForm.elements.comment.value = typeof savedRating.comment === 'string' ? savedRating.comment : '';
        setRatingStatus('Ya guardaste una valoración en este navegador. Podés actualizarla.');
    }
} catch (error) {
    console.error('No se pudo leer la valoración guardada en este navegador.', error);
    setRatingStatus('No se pudo cargar la valoración guardada en este navegador.', true);
}

ratingForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(ratingForm);
    const rating = Number(formData.get('rating'));
    const comment = String(formData.get('comment') || '').trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        setRatingStatus('Elegí una puntuación de 1 a 5 estrellas.', true);
        return;
    }

    try {
        window.localStorage.setItem(ratingStorageKey, JSON.stringify({ rating, comment }));
    } catch (error) {
        console.error('No se pudo guardar la valoración en este navegador.', error);
        setRatingStatus('No se pudo guardar la valoración en este navegador.', true);
        return;
    }

    setRatingStatus('¡Gracias! Tu valoración quedó guardada solo en este navegador; no se envió a Google.');
});

document.querySelectorAll('.add-to-cart[data-options]').forEach((button) => {
    const productCard = button.closest('.product-card');
    if (!productCard) return;

    const optionLabel = button.dataset.optionLabel || 'Opción';
    const options = button.dataset.options.split(',').map((option) => option.trim()).filter(Boolean);
    if (options.length === 0) return;

    const selectId = `option-${Array.from(document.querySelectorAll('.add-to-cart[data-options]')).indexOf(button) + 1}`;
    const field = document.createElement('div');
    field.className = 'product-options';

    const label = document.createElement('label');
    label.htmlFor = selectId;
    label.textContent = `Elegí ${optionLabel.toLowerCase()}`;

    const select = document.createElement('select');
    select.id = selectId;
    select.className = 'product-option';
    select.required = true;

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = `Seleccionar ${optionLabel.toLowerCase()}`;
    select.append(placeholder);

    options.forEach((option) => {
        const selectOption = document.createElement('option');
        selectOption.value = option;
        selectOption.textContent = option;
        select.append(selectOption);
    });

    field.append(label, select);
    button.before(field);
});

menuToggle.addEventListener('click', () => {
    const isOpen = menu.classList.toggle('is-open');
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Cerrar menú' : 'Abrir menú');
});

menu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
        menu.classList.remove('is-open');
        menuToggle.setAttribute('aria-expanded', 'false');
        menuToggle.setAttribute('aria-label', 'Abrir menú');
    });
});

function showToast(message) {
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimeout);
    toastTimeout = window.setTimeout(() => {
        toast.classList.remove('is-visible');
    }, 2400);
}

function setCheckoutStatus(message, isError) {
    checkoutStatus.textContent = message;
    checkoutStatus.classList.toggle('is-error', Boolean(isError));
}

function getQuantityInCart() {
    return Array.from(cart.values()).reduce((total, item) => total + item.quantity, 0);
}

function updateCartCount() {
    const quantity = getQuantityInCart();
    cartCount.textContent = String(quantity);
    cartOpen.setAttribute('aria-label', `Abrir bolsa con ${quantity} productos`);
}

function createQuantityButton(label, action, productName, description) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quantity-button';
    button.dataset.cartAction = action;
    button.dataset.product = productName;
    button.setAttribute('aria-label', description);
    button.textContent = label;
    return button;
}

function renderCart() {
    const hasItems = cart.size > 0;
    cartItemsElement.replaceChildren();

    cart.forEach((item, productName) => {
        const row = document.createElement('article');
        row.className = 'cart-item';

        const details = document.createElement('div');
        details.className = 'cart-item-details';

        const title = document.createElement('h3');
        title.textContent = productName;

        const unitPrice = document.createElement('p');
        unitPrice.textContent = `${currency.format(item.price)} c/u`;

        const controls = document.createElement('div');
        controls.className = 'cart-item-controls';
        controls.append(
            createQuantityButton('−', 'decrease', productName, `Quitar una unidad de ${productName}`),
        );

        const quantity = document.createElement('span');
        quantity.className = 'cart-item-quantity';
        quantity.textContent = String(item.quantity);
        quantity.setAttribute('aria-label', 'Cantidad');
        controls.append(
            quantity,
            createQuantityButton('+', 'increase', productName, `Agregar una unidad de ${productName}`),
        );

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'cart-remove';
        remove.dataset.cartAction = 'remove';
        remove.dataset.product = productName;
        remove.textContent = 'Quitar';
        controls.append(remove);

        const subtotal = document.createElement('strong');
        subtotal.className = 'cart-item-subtotal';
        subtotal.textContent = currency.format(item.price * item.quantity);

        details.append(title, unitPrice);
        row.append(details, controls, subtotal);
        cartItemsElement.append(row);
    });

    const total = Array.from(cart.values()).reduce((sum, item) => sum + item.price * item.quantity, 0);
    cartEmpty.hidden = hasItems || orderComplete;
    cartItemsElement.hidden = !hasItems || orderComplete;
    cartTotalRow.hidden = !hasItems || orderComplete;
    checkoutForm.hidden = !hasItems || orderComplete;
    orderSuccess.hidden = !orderComplete;
    cartTotal.textContent = currency.format(total);
    updateCartCount();
}

document.querySelectorAll('.add-to-cart').forEach((button) => {
    button.addEventListener('click', () => {
        const productName = button.dataset.product;
        const productCard = button.closest('.product-card');
        const priceElement = productCard ? productCard.querySelector('.price') : null;
        const price = priceElement ? Number(priceElement.textContent.replace(/\D/g, '')) : 0;
        const optionSelect = productCard ? productCard.querySelector('.product-option') : null;

        if (!productName || !Number.isSafeInteger(price) || price <= 0) {
            console.error('No se pudo agregar el producto: falta un nombre o precio válido.');
            showToast('No se pudo agregar este producto. Probá de nuevo.');
            return;
        }

        if (optionSelect && !optionSelect.value) {
            optionSelect.focus();
            showToast(`Elegí ${button.dataset.optionLabel.toLowerCase()} antes de agregar`);
            return;
        }

        const optionLabel = optionSelect && optionSelect.value
            ? `${button.dataset.optionLabel}: ${optionSelect.value}`
            : '';
        const cartKey = optionLabel ? `${productName} — ${optionLabel}` : productName;
        const item = cart.get(cartKey);
        cart.set(cartKey, { price, quantity: item ? item.quantity + 1 : 1 });
        orderComplete = false;
        renderCart();
        showToast(`${cartKey} se agregó a tu bolsa`);
    });
});

cartOpen.addEventListener('click', () => {
    orderComplete = false;
    renderCart();
    cartDialog.showModal();
});

cartClose.addEventListener('click', () => {
    cartDialog.close();
});

continueShopping.addEventListener('click', () => {
    orderComplete = false;
    renderCart();
    cartDialog.close();
});

cartDialog.addEventListener('click', (event) => {
    if (event.target === cartDialog) {
        cartDialog.close();
    }
});

cartItemsElement.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-cart-action]');
    if (!button) return;

    const productName = button.dataset.product;
    const item = cart.get(productName);
    if (!item) return;

    if (button.dataset.cartAction === 'increase') {
        item.quantity += 1;
    } else if (button.dataset.cartAction === 'decrease' && item.quantity > 1) {
        item.quantity -= 1;
    } else if (button.dataset.cartAction === 'remove' || button.dataset.cartAction === 'decrease') {
        cart.delete(productName);
    }

    renderCart();
});

function getEmailSetupError() {
    if (!window.emailjs || typeof window.emailjs.send !== 'function') {
        return 'No se pudo cargar EmailJS. Revisá tu conexión e intentá de nuevo.';
    }

    const requiredSettings = [
        emailConfig.serviceId,
        emailConfig.publicKey,
        emailConfig.orderTemplateId,
        emailConfig.receiptTemplateId,
        emailConfig.shopEmail
    ];

    if (requiredSettings.some((value) => typeof value !== 'string' || value.trim() === '')) {
        return 'Falta configurar EmailJS. Completá Service ID, Public Key e IDs de plantillas en htmletc/email-config.js.';
    }

    if (window.location.protocol === 'file:') {
        return 'Para enviar pedidos, publicá la página con HTTPS o probala desde un servidor local; no se puede enviar desde un archivo abierto directamente.';
    }

    return '';
}

function buildOrderParameters(customer, orderNumber, orderDate, itemLines, total) {
    return {
        to_email: emailConfig.shopEmail,
        order_number: orderNumber,
        order_date: orderDate,
        customer_name: customer.name,
        customer_email: customer.email,
        customer_phone: customer.phone,
        delivery_address: customer.address,
        order_items: itemLines,
        order_total: currency.format(total),
        cliente_nombre: customer.name,
        cliente_email: customer.email,
        cliente_telefono: customer.phone,
        detalle_carrito: itemLines,
        total_compra: currency.format(total)
    };
}

async function enviarPedido(nombreCliente, emailCliente, telefonoCliente, carrito, datosExtra = {}) {
    const detalleCarrito = carrito
        .map((producto) => `- ${producto.nombre} (x${producto.cantidad}) - ${currency.format(producto.precio * producto.cantidad)}`)
        .join('\n');
    const totalCompra = carrito.reduce((total, producto) => total + producto.precio * producto.cantidad, 0);
    const datosPedido = {
        cliente_nombre: nombreCliente,
        cliente_email: emailCliente,
        cliente_telefono: telefonoCliente,
        detalle_carrito: detalleCarrito,
        total_compra: currency.format(totalCompra),
        ...datosExtra
    };

    try {
        await window.emailjs.send(
            emailConfig.serviceId,
            emailConfig.orderTemplateId,
            {
                ...datosPedido,
                to_email: emailConfig.shopEmail
            },
            { publicKey: emailConfig.publicKey }
        );
    } catch (error) {
        error.pedidoEtapa = 'vendedor';
        throw error;
    }

    try {
        await window.emailjs.send(
            emailConfig.serviceId,
            emailConfig.receiptTemplateId,
            {
                ...datosPedido,
                to_email: emailCliente
            },
            { publicKey: emailConfig.publicKey }
        );
        return true;
    } catch (error) {
        error.pedidoEtapa = 'cliente';
        throw error;
    }
}

async function pagarConMercadoPago(carritoPedido, customer) {
    const response = await fetch("https://fenix-mp-backend.onrender.com/create-preference", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            items: carritoPedido.map((prod) => ({
                title: prod.nombre,
                quantity: prod.cantidad,
                unit_price: prod.precio
            })),
            payer: {
                name: customer.name,
                email: customer.email
            },
            shipping: {
                address1: customer.address1,
                address2: customer.address2,
                city: customer.city,
                state_name: customer.stateName,
                zip: customer.zip,
                country_code: customer.countryCode,
                phone: customer.phone
            }
        })
    });

    const data = await response.json();

    if (!response.ok || !data.init_point) {
        throw new Error(data.error || "No se pudo iniciar el pago con Mercado Pago.");
    }

    return data.init_point;
}

const pendingOrderStorageKey = 'fenix-pending-order';

checkoutForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    setCheckoutStatus('', false);

    const setupError = getEmailSetupError();
    if (setupError) {
        setCheckoutStatus(setupError, true);
        return;
    }

    const formData = new FormData(checkoutForm);
    const customer = {
        name: String(formData.get('customer_name')).trim(),
        email: String(formData.get('customer_email')).trim(),
        phone: String(formData.get('customer_phone')).trim(),
        address1: String(formData.get('address1')).trim(),
        address2: String(formData.get('address2')).trim(),
        city: String(formData.get('city')).trim(),
        stateName: String(formData.get('state_name')).trim(),
        zip: String(formData.get('zip')).trim(),
        countryCode: String(formData.get('country_code')).trim(),
        countryName: checkoutForm.elements.country_code.selectedOptions[0].textContent.trim()
    };
    customer.address = [
        customer.address1,
        customer.address2,
        `${customer.zip} ${customer.city}`,
        customer.stateName,
        customer.countryName
    ].filter(Boolean).join(', ');
    const orderNumber = `FNX-${Date.now().toString(36).toUpperCase()}`;
    const orderDate = new Date().toLocaleString('es-AR');
    const itemLines = Array.from(cart.entries())
        .map(([productName, item]) => `${item.quantity} × ${productName} — ${currency.format(item.price * item.quantity)}`)
        .join('\n');
    const total = Array.from(cart.values()).reduce((sum, item) => sum + item.price * item.quantity, 0);
    const orderParameters = buildOrderParameters(customer, orderNumber, orderDate, itemLines, total);
    const carritoPedido = Array.from(cart.entries()).map(([nombre, item]) => ({
        nombre,
        cantidad: item.quantity,
        precio: item.price
    }));

    checkoutSubmit.disabled = true;
    checkoutSubmit.textContent = 'REDIRIGIENDO A MERCADO PAGO…';

    try {
        window.localStorage.setItem(pendingOrderStorageKey, JSON.stringify({
            customer,
            orderNumber,
            carritoPedido,
            orderParameters
        }));

        const initPoint = await pagarConMercadoPago(carritoPedido, customer);
        window.location.href = initPoint;
    } catch (error) {
        console.error('Error al iniciar Mercado Pago:', error);
        setCheckoutStatus(`No se pudo abrir Mercado Pago: ${error.message}`, true);
        checkoutSubmit.disabled = false;
        checkoutSubmit.innerHTML = 'ENVIAR PEDIDO <span aria-hidden="true">↗</span>';
    }
});

// Cuando el cliente vuelve de Mercado Pago:
async function procesarRegresoMercadoPago() {
    const mpParams = new URLSearchParams(window.location.search);
    const mpStatus = mpParams.get('pago');
    if (!mpStatus) return;

    if (mpStatus === 'aprobado') {
        const savedRaw = window.localStorage.getItem(pendingOrderStorageKey);
        if (savedRaw) {
            try {
                const pending = JSON.parse(savedRaw);
                await enviarPedido(
                    pending.customer.name,
                    pending.customer.email,
                    pending.customer.phone,
                    pending.carritoPedido,
                    pending.orderParameters
                );
                window.localStorage.removeItem(pendingOrderStorageKey);
                cart.clear();
                orderComplete = true;
                orderSuccessMessage.textContent = `¡Pago aprobado! El pedido ${pending.orderNumber} llegó a la tienda y te enviamos la tarjeta de agradecimiento a ${pending.customer.email}.`;
                renderCart();
                cartDialog.showModal();
            } catch (error) {
                console.error('Pago aprobado, pero falló EmailJS:', error);
                showToast('¡Pago aprobado! No pudimos enviar el correo automático; escribinos con tu comprobante.');
            }
        } else {
            showToast('¡Pago aprobado en Mercado Pago! Gracias por tu compra.');
        }
    } else if (mpStatus === 'pendiente') {
        showToast('Tu pago quedó pendiente de acreditación en Mercado Pago.');
    } else if (mpStatus === 'rechazado') {
        showToast('El pago fue rechazado o cancelado. Podés intentar nuevamente.');
    }

    // Limpia el parámetro ?pago= de la URL para no reenviar el mail si recarga la página
    window.history.replaceState({}, document.title, window.location.pathname);
}

renderCart();
procesarRegresoMercadoPago();