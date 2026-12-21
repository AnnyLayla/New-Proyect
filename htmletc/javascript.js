const menuToggle = document.querySelector('.menu-toggle');
const menu = document.querySelector('.main-nav');
const cartCount = document.querySelector('.cart-count');
const toast = document.querySelector('.toast');
let itemsInCart = 0;
let toastTimeout;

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

document.querySelectorAll('.add-to-cart').forEach((button) => {
    button.addEventListener('click', () => {
        itemsInCart += 1;
        cartCount.textContent = String(itemsInCart);
        toast.textContent = `${button.dataset.product} se agregó a tu bolsa`;
        toast.classList.add('is-visible');
        window.clearTimeout(toastTimeout);
        toastTimeout = window.setTimeout(() => {
            toast.classList.remove('is-visible');
        }, 2400);
    });
});
