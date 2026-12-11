'use strict';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const compactArt = matchMedia('(max-width: 700px)');
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const glyphs = ' .:-=+*#%@';
// The torus sampler is invariant except for its rotation and lighting.
function angles(step) {
  const samples = [];
  for (let angle = 0; angle < Math.PI * 2; angle += step) {
    samples.push([angle, Math.cos(angle), Math.sin(angle)]);
  }
  return samples;
}
const ringAngles = angles(.055), tubeAngles = angles(.20);
let renderMode = 'hybrid', clickEffect = 'wave', frame = 0, lastFrame = 0;
let audioLevel = 0, audioTarget = 0, audioFrameTime = 0;
let musicWaveform = null;
const fields = [];
function wake() { if (!frame && !document.hidden) frame = requestAnimationFrame(tick); }
function tick(now) {
  frame = 0;
  if (document.hidden) return;
  if (now - lastFrame < (reducedMotion.matches ? 80 : compactArt.matches ? 66 : 42)) { wake(); return; }
  const previousFrame = lastFrame;
  lastFrame = now;
  const audioElapsed = Math.min(100, now - (audioFrameTime || now)); audioFrameTime = now;
  const wasPlaying = audioLevel > .002;
  audioLevel += (audioTarget - audioLevel) * (1 - Math.exp(-audioElapsed / (audioTarget > audioLevel ? 160 : 450)));
  let needsFrame = false;
  for (const field of fields) {
    if (!field.visible) continue;
    const animating = !reducedMotion.matches && (field.spins || field.error || field.ambient || field.header);
    if (animating || field.activeUntil > previousFrame || (field.music && wasPlaying)) field.draw(now);
    needsFrame ||= animating || field.activeUntil > now || (field.music && (audioTarget > .002 || audioLevel > .002));
  }
  if (needsFrame) wake();
}
function refreshFields() {
  const until = performance.now() + 100;
  for (const field of fields) {
    field.updateTextRegions();
    field.activeUntil = Math.max(field.activeUntil, until);
  }
  wake();
}
function cross(ctx, x, y, size) {
  const half = size / 2;
  ctx.beginPath(); ctx.moveTo(x - half, y - half); ctx.lineTo(x + half, y + half);
  ctx.moveTo(x + half, y - half); ctx.lineTo(x - half, y + half); ctx.stroke();
}

