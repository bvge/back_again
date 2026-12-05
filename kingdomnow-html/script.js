const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');
function setNavigationOpen(open) {
  nav.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  toggle.textContent = open ? '✕' : '☰';
}

toggle.addEventListener('click', () => {
  setNavigationOpen(!nav.classList.contains('open'));
});
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setNavigationOpen(false)));
document.querySelector('.header').addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setNavigationOpen(false);
    toggle.focus();
  }
});
document.getElementById('year').textContent = new Date().getFullYear();

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const mobileServices = window.matchMedia('(max-width: 700px)');

document.querySelectorAll('.service-details').forEach(details => {
  const summary = details.querySelector('summary');
  const title = summary.querySelector('h3');
  const description = details.querySelector('p');
  const copy = document.createElement('div');
  copy.className = 'service-copy';

  function updateServiceCard() {
    if (mobileServices.matches) {
      copy.append(title, description);
      details.replaceWith(copy);
    } else if (copy.isConnected) {
      summary.append(title);
      details.append(description);
      copy.replaceWith(details);
    }
  }

  mobileServices.addEventListener('change', updateServiceCard);
  updateServiceCard();
});

function setupCarousel(track, previous, next) {
  const [first, second] = track.children;
  if (!second) return;

  function updateArrows() {
    const end = track.scrollWidth - track.clientWidth;
    previous.setAttribute('aria-disabled', String(track.scrollLeft <= 1));
    next.setAttribute('aria-disabled', String(track.scrollLeft >= end - 1));
  }

  function scroll(button, direction) {
    if (button.getAttribute('aria-disabled') === 'true') return;
    track.scrollBy({
      left: direction * (second.offsetLeft - first.offsetLeft),
      behavior: reduceMotion.matches ? 'instant' : 'smooth',
    });
  }

  previous.addEventListener('click', () => scroll(previous, -1));
  next.addEventListener('click', () => scroll(next, 1));
  track.addEventListener('scroll', updateArrows, { passive: true });
  previous.hidden = next.hidden = false;
  track.parentElement.classList.add('has-arrows');
  new ResizeObserver(updateArrows).observe(track);
  updateArrows();
}

setupCarousel(
  document.getElementById('service-grid'),
  document.getElementById('service-prev'),
  document.getElementById('service-next'),
);

const galleryPhotos = [
  { src: 'images/mamaniks1.jpeg', alt: 'Dining area beside a kitchen with dark cabinets and wood-look floors' },
  { src: 'images/mamaniks2.jpeg', alt: 'White bathroom vanity with a black faucet and framed mirror' },
  { src: 'images/IMG-20261124-WA0001.jpg', alt: 'Kitchenette with gray cabinets and a stainless steel refrigerator' },
  { src: 'images/IMG-20261124-WA0002.jpg', alt: 'Room with a green accent wall and wood-look flooring' },
  { src: 'images/IMG-20261124-WA0003.jpg', alt: 'Hallway with colorful doors and a wall mural' },
  { src: 'images/IMG-20261124-WA0007.jpg', alt: 'Kitchen with dark cabinets and a dining area' },
  { src: 'images/office-suites-west.jpg', alt: 'Office Suites West building exterior in Plainfield, Indiana' },
  { src: 'images/pic_7.jpg', alt: 'Restroom with a polished dark tile floor' },
  { src: 'images/pic_8.jpg', alt: 'Exterior of a two-story house with blue and white siding' },
  { src: 'images/pic_9.jpg', alt: 'Break room with a round table and a polished dark floor' },
  { src: 'images/pic_10.jpg', alt: 'Close-up of a white-framed window reflecting a nearby house' },
  { src: 'images/pic_11.jpg', alt: 'Room with white cabinets, a yellow sink counter, and light wood-look flooring' },
];

const galleryTrack = document.getElementById('gallery-photos');
const galleryTemplate = document.getElementById('gallery-tile-template');
const galleryViewer = document.getElementById('gallery-viewer');
const viewerPhoto = galleryViewer.querySelector('.gallery-viewer-photo');
const viewerStatus = document.getElementById('gallery-viewer-status');
const previousPhoto = document.getElementById('gallery-previous-photo');
const nextPhoto = document.getElementById('gallery-next-photo');
let viewerIndex = 0;

