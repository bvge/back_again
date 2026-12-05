const menu = document.querySelector('.menu');
const navigation = document.querySelector('#navigation');

function closeMenu() {
  menu.setAttribute('aria-expanded', 'false');
}
menu.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') === 'true';
  menu.setAttribute('aria-expanded', String(!open));
});
navigation.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menu.focus();
  }
});

const filters = document.querySelectorAll('[data-filter]');
const cards = document.querySelectorAll('[data-category]');
filters.forEach(filter => filter.addEventListener('click', () => {
  filters.forEach(button => button.setAttribute('aria-pressed', String(button === filter)));
  cards.forEach(card => {
    card.hidden = filter.dataset.filter !== card.dataset.category;
  });
}));

const enquiry = document.querySelector('#enquiry');
enquiry.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(enquiry);
  const summary = [
    'DG Powerhouse system enquiry',
    'City or area: ' + fields.get('location').trim(),
    'Product or system: ' + fields.get('product'),
    'Equipment and runtime: ' + fields.get('needs').trim(),
  ].join('\n\n');
  const url = URL.createObjectURL(new Blob([summary], { type: 'text/plain;charset=utf-8' }));
  const download = document.createElement('a');
  download.href = url;
  download.download = 'dg-powerhouse-enquiry.txt';
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  enquiry.querySelector('.feedback').textContent = 'Your enquiry is ready to share with your installer.';
});

const themeToggle = document.querySelector('.theme-toggle');
const page = document.documentElement;
const themeKey = 'dg-powerhouse-theme';

function setTheme(dark) {
  page.dataset.theme = dark ? 'dark' : 'light';
  themeToggle.setAttribute('aria-pressed', String(dark));
}

try {
  setTheme(localStorage.getItem(themeKey) === 'dark');
} catch {
  setTheme(false);
}
themeToggle.hidden = false;
themeToggle.addEventListener('click', () => {
  const dark = themeToggle.getAttribute('aria-pressed') !== 'true';
  setTheme(dark);
  try {
    localStorage.setItem(themeKey, page.dataset.theme);
  } catch {
    // The toggle still works when storage is unavailable.
  }
});

const hero = document.querySelector('.hero');
const [unlitPhoto, litPhoto] = hero.querySelectorAll('.hero-photo img');

Promise.allSettled([unlitPhoto.decode(), litPhoto.decode()]).then(([unlit, lit]) => {
  if (lit.status === 'fulfilled') {
    hero.classList.add(unlit.status === 'fulfilled' ? 'is-light-playing' : 'show-lit-scene');
  }
});

const minAccessoryQuantity = 1;
const maxAccessoryQuantity = 10;
const formatNaira = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
});

const cart = new Map();
const cartSection = document.querySelector('#accessory-cart');
const cartItems = cartSection.querySelector('.cart-items');
const cartSummary = cartSection.querySelector('.cart-summary');
const cartCheckout = cartSection.querySelector('.cart-checkout');
const cartStatus = document.querySelector('.cart-status');
const viewCart = document.querySelector('.view-cart');
const cartClose = cartSection.querySelector('.cart-close');

function setCartOpen(open) {
  cartSection.hidden = !open;
  viewCart.setAttribute('aria-expanded', String(open));
}

viewCart.addEventListener('click', () => setCartOpen(cartSection.hidden));
cartClose.addEventListener('click', () => {
  setCartOpen(false);
  viewCart.focus();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !cartSection.hidden) {
    if (cartSection.contains(document.activeElement)) viewCart.focus();
    setCartOpen(false);
  }
});
const checkoutUrl = new URL(cartCheckout.href);

function updateCart() {
  cartItems.replaceChildren();
  let itemCount = 0;
  let subtotal = 0;
  let hasUnpricedItems = false;
  const orderLines = [];

  for (const [name, item] of cart) {
    itemCount += item.quantity;
    const lineTotal = item.unitPrice * item.quantity;
    subtotal += lineTotal;
    hasUnpricedItems ||= item.unitPrice === 0;
    const price = item.unitPrice ? formatNaira.format(lineTotal) : 'price to confirm';
    const line = name + ' × ' + item.quantity + ' (' + price + ')';
    orderLines.push(line);

    const row = document.createElement('li');
    const details = document.createElement('span');
    details.textContent = line;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', 'Remove ' + name + ' from cart');
    remove.addEventListener('click', () => {
      cart.delete(name);
      updateCart();
      cartStatus.textContent = name + ' removed from cart.';
      const nextRemove = cartItems.querySelector('button');
      const visibleAdd = document.querySelector('[data-category]:not([hidden]) [data-cart-product]');
      (nextRemove ?? visibleAdd ?? document.querySelector('[data-filter][aria-pressed="true"]'))?.focus();
    });
    row.append(details, remove);
    cartItems.append(row);
  }

  viewCart.hidden = itemCount === 0;
  setCartOpen(itemCount > 0);
  viewCart.querySelector('.cart-count').textContent = itemCount;
  viewCart.setAttribute('aria-label', 'Cart, ' + itemCount + (itemCount === 1 ? ' item' : ' items'));
  const subtotalLine = (hasUnpricedItems ? 'Priced items subtotal: ' : 'Total: ') + formatNaira.format(subtotal);
  const confirmPrice = 'Please confirm pricing for the remaining items.';
  cartSummary.textContent = hasUnpricedItems
    ? (subtotal ? subtotalLine + '. ' : '') + 'Prices to confirm on WhatsApp.'
    : subtotalLine;

  const message = ['Hello DG Powerhouse, I would like to order these items and arrange payment.', ...orderLines];
  if (subtotal) message.push(subtotalLine);
  if (hasUnpricedItems) message.push(confirmPrice);
  checkoutUrl.searchParams.set('text', message.join('\n\n'));
  cartCheckout.href = checkoutUrl.href;
}

