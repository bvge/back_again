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

async function createPlanShareImage(details) {
  const logo = details.querySelector('.dgcompact1-logo');
  await logo.decode();

  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 790;
  const context = canvas.getContext('2d');
  const write = (content, x, y, size = 24, color = '#14283d', weight = 500) => {
    context.font = `${weight} ${size}px system-ui, sans-serif`;
    context.fillStyle = color;
    context.fillText(content, x, y);
  };

  context.fillStyle = '#f7fbff';
  context.fillRect(0, 0, 800, 790);
  context.fillStyle = '#102842';
  context.fillRect(0, 0, 800, 148);
  const logoHeight = 100;
  const logoWidth = logoHeight * logo.naturalWidth / logo.naturalHeight;
  context.drawImage(logo, 40, 24, logoWidth, logoHeight);
  write(details.querySelector('h2').textContent, 64 + logoWidth, 88, 42, '#fff', 800);

  const summary = details.querySelector('[data-plan-description]').textContent;
  let line = '';
  let y = 196;
  context.font = '500 24px system-ui, sans-serif';
  for (const word of summary.trim().split(/\s+/)) {
    const nextLine = line ? `${line} ${word}` : word;
    if (context.measureText(nextLine).width > 720) {
      write(line, 40, y);
      y += 33;
      line = word;
    } else {
      line = nextLine;
    }
  }
  write(line, 40, y);
  const groupsY = y + 30;
  const groups = Array.from(details.querySelectorAll('.dgcompact1-groups section'));
  const groupsHeight = 62 + Math.max(...groups.map(group => group.querySelectorAll('li').length)) * 28;
  groups.forEach((group, index) => {
    const x = index === 0 ? 40 : 430;
    context.fillStyle = '#eaf3fa';
    context.fillRect(x, groupsY, index === 0 ? 374 : 330, groupsHeight);
    write(group.querySelector('h3').textContent, x + 18, groupsY + 35, 24, '#102842', 750);
    group.querySelectorAll('li').forEach((item, row) => {
      write(`•  ${item.textContent}`, x + 18, groupsY + 72 + row * 28, 21);
    });
  });

  const badgesY = groupsY + groupsHeight + 15;
  details.querySelectorAll('.dgcompact1-badge').forEach((badge, index) => {
    const x = index === 0 ? 40 : 430;
    context.fillStyle = index === 0 ? '#15546c' : '#35416a';
    context.fillRect(x, badgesY, index === 0 ? 374 : 330, 55);
    write(badge.getAttribute('aria-label'), x + 18, badgesY + 35, 21, '#fff', 700);
  });
  const phone = details.querySelector('.dgcompact1-contact strong').textContent;
  write(`Call or WhatsApp ${phone}`, 40, badgesY + 95, 23, '#102842', 700);

  const cropped = document.createElement('canvas');
  cropped.width = canvas.width;
  cropped.height = badgesY + 128;
  cropped.getContext('2d').drawImage(canvas, 0, 0);

  return new Promise((resolve, reject) => {
    cropped.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('Could not create plan image'));
    }, 'image/png');
  });
}

document.querySelectorAll('.plan-read-more').forEach(readMore => {
  const details = document.getElementById(readMore.getAttribute('aria-controls'));
  if (typeof details.showModal !== 'function') return;

  const summary = readMore.closest('.card').querySelector('[data-plan-summary]');
  details.querySelector('[data-plan-description]').textContent = summary.textContent;
  summary.classList.add('plan-summary');
  readMore.hidden = false;
  readMore.addEventListener('click', () => details.showModal());
  details.querySelector('.dgcompact1-close').addEventListener('click', () => details.close());

  const share = details.querySelector('.dgcompact1-share');
  const shareStatus = details.querySelector('.dgcompact1-share-status');
  share.addEventListener('click', async () => {
    share.disabled = true;
    shareStatus.textContent = '';
    try {
      const image = await createPlanShareImage(details);
      const filename = `${details.id.replace(/-details$/, '')}.png`;
      const file = new File([image], filename, { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (error) {
          if (error.name === 'AbortError') return;
        }
      }

      const url = URL.createObjectURL(image);
      const download = document.createElement('a');
      download.href = url;
      download.download = filename;
      download.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      shareStatus.textContent = 'Plan image downloaded.';
    } catch {
      shareStatus.textContent = 'Could not create the plan image. Try again.';
    } finally {
      share.disabled = false;
    }
  });
});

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
