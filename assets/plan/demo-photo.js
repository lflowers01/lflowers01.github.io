'use strict';

const photoCanvas = document.getElementById('photo-reveal');
const photoContext = photoCanvas.getContext('2d');
const portrait = new Image();
let photoPixels, photoPixelsData, photoPixels32, photoDither, photoDither32, photoWorkData, photoWork32, photoBayerTerm;
let photoPoint = { x: 130, y: 150 };
let photoHover = false, photoKeyboard = false, photoProgress = 0, photoFrame = 0, photoHide;
let photoTarget = 0, photoFrom = 0, photoStart = 0;

function drawPhoto() {
  if (!photoContext || !photoPixels || !photoDither) return;
  const ctx = photoContext;
  ctx.imageSmoothingEnabled = false;
  if (photoProgress <= 0) {
    ctx.putImageData(photoDither, 0, 0);
  } else if (photoProgress >= 1) {
    ctx.putImageData(photoPixelsData, 0, 0);
  } else {
    photoWork32.set(photoDither32);
    const px = photoPoint.x, py = photoPoint.y;
    const invReach = .77 / Math.max(
      Math.hypot(px, py), Math.hypot(260 - px, py),
      Math.hypot(px, 300 - py), Math.hypot(260 - px, 300 - py)
    );
    const sparkles = [];
    const showSparkles = photoProgress < .98;
    let cellIdx = 0;
    for (let y = 0; y < 300; y += 2) {
      const dy = y - py, dy2 = dy * dy;
      const row0 = y * 260, row1 = row0 + 260;
      const yMod6 = y % 6 === 0;
      for (let x = 0; x < 260; x += 2, cellIdx++) {
        const dx = x - px;
        const threshold = photoBayerTerm[cellIdx] + Math.sqrt(dx * dx + dy2) * invReach;
        if (photoProgress > threshold) {
          const i0 = row0 + x, i1 = row1 + x;
          photoWork32[i0] = photoPixels32[i0];
          photoWork32[i0 + 1] = photoPixels32[i0 + 1];
          photoWork32[i1] = photoPixels32[i1];
          photoWork32[i1 + 1] = photoPixels32[i1 + 1];
        }
        if (showSparkles && yMod6 && x % 6 === 0 && Math.abs(photoProgress - threshold) < .015) {
          sparkles.push(x, y);
        }
      }
    }
    ctx.putImageData(photoWorkData, 0, 0);
    if (sparkles.length) {
      ctx.font = '7px Departure,monospace'; ctx.fillStyle = '#c3cdb3';
      for (let i = 0; i < sparkles.length; i += 2) {
        const sx = sparkles[i], sy = sparkles[i + 1];
        ctx.fillText(':+X'[(sx + sy) % 3], sx, sy + 4);
      }
    }
  }
  if (photoHover && photoProgress < .98) {
    ctx.save(); ctx.beginPath(); ctx.arc(photoPoint.x, photoPoint.y, 48, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(photoPixels, 0, 0); ctx.restore();
  }
  photoCanvas.dataset.reveal = photoProgress >= .99 ? 'visible' : photoProgress <= .01 ? 'dither' : 'transition';
}
function animatePhoto(target) {
  cancelAnimationFrame(photoFrame); photoFrame = 0;
  photoTarget = target; photoFrom = photoProgress; photoStart = performance.now();
  const duration = target ? 1100 : 1200;
  const step = now => {
    const t = Math.min(1, (now - photoStart) / duration);
    photoProgress = photoFrom + (target - photoFrom) * t; drawPhoto();
    photoFrame = t < 1 ? requestAnimationFrame(step) : 0;
  };
  photoFrame = requestAnimationFrame(step);
}
function hidePhotoLater(delay = 1200) {
  clearTimeout(photoHide);
  photoHide = setTimeout(() => { if (!photoHover && !photoKeyboard) animatePhoto(0); }, delay);
}
portrait.onload = () => {
  const original = document.createElement('canvas'); original.width = 130; original.height = 150;
  const small = original.getContext('2d'); if (!small) return;
  const scale = Math.max(130 / portrait.naturalWidth, 150 / portrait.naturalHeight);
  small.drawImage(portrait, (130 - portrait.naturalWidth * scale) / 2, (150 - portrait.naturalHeight * scale) / 2, portrait.naturalWidth * scale, portrait.naturalHeight * scale);
  photoPixels = document.createElement('canvas'); photoPixels.width = 260; photoPixels.height = 300;
  const pixels = photoPixels.getContext('2d'); if (!pixels) return;
  pixels.imageSmoothingEnabled = false; pixels.drawImage(original, 0, 0, 260, 300);
  photoPixelsData = pixels.getImageData(0, 0, 260, 300);
  photoPixels32 = new Uint32Array(photoPixelsData.data.buffer);
  photoDither = pixels.getImageData(0, 0, 260, 300);
  for (let y = 0; y < 300; y++) for (let x = 0; x < 260; x++) {
    const index = (y * 260 + x) * 4;
    const light = (photoDither.data[index] * .2126 + photoDither.data[index + 1] * .7152 + photoDither.data[index + 2] * .0722) / 255;
    const threshold = (bayer[(Math.floor(y / 2) % 4) * 4 + Math.floor(x / 2) % 4] + .5) / 16;
    const value = light > threshold ? 232 : 0;
    photoDither.data[index] = photoDither.data[index + 1] = photoDither.data[index + 2] = value;
  }
  photoDither32 = new Uint32Array(photoDither.data.buffer);
  photoWorkData = new ImageData(260, 300);
  photoWork32 = new Uint32Array(photoWorkData.data.buffer);
  photoBayerTerm = new Float32Array(130 * 150);
  let idx = 0;
  for (let cy = 0; cy < 150; cy++) for (let cx = 0; cx < 130; cx++, idx++) {
    photoBayerTerm[idx] = .03 + (bayer[(cy % 4) * 4 + (cx % 4)] + .5) / 16 * .19;
  }
  drawPhoto();
};
portrait.onerror = () => { if (photoContext) { photoContext.fillStyle = '#ddd'; photoContext.font = '12px sans-serif'; photoContext.fillText('Portrait unavailable', 20, 150); } };
const loadPortrait = () => { if (!portrait.src) portrait.src = '/assets/portrait.webp'; };
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(entries => {
    if (entries[0]?.isIntersecting) { io.disconnect(); loadPortrait(); }
  }, { rootMargin: '200px' });
  io.observe(photoCanvas);
} else loadPortrait();
photoCanvas.addEventListener('pointerenter', event => { loadPortrait(); if (event.pointerType === 'mouse') photoHover = true; clearTimeout(photoHide); drawPhoto(); });
photoCanvas.addEventListener('pointermove', event => {
  if (photoProgress > .01) return;
  const rect = photoCanvas.getBoundingClientRect();
  photoPoint = { x: (event.clientX - rect.left) * 260 / rect.width, y: (event.clientY - rect.top) * 300 / rect.height }; drawPhoto();
});
photoCanvas.addEventListener('pointerleave', () => { photoHover = false; drawPhoto(); hidePhotoLater(); });
photoCanvas.addEventListener('click', () => { loadPortrait(); clearTimeout(photoHide); if (photoTarget !== 1) animatePhoto(1); if (!photoHover && !photoKeyboard) hidePhotoLater(2600); });
photoCanvas.addEventListener('focus', () => { loadPortrait(); if (photoCanvas.matches(':focus-visible')) { photoKeyboard = true; clearTimeout(photoHide); animatePhoto(1); } });
photoCanvas.addEventListener('blur', () => { photoKeyboard = false; hidePhotoLater(); });
photoCanvas.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); clearTimeout(photoHide); animatePhoto(1); } });
reducedMotion.addEventListener('change', () => { cancelAnimationFrame(photoFrame); photoFrame = 0; photoProgress = photoTarget; drawPhoto(); });
