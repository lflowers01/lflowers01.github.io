'use strict';

{
  const root = document.getElementById('forecast-workbench');
  const DATA = window.FORECAST_TIMELINE_DATA;
  if (root && DATA) {
    const TAG_LABELS = {
      ai: 'AI & silicon',
      econ: 'Work & economy',
      society: 'Daily life & trust',
      world: 'World & energy',
    };

    const hayOf = item => (
      item._hay ??= `${item.year} ${item.era} ${item.headline} ${item.ai} ${item.econ} ${item.life} ${item.world} ${item.watch}`.toLowerCase()
    );

    const state = {
      selectedYear: 2027,
      scenario: 'central',
      decade: '2027',
      tag: 'all',
      query: '',
      expandRows: false,
    };

    const svg = document.getElementById('horizonSvg');
    const slider = document.getElementById('yearSlider');
    const rangeWrap = slider.closest('.ft-range-wrap');
    const prev5Btn = document.getElementById('prev5Btn');
    const prevBtn = document.getElementById('prevYrBtn');
    const nextBtn = document.getElementById('nextYrBtn');
    const next5Btn = document.getElementById('next5Btn');
    const tickBtns = [...root.querySelectorAll('[data-jump-year]')];
    const ledgerEl = document.getElementById('ledgerList');
    const scenarioSub = document.getElementById('scenarioSub');
    const spotYear = document.getElementById('spotYear');
    const spotEra = document.getElementById('spotEra');
    const spotHeadline = document.getElementById('spotHeadline');
    const mRel = document.getElementById('mRel');
    const mSen = document.getElementById('mSen');
    const mBau = document.getElementById('mBau');
    const mRob = document.getElementById('mRob');
    const dAi = document.getElementById('dAi');
    const dEcon = document.getElementById('dEcon');
    const dLife = document.getElementById('dLife');
    const dWorld = document.getElementById('dWorld');
    const spotWatch = document.getElementById('spotWatch');
    const spotScenarioNote = document.getElementById('spotScenarioNote');

    function esc(text) {
      return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function xForYear(yr) {
      const padL = 40, padR = 14, w = 680 - padL - padR;
      return padL + ((yr - 2027) / 49) * w;
    }

    function yForPct(pct) {
      const padT = 14, padB = 24, h = 196 - padT - padB;
      const clamped = Math.max(0, Math.min(115, pct));
      return padT + (1 - clamped / 115) * h;
    }

    function buildPath(series, key) {
      return series
        .map((pt, i) => `${i === 0 ? 'M' : 'L'}${xForYear(pt.year).toFixed(1)},${yForPct(pt[key]).toFixed(1)}`)
        .join(' ');
    }

    function setStrongLine(el, label, body) {
      el.textContent = '';
      const strong = document.createElement('strong');
      strong.textContent = label + ' ';
      el.append(strong, document.createTextNode(body));
    }

    function renderScenarioNote(yr) {
      const m = DATA.scenarios[state.scenario].series[yr - 2027];
      if (state.scenario === 'central') {
        const surv = (Math.pow(m.rStep / 100, 20) * 100).toFixed(1);
        setStrongLine(
          spotScenarioNote,
          'Scenario lens (77.3% central):',
          `Open-world 20-step unverified survival sits near ${surv}%, keeping formal verification and physical/fiduciary bottlenecks in charge.`
        );
        return;
      }
      if (state.scenario === 'agi') {
        setStrongLine(
          spotScenarioNote,
          'Scenario D shift (13.7% early AGI + robotics):',
          `Reliability (${m.rStep.toFixed(2)}%) and cheaper robotics (${m.roboticsShare.toFixed(1)}% share) compress routine cognitive and manual wages 8-12 years earlier, making pre-2038 equity and hard-asset ownership decisive.`
        );
        return;
      }
      setStrongLine(
        spotScenarioNote,
        'Scenario A shift (9.0% plateau):',
        `Open-world reliability advances slowly (${m.rStep.toFixed(1)}%) and robotics lags (${m.roboticsShare.toFixed(1)}%); AI behaves like a slower enterprise software cycle while demographic aging remains the binding constraint.`
      );
    }

    const CURVES = [
      { key: 'rStep', cls: 'ft-s-rel', dash: '' },
      { key: 'seniorStock', cls: 'ft-s-sen', dash: '' },
      { key: 'baumolShare', cls: 'ft-s-bau', dash: ' stroke-dasharray="5 3"' },
      { key: 'roboticsShare', cls: 'ft-s-rob', dash: ' stroke-dasharray="2 3"' },
    ];
    const GRID_SVG = (() => {
      const parts = [];
      for (const g of [0, 25, 50, 75, 100]) {
        const y = yForPct(g).toFixed(1);
        parts.push(`<line class="ft-grid" x1="40" y1="${y}" x2="666" y2="${y}"/>`);
        parts.push(`<text class="ft-axis-lbl" x="34" y="${(Number(y) + 3.5).toFixed(1)}" text-anchor="end">${g}%</text>`);
      }
      for (const yt of [2027, 2035, 2045, 2055, 2065, 2076]) {
        const x = xForYear(yt).toFixed(1);
        parts.push(`<text class="ft-axis-lbl" x="${x}" y="190" text-anchor="middle">${yt}</text>`);
      }
      return parts.join('');
    })();
    const scenarioPathCache = new Map();
    let renderedScenario = null;
    let cursorEl = null;
    let dotEls = null;

    function renderChart() {
      const scen = DATA.scenarios[state.scenario];
      const s = scen.series;
      const cur = s[state.selectedYear - 2027];
      const cxStr = xForYear(state.selectedYear).toFixed(1);

      if (renderedScenario !== state.scenario || !cursorEl || !dotEls) {
        scenarioSub.textContent = scen.sub;
        let pathsSvg = scenarioPathCache.get(state.scenario);
        if (!pathsSvg) {
          pathsSvg = CURVES
            .map(c => `<path data-series="${c.key}" class="ft-curve ${c.cls}" d="${buildPath(s, c.key)}"${c.dash}/>`)
            .join('');
          scenarioPathCache.set(state.scenario, pathsSvg);
        }
        const dotsSvg = CURVES
          .map(c => `<circle class="ft-dot ${c.cls}" cx="${cxStr}" cy="${yForPct(cur[c.key]).toFixed(1)}" r="3.8"/>`)
          .join('');
        svg.innerHTML = `${GRID_SVG}${pathsSvg}<line class="ft-cursor" x1="${cxStr}" y1="14" x2="${cxStr}" y2="172"/>${dotsSvg}`;
        cursorEl = svg.querySelector('.ft-cursor');
        dotEls = [...svg.querySelectorAll('.ft-dot')];
        renderedScenario = state.scenario;
        return;
      }

      cursorEl.setAttribute('x1', cxStr);
      cursorEl.setAttribute('x2', cxStr);
      for (let i = 0; i < CURVES.length; i++) {
        dotEls[i].setAttribute('cx', cxStr);
        dotEls[i].setAttribute('cy', yForPct(cur[CURVES[i].key]).toFixed(1));
      }
    }

    function renderSpotlight() {
      const idx = state.selectedYear - 2027;
      const item = DATA.years[idx];
      const m = DATA.scenarios[state.scenario].series[idx];

      spotYear.textContent = String(item.year);
      spotEra.textContent = item.era;
      spotHeadline.textContent = item.headline;

      mRel.textContent = `${m.rStep.toFixed(2)}%`;
      mSen.textContent = `${m.seniorStock.toFixed(1)}`;
      mBau.textContent = `${m.baumolShare.toFixed(1)}%`;
      mRob.textContent = `${m.roboticsShare.toFixed(1)}%`;

      dAi.textContent = item.ai;
      dEcon.textContent = item.econ;
      dLife.textContent = item.life;
      dWorld.textContent = item.world;

      setStrongLine(spotWatch, 'Observable signal:', item.watch);
      renderScenarioNote(item.year);

      slider.value = String(state.selectedYear);
      const pct = ((state.selectedYear - 2027) / 49) * 100;
      rangeWrap?.style.setProperty('--pct', `${pct.toFixed(2)}%`);
      const atStart = state.selectedYear <= 2027;
      const atEnd = state.selectedYear >= 2076;
      prevBtn.disabled = atStart;
      if (prev5Btn) prev5Btn.disabled = atStart;
      nextBtn.disabled = atEnd;
      if (next5Btn) next5Btn.disabled = atEnd;
      for (const tb of tickBtns) {
        tb.setAttribute('aria-current', String(Number(tb.dataset.jumpYear) === state.selectedYear));
      }
    }

    let lastLedgerKey = null;
    let activeRowEl = null;
    const rowByYear = new Map();

    function renderLedger() {
      const q = state.query.trim().toLowerCase();
      const ledgerKey = `${state.decade}|${state.tag}|${q}|${state.expandRows}`;
      if (ledgerKey === lastLedgerKey) {
        if (activeRowEl) activeRowEl.setAttribute('aria-current', 'false');
        activeRowEl = rowByYear.get(state.selectedYear) || null;
        if (activeRowEl) activeRowEl.setAttribute('aria-current', 'true');
        return;
      }
      lastLedgerKey = ledgerKey;

      const useScroll = state.decade === 'all' || state.expandRows || q.length > 0 || state.tag !== 'all';
      ledgerEl.classList.toggle('is-scroll', useScroll);

      const filtered = DATA.years.filter(item => {
        if (q.length === 0 && state.decade !== 'all') {
          const start = Number(state.decade);
          if (item.year < start || item.year > start + 9) return false;
        }
        if (state.tag !== 'all' && item.tag !== state.tag) return false;
        if (q.length > 0 && !hayOf(item).includes(q)) return false;
        return true;
      });

      rowByYear.clear();
      activeRowEl = null;
      if (filtered.length === 0) {
        ledgerEl.innerHTML = '<p class="ft-empty">No years match that filter. Clear the search box or switch back to All domains.</p>';
        return;
      }

      ledgerEl.innerHTML = filtered.map(item => {
        const isCur = item.year === state.selectedYear;
        const expandedHtml = state.expandRows
          ? `<span class="ft-row-expanded"><span><strong>AI:</strong> ${esc(item.ai)}</span><span><strong>Economy:</strong> ${esc(item.econ)}</span><span><strong>Daily life:</strong> ${esc(item.life)}</span><span><strong>World:</strong> ${esc(item.world)}</span></span>`
          : '';
        return `<button type="button" class="ft-year-row" data-year="${item.year}" aria-current="${isCur ? 'true' : 'false'}"><span class="ft-row-yr">${item.year}</span><span class="ft-row-head">${esc(item.headline)}</span><span class="ft-row-tag">${esc(TAG_LABELS[item.tag])}</span>${expandedHtml}</button>`;
      }).join('');
      for (const btn of ledgerEl.querySelectorAll('[data-year]')) {
        const yr = Number(btn.dataset.year);
        rowByYear.set(yr, btn);
        if (yr === state.selectedYear) activeRowEl = btn;
      }
    }

    function selectYear(yr, syncDecade = false) {
      const clamped = Math.max(2027, Math.min(2076, Math.round(yr)));
      state.selectedYear = clamped;
      if (syncDecade && state.decade !== 'all') {
        const bucket = String(2027 + Math.floor((clamped - 2027) / 10) * 10);
        if (bucket !== state.decade) {
          state.decade = bucket;
          for (const b of root.querySelectorAll('[data-decade]')) {
            b.setAttribute('aria-selected', String(b.dataset.decade === bucket));
          }
        }
      }
      renderChart();
      renderSpotlight();
      renderLedger();
    }

    function pickFromSvgEvent(event) {
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return;
      const svgX = (event.clientX - rect.left) * (680 / rect.width);
      const padL = 40, padR = 14, w = 680 - padL - padR;
      const frac = Math.max(0, Math.min(1, (svgX - padL) / w));
      selectYear(2027 + frac * 49, true);
    }

    let dragging = false;
    svg.addEventListener('pointerdown', event => {
      if (event.button && event.button !== 0) return;
      dragging = true;
      svg.setPointerCapture?.(event.pointerId);
      pickFromSvgEvent(event);
    });
    svg.addEventListener('pointermove', event => {
      if (dragging) pickFromSvgEvent(event);
    });
    const stopDrag = () => { dragging = false; };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) svg.addEventListener(ev, stopDrag);

    slider.addEventListener('input', event => selectYear(Number(event.target.value), true));
    slider.addEventListener('keydown', event => {
      if (event.shiftKey && (event.key === 'ArrowRight' || event.key === 'ArrowUp')) {
        event.preventDefault();
        selectYear(state.selectedYear + 5, true);
      } else if (event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowDown')) {
        event.preventDefault();
        selectYear(state.selectedYear - 5, true);
      }
    });
    prev5Btn?.addEventListener('click', () => selectYear(state.selectedYear - 5, true));
    prevBtn.addEventListener('click', () => selectYear(state.selectedYear - 1, true));
    nextBtn.addEventListener('click', () => selectYear(state.selectedYear + 1, true));
    next5Btn?.addEventListener('click', () => selectYear(state.selectedYear + 5, true));
    for (const tb of tickBtns) {
      tb.addEventListener('click', () => selectYear(Number(tb.dataset.jumpYear), true));
    }

    for (const btn of root.querySelectorAll('[data-scenario]')) {
      btn.addEventListener('click', () => {
        state.scenario = btn.dataset.scenario;
        for (const b of root.querySelectorAll('[data-scenario]')) {
          b.setAttribute('aria-pressed', String(b === btn));
        }
        renderChart();
        renderSpotlight();
      });
    }

    document.getElementById('toggleExpandRows').addEventListener('click', event => {
      state.expandRows = !state.expandRows;
      event.currentTarget.setAttribute('aria-pressed', String(state.expandRows));
      renderLedger();
    });

    for (const btn of root.querySelectorAll('[data-decade]')) {
      btn.addEventListener('click', () => {
        state.decade = btn.dataset.decade;
        for (const b of root.querySelectorAll('[data-decade]')) {
          b.setAttribute('aria-selected', String(b === btn));
        }
        if (state.decade !== 'all') {
          const dStart = Number(state.decade);
          if (state.selectedYear < dStart || state.selectedYear > dStart + 9) state.selectedYear = dStart;
        }
        renderChart();
        renderSpotlight();
        renderLedger();
      });
    }

    for (const btn of root.querySelectorAll('[data-tag]')) {
      btn.addEventListener('click', () => {
        state.tag = btn.dataset.tag;
        for (const b of root.querySelectorAll('[data-tag]')) {
          b.setAttribute('aria-pressed', String(b === btn));
        }
        renderLedger();
      });
    }

    document.getElementById('searchInput').addEventListener('input', event => {
      state.query = event.target.value;
      renderLedger();
    });

    ledgerEl.addEventListener('click', event => {
      const row = event.target.closest('[data-year]');
      if (!row) return;
      selectYear(Number(row.dataset.year), false);
    });

    const initCursor = svg.querySelector('.ft-cursor');
    const initDots = svg.querySelectorAll('.ft-dot');
    const initRows = ledgerEl.querySelectorAll('[data-year]');
    if (initCursor && initDots.length === CURVES.length && initRows.length === 10) {
      cursorEl = initCursor;
      dotEls = [...initDots];
      renderedScenario = 'central';
      lastLedgerKey = '2027|all||false';
      for (const btn of initRows) {
        const yr = Number(btn.dataset.year);
        rowByYear.set(yr, btn);
        if (yr === 2027) activeRowEl = btn;
      }
    } else {
      renderChart();
      renderSpotlight();
      renderLedger();
    }
  }
}