document.querySelectorAll('[data-cart-product]').forEach(button => {
  const card = button.closest('.card');
  const quantityDisplay = card.querySelector('[data-quantity]');
  const steps = card.querySelectorAll('[data-step]');
  const unitPrice = Number(card.querySelector('[data-unit-price]')?.dataset.unitPrice ?? 0);
  const variants = card.querySelectorAll('input[name="spd-type"]');
  let variant;
  const productTotal = card.querySelector('.product-total strong');
  const maxCartQuantity = Number(button.dataset.maxCartQuantity ?? Infinity);
  let quantity = minAccessoryQuantity;

  function updateQuantity() {
    quantityDisplay.textContent = quantity;
    if (productTotal) {
      productTotal.textContent = unitPrice ? formatNaira.format(quantity * unitPrice) : 'Price to confirm';
    }

    steps[0].disabled = quantity === minAccessoryQuantity;
    steps[1].disabled = quantity === maxAccessoryQuantity;
  }

  steps.forEach(step => step.addEventListener('click', () => {
    quantity += Number(step.dataset.step);
    updateQuantity();
    if (step.disabled) steps[quantity === minAccessoryQuantity ? 1 : 0].focus();
  }));

  function updateVariant() {
    variant = card.querySelector('input[name="spd-type"]:checked')?.value;
    updateQuantity();
  }

  variants.forEach(option => option.addEventListener('change', updateVariant));
  updateVariant();

  button.disabled = false;
  button.addEventListener('click', () => {
    const name = variant ? variant + ' ' + button.dataset.cartProduct : button.dataset.cartProduct;
    const nextQuantity = (cart.get(name)?.quantity ?? 0) + quantity;
    if (nextQuantity > maxCartQuantity) {
      cartStatus.textContent = 'You can add up to ' + maxCartQuantity + ' kegs per order.';
      return;
    }

    cart.set(name, { quantity: nextQuantity, unitPrice });
    updateCart();
    cartStatus.textContent = name + ' added to cart. Quantity in cart: ' + nextQuantity + '.';
  });
});

const backupDetails = document.getElementById('essential-backup-details');
if (typeof backupDetails.showModal === 'function') {
  const summary = document.getElementById('essential-backup-summary');
  const readMore = document.getElementById('essential-backup-open');
  document.getElementById('essential-backup-description').textContent = summary.textContent;
  summary.classList.add('plan-summary');
  readMore.hidden = false;
  readMore.addEventListener('click', () => backupDetails.showModal());
  document.getElementById('essential-backup-close').addEventListener('click', () => backupDetails.close());
}

const technicianDialog = document.getElementById('technician');
const technicianOpen = document.getElementById('technician-open');
const technicianClose = technicianDialog.querySelector('.technician-close');
if (typeof technicianDialog.showModal === 'function') {
  technicianOpen.setAttribute('aria-haspopup', 'dialog');
  technicianOpen.setAttribute('aria-controls', technicianDialog.id);
  technicianOpen.addEventListener('click', event => {
    event.preventDefault();
    technicianDialog.showModal();
  });
  technicianClose.addEventListener('click', () => technicianDialog.close());
}

const technicianRequest = document.getElementById('technician-request');
technicianRequest.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(technicianRequest);
  const name = fields.get('customerName').trim();
  const phone = fields.get('phone').trim();
  const address = fields.get('address').trim();
  const issue = fields.get('issue').trim();
  const feedback = technicianRequest.querySelector('.feedback');
  if (!name || !phone || !address || !issue) {
    feedback.textContent = 'Please fill in all four fields.';
    return;
  }

  const requestUrl = new URL(checkoutUrl.origin + checkoutUrl.pathname);
  requestUrl.searchParams.set('text', [
    'DG Powerhouse technician request',
    'Name: ' + name,
    'Phone: ' + phone,
    'Location or address: ' + address,
    'Issue: ' + issue,
  ].join('\n\n'));
  feedback.textContent = '';
  window.location.assign(requestUrl.href);
});
technicianRequest.querySelector('button[type="submit"]').disabled = false;