class ArtField {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.visible = false; this.activeUntil = 0; this.events = []; this.marks = new Map();
    const initRect = canvas.getBoundingClientRect();
    this.pointer = null; this.previous = null; this.down = false; this.width = initRect.width || 1; this.height = initRect.height || 1;
    this.pointerStrength = 0; this.pointerTarget = 0; this.lastPointerFrame = 0;
    this.objectRotation = { yaw: 0, pitch: 0 }; this.objectDrag = null; this.objectGeometry = null;
    this.spinPhase = 0; this.lastSpinFrame = 0;
    this.navigationPointer = null;
    this.footer = canvas.id === 'footer-art'; this.pad = canvas.id === 'effect-art';
    this.error = canvas.id === 'error-art';
    this.walleLines = this.footer ? document.querySelector('.walle-art').textContent.split('\n') : [];
    if (this.footer) new MutationObserver(() => {
      this.updateTextRegions(); this.activeUntil = Math.max(this.activeUntil, performance.now() + 100); wake();
    }).observe(canvas.parentElement, {childList:true,characterData:true,subtree:true});
    this.header = canvas.id === 'navigation-art'; this.ambient = canvas.id === 'ambient-art';
    this.music = canvas.id === 'music-art';
    this.spins = canvas.id === 'hero-art';
    this.multiForm = this.spins && canvas.hasAttribute('data-object-forms') && typeof studyForms !== 'undefined';
    this.canChangeObject = this.multiForm && !canvas.hasAttribute('data-object-lock');
    this.objectType = this.multiForm ? (canvas.dataset.objectStart ? +canvas.dataset.objectStart : Math.floor(Math.random() * 4)) : 0;
    this.objectTransition = null;
    if (this.canChangeObject) this.describeObject();
    this.textRegions = []; this.copyBottom = 0;
    new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect(); this.width = rect.width || 1; this.height = rect.height || 1;
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(this.width * ratio); canvas.height = Math.round(this.height * ratio);
      if (this.music) {
        const player = canvas.parentElement.querySelector('.ipod-shell') || canvas.parentElement.querySelector('.dap');
        this.playerWidth = player.offsetWidth; this.playerHeight = player.offsetHeight;
        const playerRect = player.getBoundingClientRect();
        this.playerX = playerRect.left - rect.left + playerRect.width / 2;
        this.playerY = playerRect.top - rect.top + playerRect.height / 2;
      }
      this.ctx?.setTransform(ratio, 0, 0, ratio, 0, 0); this.updateTextRegions();
      if (this.visible) { this.activeUntil = Math.max(this.activeUntil, performance.now() + 100); wake(); }
    }).observe(canvas);
    new IntersectionObserver(entries => {
      this.visible = entries[0].isIntersecting;
      if (this.visible) { this.activeUntil = Math.max(this.activeUntil, performance.now() + 100); wake(); }
    }).observe(canvas);
    if (this.header || this.ambient) return;
    canvas.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      const point = this.point(event);
      if (this.hitsObject(point)) {
        this.objectDrag = { start: point, origin: { ...this.objectRotation }, moved: false };
        canvas.setPointerCapture(event.pointerId); canvas.classList.add('dragging-object'); return;
      }
      this.pulse(point.x, point.y);
      if (this.music || this.error) return;
      if (event.pointerType === 'mouse' || this.pad) {
        this.down = true; this.previous = null; canvas.setPointerCapture(event.pointerId);
      }
    });
    canvas.addEventListener('pointermove', event => {
      this.pointer = this.point(event);
      if (this.objectDrag) {
        const dx = this.pointer.x - this.objectDrag.start.x, dy = this.pointer.y - this.objectDrag.start.y;
        this.objectDrag.moved ||= Math.hypot(dx, dy) > 4;
        if (this.objectDrag.moved) {
          this.objectRotation.yaw = this.objectDrag.origin.yaw + dx * .009;
          this.objectRotation.pitch = this.objectDrag.origin.pitch + dy * .009;
        }
        this.activeUntil = Math.max(this.activeUntil, performance.now() + 100); wake(); return;
      }
      canvas.dataset.overObject = String(this.hitsObject(this.pointer));
      if (this.down) this.paint(this.pointer);
      this.activeUntil = Math.max(this.activeUntil, performance.now() + 150); wake();
    });
    const finish = event => {
      if (this.objectDrag) {
        if (event.type === 'pointerup' && !this.objectDrag.moved) {
          const point = this.point(event), object = this.objectGeometry;
          if (this.canChangeObject && Math.hypot(point.x-object.cx,point.y-object.cy)<object.size*.38) this.changeObject();
          else this.pulse(point.x, point.y);
        }
        this.objectDrag = null; canvas.classList.remove('dragging-object');
      }
      this.down = false; this.previous = null;
    };
    canvas.addEventListener('pointerup', finish); canvas.addEventListener('pointercancel', finish);
    canvas.addEventListener('lostpointercapture', finish);
    for (const event of ['focus', 'blur']) canvas.addEventListener(event, () => {
      this.activeUntil = Math.max(this.activeUntil, performance.now() + 100); wake();
    });
    canvas.addEventListener('pointerleave', () => { this.pointer = null; this.activeUntil = Math.max(this.activeUntil, performance.now() + 100); wake(); });
    canvas.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (this.canChangeObject) this.changeObject();
        else if (this.spins && this.objectGeometry) this.pulse(this.objectGeometry.cx, this.objectGeometry.cy);
        else this.pulse(this.width * .65, this.height * .48);
      }
      if (this.spins && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        event.preventDefault();
        this.objectRotation.yaw += event.key === 'ArrowLeft' ? -.12 : event.key === 'ArrowRight' ? .12 : 0;
        this.objectRotation.pitch += event.key === 'ArrowUp' ? -.12 : event.key === 'ArrowDown' ? .12 : 0;
        this.activeUntil = Math.max(this.activeUntil, performance.now() + 100);
        wake();
      }
    });
  }
  point(event) { const rect = this.canvas.getBoundingClientRect(); return { x: event.clientX - rect.left, y: event.clientY - rect.top }; }
  describeObject() {
    this.canvas.dataset.objectForm = String(this.objectType);
    this.canvas.setAttribute('aria-label', `Interactive ASCII ${studyForms[this.objectType].name}. Drag or use arrow keys to rotate. Click the center or press Enter to change the object. Hover for X dithering.`);
  }
  changeObject() {
    if (this.objectTransition) return;
    const next = (this.objectType + 1 + Math.floor(Math.random() * (studyForms.length-1))) % studyForms.length;
    if (reducedMotion.matches) {
      this.objectType = next; this.describeObject();
      this.activeUntil = Math.max(this.activeUntil, performance.now() + 100);
    }
    else this.objectTransition = { start: performance.now(), next, swapped: false };
    wake();
  }
  updateTextRegions() {
    if (!this.spins && !this.footer && !this.error) return;
    const canvasRect = this.canvas.getBoundingClientRect();
    this.textMask = null;
    if (this.spins) {
      this.copyBottom = document.querySelector('.hero-copy').getBoundingClientRect().bottom - canvasRect.top;
      this.navigationHeight = document.querySelector('.site-header')?.offsetHeight || 0;
    }
    const selector = this.error ? '.not-found a' : this.footer ? '.footer-content a,.footer-content p,.footer-bottom a,.visit-counter,#site-badge' : '.hero-copy h1,.hero-copy .location,.hero-copy .study-intro,.hero-copy .bio,.hero-copy .contact-button,.hero-copy .text-link,.profile-links a,.hero-webring a,.site-header nav > a,.site-header .resume-nav-toggle,.hero .art-hint';
    this.textRegions = [...document.querySelectorAll(selector)].flatMap(element => {
      const range = document.createRange(); range.selectNodeContents(element);
      return [...range.getClientRects()].filter(rect => rect.width && rect.height).map(rect => ({ left: rect.left - canvasRect.left, right: rect.right - canvasRect.left, top: rect.top - canvasRect.top, bottom: rect.bottom - canvasRect.top }));
    });
  }
  textOpacity(x, y) {
    let opacity = 1;
    for (const rect of this.textRegions) {
      const dx = Math.max(rect.left - x, 0, x - rect.right), dy = Math.max(rect.top - y, 0, y - rect.bottom);
      if (dx > 35 || dy > 35) continue;
      const t = Math.max(0, Math.min(1, (Math.hypot(dx, dy) - 7) / 28));
      opacity = Math.min(opacity, t * t * (3 - 2 * t));
      if (!opacity) break;
    }
    return opacity;
  }
  makeTextMask(cell, rowHeight, cols, rows) {
    const mask = new Float32Array(cols * rows).fill(1);
    for (const rect of this.textRegions) {
      const x0 = Math.max(0, Math.ceil((rect.left - 35) / cell - .5));
      const x1 = Math.min(cols - 1, Math.floor((rect.right + 35) / cell - .5));
      const y0 = Math.max(0, Math.ceil((rect.top - 35) / rowHeight - .5));
      const y1 = Math.min(rows - 1, Math.floor((rect.bottom + 35) / rowHeight - .5));
      for (let row = y0; row <= y1; row++) {
        const y = (row + .5) * rowHeight;
        const dy = Math.max(rect.top - y, 0, y - rect.bottom);
        for (let col = x0; col <= x1; col++) {
          const index = row * cols + col;
          if (!mask[index]) continue;
          const x = (col + .5) * cell;
          const dx = Math.max(rect.left - x, 0, x - rect.right);
          const t = Math.max(0, Math.min(1, (Math.hypot(dx, dy) - 7) / 28));
          mask[index] = Math.min(mask[index], t * t * (3 - 2 * t));
        }
      }
    }
    return mask;
  }
  hitsObject(point) { return this.spins && this.objectGeometry && Math.hypot(point.x - this.objectGeometry.cx, point.y - this.objectGeometry.cy) < this.objectGeometry.size * 1.1; }
  pulse(x, y) {
    const time = performance.now(); this.events.push({ x, y, time, type: this.pad ? clickEffect : 'wave' });
    if (this.events.length > 6) this.events.shift();
    this.activeUntil = time + 2500; wake();
  }
  paint(point) {
    const previous = this.previous || point;
    const cell = this.footer ? (this.width < 700 ? 8 : 10) : this.pad ? 6 : 7;
    const rowHeight = this.footer ? Math.round(cell * 1.8) : cell;
    const steps = Math.ceil(Math.hypot(point.x - previous.x, point.y - previous.y) / 5) || 1;
    const expires = performance.now() + (reducedMotion.matches ? 250 : 2000);
    for (let i = 0; i <= steps; i++) {
      const x = Math.floor((previous.x + (point.x - previous.x) * i / steps) / cell);
      const y = Math.floor((previous.y + (point.y - previous.y) * i / steps) / rowHeight);
      if (x >= 0 && y >= 0 && x * cell < this.width && y * rowHeight < this.height) this.marks.set(`${x},${y}`, { x, y, expires });
    }
    while (this.marks.size > 1800) this.marks.delete(this.marks.keys().next().value);
    this.previous = point; this.activeUntil = expires + 100; wake();
  }
  objectField(now, cell) {
    const width = this.width, height = this.height, cols = Math.ceil(width / cell), rows = Math.ceil(height / cell);
    const totalCells = cols * rows;
    const light = this._lightBuf?.length === totalCells ? (this._lightBuf.fill(0), this._lightBuf) : (this._lightBuf = new Float32Array(totalCells));
    const depth = this._depthBuf?.length === totalCells ? (this._depthBuf.fill(-10), this._depthBuf) : (this._depthBuf = new Float32Array(totalCells).fill(-10));
    if (this.error) {
      const bitmap = ['10001  01110  10001', '10001  10001  10001', '10001  10001  10001', '11111  10001  11111', '00001  10001  00001', '00001  10001  00001', '00001  01110  00001'];
      const scale = Math.max(1, Math.floor(Math.min(cols * .8 / bitmap[0].length, rows * .35 / bitmap.length)));
      const left = Math.floor((cols - bitmap[0].length * scale) / 2), top = Math.floor(rows * .43 - bitmap.length * scale / 2);
      for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
        if (bitmap[Math.floor((row - top) / scale)]?.[Math.floor((col - left) / scale)] === '1') light[row * cols + col] = .65 + .2 * Math.sin(col * .07 + row * .09);
      }
      return { light, cols, rows, cx: width / 2, cy: height * .43, size: 0 };
    }
    const narrow = width <= 700 && !this.pad;
    const cx = this.pad ? width * .54 : narrow ? width * .55 : width / 2 + Math.min(width, 1500) * .25;
    const navigationHeight = this.navigationHeight || 0;
    const artHeight = height - navigationHeight;
    const desiredSize = this.pad ? Math.min(width * .25, artHeight * .52) : narrow ? Math.max(28, Math.min(width * .38, (height - this.copyBottom - 50) / 2.3)) : Math.min(width * .25, artHeight * .42);
    const size = Math.min(desiredSize, (width - cx - 16) / 1.05, (cx - 16) / 1.05);
    const cy = narrow ? this.copyBottom + 25 + size * 1.15 : navigationHeight + artHeight * .46;
    const elapsed = Math.max(0, Math.min(100, now - (this.lastSpinFrame || now)));
    this.lastSpinFrame = now;
    if (!reducedMotion.matches && !this.objectDrag && !this.objectTransition) this.spinPhase += elapsed / 3600;
    const sway = this.multiForm && studyForms[this.objectType].sway;
    const angle = (sway ? Math.sin(this.spinPhase) * .55 : this.spinPhase) + this.objectRotation.yaw;
    const outerAngle = .6 - this.spinPhase * .45 + this.objectRotation.yaw * .18;
    const tilt = (sway ? .18 : .8) + this.objectRotation.pitch;
    const outerTilt = .8 + Math.sin(this.spinPhase * .4) * .2 + this.objectRotation.pitch * .15;
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const outerCos = Math.cos(outerAngle), outerSin = Math.sin(outerAngle);
    const tiltCos = Math.cos(tilt), tiltSin = Math.sin(tilt);
    const outerTiltCos = Math.cos(outerTilt), outerTiltSin = Math.sin(outerTilt);
    const project = (x, y, z, value, outer = false) => {
      const cosine = outer ? outerCos : ca, sine = outer ? outerSin : sa;
      const axisCos = outer ? outerTiltCos : tiltCos, axisSin = outer ? outerTiltSin : tiltSin;
      const a = x * cosine + z * sine, b = -x * sine + z * cosine;
      const c = y * axisCos - b * axisSin, d = y * axisSin + b * axisCos;
      const perspective = 1 / (1 - d * .2);
      const px = Math.floor((cx + a * size * perspective) / cell), py = Math.floor((cy + c * size * perspective) / cell);
      if (px < 0 || py < 0 || px >= cols || py >= rows) return;
      const index = py * cols + px;
      if (d > depth[index]) { depth[index] = d; light[index] = value; }
    };
    if (this.multiForm && this.objectType) {
      const pts = studyForms[this.objectType].flatPoints || studyForms[this.objectType].points;
      if (pts instanceof Float32Array) {
        for (let i = 0; i < pts.length; i += 7) {
          const x = pts[i], y = pts[i + 1], z = pts[i + 2], nx = pts[i + 3], ny = pts[i + 4], nz = pts[i + 5], outer = pts[i + 6] > .5;
          const normalX = nx * ca + nz * sa, normalZ = -nx * sa + nz * ca;
          const shade = outer ? .48 + .22 * (z + .9) / 1.8 : .22 + .72 * Math.max(0, normalX * .35 + ny * .45 + normalZ * .65);
          project(x, y, z, shade, outer);
        }
      } else {
        for (const [x, y, z, nx, ny, nz, outer] of pts) {
          const normalX = nx * ca + nz * sa, normalZ = -nx * sa + nz * ca;
          const shade = outer ? .48 + .22 * (z + .9) / 1.8 : .22 + .72 * Math.max(0, normalX * .35 + ny * .45 + normalZ * .65);
          project(x, y, z, shade, outer);
        }
      }
    } else {
      const tubeLight = tubeAngles.map(([v]) => Math.cos(v + angle) * .55);
      for (let ring = 0; ring < 2; ring++) {
        const radius = ring ? .91 : .64, tube = ring ? .055 : .23;
        for (const [, cosU, sinU] of ringAngles) {
          for (let i = 0; i < tubeAngles.length; i++) {
            const [, cosV, sinV] = tubeAngles[i];
            const radiusAtV = radius + tube * cosV;
            const x = radiusAtV * cosU, y = radiusAtV * sinU, z = tube * sinV;
            if (ring) project(x, z, y, .57 + .23 * cosU, true);
            else project(x, y, z, .27 + .65 * Math.max(0, tubeLight[i] + sinU * .45));
          }
        }
      }
    }
    return { light, cols, cx, cy, size };
  }
  draw(now) {
    const ctx = this.ctx; if (!ctx) return;
    const artTime = reducedMotion.matches ? 0 : now;
    const width = this.width, height = this.height, style = getComputedStyle(document.body);
    let scramble = 0;
    if (this.objectTransition) {
      const transition = this.objectTransition, progress = Math.max(0,(now-transition.start)/1150);
      if (progress >= .5 && !transition.swapped) {
        this.objectType = transition.next; transition.swapped = true; this.describeObject();
      }
      if (progress >= 1) this.objectTransition = null;
      else scramble = Math.sin(progress*Math.PI);
    }
    const ink = style.getPropertyValue('--accent').trim(), copper = style.getPropertyValue('--copper').trim();
    ctx.clearRect(0, 0, width, height); ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 1;
    if (this.music) {
      // Before a track's waveform loads (or if SoundCloud is unavailable), a low resting band keeps the line across the section.
      const wave = musicWaveform || { samples: [.3, .3], progress: 0 };
      this.events = this.events.filter(event => now - event.time < 2500);
      const samples = wave.samples, center = wave.progress * (samples.length - 1);
      const span = Math.min(samples.length, 600), baseline = this.playerY;
      ctx.font = '9px Departure, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let x = 4; x < width; x += 7) {
        const point = Math.max(0, Math.min(samples.length - 1, center + (x / width - .5) * span));
        const left = Math.floor(point), amplitude = samples[left] + (samples[Math.min(samples.length - 1, left + 1)] - samples[left]) * (point - left);
        const extent = 5 + amplitude ** 1.7 * Math.min(height * .38, 240);
        const edge = Math.min(1, x / 90, (width - x) / 90);
        for (let y = 4; y < height; y += 9) {
          const distance = Math.abs(y - baseline);
          let density = Math.max(0, 1 - distance / extent), ripple = 0;
          for (const event of this.events) {
            const age = (now - event.time) / 1000, radius = reducedMotion.matches ? 0 : age * 250;
            const delta = Math.hypot(x - event.x, y - event.y) - radius;
            const envelope = Math.exp(-((delta / 38) ** 2)) * Math.max(0, 1 - age / 2.5);
            ripple += (Math.cos(delta / 10) * .65 + .35) * envelope;
          }
          density = Math.max(0, Math.min(1, density + ripple));
          if (density <= 0) continue;
          const grain = ((Math.floor(x / 7) * 127 + Math.floor(y / 9) * 311) % 97) / 97;
          if (grain > .2 + density * .8) continue;
          ctx.globalAlpha = edge * (.12 + audioLevel * .42) * (.25 + density * .75);
          const lens = this.pointer && Math.hypot(x - this.pointer.x, y - this.pointer.y) < 105;
          const dither = renderMode === 'dither' || (renderMode === 'hybrid' && lens);
          if (dither) {
            const threshold = (bayer[(Math.floor(y / 9) % 4) * 4 + Math.floor(x / 7) % 4] + .5) / 16;
            if (density > threshold) cross(ctx, x, y, 4);
          } else ctx.fillText('.:+*#'[Math.min(4, Math.floor(density * 5))], x, y);
        }
      }
      ctx.globalAlpha = 1; return;
    }
    if (this.header || this.ambient) {
      const cell = this.header ? 8 : 16;
      const hoverBrightness = document.body.dataset.theme === 'forest' ? .045 : .22;
      const time = artTime / 3000;
      const elapsed = Math.min(100, now - (this.lastPointerFrame || now));
      this.lastPointerFrame = now;
      this.pointerStrength += (this.pointerTarget - this.pointerStrength) * (1 - Math.exp(-elapsed / 150));
      const breath = .83 + .17 * Math.sin(time * .8);
      if (this.ambient) {
        const audioMul = 1 + audioLevel * .14;
        const hiAlpha = .035 * breath * audioMul, loAlpha = .008 * audioMul;
        const hasPtr = Boolean(this.pointer) && this.pointerStrength > .002;
        const px = hasPtr ? this.pointer.x : -9999, py = hasPtr ? this.pointer.y : -9999;
        const hiCoords = [], loCoords = [];
        for (let y = 4; y < height; y += cell) for (let x = 4; x < width; x += cell) {
          const noise = .5 + .22 * Math.sin(x * .017 + y * .013 + time) + .18 * Math.sin(x * .005 - y * .019 - time * .7);
          const threshold = (bayer[(Math.floor(y / cell) % 4) * 4 + Math.floor(x / cell) % 4] + .5) / 16;
          if (hasPtr) {
            const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy;
            if (d2 < 25600) {
              const influence = (1 - Math.sqrt(d2) / 160) * this.pointerStrength;
              ctx.globalAlpha = (noise > threshold ? hiAlpha : loAlpha) + influence * hoverBrightness;
              if (ctx.globalAlpha > .005) cross(ctx, x, y, 2.5);
              continue;
            }
          }
          if (noise > threshold) hiCoords.push(x, y);
          else loCoords.push(x, y);
        }
        if (loCoords.length && loAlpha > .005) {
          ctx.globalAlpha = loAlpha; ctx.beginPath();
          for (let i = 0; i < loCoords.length; i += 2) {
            const x = loCoords[i], y = loCoords[i + 1];
            ctx.moveTo(x - 1.25, y - 1.25); ctx.lineTo(x + 1.25, y + 1.25);
            ctx.moveTo(x + 1.25, y - 1.25); ctx.lineTo(x - 1.25, y + 1.25);
          }
          ctx.stroke();
        }
        if (hiCoords.length && hiAlpha > .005) {
          ctx.globalAlpha = hiAlpha; ctx.beginPath();
          for (let i = 0; i < hiCoords.length; i += 2) {
            const x = hiCoords[i], y = hiCoords[i + 1];
            ctx.moveTo(x - 1.25, y - 1.25); ctx.lineTo(x + 1.25, y + 1.25);
            ctx.moveTo(x + 1.25, y - 1.25); ctx.lineTo(x - 1.25, y + 1.25);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1; return;
      }
      for (let y = 4; y < height; y += cell) for (let x = 4; x < width; x += cell) {
        const distance = this.pointer ? Math.hypot(x - this.pointer.x, (y - this.pointer.y) * .5) : 1000;
        const influence = Math.max(0, 1 - distance / 180) * this.pointerStrength;
        const noise = .5 + .22 * Math.sin(x * .017 + y * .013 + time) + .18 * Math.sin(x * .005 - y * .019 - time * .7);
        const t = Math.max(0, Math.min(1, (y / height - .08) / .72));
        const fade = 1 - t * t * (3 - 2 * t);
        ctx.globalAlpha = (.14 + noise * .10 + influence * .28) * fade * breath;
        if (ctx.globalAlpha > .005) cross(ctx, x, y, 2 + influence * 2);
      }
      ctx.globalAlpha = 1; return;
    }
    this.events = this.events.filter(event => now - event.time < 2500);
    const cell = this.footer ? (width < 700 ? 8 : 10) : this.pad ? 6 : 7;
    const rowHeight = this.footer ? Math.round(cell * 1.8) : cell;
    const object = this.footer ? null : this.objectField(now, cell);
    if (object) this.objectGeometry = object;
    const walleColumn = Math.floor((width / cell - Math.max(0, ...this.walleLines.map(line => line.length))) / 2);
    const footerPointer = this.footer ? this.pointer || (this.canvas.matches(':focus-visible') ? { x: width / 2, y: 140 } : null) : null;
    const navigationHeight = this.navigationHeight || 0;
    const cols = Math.ceil(width / cell);
    const mask = (this.spins || this.footer || this.error)
      ? this.textMask ||= this.makeTextMask(cell, rowHeight, cols, Math.ceil(height / rowHeight)) : null;
    if (this.spins) {
      const elapsed = Math.min(100, now - (this.lastPointerFrame || now)); this.lastPointerFrame = now;
      this.pointerStrength += (this.pointerTarget - this.pointerStrength) * (1 - Math.exp(-elapsed / 150));
    }
    ctx.font = `${this.footer ? Math.round(cell * 1.6) : cell + 1}px Departure, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let whiteInk = false;
    for (let y = 0, row = 0; y < height; y += rowHeight, row++) for (let x = 0, col = 0; x < width; x += cell, col++) {
      const textFade = mask ? mask[row * cols + col] : 1;
      if (!textFade && !this.footer) continue;
      let value = object ? object.light[row * object.cols + col] || 0 : 0;
      const objectValue = value;
      const morphZone = scramble > 0 && Math.hypot(x-object.cx,y-object.cy)<object.size*1.08;
      const random = morphZone ? Math.abs(Math.sin(col*12.9898+row*78.233+Math.floor(now/65)*37.719)*43758.5453)%1 : 0;
      const decode = morphZone && random < scramble*.84;
      if (decode) value = Math.max(value,.18+random*.65);
      if (this.spins || this.error) value = Math.max(value, .11 + .025 * Math.sin(x * .012 + y * .009 + artTime / 4000));
      let navigationFade = 1;
      if (y < navigationHeight) {
        const t = Math.max(0, Math.min(1, (y / navigationHeight - .08) / .72));
        navigationFade = 1 - t * t * (3 - 2 * t);
        const distance = this.navigationPointer ? Math.hypot(x - this.navigationPointer.x, (y - this.navigationPointer.y) * .5) : 1000;
        const influence = Math.max(0, 1 - distance / 180) * this.pointerStrength;
        const noise = .5 + .25 * Math.sin(x * .017 + y * .013 + artTime / 3000);
        value = Math.max(value, (.22 + noise * .15 + influence * .42) * navigationFade);
      }
      if (this.footer) value = .12 + .05 * Math.sin(x * .013) + .045 * Math.sin(y * .018 + x * .004);
      const literal = this.footer ? this.walleLines[row - 2]?.[col - walleColumn] : null;
      const revealDistance = footerPointer ? Math.hypot(x + cell / 2 - footerPointer.x, y + rowHeight / 2 - footerPointer.y) : Infinity;
      const reveal = Math.max(0, Math.min(1, (105 - revealDistance) / 20));
      const characterPart = literal && literal !== ' ' && reveal > .015;
      if (characterPart) value += (.88 - value) * reveal;
      for (const event of this.events) {
        if (event.type !== 'wave') continue;
        const age = (now - event.time) / 1000, distance = Math.hypot(x - event.x, y - event.y);
        const radius = reducedMotion.matches ? 0 : age * 250;
        const envelope = Math.exp(-Math.pow((distance - radius) / 38, 2)) * Math.max(0, 1 - age / 2.5);
        const wave = Math.cos((distance - radius) / 10) * envelope;
        value += wave * .85 + envelope * .38;
      }
      const threshold = (bayer[(row % 4) * 4 + col % 4] + .5) / 16;
      const lens = this.pointer && Math.hypot(x - this.pointer.x, y - this.pointer.y) < 105;
      const characters = decode || characterPart || renderMode === 'ascii' || (renderMode === 'hybrid' && !lens);
      const quietBackground = (this.spins || this.error) && objectValue < .08 && value < .18;
      const breathe = .035 * Math.sin(x * .013 + y * .017 + artTime / 1800);
      value += breathe * Math.min(1, value * 4);
      value *= 1 + audioLevel * (this.spins ? .08 : .05);
      if (value <= (characters ? .08 : threshold)) continue;
      const glyph = characters ? (decode ? '01<>/+=:*#%'[Math.floor(random*10)] : characterPart && value > .4 ? literal : glyphs[Math.min(glyphs.length - 1, Math.floor(Math.min(1, value) * glyphs.length))]) : null;
      if (glyph === ' ') continue;
      if (whiteInk !== Boolean(characterPart)) {
        whiteInk = Boolean(characterPart);
        ctx.fillStyle = ctx.strokeStyle = whiteInk ? '#ffffff' : ink;
      }
      const alpha = this.footer ? (characterPart ? .30 + .65 * reveal : .30) : quietBackground ? .055 : .88;
      ctx.globalAlpha = alpha * textFade;
      if (glyph !== null) ctx.fillText(glyph, x + cell / 2, y + rowHeight / 2);
      else cross(ctx, x + cell / 2, y + rowHeight / 2, cell - 3);
    }
    ctx.strokeStyle = copper; ctx.fillStyle = copper;
    for (const [key, mark] of this.marks) {
      if (mark.expires <= now) { this.marks.delete(key); continue; }
      ctx.globalAlpha = Math.min(1, (mark.expires - now) / 700) * ((this.spins || this.footer) ? this.textOpacity(mark.x * cell + cell / 2, mark.y * rowHeight + rowHeight / 2) : 1); cross(ctx, mark.x * cell + cell / 2, mark.y * rowHeight + rowHeight / 2, cell - 3);
    }
    for (const event of this.events) {
      if (event.type === 'wave') continue;
      const age = (now - event.time) / 1000, progress = reducedMotion.matches ? 0 : age;
      ctx.globalAlpha = Math.max(0, 1 - age / 1.5);
      for (let i = 0; i < 20; i++) {
        const angle = i * 2.399, distance = 10 + progress * (40 + i % 5 * 12);
        if (event.type === 'scatter') ctx.fillText(':+*#'[i % 4], event.x + Math.cos(angle) * distance, event.y + Math.sin(angle) * distance);
        else cross(ctx, event.x + Math.cos(angle) * 25, event.y + Math.sin(angle) * 25, 4);
      }
    }
    ctx.globalAlpha = 1;
  }
}
for (const canvas of document.querySelectorAll('.art-field')) fields.push(new ArtField(canvas));
function wakeMusic() {
  for (const field of fields) {
    if (field.music) field.activeUntil = Math.max(field.activeUntil, performance.now() + 100);
  }
  wake();
}
document.addEventListener('music-waveform', event => { musicWaveform = event.detail; wakeMusic(); });
document.addEventListener('audio-waveform', event => { audioTarget = Number.isFinite(event.detail) ? Math.max(0, Math.min(1, event.detail)) : 0; wakeMusic(); });
document.addEventListener('pointermove', event => {
  const hero = fields.find(field => field.spins);
  if (hero) {
    const point = hero.point(event), inside = point.x >= 0 && point.y >= 0 && point.x < hero.width && point.y < hero.height;
    hero.pointer = inside ? point : null;
    if (inside || hero.pointerTarget) hero.activeUntil = Math.max(hero.activeUntil, performance.now() + 150);
    const overNavigation = inside && point.y < hero.navigationHeight;
    if (overNavigation) hero.navigationPointer = point;
    hero.pointerTarget = overNavigation ? 1 : 0;
  }
  for (const field of fields.filter(field => field.header || field.ambient || field.footer)) {
    const point = field.point(event);
    const inside = point.x >= 0 && point.y >= 0 && point.x < field.width && point.y < field.height;
    if (inside) field.pointer = point;
    else if (field.footer) field.pointer = null;
    field.pointerTarget = inside ? 1 : 0;
    field.activeUntil = Math.max(field.activeUntil, performance.now() + 100);
  }
  wake();
}, { passive: true });
document.addEventListener('pointerleave', () => { for (const field of fields) { field.pointerTarget = 0; field.pointer = null; } refreshFields(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshFields(); });
document.fonts.ready.then(refreshFields);
reducedMotion.addEventListener('change', () => {
  for (const field of fields) {
    field.events = []; field.marks.clear();
    if (reducedMotion.matches && field.objectTransition) {
      field.objectType = field.objectTransition.next; field.objectTransition = null; field.describeObject();
    }
  }
  refreshFields();
});
for (const button of document.querySelectorAll('[data-render]')) button.addEventListener('click', () => {
  renderMode = button.dataset.render;
  for (const sibling of document.querySelectorAll('[data-render]')) sibling.setAttribute('aria-pressed', String(sibling === button));
  refreshFields();
});
for (const button of document.querySelectorAll('[data-click-effect]')) button.addEventListener('click', () => {
  clickEffect = button.dataset.clickEffect;
  for (const sibling of document.querySelectorAll('[data-click-effect]')) sibling.setAttribute('aria-pressed', String(sibling === button));
  const pad = fields.find(field => field.pad); pad.pulse(pad.width * .5, pad.height * .5);
});
if (!document.getElementById('note-board')) document.getElementById('clear-drawing')?.addEventListener('click', () => { for (const field of fields) { field.events = []; field.marks.clear(); field.objectRotation = { yaw: 0, pitch: 0 }; } refreshFields(); });

const themeToggle = document.getElementById('theme-toggle');
try {
  const theme = localStorage.getItem('lf.theme.v1');
  if (theme === 'oled' || theme === 'forest') document.body.dataset.theme = theme;
} catch { /* Theme choice still works for this visit. */ }
if (themeToggle) {
  themeToggle.setAttribute('aria-label', `Switch to ${document.body.dataset.theme === 'oled' ? 'forest green' : 'OLED black'}`);
  themeToggle.title = themeToggle.getAttribute('aria-label');
}
themeToggle?.addEventListener('click', event => {
  if (document.documentElement.classList.contains('theme-switching')) return;
  const next = document.body.dataset.theme === 'oled' ? 'forest' : 'oled';
  const rect = themeToggle.getBoundingClientRect();
  document.documentElement.style.setProperty('--switch-x', `${event.clientX || rect.left + rect.width / 2}px`);
  document.documentElement.style.setProperty('--switch-y', `${event.clientY || rect.top + rect.height / 2}px`);
  const update = () => {
    document.body.dataset.theme = next;
    try { localStorage.setItem('lf.theme.v1', next); } catch { /* Nonessential preference. */ }
    themeToggle.setAttribute('aria-label', `Switch to ${next === 'oled' ? 'forest green' : 'OLED black'}`);
    themeToggle.title = themeToggle.getAttribute('aria-label');
    refreshFields();
  };
  if (document.startViewTransition) {
    document.documentElement.classList.add('theme-switching');
    const transition = document.startViewTransition(update);
    transition.finished.finally(() => document.documentElement.classList.remove('theme-switching'));
  } else {
    update();
    document.body.classList.add('theme-flash'); setTimeout(() => document.body.classList.remove('theme-flash'), 750);
  }
});