function showViewerPhoto(index, direction = 0) {
  viewerIndex = (index + galleryPhotos.length) % galleryPhotos.length;
  const photo = galleryPhotos[viewerIndex];
  viewerPhoto.alt = photo.alt;
  viewerPhoto.src = photo.src;
  if (direction && !reduceMotion.matches) {
    viewerPhoto.getAnimations().forEach(animation => animation.cancel());
    viewerPhoto.animate(
      [
        { transform: `translateX(${direction * 12}%)`, opacity: 0 },
        { transform: 'translateX(0)', opacity: 1 },
      ],
      { duration: 240, easing: 'ease-out' },
    );
  }
  viewerStatus.textContent = `Photo ${viewerIndex + 1} of ${galleryPhotos.length}`;
}

galleryPhotos.forEach((photo, index) => {
  const tile = galleryTemplate.content.firstElementChild.cloneNode(true);
  tile.setAttribute('aria-label', `View photo ${index + 1}: ${photo.alt}`);
  tile.querySelector('img').src = photo.src;
  tile.addEventListener('click', () => {
    showViewerPhoto(index);
    galleryViewer.showModal();
  });
  galleryTrack.append(tile);
});

setupCarousel(
  galleryTrack,
  document.getElementById('gallery-prev'),
  document.getElementById('gallery-next'),
);

previousPhoto.disabled = nextPhoto.disabled = galleryPhotos.length <= 1;
previousPhoto.addEventListener('click', () => showViewerPhoto(viewerIndex - 1, -1));
nextPhoto.addEventListener('click', () => showViewerPhoto(viewerIndex + 1, 1));
galleryViewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    const direction = event.key === 'ArrowLeft' ? -1 : 1;
    showViewerPhoto(viewerIndex + direction, direction);
  }
});

const pricingViewer = document.getElementById('pricing-viewer');
const pricingViewport = pricingViewer.querySelector('.pricing-image-viewport');
const pricingImage = pricingViewport.querySelector('img');
let pricingScale = 1;
let pricingOffsetX = 0;
let pricingOffsetY = 0;
let previousPricingTouch = null;

function updatePricingImage() {
  const { width, height } = pricingViewport.getBoundingClientRect();
  pricingOffsetX = Math.min(0, Math.max(width * (1 - pricingScale), pricingOffsetX));
  pricingOffsetY = Math.min(0, Math.max(height * (1 - pricingScale), pricingOffsetY));
  pricingImage.style.transform = `translate(${pricingOffsetX}px, ${pricingOffsetY}px) scale(${pricingScale})`;
}

function getPricingTouch(touches) {
  const first = touches[0];
  const second = touches[1];
  if (!first) return null;

  const { left, top } = pricingViewport.getBoundingClientRect();
  return {
    x: (first.clientX + (second?.clientX ?? first.clientX)) / 2 - left,
    y: (first.clientY + (second?.clientY ?? first.clientY)) / 2 - top,
    distance: second ? Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY) : 0,
  };
}

for (const type of ['touchstart', 'touchend', 'touchcancel']) {
  pricingViewport.addEventListener(type, event => {
    previousPricingTouch = getPricingTouch(event.targetTouches);
  });
}

pricingViewport.addEventListener('touchmove', event => {
  if (event.cancelable) event.preventDefault();

  const touch = getPricingTouch(event.targetTouches);
  const previous = previousPricingTouch;
  previousPricingTouch = touch;
  if (!touch || !previous) return;

  const nextScale = touch.distance && previous.distance
    ? Math.min(5, Math.max(1, pricingScale * touch.distance / previous.distance))
    : pricingScale;
  const scaleChange = nextScale / pricingScale;
  pricingOffsetX = touch.x - (previous.x - pricingOffsetX) * scaleChange;
  pricingOffsetY = touch.y - (previous.y - pricingOffsetY) * scaleChange;
  pricingScale = nextScale;
  updatePricingImage();
}, { passive: false });

document.getElementById('pricing-zoom').addEventListener('click', () => {
  pricingScale = 1;
  pricingOffsetX = 0;
  pricingOffsetY = 0;
  previousPricingTouch = null;
  pricingViewer.showModal();
  updatePricingImage();
});
