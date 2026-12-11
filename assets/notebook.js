'use strict';
const noteBoard = document.getElementById('note-board');
if (noteBoard) {
  const status = document.getElementById('board-status');
  const canvas = document.getElementById('note-drawing'), ctx = canvas.getContext('2d');
  const clear = document.getElementById('clear-drawing');
  const touchDrawing = document.getElementById('touch-drawing');
  function setTouchDrawing(enabled) {
    if (!touchDrawing) return;
    touchDrawing.setAttribute('aria-pressed', String(enabled));
    touchDrawing.setAttribute('aria-label', enabled ? 'Done drawing; allow scrolling' : 'Draw on the desk');
    touchDrawing.title = enabled ? 'Done drawing' : 'Touch drawing';
    touchDrawing.querySelector('span').textContent = enabled ? 'Done' : 'Draw';
    canvas.dataset.touchDrawing = String(enabled);
    updateSandButton();
  }
  if (touchDrawing) {
    touchDrawing.hidden = false;
    touchDrawing.addEventListener('click', () => setTouchDrawing(canvas.dataset.touchDrawing !== 'true'));
  }
  let positions = {}, strokes = [], layer = 1, activeStroke = null;
  let cards = [...noteBoard.querySelectorAll('.sticky')];
  const storagePrefix = noteBoard.dataset.storagePrefix || '';
  function saved(key) { try { return JSON.parse(localStorage.getItem(storagePrefix + key)); } catch { return null; } }
  function persist(key, value) {
    try { localStorage.setItem(storagePrefix + key, JSON.stringify(value)); }
    catch { status.textContent = 'Browser storage is unavailable. Changes last for this visit.'; }
  }
  const validPoint = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
  const storedPositions = saved('lf.board.positions.v1');
  if (storedPositions && typeof storedPositions === 'object' && !Array.isArray(storedPositions)) {
    for (const id of cards.map(c => c.dataset.id)) if (validPoint(storedPositions[id])) positions[id] = storedPositions[id];
  }
  const storedInk = saved('lf.notes.ink.v1');
  if (Array.isArray(storedInk) && storedInk.length <= 200 && storedInk.every(s => Array.isArray(s) && s.length && s.every(validPoint)) && storedInk.reduce((sum, s) => sum + s.length, 0) <= 6000) strokes = storedInk;
  const sandButton = document.getElementById('sand-toggle');
  const sand = sandButton ? new FallingSand(canvas, paintInk, data => persist('lf.notes.sand.v1', data)) : null;
  const modeButtons = [...noteBoard.parentElement.querySelectorAll('[data-desk-mode]')];
  for (const button of [...modeButtons, touchDrawing, clear].filter(Boolean)) {
    let tap = null;
    button.addEventListener('touchstart', event => { tap = event.touches.length === 1 ? event.touches[0] : null; }, {passive:true});
    button.addEventListener('touchmove', event => { const point=event.touches[0]; if (tap && (!point || Math.hypot(point.clientX-tap.clientX,point.clientY-tap.clientY)>10)) tap=null; }, {passive:true});
    button.addEventListener('touchcancel', () => { tap=null; });
    button.addEventListener('touchend', event => {
      if (!tap) return;
      tap=null; event.preventDefault(); button.click();
    }, {passive:false});
  }
  function updateSandButton() {
    if (!sand) return;
    const mode = sand.life ? 'life' : sand.enabled ? 'sand' : 'draw';
    modeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.deskMode === mode && (!matchMedia('(pointer:coarse)').matches || canvas.dataset.touchDrawing === 'true'))));
    canvas.dataset.mode = mode; canvas.dataset.sand = String(mode === 'sand');
  }
  for (const button of modeButtons) button.addEventListener('click', () => {
    const mode = button.dataset.deskMode;
    setTouchDrawing(true);
    if (mode === canvas.dataset.mode) return;
    activeStroke = null;
    if (mode !== 'draw') {
      if (dissolving) { cancelAnimationFrame(dissolving); dissolving = 0; }
      for (const stroke of strokes) stroke.forEach((point, i) => segment(stroke[Math.max(0, i-1)], point, (x,y) => sand.grain(x,y)));
      strokes = []; persist('lf.notes.ink.v1', strokes);
    }
    sand.setMode(mode); updateSandButton();
  });
  function pixelHandwriting(text) {
    const pixel = 2;
    const width = text.clientWidth, height = text.clientHeight;
    if (!width || !height) return;
    const sig = `${width}x${height}:${document.body.dataset.theme}:${text.textContent}`;
    if (text._hwSig === sig && text.querySelector('.handwriting-bitmap')) return;
    text._hwSig = sig;
    let bitmap = text.querySelector('.handwriting-bitmap');
    if (!bitmap) {
      bitmap = document.createElement('canvas');
      bitmap.className = 'handwriting-bitmap';
      bitmap.setAttribute('aria-hidden', 'true');
    }
    const brush = bitmap.getContext('2d');
    if (!brush) return;
    bitmap.width = Math.ceil(width / pixel);
    bitmap.height = Math.ceil(height / pixel);
    bitmap.style.width = `${bitmap.width * pixel}px`;
    bitmap.style.height = `${bitmap.height * pixel}px`;
    brush.scale(1 / pixel, 1 / pixel);
    const origin = text.getBoundingClientRect();
    const range = document.createRange();
    for (const part of text.querySelectorAll('strong,span,time,em')) {
      const content = part.firstChild;
      if (!part.getClientRects().length || !content?.length) continue;
      const box = part.getBoundingClientRect();
      const style = getComputedStyle(part), lineHeight = parseFloat(style.lineHeight);
      brush.font = style.font;
      brush.fillStyle = style.color;
      const metrics = brush.measureText('Mg');
      const baseline = (lineHeight + metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
      const lines = new Map();
      let truncated = false;
      // Use the browser's wrapping and skip excerpt lines hidden by CSS.
      for (let i = 0; i < content.length; i++) {
        range.setStart(content, i);
        range.setEnd(content, i + 1);
        const rect = range.getBoundingClientRect();
        if ((rect.top + rect.bottom) / 2 > box.bottom + 1) { truncated = true; break; }
        if (!lines.has(rect.top)) lines.set(rect.top, { x: rect.left - origin.left, value: '' });
        lines.get(rect.top).value += content.textContent[i];
      }
      if (truncated && lines.size) {
        const last = [...lines.values()].at(-1);
        const available = box.right - origin.left - last.x;
        last.value = last.value.trimEnd();
        while (last.value && brush.measureText(last.value).width + 12 > available) {
          last.value = last.value.slice(0, -1).trimEnd();
        }
        last.ellipsis = true;
      }
      let y = box.top - origin.top + baseline;
      for (const line of lines.values()) {
        const x = Math.round(line.x / pixel) * pixel;
        const snappedY = Math.round(y / pixel) * pixel;
        brush.fillText(line.value, x, snappedY);
        if (line.ellipsis) {
          const end = x + Math.ceil(brush.measureText(line.value).width / pixel) * pixel;
          for (let dot = 1; dot <= 3; dot++) brush.fillRect(end + dot * 4 - 2, snappedY - pixel, pixel, pixel);
        }
        if (part.classList.contains('note-read')) {
          brush.fillRect(x, snappedY + 4, brush.measureText(line.value).width, pixel);
        }
        y += lineHeight;
      }
    }
    const pixels = brush.getImageData(0, 0, bitmap.width, bitmap.height);
    for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = pixels.data[i] >= 65 ? 255 : 0;
    brush.putImageData(pixels, 0, 0);
    if (!bitmap.isConnected) text.append(bitmap);
    text.classList.add('pixel-handwriting');
  }
  let handwritingReady = false;
  function renderHandwriting() {
    if (!handwritingReady) return;
    for (const text of noteBoard.querySelectorAll('.note-handle, .note-open')) pixelHandwriting(text);
  }
  function place(card) {
    const point = positions[card.dataset.id] || { x: Number(card.dataset.x), y: Number(card.dataset.y) };
    card.style.left = `${12 + Math.max(0, noteBoard.clientWidth - card.offsetWidth - 24) * point.x}px`;
    card.style.top = `${12 + Math.max(0, noteBoard.clientHeight - card.offsetHeight - 24) * point.y}px`;
  }
  function enhance(card) {
    const handle = card.querySelector('.note-handle'); handle.hidden = false;
    const note = card.querySelector('.note-open');
    for (const event of ['pointerenter', 'pointerleave']) {
      card.addEventListener(event, () => pixelHandwriting(note));
    }
    let drag = null;
    const point = () => positions[card.dataset.id] ||= { x: Number(card.dataset.x), y: Number(card.dataset.y) };
    handle.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault(); const value = point(), step = event.shiftKey ? .01 : .04;
      value.x = Math.max(0, Math.min(1, value.x + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0)));
      value.y = Math.max(0, Math.min(1, value.y + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0)));
      card.style.zIndex = String(++layer); place(card); persist('lf.board.positions.v1', positions);
    });
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault(); handle.focus(); point(); card.style.zIndex = String(++layer); card.dataset.dragging = 'true';
      drag = { x: event.clientX, y: event.clientY, left: parseFloat(card.style.left), top: parseFloat(card.style.top) }; handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove', event => {
      if (!drag) return;
      positions[card.dataset.id] = { x: Math.max(0, Math.min(1, (drag.left + event.clientX - drag.x - 12) / Math.max(1, noteBoard.clientWidth - card.offsetWidth - 24))), y: Math.max(0, Math.min(1, (drag.top + event.clientY - drag.y - 12) / Math.max(1, noteBoard.clientHeight - card.offsetHeight - 24))) }; place(card);
    });
    const finish = () => { if (drag) { drag = null; card.dataset.dragging = 'false'; persist('lf.board.positions.v1', positions); } };
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(event, finish);
  }
  function segment(a, b, plot = (x, y) => ctx.fillRect(x, y, 4, 4)) {
    const width = noteBoard.clientWidth, height = noteBoard.clientHeight, ax = a.x * width, ay = a.y * height, bx = b.x * width, by = b.y * height;
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 2));
    for (let i = 0; i <= steps; i++) plot(Math.floor((ax + (bx - ax) * i / steps) / 4) * 4, Math.floor((ay + (by - ay) * i / steps) / 4) * 4);
  }
  function paintInk() {
    ctx.clearRect(0, 0, noteBoard.clientWidth, noteBoard.clientHeight); ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--accent').trim();
    for (const stroke of strokes) stroke.forEach((point, index) => segment(stroke[Math.max(0, index - 1)], point));
  }
  function drawInk() { if (sand && (sand.enabled || sand.draining || sand.frozen)) sand.render(); else paintInk(); }
  function addInk(event) {
    if (sand?.enabled) {
      if (sand.pour) {
        const rect = canvas.getBoundingClientRect(), next = {x:event.clientX-rect.left,y:event.clientY-rect.top};
        if (sand.life) segment({x:sand.pour.x/rect.width,y:sand.pour.y/rect.height}, {x:next.x/rect.width,y:next.y/rect.height}, (x,y) => sand.grain(x,y));
        sand.pour = next; sand.render(); sand.start();
      }
      return;
    }
    if (!activeStroke || strokes.reduce((sum, s) => sum + s.length, 0) >= 6000) return;
    const rect = canvas.getBoundingClientRect(), point = { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) }, previous = activeStroke.at(-1);
    if (previous && Math.hypot((point.x - previous.x) * rect.width, (point.y - previous.y) * rect.height) < 3) return;
    activeStroke.push(point); ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--accent').trim(); segment(previous || point, point);
  }
  canvas.addEventListener('pointerdown', event => { if (event.button !== 0 || (touchDrawing && event.pointerType === 'touch' && canvas.dataset.touchDrawing !== 'true')) return; if (dissolving) { cancelAnimationFrame(dissolving); dissolving = 0; drawInk(); } if (sand?.enabled) { if (sand.draining) sand.clear(); event.preventDefault(); canvas.setPointerCapture(event.pointerId); const rect=canvas.getBoundingClientRect(); sand.pour={x:event.clientX-rect.left,y:event.clientY-rect.top}; if (sand.life) sand.grain(sand.pour.x,sand.pour.y); sand.render(); sand.start(); return; } if (strokes.length >= 200) return; event.preventDefault(); activeStroke = []; strokes.push(activeStroke); canvas.setPointerCapture(event.pointerId); addInk(event); });
  canvas.addEventListener('pointermove', addInk);
  const finishInk = () => { if (sand?.pour) { sand.pour = null; persist('lf.notes.sand.v1', sand.snapshot()); } if (activeStroke) { activeStroke = null; strokes = strokes.filter(s => s.length); persist('lf.notes.ink.v1', strokes); } };
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, finishInk);
  // Clearing dissolves the ink one 4px block at a time, in random order, accelerating toward the end.
  // Nothing moves (blocks vanish in place, like a fade), so it also runs under prefers-reduced-motion.
  let dissolving = 0;
  clear.addEventListener('click', () => {
    if (dissolving) return;
    if (sand?.enabled && !sand.life) { sand.drain(); return; }
    const cells = new Map();
    for (const stroke of strokes) stroke.forEach((point, index) => segment(stroke[Math.max(0, index - 1)], point, (x, y) => cells.set(`${x},${y}`, [x, y])));
    if (sand) for (let i=0; i<sand.grid.length; i++) if (sand.grid[i]) {
      const x=(i%sand.cols)*4, y=Math.floor(i/sand.cols)*4; cells.set(`${x},${y}`,[x,y]);
    }
    activeStroke = null; strokes = []; persist('lf.notes.ink.v1', strokes); sand?.clear();
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--accent').trim();
    for (const [x,y] of cells.values()) ctx.fillRect(x,y,4,4);
    if (!cells.size) { drawInk(); return; }
    const order = [...cells.values()];
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const start = performance.now(); let done = 0;
    const step = now => {
      const t = Math.min(1, (now - start) / 700), target = Math.round(order.length * t * t);
      for (; done < target; done++) ctx.clearRect(order[done][0], order[done][1], 4, 4);
      dissolving = t < 1 ? requestAnimationFrame(step) : 0;
    };
    dissolving = requestAnimationFrame(step);
  });
  noteBoard.addEventListener('noteslayout', () => cards.forEach(place));
  if (sand) { modeButtons.forEach(button => button.hidden = false); sand.restore(saved('lf.notes.sand.v1')); updateSandButton(); }
  noteBoard.classList.add('is-interactive'); canvas.hidden = clear.hidden = false; cards.forEach(enhance);
  new ResizeObserver(() => { const ratio = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(noteBoard.clientWidth * ratio); canvas.height = Math.round(noteBoard.clientHeight * ratio); ctx.setTransform(ratio, 0, 0, ratio, 0, 0); cards.forEach(place); sand?.resize(); drawInk(); renderHandwriting(); }).observe(noteBoard);
  // Keep the actual note and controls available; rasterize its decorative
  // handwriting when it approaches the viewport rather than on initial load.
  const inkObserver = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    inkObserver.disconnect();
    handwritingReady = true;
    renderHandwriting();
  }, { rootMargin: '350px' });
  inkObserver.observe(noteBoard);
  document.fonts.ready.then(() => { cards.forEach(place); renderHandwriting(); });
  new MutationObserver(() => { drawInk(); renderHandwriting(); }).observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
}
