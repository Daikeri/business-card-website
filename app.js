const cards = Array.from(document.querySelectorAll('#photo-grid .photo-card'));
const photos = cards.map(card => {
  const image = card.querySelector('img');
  return { src: card.href, preview: image.src, alt: image.alt };
});
const dialog = document.querySelector('.lightbox');
const viewerImage = document.querySelector('#viewer-image');
const stage = document.querySelector('#viewer-stage');
let current = 0;
let trigger = null;
let photoRequest = 0;
const originalCache = new Map();

function loadOriginal(index, priority = 'low') {
  const cached = originalCache.get(index);
  if (cached) {
    if (priority === 'high') cached.image.fetchPriority = 'high';
    return cached;
  }
  const image = new Image();
  image.decoding = 'async';
  image.fetchPriority = priority;
  const entry = { image, ready: false, promise: null };
  originalCache.set(index, entry);
  image.src = photos[index].src;
  entry.promise = image.decode().then(() => {
    entry.ready = true;
    return true;
  }).catch(() => {
    // Keep the preview on failure and allow a later visit to retry.
    if (originalCache.get(index) === entry) originalCache.delete(index);
    return false;
  });
  return entry;
}

function showPhoto() {
  const index = current;
  const photo = photos[index];
  const request = ++photoRequest;
  const original = loadOriginal(index, 'high');
  viewerImage.src = original.ready ? photo.src : photo.preview;
  viewerImage.alt = photo.alt;
  document.querySelector('#viewer-count').textContent = `${current + 1} / ${photos.length}`;
  original.promise.then(ready => {
    if (ready && request === photoRequest && dialog.open) viewerImage.src = photo.src;
  });

  const neighbors = [-1, 1].map(offset =>
    (current + offset + photos.length) % photos.length);
  // Retain only the current photo and its neighbors in the decoded-image cache.
  const retained = new Set([index, ...neighbors]);
  for (const cachedIndex of originalCache.keys()) {
    if (!retained.has(cachedIndex)) originalCache.delete(cachedIndex);
  }
  neighbors.forEach(neighbor => loadOriginal(neighbor));
}
function openPhoto(index, source) {
  trigger = source;
  current = index;
  showPhoto();
  dialog.showModal();
  document.body.classList.add('viewer-open');
  document.querySelector('#close').focus();
}
function step(direction) {
  current = (current + direction + photos.length) % photos.length;
  showPhoto();
}
document.querySelector('#previous').addEventListener('click', () => step(-1));
document.querySelector('#next').addEventListener('click', () => step(1));
document.querySelector('#close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  photoRequest++;
  originalCache.clear();
  document.body.classList.remove('viewer-open');
  touchStart = null;
  trigger?.focus({ preventScroll: true });
});
dialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
  }
});
let touchStart;
stage.addEventListener('touchstart', event => {
  touchStart = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
}, { passive: true });
stage.addEventListener('touchend', event => {
  if (!touchStart) return;
  const dx = event.changedTouches[0].clientX - touchStart.x;
  const dy = event.changedTouches[0].clientY - touchStart.y;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  touchStart = null;
}, { passive: true });
stage.addEventListener('touchcancel', () => { touchStart = null; }, { passive: true });
cards.forEach((card, index) => {
  card.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openPhoto(index, card);
  });
  card.addEventListener('keydown', event => {
    if (event.key === ' ') {
      event.preventDefault();
      openPhoto(index, card);
    }
  });
});
document.querySelectorAll('[data-photo-index]').forEach(button => {
  button.addEventListener('click', () => openPhoto(Number(button.dataset.photoIndex), button));
});
