'use strict';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const compactArt = matchMedia('(max-width: 700px)');
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayerNorm = Float32Array.from(bayer, v => (v + .5) / 16);
const glyphs = ' .:-=+*#%@';
// The torus sampler is invariant except for its rotation and lighting.
function angles(step) {
  const samples = [];
  for (let angle = 0; angle < Math.PI * 2; angle += step) {
    samples.push([angle, Math.cos(angle), Math.sin(angle)]);
  }
  return samples;
}
let _torusPoints = null;
function getTorusPoints() {
  if (_torusPoints) return _torusPoints;
  const ringAngles = angles(.055), tubeAngles = angles(.20);
  const out = new Float32Array(2 * ringAngles.length * tubeAngles.length * 7);
  let offset = 0;
  for (let ring = 0; ring < 2; ring++) {
    const radius = ring ? .91 : .64, tube = ring ? .055 : .23;
    for (let u = 0; u < ringAngles.length; u++) {
      const cosU = ringAngles[u][1], sinU = ringAngles[u][2];
      for (let i = 0; i < tubeAngles.length; i++) {
        const cosV = tubeAngles[i][1], sinV = tubeAngles[i][2];
        const radiusAtV = radius + tube * cosV;
        out[offset++] = radiusAtV * cosU;
        out[offset++] = radiusAtV * sinU;
        out[offset++] = tube * sinV;
        out[offset++] = cosU;
        out[offset++] = sinU;
        out[offset++] = cosV;
        out[offset++] = ring;
      }
    }
  }
  return (_torusPoints = out);
}
let renderMode = 'hybrid', clickEffect = 'wave', frame = 0, wakeTimer = 0, lastFrame = 0;
let audioLevel = 0, audioTarget = 0, audioFrameTime = 0;
let musicWaveform = null;
let themeInk = '#e8e4dc', themeCopper = '#c87d55', isForest = false, cachedThemeKey = null;
const fields = [];
function syncThemeColors() {
  const theme = document.body.dataset.theme || document.documentElement.dataset.theme || '';
  if (theme) {
    if (document.documentElement.dataset.theme !== theme) document.documentElement.dataset.theme = theme;
    if (document.body.dataset.theme !== theme) document.body.dataset.theme = theme;
  }
  const style = getComputedStyle(document.body);
  themeInk = style.getPropertyValue('--accent').trim() || themeInk;
  themeCopper = style.getPropertyValue('--copper').trim() || themeCopper;
  cachedThemeKey = document.body.dataset.theme || '';
  isForest = cachedThemeKey === 'forest';
}
function wake(delay = 0) {
  if (frame || document.hidden) return;
  if (delay <= 0) {
    if (wakeTimer) { clearTimeout(wakeTimer); wakeTimer = 0; }
    frame = requestAnimationFrame(tick);
  } else if (!wakeTimer) {
    wakeTimer = setTimeout(() => {
      wakeTimer = 0;
      if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
    }, delay);
  }
}
function tick(now) {
  frame = 0;
  if (document.hidden) return;
  let hasInteractive = audioTarget > .002 || audioLevel > .002;
  let hasSpinOrErr = false;
  for (const f of fields) {
    if (!f.visible) continue;
    if (!reducedMotion.matches && (f.spins || f.error)) hasSpinOrErr = true;
    if (f.activeUntil > now || f.pointer || f.pointerTarget > 0 || f.pointerStrength > .002 || f.objectDrag || f.objectTransition || f.events.length > 0 || f.marks.size > 0) hasInteractive = true;
  }
  const minStep = reducedMotion.matches ? 80 : hasInteractive ? (compactArt.matches ? 50 : 36) : hasSpinOrErr ? (compactArt.matches ? 140 : 60) : 400;
  if (lastFrame && now - lastFrame < minStep - 2) { wake(minStep - (now - lastFrame)); return; }
  const previousFrame = lastFrame;
  lastFrame = now;
  const audioElapsed = Math.min(100, now - (audioFrameTime || now)); audioFrameTime = now;
  const wasPlaying = audioLevel > .002;
  audioLevel += (audioTarget - audioLevel) * (1 - Math.exp(-audioElapsed / (audioTarget > audioLevel ? 160 : 450)));
  let needsFrame = false;
  for (const field of fields) {
    if (!field.visible) continue;
    const animating = !reducedMotion.matches && (field.spins || field.error || field.ambient || field.header);
    const restingWave = (field.ambient || field.header) && !field.pointer && field.pointerTarget === 0 && field.pointerStrength <= .002 && audioLevel <= .002 && audioTarget <= .002 && field.activeUntil <= previousFrame;
    if (restingWave) {
      if (animating && now - (field._lastWaveDraw || -999) >= 400) {
        field._lastWaveDraw = now;
        field.draw(now);
      }
    } else if (animating || field.activeUntil > previousFrame || (field.music && wasPlaying)) {
      if (field.ambient || field.header) field._lastWaveDraw = now;
      field.draw(now);
    }
    needsFrame ||= animating || field.activeUntil > now || (field.music && (audioTarget > .002 || audioLevel > .002));
  }
  if (needsFrame) {
    const nextStep = reducedMotion.matches ? 80 : hasInteractive ? (compactArt.matches ? 50 : 36) : hasSpinOrErr ? (compactArt.matches ? 140 : 60) : 400;
    wake(nextStep);
  }
}
function refreshFields(delay = 0) {
  const until = performance.now() + 100 + delay;
  for (const field of fields) {
    field._lastWaveDraw = -999;
    field.regionsDirty = true;
    field.textMask = null;
    field.activeUntil = Math.max(field.activeUntil, until);
  }
  wake(delay);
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
    this.walleWidth = this.footer ? Math.max(0, ...this.walleLines.map(line => line.length)) : 0;
    if (this.footer) new MutationObserver(() => {
      this.regionsDirty = true; this.textMask = null;
      this.activeUntil = Math.max(this.activeUntil, performance.now() + 100); wake();
    }).observe(canvas.parentElement, {childList:true,characterData:true,subtree:true});
    this.header = canvas.id === 'navigation-art'; this.ambient = canvas.id === 'ambient-art';
    this.music = canvas.id === 'music-art';
    this.spins = canvas.id === 'hero-art';
    this.multiForm = this.spins && canvas.hasAttribute('data-object-forms') && typeof studyForms !== 'undefined';
    this.canChangeObject = this.multiForm && !canvas.hasAttribute('data-object-lock');
    this.objectType = this.multiForm ? (canvas.dataset.objectStart ? +canvas.dataset.objectStart : Math.floor(Math.random() * 4)) : 0;
    this.objectTransition = null;
    if (this.canChangeObject) this.describeObject();
    this._textRegions = []; this.copyBottom = 0; this.regionsDirty = true; this.textMask = null;
    this._waveLut = null; this._gridLut = null; this._hiBuf = null; this._loBuf = null; this._dotBuf = null;
    this._lightBuf = null; this._depthBuf = null; this._toneBuf = null; this._lastWaveDraw = -999; this._drawnOnce = false;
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
      this.ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (this.header || this.ambient) {
        this._waveLut = null;
        this._lastWaveDraw = -999;
      } else if (!this.music) {
        if (this.spins || this.error) {
          const cell = this.footer ? (this.width < 700 ? 8 : 10) : this.pad ? 6 : 7;
          const rowHeight = this.footer ? Math.round(cell * 1.8) : cell;
          this.buildGridLut(Math.ceil(this.width / cell), Math.ceil(this.height / rowHeight), cell, rowHeight);
        } else {
          this._gridLut = null;
        }
      }
      this.regionsDirty = true; this.textMask = null;
      if (this.visible) {
        const delay = (!this.spins && !this.error && !this._drawnOnce) ? 48 : 0;
        this.activeUntil = Math.max(this.activeUntil, performance.now() + 100 + delay);
        wake(delay);
      }
    }).observe(canvas);
    new IntersectionObserver(entries => {
      this.visible = entries[0].isIntersecting;
      if (this.visible) {
        if (this.ambient || this.header) this._lastWaveDraw = -999;
        const delay = (!this.spins && !this.error && !this._drawnOnce) ? 48 : 0;
        this.activeUntil = Math.max(this.activeUntil, performance.now() + 100 + delay);
        wake(delay);
      }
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
        this.objectDrag.moved ||= dx * dx + dy * dy > 16;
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
  get textRegions() {
    if (this.regionsDirty) this.updateTextRegions();
    return this._textRegions;
  }
  set textRegions(value) { this._textRegions = value; }
  buildWaveLut(width, height, cell) {
    const cols = Math.max(0, Math.ceil((width - 4) / cell));
    const rows = Math.max(0, Math.ceil((height - 4) / cell));
    const sx1 = new Float32Array(cols), cx1 = new Float32Array(cols);
    const sx2 = new Float32Array(cols), cx2 = new Float32Array(cols);
    for (let i = 0, x = 4; i < cols; i++, x += cell) {
      sx1[i] = Math.sin(x * .017); cx1[i] = Math.cos(x * .017);
      sx2[i] = Math.sin(x * .005); cx2[i] = Math.cos(x * .005);
    }
    const sy1 = new Float32Array(rows), cy1 = new Float32Array(rows);
    const sy2 = new Float32Array(rows), cy2 = new Float32Array(rows);
    for (let j = 0, y = 4; j < rows; j++, y += cell) {
      sy1[j] = Math.sin(y * .013); cy1[j] = Math.cos(y * .013);
      sy2[j] = Math.sin(-y * .019); cy2[j] = Math.cos(-y * .019);
    }
    this._waveLut = { width, height, cell, cols, rows, sx1, cx1, sx2, cx2, sy1, cy1, sy2, cy2 };
    if (this.ambient) {
      const cap = cols * rows * 2;
      if (!this._hiBuf || this._hiBuf.length < cap) {
        this._hiBuf = new Float32Array(cap);
        this._loBuf = new Float32Array(cap);
      }
    }
  }
  buildGridLut(cols, rows, cell, rowHeight) {
    const bgSx = new Float32Array(cols), bgCx = new Float32Array(cols);
    const brSx = new Float32Array(cols), brCx = new Float32Array(cols);
    const navSx = new Float32Array(cols), navCx = new Float32Array(cols);
    const ftSx = this.footer ? new Float32Array(cols) : null;
    const ftCx = this.footer ? new Float32Array(cols) : null;
    const ftBase = this.footer ? new Float32Array(cols) : null;
    for (let col = 0, x = 0; col < cols; col++, x += cell) {
      bgSx[col] = Math.sin(x * .012); bgCx[col] = Math.cos(x * .012);
      brSx[col] = Math.sin(x * .013); brCx[col] = Math.cos(x * .013);
      navSx[col] = Math.sin(x * .017); navCx[col] = Math.cos(x * .017);
      if (this.footer) {
        ftSx[col] = Math.sin(x * .004); ftCx[col] = Math.cos(x * .004);
        ftBase[col] = .12 + .05 * brSx[col];
      }
    }
    const bgSy = new Float32Array(rows), bgCy = new Float32Array(rows);
    const brSy = new Float32Array(rows), brCy = new Float32Array(rows);
    const navSy = new Float32Array(rows), navCy = new Float32Array(rows);
    const ftSy = this.footer ? new Float32Array(rows) : null;
    const ftCy = this.footer ? new Float32Array(rows) : null;
    for (let row = 0, y = 0; row < rows; row++, y += rowHeight) {
      bgSy[row] = Math.sin(y * .009); bgCy[row] = Math.cos(y * .009);
      brSy[row] = Math.sin(y * .017); brCy[row] = Math.cos(y * .017);
      navSy[row] = Math.sin(y * .013); navCy[row] = Math.cos(y * .013);
      if (this.footer) {
        ftSy[row] = .045 * Math.sin(y * .018); ftCy[row] = .045 * Math.cos(y * .018);
      }
    }
    this._gridLut = { cols, rows, cell, rowHeight, bgSx, bgCx, brSx, brCx, navSx, navCx, bgSy, bgCy, brSy, brCy, navSy, navCy, ftSx, ftCx, ftBase, ftSy, ftCy };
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
    this.regionsDirty = false;
    if (!this.spins && !this.footer && !this.error) return;
    const canvasRect = this.canvas.getBoundingClientRect();
    this.textMask = null;
    if (this.spins) {
      this.copyBottom = document.querySelector('.hero-copy').getBoundingClientRect().bottom - canvasRect.top;
      this.navigationHeight = document.querySelector('.site-header')?.offsetHeight || 0;
    }
    const selector = this.error ? '.not-found a' : this.footer ? '.footer-content a,.footer-content p,.footer-bottom a,.visit-counter,#site-badge' : '.hero-copy h1,.hero-copy .location,.hero-copy .study-intro,.hero-copy .bio,.hero-copy .contact-button,.hero-copy .text-link,.profile-links a,.hero-webring a,.site-header nav > a,.site-header .resume-nav-toggle,.hero .art-hint';
    this._textRegions = [...document.querySelectorAll(selector)].flatMap(element => {
      const range = document.createRange(); range.selectNodeContents(element);
      return [...range.getClientRects()].filter(rect => rect.width && rect.height).map(rect => ({ left: rect.left - canvasRect.left, right: rect.right - canvasRect.left, top: rect.top - canvasRect.top, bottom: rect.bottom - canvasRect.top }));
    });
  }
  textOpacity(x, y) {
    let opacity = 1;
    for (const rect of this.textRegions) {
      const dx = Math.max(rect.left - x, 0, x - rect.right), dy = Math.max(rect.top - y, 0, y - rect.bottom);
      if (dx > 35 || dy > 35) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 >= 1225) continue;
      const t = d2 <= 49 ? 0 : (Math.sqrt(d2) - 7) / 28;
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
        const dy = Math.max(rect.top - y, 0, y - rect.bottom), dy2 = dy * dy;
        for (let col = x0; col <= x1; col++) {
          const index = row * cols + col;
          if (!mask[index]) continue;
          const x = (col + .5) * cell;
          const dx = Math.max(rect.left - x, 0, x - rect.right);
          const d2 = dx * dx + dy2;
          if (d2 >= 1225) continue;
          const t = d2 <= 49 ? 0 : (Math.sqrt(d2) - 7) / 28;
          mask[index] = Math.min(mask[index], t * t * (3 - 2 * t));
        }
      }
    }
    return mask;
  }
  hitsObject(point) {
    if (!this.spins || !this.objectGeometry) return false;
    const dx = point.x - this.objectGeometry.cx, dy = point.y - this.objectGeometry.cy, r = this.objectGeometry.size * 1.1;
    return dx * dx + dy * dy < r * r;
  }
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
    if (this.regionsDirty && (this.spins || this.error)) this.updateTextRegions();
    const width = this.width, height = this.height, cols = Math.ceil(width / cell), rows = Math.ceil(height / cell);
    const totalCells = cols * rows;
    const light = this._lightBuf?.length === totalCells ? (this._lightBuf.fill(0), this._lightBuf) : (this._lightBuf = new Float32Array(totalCells));
    const depth = this._depthBuf?.length === totalCells ? (this._depthBuf.fill(-10), this._depthBuf) : (this._depthBuf = new Float32Array(totalCells).fill(-10));
    const tone = this._toneBuf?.length === totalCells ? (this._toneBuf.fill(0), this._toneBuf) : (this._toneBuf = new Uint8Array(totalCells));
    if (this.error) {
      const bitmap = ['10001  01110  10001', '10001  10001  10001', '10001  10001  10001', '11111  10001  11111', '00001  10001  00001', '00001  10001  00001', '00001  01110  00001'];
      const scale = Math.max(1, Math.floor(Math.min(cols * .8 / bitmap[0].length, rows * .35 / bitmap.length)));
      const left = Math.floor((cols - bitmap[0].length * scale) / 2), top = Math.floor(rows * .43 - bitmap.length * scale / 2);
      for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
        if (bitmap[Math.floor((row - top) / scale)]?.[Math.floor((col - left) / scale)] === '1') light[row * cols + col] = .65 + .2 * Math.sin(col * .07 + row * .09);
      }
      return { light, tone, cols, rows, cx: width / 2, cy: height * .43, size: 0 };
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
    const invCell = 1 / cell;
    const project = (x, y, z, value, outer = false) => {
      const cosine = outer ? outerCos : ca, sine = outer ? outerSin : sa;
      const axisCos = outer ? outerTiltCos : tiltCos, axisSin = outer ? outerTiltSin : tiltSin;
      const a = x * cosine + z * sine, b = -x * sine + z * cosine;
      const c = y * axisCos - b * axisSin, d = y * axisSin + b * axisCos;
      const scale = size / (1 - d * .2);
      const px = Math.floor((cx + a * scale) * invCell), py = Math.floor((cy + c * scale) * invCell);
      if (px < 0 || py < 0 || px >= cols || py >= rows) return;
      const index = py * cols + px;
      if (d > depth[index]) { depth[index] = d; light[index] = value; tone[index] = outer === true || value > .76 ? 1 : 0; }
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
          project(x, y, z, shade, Boolean(outer));
        }
      }
    } else {
      const tPts = getTorusPoints();
      const tStep = compactArt.matches && !this.objectDrag ? 14 : 7;
      const lCos = ca * .55, lSin = sa * (.55 / .23);
      for (let i = 0; i < tPts.length; i += tStep) {
        const x = tPts[i], y = tPts[i + 1], z = tPts[i + 2];
        if (tPts[i + 6] > .5) {
          project(x, z, y, .57 + .23 * tPts[i + 3], true);
        } else {
          const lit = tPts[i + 5] * lCos - z * lSin + tPts[i + 4] * .45;
          project(x, y, z, .27 + .65 * (lit > 0 ? lit : 0), false);
        }
      }
    }
    return { light, tone, cols, cx, cy, size };
  }
  draw(now) {
    const ctx = this.ctx; if (!ctx) return;
    this._drawnOnce = true;
    if (cachedThemeKey === null || (document.body.dataset.theme || '') !== cachedThemeKey) syncThemeColors();
    const artTime = reducedMotion.matches ? 0 : now;
    const width = this.width, height = this.height;
    let scramble = 0;
    if (this.objectTransition) {
      const transition = this.objectTransition, progress = Math.max(0,(now-transition.start)/1150);
      if (progress >= .5 && !transition.swapped) {
        this.objectType = transition.next; transition.swapped = true; this.describeObject();
      }
      if (progress >= 1) this.objectTransition = null;
      else scramble = Math.sin(progress*Math.PI);
    }
    const ink = themeInk, copper = themeCopper;
    ctx.clearRect(0, 0, width, height); ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 1;
    if (this.music) {
      // Before a track's waveform loads (or if SoundCloud is unavailable), a low resting band keeps the line across the section.
      const wave = musicWaveform || { samples: [.3, .3], progress: 0 };
      if (this.events.length) this.events = this.events.filter(event => now - event.time < 2500);
      const samples = wave.samples, center = wave.progress * (samples.length - 1);
      const span = Math.min(samples.length, 600), baseline = this.playerY;
      const hasPtr = Boolean(this.pointer), ptrX = hasPtr ? this.pointer.x : 0, ptrY = hasPtr ? this.pointer.y : 0;
      ctx.font = '9px Departure, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      let lastAlpha = -1;
      for (let x = 4, xi = 0; x < width; x += 7, xi++) {
        const point = Math.max(0, Math.min(samples.length - 1, center + (x / width - .5) * span));
        const left = Math.floor(point), amplitude = samples[left] + (samples[Math.min(samples.length - 1, left + 1)] - samples[left]) * (point - left);
        const extent = 5 + amplitude ** 1.7 * Math.min(height * .38, 240);
        const edge = Math.min(1, x / 90, (width - x) / 90);
        const ptrDx2 = hasPtr ? (x - ptrX) * (x - ptrX) : 99999;
        for (let y = 4, yi = 0; y < height; y += 9, yi++) {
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
          const grain = ((xi * 127 + yi * 311) % 97) / 97;
          if (grain > .2 + density * .8) continue;
          const a = edge * (.12 + audioLevel * .42) * (.25 + density * .75);
          if (a !== lastAlpha) ctx.globalAlpha = lastAlpha = a;
          const lens = ptrDx2 < 11025 && ptrDx2 + (y - ptrY) * (y - ptrY) < 11025;
          const dither = renderMode === 'dither' || (renderMode === 'hybrid' && lens);
          if (dither) {
            const threshold = bayerNorm[(yi & 3) * 4 + (xi & 3)];
            if (density > threshold) cross(ctx, x, y, 4);
          } else ctx.fillText('.:+*#'[Math.min(4, Math.floor(density * 5))], x, y);
        }
      }
      ctx.globalAlpha = 1; return;
    }
    if (this.header || this.ambient) {
      const cell = this.header ? 8 : 16;
      if (!this._waveLut || this._waveLut.width !== width || this._waveLut.height !== height || this._waveLut.cell !== cell) {
        this.buildWaveLut(width, height, cell);
      }
      const lut = this._waveLut, sx1 = lut.sx1, cx1 = lut.cx1, sx2 = lut.sx2, cx2 = lut.cx2;
      const hoverBrightness = isForest ? .045 : .22;
      const time = artTime / 3000;
      const elapsed = Math.min(100, now - (this.lastPointerFrame || now));
      this.lastPointerFrame = now;
      this.pointerStrength += (this.pointerTarget - this.pointerStrength) * (1 - Math.exp(-elapsed / 150));
      const breath = .83 + .17 * Math.sin(time * .8);
      const ct1 = Math.cos(time), st1 = Math.sin(time);
      const ct2 = Math.cos(-time * .7), st2 = Math.sin(-time * .7);
      if (this.ambient) {
        const audioMul = 1 + audioLevel * .14;
        const hiAlpha = .035 * breath * audioMul, loAlpha = .008 * audioMul;
        const hasPtr = Boolean(this.pointer) && this.pointerStrength > .002;
        const px = hasPtr ? this.pointer.x : -9999, py = hasPtr ? this.pointer.y : -9999;
        const hiBuf = this._hiBuf, loBuf = this._loBuf;
        let hiLen = 0, loLen = 0, lastAlpha = -1;
        for (let yi = 0, y = 4; yi < lut.rows; yi++, y += cell) {
          const sy1 = .22 * (lut.sy1[yi] * ct1 + lut.cy1[yi] * st1);
          const cy1 = .22 * (lut.cy1[yi] * ct1 - lut.sy1[yi] * st1);
          const sy2 = .18 * (lut.sy2[yi] * ct2 + lut.cy2[yi] * st2);
          const cy2 = .18 * (lut.cy2[yi] * ct2 - lut.sy2[yi] * st2);
          const bayerRow = (yi & 3) * 4;
          const dy = y - py, dy2 = dy * dy;
          const rowNearPtr = hasPtr && dy2 < 25600;
          for (let xi = 0, x = 4; xi < lut.cols; xi++, x += cell) {
            const noise = .5 + sx1[xi] * cy1 + cx1[xi] * sy1 + sx2[xi] * cy2 + cx2[xi] * sy2;
            const threshold = bayerNorm[bayerRow + (xi & 3)];
            if (rowNearPtr) {
              const dx = x - px, d2 = dx * dx + dy2;
              if (d2 < 25600) {
                const influence = (1 - Math.sqrt(d2) / 160) * this.pointerStrength;
                const a = (noise > threshold ? hiAlpha : loAlpha) + influence * hoverBrightness;
                if (a > .005) {
                  if (a !== lastAlpha) ctx.globalAlpha = lastAlpha = a;
                  cross(ctx, x, y, 2.5);
                }
                continue;
              }
            }
            if (noise > threshold) { hiBuf[hiLen++] = x; hiBuf[hiLen++] = y; }
            else { loBuf[loLen++] = x; loBuf[loLen++] = y; }
          }
        }
        if (loLen && loAlpha > .005) {
          ctx.globalAlpha = loAlpha; ctx.beginPath();
          for (let i = 0; i < loLen; i += 2) {
            const x = loBuf[i], y = loBuf[i + 1];
            ctx.moveTo(x - 1.25, y - 1.25); ctx.lineTo(x + 1.25, y + 1.25);
            ctx.moveTo(x + 1.25, y - 1.25); ctx.lineTo(x - 1.25, y + 1.25);
          }
          ctx.stroke();
        }
        if (hiLen && hiAlpha > .005) {
          ctx.globalAlpha = hiAlpha; ctx.beginPath();
          for (let i = 0; i < hiLen; i += 2) {
            const x = hiBuf[i], y = hiBuf[i + 1];
            ctx.moveTo(x - 1.25, y - 1.25); ctx.lineTo(x + 1.25, y + 1.25);
            ctx.moveTo(x + 1.25, y - 1.25); ctx.lineTo(x - 1.25, y + 1.25);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1; return;
      }
      const hasPtr = Boolean(this.pointer) && this.pointerStrength > 0;
      const px = hasPtr ? this.pointer.x : 0, py = hasPtr ? this.pointer.y : 0;
      if (!hasPtr) {
        const b0 = [], b1 = [], b2 = [], b3 = [];
        const buckets = [b0, b1, b2, b3];
        for (let yi = 0, y = 4; yi < lut.rows; yi++, y += cell) {
          const sy1 = .22 * (lut.sy1[yi] * ct1 + lut.cy1[yi] * st1);
          const cy1 = .22 * (lut.cy1[yi] * ct1 - lut.sy1[yi] * st1);
          const sy2 = .18 * (lut.sy2[yi] * ct2 + lut.cy2[yi] * st2);
          const cy2 = .18 * (lut.cy2[yi] * ct2 - lut.sy2[yi] * st2);
          const t = Math.max(0, Math.min(1, (y / height - .08) / .72));
          const fade = (1 - t * t * (3 - 2 * t)) * breath;
          if (fade <= .02) continue;
          for (let xi = 0, x = 4; xi < lut.cols; xi++, x += cell) {
            const noise = .5 + sx1[xi] * cy1 + cx1[xi] * sy1 + sx2[xi] * cy2 + cx2[xi] * sy2;
            const a = (.14 + noise * .10) * fade;
            if (a > .005) buckets[Math.min(3, (a * 18) | 0)].push(x, y);
          }
        }
        for (let bi = 0; bi < 4; bi++) {
          const arr = buckets[bi];
          if (!arr.length) continue;
          ctx.globalAlpha = (bi + .5) / 18; ctx.beginPath();
          for (let i = 0; i < arr.length; i += 2) {
            const x = arr[i], y = arr[i + 1];
            ctx.moveTo(x - 1, y - 1); ctx.lineTo(x + 1, y + 1);
            ctx.moveTo(x + 1, y - 1); ctx.lineTo(x - 1, y + 1);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1; return;
      }
      let lastAlpha = -1;
      for (let yi = 0, y = 4; yi < lut.rows; yi++, y += cell) {
        const sy1 = .22 * (lut.sy1[yi] * ct1 + lut.cy1[yi] * st1);
        const cy1 = .22 * (lut.cy1[yi] * ct1 - lut.sy1[yi] * st1);
        const sy2 = .18 * (lut.sy2[yi] * ct2 + lut.cy2[yi] * st2);
        const cy2 = .18 * (lut.cy2[yi] * ct2 - lut.sy2[yi] * st2);
        const t = Math.max(0, Math.min(1, (y / height - .08) / .72));
        const fade = (1 - t * t * (3 - 2 * t)) * breath;
        const dyHalf = hasPtr ? (y - py) * .5 : 0, dyHalf2 = dyHalf * dyHalf;
        const rowNear = hasPtr && dyHalf2 < 32400;
        for (let xi = 0, x = 4; xi < lut.cols; xi++, x += cell) {
          let influence = 0;
          if (rowNear) {
            const dx = x - px, d2 = dx * dx + dyHalf2;
            if (d2 < 32400) influence = (1 - Math.sqrt(d2) / 180) * this.pointerStrength;
          }
          const noise = .5 + sx1[xi] * cy1 + cx1[xi] * sy1 + sx2[xi] * cy2 + cx2[xi] * sy2;
          const a = (.14 + noise * .10 + influence * .28) * fade;
          if (a > .005) {
            if (a !== lastAlpha) ctx.globalAlpha = lastAlpha = a;
            cross(ctx, x, y, 2 + influence * 2);
          }
        }
      }
      ctx.globalAlpha = 1; return;
    }
    if (this.regionsDirty && (this.spins || this.footer || this.error)) this.updateTextRegions();
    if (this.events.length) this.events = this.events.filter(event => now - event.time < 2500);
    const cell = this.footer ? (width < 700 ? 8 : 10) : this.pad ? 6 : 7;
    const rowHeight = this.footer ? Math.round(cell * 1.8) : cell;
    const object = this.footer ? null : this.objectField(now, cell);
    if (object) this.objectGeometry = object;
    const walleColumn = this.footer ? Math.floor((width / cell - this.walleWidth) / 2) : 0;
    const footerPointer = this.footer ? this.pointer || (this.canvas.matches(':focus-visible') ? { x: width / 2, y: 140 } : null) : null;
    const navigationHeight = this.navigationHeight || 0;
    const cols = Math.ceil(width / cell), rows = Math.ceil(height / rowHeight);
    if (!this._gridLut || this._gridLut.cols !== cols || this._gridLut.rows !== rows || this._gridLut.cell !== cell || this._gridLut.rowHeight !== rowHeight) {
      this.buildGridLut(cols, rows, cell, rowHeight);
    }
    const glut = this._gridLut;
    const bgSx = glut.bgSx, bgCx = glut.bgCx, brSx = glut.brSx, brCx = glut.brCx, navSx = glut.navSx, navCx = glut.navCx;
    const mask = (this.spins || this.footer || this.error)
      ? this.textMask ||= this.makeTextMask(cell, rowHeight, cols, rows) : null;
    if (this.spins) {
      const elapsed = Math.min(100, now - (this.lastPointerFrame || now)); this.lastPointerFrame = now;
      this.pointerStrength += (this.pointerTarget - this.pointerStrength) * (1 - Math.exp(-elapsed / 150));
    }
    ctx.font = `${this.footer ? Math.round(cell * 1.6) : cell + 1}px Departure, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ct1 = Math.cos(artTime / 4000), st1 = Math.sin(artTime / 4000);
    const ct2 = Math.cos(artTime / 1800), st2 = Math.sin(artTime / 1800);
    const ct3 = navigationHeight > 0 ? Math.cos(artTime / 3000) : 0;
    const st3 = navigationHeight > 0 ? Math.sin(artTime / 3000) : 0;
    const morphR2 = scramble > 0 && object ? (object.size * 1.08) ** 2 : 0;
    const scrambleTick = morphR2 > 0 ? Math.floor(now / 65) * 37.719 : 0;
    const hasPtr = Boolean(this.pointer), ptrX = hasPtr ? this.pointer.x : 0, ptrY = hasPtr ? this.pointer.y : 0;
    const hasNavPtr = Boolean(this.navigationPointer) && this.pointerStrength > 0;
    const navPtrX = hasNavPtr ? this.navigationPointer.x : 0, navPtrY = hasNavPtr ? this.navigationPointer.y : 0;
    const halfCell = cell / 2, halfRow = rowHeight / 2;
    const audioScale = 1 + audioLevel * (this.spins ? .08 : .05);
    const hasSpinsOrErr = this.spins || this.error;
    const dualTone = this.spins || this.pad;
    const objTone = dualTone && object ? object.tone : null;
    const waveEvents = [];
    for (const event of this.events) {
      if (event.type !== 'wave') continue;
      const age = (now - event.time) / 1000;
      const radius = reducedMotion.matches ? 0 : age * 250;
      const rMin = Math.max(0, radius - 140), rMax = radius + 140;
      waveEvents.push({ x: event.x, y: event.y, radius, ageFade: Math.max(0, 1 - age / 2.5), rMin2: rMin * rMin, rMax2: rMax * rMax });
    }
    const hasWaves = waveEvents.length > 0;
    const dotCap = cols * rows * 2;
    const dotBuf = this._dotBuf?.length >= dotCap ? this._dotBuf : (this._dotBuf = new Float32Array(dotCap));
    let dotLen = 0;
    let inkMode = 0, lastAlpha = -1;
    for (let y = 0, row = 0; y < height; y += rowHeight, row++) {
      const bgSy = .025 * (glut.bgSy[row] * ct1 + glut.bgCy[row] * st1);
      const bgCy = .025 * (glut.bgCy[row] * ct1 - glut.bgSy[row] * st1);
      const brSy = .035 * (glut.brSy[row] * ct2 + glut.brCy[row] * st2);
      const brCy = .035 * (glut.brCy[row] * ct2 - glut.brSy[row] * st2);
      const inNav = y < navigationHeight;
      let navigationFade = 1, navSy = 0, navCy = 0, navDyHalf2 = 99999;
      if (inNav) {
        const t = Math.max(0, Math.min(1, (y / navigationHeight - .08) / .72));
        navigationFade = 1 - t * t * (3 - 2 * t);
        navSy = .25 * (glut.navSy[row] * ct3 + glut.navCy[row] * st3);
        navCy = .25 * (glut.navCy[row] * ct3 - glut.navSy[row] * st3);
        if (hasNavPtr) { const dh = (y - navPtrY) * .5; navDyHalf2 = dh * dh; }
      }
      const ptrDy2 = hasPtr ? (y - ptrY) * (y - ptrY) : 99999;
      const rowNearPtr = ptrDy2 < 11025;
      const footDy = footerPointer ? y + halfRow - footerPointer.y : 0;
      const footDy2 = footerPointer ? footDy * footDy : 99999;
      const rowNearFoot = footerPointer !== null && footDy2 < 11025;
      const walleLine = this.footer ? this.walleLines[row - 2] : null;
      const ftSyRow = this.footer ? glut.ftSy[row] : 0, ftCyRow = this.footer ? glut.ftCy[row] : 0;
      const morphDy2 = morphR2 > 0 ? (y - object.cy) * (y - object.cy) : 0;
      const rowInMorph = morphR2 > 0 && morphDy2 < morphR2;
      const bayerRow = (row & 3) * 4;
      const rowOffset = row * cols;
      const objRowOffset = object ? row * object.cols : 0;
      for (let x = 0, col = 0; x < width; x += cell, col++) {
        const textFade = mask ? mask[rowOffset + col] : 1;
        if (!textFade && !this.footer) continue;
        let value = object ? object.light[objRowOffset + col] || 0 : 0;
        const objectValue = value;
        let decode = false, random = 0;
        if (rowInMorph && (x - object.cx) * (x - object.cx) + morphDy2 < morphR2) {
          random = Math.abs(Math.sin(col * 12.9898 + row * 78.233 + scrambleTick) * 43758.5453) % 1;
          decode = random < scramble * .84;
          if (decode) value = Math.max(value, .18 + random * .65);
        }
        if (hasSpinsOrErr) {
          const bgVal = .11 + bgSx[col] * bgCy + bgCx[col] * bgSy;
          if (bgVal > value) value = bgVal;
        }
        if (inNav) {
          let influence = 0;
          if (navDyHalf2 < 32400) {
            const ndx = x - navPtrX, nd2 = ndx * ndx + navDyHalf2;
            if (nd2 < 32400) influence = (1 - Math.sqrt(nd2) / 180) * this.pointerStrength;
          }
          const noise = .5 + navSx[col] * navCy + navCx[col] * navSy;
          const navVal = (.22 + noise * .15 + influence * .42) * navigationFade;
          if (navVal > value) value = navVal;
        }
        let literal = null, reveal = 0, characterPart = false;
        if (this.footer) {
          value = glut.ftBase[col] + ftSyRow * glut.ftCx[col] + ftCyRow * glut.ftSx[col];
          literal = walleLine?.[col - walleColumn];
          if (rowNearFoot) {
            const fdx = x + halfCell - footerPointer.x, fd2 = fdx * fdx + footDy2;
            if (fd2 < 11025) {
              reveal = Math.min(1, (105 - Math.sqrt(fd2)) / 20);
              characterPart = Boolean(literal && literal !== ' ' && reveal > .015);
              if (characterPart) value += (.88 - value) * reveal;
            }
          }
        }
        let waveBoost = 0;
        if (hasWaves) {
          for (let wi = 0; wi < waveEvents.length; wi++) {
            const ev = waveEvents[wi];
            const wdx = x - ev.x, wdy = y - ev.y, wd2 = wdx * wdx + wdy * wdy;
            if (wd2 < ev.rMin2 || wd2 > ev.rMax2) continue;
            const delta = Math.sqrt(wd2) - ev.radius;
            const envelope = Math.exp(-(delta * delta) / 1444) * ev.ageFade;
            waveBoost += Math.cos(delta * .1) * envelope * .85 + envelope * .38;
          }
          value += waveBoost;
        }
        const postWaveValue = value;
        const threshold = bayerNorm[bayerRow + (col & 3)];
        const lens = rowNearPtr && (x - ptrX) * (x - ptrX) + ptrDy2 < 11025;
        const characters = decode || characterPart || renderMode === 'ascii' || (renderMode === 'hybrid' && !lens);
        const quietBackground = hasSpinsOrErr && objectValue < .08 && value < .18;
        const breathe = brSx[col] * brCy + brCx[col] * brSy;
        value += breathe * Math.min(1, value * 4);
        value *= audioScale;
        if (value <= (characters ? .08 : threshold)) continue;
        const glyph = characters ? (decode ? '01<>/+=:*#%'[Math.floor(random * 10)] : characterPart && value > .4 ? literal : glyphs[Math.min(glyphs.length - 1, Math.floor(Math.min(1, value) * glyphs.length))]) : null;
        if (glyph === ' ') continue;
        if (quietBackground && glyph === '.' && textFade === 1 && !characterPart) {
          dotBuf[dotLen++] = x + halfCell; dotBuf[dotLen++] = y + halfRow;
          continue;
        }
        const copperCell = objTone !== null && ((objTone[objRowOffset + col] === 1 && objectValue > .12 && !decode) || (waveBoost > 0 && (inNav || decode ? waveBoost : postWaveValue - objectValue) > .22));
        const nextInk = characterPart ? 1 : copperCell ? 2 : 0;
        if (inkMode !== nextInk) {
          inkMode = nextInk;
          ctx.fillStyle = ctx.strokeStyle = nextInk === 1 ? '#ffffff' : nextInk === 2 ? copper : ink;
        }
        const alpha = (this.footer ? (characterPart ? .30 + .65 * reveal : .30) : quietBackground ? .055 : .88) * textFade;
        if (alpha !== lastAlpha) ctx.globalAlpha = lastAlpha = alpha;
        if (glyph !== null) ctx.fillText(glyph, x + halfCell, y + halfRow);
        else cross(ctx, x + halfCell, y + halfRow, cell - 3);
      }
    }
    if (dotLen) {
      if (inkMode !== 0) { ctx.fillStyle = ctx.strokeStyle = ink; inkMode = 0; }
      ctx.globalAlpha = .055; ctx.beginPath();
      for (let i = 0; i < dotLen; i += 2) ctx.rect(dotBuf[i] - .6, dotBuf[i + 1] + .8, 1.2, 1.2);
      ctx.fill();
    }
    if (this.spins && object && object.size > 40) {
      const r = Math.round(object.size * 1.06), arm = 9;
      let minFade = 1, anyCorner = false;
      ctx.beginPath();
      for (let sy = -1; sy <= 1; sy += 2) {
        for (let sx = -1; sx <= 1; sx += 2) {
          const rx = object.cx + sx * r, ry = object.cy + sy * r;
          const fade = this.textOpacity(rx, ry);
          if (fade <= .01) continue;
          anyCorner = true;
          if (fade < minFade) minFade = fade;
          ctx.moveTo(rx, ry - sy * arm);
          ctx.lineTo(rx, ry);
          ctx.lineTo(rx - sx * arm, ry);
        }
      }
      if (anyCorner) {
        if (inkMode !== 2) { ctx.strokeStyle = ctx.fillStyle = copper; inkMode = 2; }
        ctx.lineWidth = 1;
        ctx.globalAlpha = (isForest ? .28 : .34) * minFade;
        ctx.stroke();
      }
    }
    if (inkMode !== 2 && (this.marks.size || this.events.length)) {
      ctx.strokeStyle = ctx.fillStyle = copper; inkMode = 2;
    }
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
  for (const field of fields) {
    if (field.spins) {
      const point = field.point(event), inside = point.x >= 0 && point.y >= 0 && point.x < field.width && point.y < field.height;
      field.pointer = inside ? point : null;
      if (inside || field.pointerTarget) field.activeUntil = Math.max(field.activeUntil, performance.now() + 150);
      const overNavigation = inside && point.y < field.navigationHeight;
      if (overNavigation) field.navigationPointer = point;
      field.pointerTarget = overNavigation ? 1 : 0;
    } else if (field.header || field.ambient || field.footer) {
      const point = field.point(event);
      const inside = point.x >= 0 && point.y >= 0 && point.x < field.width && point.y < field.height;
      if (inside) field.pointer = point;
      else if (field.footer) field.pointer = null;
      field.pointerTarget = inside ? 1 : 0;
      field.activeUntil = Math.max(field.activeUntil, performance.now() + 100);
    }
  }
  wake();
}, { passive: true });
document.addEventListener('pointerleave', () => { for (const field of fields) { field.pointerTarget = 0; field.pointer = null; } refreshFields(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshFields(); });
document.fonts.ready.then(() => refreshFields(fields.some(f => f.spins || f.error || f._drawnOnce) ? 0 : 48));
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
  const stored = localStorage.getItem('lf.theme.v1');
  if (stored === 'oled' || stored === 'forest') {
    document.documentElement.dataset.theme = stored;
    document.body.dataset.theme = stored;
  } else {
    const initial = document.documentElement.dataset.theme || document.body.dataset.theme;
    if (initial) {
      document.documentElement.dataset.theme = initial;
      document.body.dataset.theme = initial;
    }
  }
} catch {
  const initial = document.documentElement.dataset.theme || document.body.dataset.theme;
  if (initial) {
    document.documentElement.dataset.theme = initial;
    document.body.dataset.theme = initial;
  }
}
syncThemeColors();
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
    document.documentElement.dataset.theme = next;
    document.body.dataset.theme = next;
    syncThemeColors();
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
    document.documentElement.classList.add('theme-instant');
    update();
    void document.body.offsetHeight;
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('theme-instant')));
    document.body.classList.add('theme-flash'); setTimeout(() => document.body.classList.remove('theme-flash'), 750);
  }
});
