/* CT Console Trainer — Plan / Acquisition: exam card scans, surview, planning box, scanning, recon */
(function (CT) {
  'use strict';
  const { $, $$, el } = CT;
  const S = CT.S;
  const V = { zoom: 1, panX: 0, panY: 0, wc: 128, ww: 255, tool: 'plan', reveal: { frontal: 0, lateral: 0 }, scanZ: null, armed: null };

  /* ---------------- exam construction ---------------- */
  function buildExam(card) {
    const items = [{ key: 'sv', type: 'surview', mode: card.surview, start: 10, length: 200, kv: 80, ma: 30, fov: 350, dir: 'out', autoVoice: false, voice: 'None', winMode: 'Automatic', wc: 20, ww: 2 }];
    if (card.kind === 'clin') {
      items.push(Object.assign({ key: 'h', type: 'heli', coll: '16 x 0.625', pitch: 0.563, rot: 1.0, tilt: 0, dir: 'out', autoVoice: false, voice: 'None' }, JSON.parse(JSON.stringify(card.heli))));
      card.recons.forEach(r => items.push(Object.assign(JSON.parse(JSON.stringify(r)), { procedure: card.proc })));
    }
    return { card, items, sel: 'sv', svDone: false, hDone: false, reconDone: false, series: [], moved: false, started: new Date(), uid: 'E' + Date.now() };
  }
  CT.item = key => S.exam && S.exam.items.find(i => i.key === key);
  CT.on('startExam', () => {
    const card = CT.card(S.cardId);
    if (!S.exam || S.exam.card.id !== card.id) { S.exam = buildExam(card); CT.track('exam_start', { exam_card: card.name }); }
    V.reveal = { frontal: S.exam.svDone ? 1 : 0, lateral: S.exam.svDone ? 1 : 0 }; V.showRange = null;
    CT.goStep('plan');
  });

  /* ---------------- side panel ---------------- */
  function itemTitle(it) {
    if (it.type === 'surview') return 'Surview, ' + it.mode[0].toUpperCase() + it.mode.slice(1);
    if (it.type === 'heli') return it.label;
    return it.idx + ' ' + CT.reconLabel(it);
  }
  function itemDone(it) { const e = S.exam; return it.type === 'surview' ? e.svDone : it.type === 'heli' ? e.hDone : e.reconDone; }
  function renderSide() {
    const e = S.exam; if (!e) return;
    const p = S.patient;
    $('#ptBadge').innerHTML = '';
    $('#ptBadge').append(el('div', { text: CT.patientName(p) }), el('div', { style: { color: '#33415c', fontWeight: 400 }, text: (p.id || '') + '  ' + (CT.POSITIONS.find(x => x.id === p.pos) || {}).id }));
    $('#ecName').textContent = e.card.name;
    const ul = $('#scanList'); ul.replaceChildren();
    let n = 0;
    const recs = e.items.filter(i => i.type === 'recon');
    e.items.forEach(it => {
      const sub = it.type === 'recon';
      if (!sub) n++;
      const grp = it.type === 'heli' ? 'g g0' + (recs.length ? '' : ' g9') : sub ? 'g' + (it === recs[recs.length - 1] ? ' g9' : '') : '';
      ul.append(el('li', {
        class: grp + ' ' + (sub ? 'sub ' : '') + (e.sel === it.key ? 'sel ' : '') + (itemDone(it) ? 'done' : ''), title: itemTitle(it),
        onclick: () => { e.sel = it.key; CT.changed(); }
      }, sub ? null : el('span', { class: 'ix', text: String(n) }), el('span', { class: 'ico', text: '' }), el('span', { text: itemTitle(it) })));
    });
    renderParams();
    const pend = pendingScan();
    const go = $('#goBtn');
    go.disabled = S.busy || (!pend && !V.armed);
    go.textContent = V.armed ? 'Cancel' : 'Go';
    go.classList.toggle('armed', !!pend && !V.armed && !S.busy);
    $('#startScan').disabled = !V.armed || S.busy;
    $('#startScan').classList.toggle('armed', !!V.armed && !S.busy);
  }
  function pendingScan() { const e = S.exam; if (!e) return null; if (!e.svDone) return CT.item('sv'); if (CT.item('h') && !e.hDone) return CT.item('h'); return null; }

  /* ---------------- parameter widgets ---------------- */
  CT.selectField = function (id, options, value, onchange, disabled, fmt) {
    const s = el('select', { class: 'fld', id, disabled }, ...options.map(o => el('option', { value: o, text: fmt ? fmt(o) : o, selected: String(o) === String(value) })));
    if (!options.map(String).includes(String(value))) s.prepend(el('option', { value, text: fmt ? fmt(value) : value, selected: true }));
    s.addEventListener('change', () => { onchange(s.value); CT.changed(); });
    return s;
  };
  CT.numField = function (id, value, onchange, disabled, w) {
    const i = el('input', { class: 'fld num', id, value, disabled, inputmode: 'decimal', style: w ? { width: w } : null });
    i.addEventListener('change', () => { const v = parseFloat(i.value); if (!isNaN(v)) onchange(v); CT.changed(); });
    return i;
  };
  const row = (label, ...c) => el('div', { class: c.length > 1 ? 'sprow' : 'sprow one' }, el('span', { text: label }), ...c);
  const MAS = [50, 100, 150, 200, 250, 280, 300, 350, 400, 450, 500];
  function renderParams() {
    const e = S.exam, it = CT.item(e.sel), body = $('#spBody'); body.replaceChildren();
    const lock = itemDone(it) || S.busy;
    if (it.type === 'surview') {
      const rad = m => el('label', { class: 'chk' }, el('input', { type: 'radio', name: 'svMode', checked: it.mode === m, disabled: lock, onchange: () => { it.mode = m; CT.changed(); } }), m[0].toUpperCase() + m.slice(1));
      const offF = lock || it.mode === 'lateral', offL = lock || it.mode === 'frontal';
      const two = (label, mk) => row(label, mk('F', offF), mk('L', offL));
      body.append(el('div', { class: 'sprow' }, rad('dual'), rad('frontal'), rad('lateral')),
        two('Start', (c, d) => CT.numField('spStart' + c, it.start, v => { it.start = v; }, d)),
        two('Length (Z)', (c, d) => CT.numField('spLen' + c, it.length, v => { it.length = CT.clamp(v, 50, 214); }, d)),
        two('kV', (c, d) => CT.selectField('spKv' + c, [80, 100, 120], it.kv, v => { it.kv = +v; }, d)),
        two('mA', (c, d) => CT.selectField('spMa' + c, [20, 30, 50], it.ma, v => { it.ma = +v; }, d)),
        el('div', { class: 'sprow' }, el('span', { text: 'Direction' }), ...['in', 'out'].map(d => el('label', { class: 'chk' }, el('input', { type: 'radio', name: 'svDir', checked: it.dir === d, disabled: lock, onchange: () => { it.dir = d; CT.changed(); } }), d === 'in' ? 'In' : 'Out'))));
    } else if (it.type === 'heli') {
      body.append(
        row('kV', CT.selectField('spKv', [80, 100, 120, 140], it.kv, v => { it.kv = +v; }, lock)),
        row('mAs', CT.selectField('spMas', MAS, it.mas, v => { it.mas = +v; }, lock)),
        row('Scan Time', el('input', { class: 'fld num', readonly: true, value: CT.num(CT.dose.heliTime(it), 1) }), el('span', { class: 'unit', text: 'sec' })),
        el('div', { class: 'spinfo num', html: `CTDIvol: ${CT.num(CT.dose.heliCTDI(it), 1)} mGy<br>DLP: ${CT.num(CT.dose.heliDLP(it), 0)} mGy*cm<br>Length: ${CT.num(CT.dose.heliLen(it), 1)} mm` }));
    } else {
      const h = CT.item('h'), sizes = [0.67, 0.8, 1, 1.5, 2, 3, 5];
      body.append(
        row('Thickness', CT.selectField('spTh', sizes, it.thick, v => { it.thick = +v; if (it.inc > it.thick) it.inc = it.thick; }, lock, CT.num)),
        row('Increment', CT.selectField('spInc', sizes, it.inc, v => { it.inc = +v; }, lock, CT.num)),
        row('Filter', CT.selectField('spFilt', CT.FILTERS, it.filter, v => { it.filter = v; }, lock)),
        row('Matrix', CT.selectField('spMat', [512, 768, 1024], it.matrix, v => { it.matrix = +v; }, lock)),
        el('div', { class: 'spinfo num', html: `No. of Images: ${CT.dose.nImages(it, h)}<br>Window: C ${it.wc}  W ${it.ww}` }));
    }
  }

  /* ---------------- viewports ---------------- */
  const vpF = () => $('#vpF canvas'), vpL = () => $('#vpL canvas');
  let baseImg = null;
  function scoutCanvas(view) {
    baseImg = baseImg || {};
    const key = view + V.wc + '_' + V.ww;
    if (baseImg[key]) return baseImg[key];
    const s = CT.Phantom.scouts()[view === 'frontal' ? 'fro' : 'lat'];
    const cv = el('canvas', { width: s.w, height: s.h }), g = cv.getContext('2d'), img = g.createImageData(s.w, s.h);
    const lo = V.wc - V.ww / 2;
    for (let n = 0; n < s.g.length; n++) {
      const b = Math.pow(CT.clamp((s.g[n] - 0.12) / 0.88, 0, 1), 1.7) * 255;
      const v = CT.clamp((b - lo) / V.ww * 255, 0, 255);
      img.data[n * 4] = img.data[n * 4 + 1] = img.data[n * 4 + 2] = v; img.data[n * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return (baseImg[key] = { cv, s });
  }
  /* world (u, z) <-> canvas mapping shared by both views */
  function xf(cv) {
    const e = S.exam, live = !!e && (e.svDone || V.reveal.frontal > 0 || V.reveal.lateral > 0);
    const k = (live ? Math.min(cv.width / 280, cv.height / 222) : cv.height / 950) * V.zoom;
    return { k, live, cx: cv.width / 2 + V.panX * cv.width, cy: cv.height / 2 + V.panY * cv.height, z0: -90 };
  }
  const toC = (t, u, z) => [t.cx + u * t.k, t.cy - (z - t.z0) * t.k];
  const toW = (t, x, y) => [(x - t.cx) / t.k, t.z0 - (y - t.cy) / t.k];

  function drawVp(cv, view) {
    CT.fitCanvas(cv);
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, dpr = devicePixelRatio || 1;
    g.fillStyle = '#0d1427'; g.fillRect(0, 0, W, H);
    const e = S.exam, t = xf(cv), sv = CT.item('sv');
    const acquired = e && (e.svDone || S.busy) && sv && CT.dose.svViews(sv).includes(view);
    const rev = V.reveal[view];
    if (acquired && rev > 0) {
      const { cv: src, s } = scoutCanvas(view);
      const zTop = Math.min(s.z1, sv.start), zBot = Math.max(s.z1 - s.h * s.dz, sv.start - sv.length);
      const zCut = zTop - (zTop - zBot) * rev;
      const sy0 = (s.z1 - zTop) / s.dz, sy1 = (s.z1 - zCut) / s.dz;
      const [x0, y0] = toC(t, s.u0, zTop), [x1, y1] = toC(t, s.u0 + s.w * s.du, zCut);
      g.imageSmoothingEnabled = true;
      g.drawImage(src, 0, sy0, s.w, Math.max(1, sy1 - sy0), x0, y0, x1 - x0, y1 - y0);
      // orientation letters
      g.fillStyle = '#ffb547'; g.font = `${12 * dpr}px Noto Sans, sans-serif`;
      g.fillText(view === 'frontal' ? 'R' : 'A', 8 * dpr, H / 2); g.fillText('F', W / 2, H - 8 * dpr);
    }
    // ruler (10 cm)
    const rmm = t.live ? 100 : 300, rl = rmm * t.k, rx = W - 16 * dpr, ry = H / 2 - rl / 2;
    g.strokeStyle = '#ffb547'; g.lineWidth = 1 * dpr; g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx, ry + rl);
    for (let i = 0; i <= 10; i++) { const y = ry + i * rl / 10, l = (i % 5 ? 4 : 8) * dpr; g.moveTo(rx, y); g.lineTo(rx - l, y); }
    g.stroke(); g.fillStyle = '#ffb547'; g.font = `${11 * dpr}px Noto Sans, sans-serif`; g.textAlign = 'right'; g.fillText(rmm / 10 + ' cm', rx - 4 * dpr, ry + rl + 14 * dpr); g.textAlign = 'left';
    if (!e) return;
    // planning box of the helical scan
    const h = CT.item('h');
    if (h && e.svDone && CT.dose.svViews(sv).includes(view)) {
      const sel = e.sel !== 'sv';
      const [bx0, by0] = toC(t, -h.fov / 2, h.start), [bx1, by1] = toC(t, h.fov / 2, h.end);
      g.strokeStyle = sel ? '#ffd257' : '#e8eefb'; g.lineWidth = (sel ? 2 : 1.2) * dpr;
      g.setLineDash([]); g.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
      g.setLineDash([5 * dpr, 4 * dpr]); g.beginPath(); g.moveTo((bx0 + bx1) / 2, by0); g.lineTo((bx0 + bx1) / 2, by1); g.stroke(); g.setLineDash([]);
      if (sel && !e.hDone) { g.fillStyle = '#ffd257'; [by0, by1].forEach(y => { g.fillRect((bx0 + bx1) / 2 - 7 * dpr, y - 4 * dpr, 14 * dpr, 8 * dpr); }); }
      g.fillStyle = sel ? '#ffd257' : '#e8eefb'; g.font = `bold ${12 * dpr}px Noto Sans, sans-serif`; g.fillText('2', bx0 + 4 * dpr, by0 + 14 * dpr);
      g.font = `${10.5 * dpr}px Noto Sans, sans-serif`;
      g.fillText(CT.num(h.start, 1) + ' mm', bx1 + 4 * dpr, by0 + 4 * dpr); g.fillText(CT.num(h.end, 1) + ' mm', bx1 + 4 * dpr, by1 + 4 * dpr);
      if (V.scanZ != null) { const [, sy] = toC(t, 0, V.scanZ); g.strokeStyle = '#ff5b5b'; g.lineWidth = 2 * dpr; g.beginPath(); g.moveTo(bx0, sy); g.lineTo(bx1, sy); g.stroke(); }
    }
  }
  CT.drawPlan = function () {
    if ($('#scr-plan').hidden) return;
    drawVp(vpF(), 'frontal'); drawVp(vpL(), 'lateral'); drawCouch();
    const sv = CT.item('sv');
    $('#vpFLab').textContent = S.exam && S.exam.svDone && sv && !CT.dose.svViews(sv).includes('frontal') ? 'Frontal (not acquired)' : '';
    $('#vpLLab').textContent = S.exam && S.exam.svDone && sv && !CT.dose.svViews(sv).includes('lateral') ? 'Lateral (not acquired)' : '';
    $$('#planVps .zz').forEach(n => { n.textContent = V.zoom.toFixed(2); });
    $$('#planVps .cc').forEach(n => { n.textContent = Math.round(V.wc); });
    $$('#planVps .ww').forEach(n => { n.textContent = Math.round(V.ww); });
  };

  /* ---------------- couch / scan timeline ---------------- */
  /* scan timeline: one block per scan in acquisition order, width follows scan time (as on the console) */
  function drawCouch() {
    const cv = $('#couch'); CT.fitCanvas(cv);
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, dpr = devicePixelRatio || 1;
    g.clearRect(0, 0, W, H);
    const mid = H * 0.55;
    g.strokeStyle = '#e9f0ff'; g.lineWidth = 1.2 * dpr; g.setLineDash([7 * dpr, 6 * dpr]);
    g.beginPath(); g.moveTo(0, mid); g.lineTo(W, mid); g.stroke(); g.setLineDash([]);
    const e = S.exam; V.blocks = []; if (!e) return;
    const pxs = W / 34; let x = W * 0.05;
    const block = (it, secs, y, label, parts) => {
      const w = Math.max(60 * dpr, secs * pxs), h = 15 * dpr, sel = e.sel === it.key || (it.type === 'heli' && e.sel.startsWith('r'));
      g.lineWidth = (sel ? 2.2 : 1.4) * dpr; g.strokeStyle = sel ? '#ff9f2e' : '#f4f7ff';
      g.fillStyle = itemDone(it) ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.06)';
      g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); g.stroke();
      for (let i = 1; i < parts; i++) { g.beginPath(); g.moveTo(x + w * i / parts, y + 2 * dpr); g.lineTo(x + w * i / parts, y + h - 2 * dpr); g.stroke(); }
      g.fillStyle = '#fff'; g.font = `bold ${10 * dpr}px Noto Sans, sans-serif`; g.fillText(label, x + 8 * dpr, y + 11 * dpr);
      V.blocks.push({ key: it.key, x0: x, x1: x + w, y0: y, y1: y + h });
      x += w + 16 * dpr;
    };
    const sv = CT.item('sv'), h = CT.item('h'), nv = CT.dose.svViews(sv).length;
    block(sv, 2 * nv, mid - 22 * dpr, '1', nv);
    if (h) block(h, CT.dose.heliTime(h), mid + 6 * dpr, '2', 1);
  }

  /* ---------------- range box (Start / End / Length / Direction) ---------------- */
  function renderRange() {
    const box = $('#rangeBox'), e = S.exam;
    if (!e || $('#scr-plan').hidden || !V.showRange) { box.hidden = true; return; }
    const t = CT.item(V.showRange);
    const lock = itemDone(t) || S.busy || (t.type === 'heli' && !e.svDone);
    box.replaceChildren();
    const mm = el('span', { text: 'mm' });
    if (t.type === 'surview') {
      box.append(el('span', { text: 'Start:' }), CT.numField('rbStart', t.start, v => { t.start = v; }, lock), mm,
        el('span', { text: 'Length (Z):' }), CT.numField('rbLen', t.length, v => { t.length = CT.clamp(v, 50, 214); }, lock), el('span', { text: 'mm' }));
    } else {
      box.append(el('span', { text: 'Start:' }), CT.numField('rbStart', t.start, v => { t.start = v; e.moved = true; }, lock), mm,
        el('span', { text: 'End:' }), CT.numField('rbEnd', t.end, v => { t.end = v; e.moved = true; }, lock), el('span', { text: 'mm' }),
        el('span', { text: 'Length (Z):' }), el('input', { class: 'fld num', readonly: true, value: CT.num(CT.dose.heliLen(t), 1) }), el('span', { text: 'mm' }));
    }
    box.append(el('span', { text: 'Direction:' }), ...['in', 'out'].map(d => el('label', { class: 'chk' }, el('input', { type: 'radio', name: 'rbDir', checked: t.dir === d, disabled: lock, onchange: () => { t.dir = d; CT.changed(); } }), d === 'in' ? 'In' : 'Out')));
    box.hidden = false;
  }

  /* ---------------- interaction on scouts ---------------- */
  function bindVp(cv) {
    let drag = null;
    cv.addEventListener('pointerdown', ev => {
      const e = S.exam; if (!e) return;
      const p = CT.ptr(cv, ev), t = xf(cv);
      if (V.tool === 'zoom' || V.tool === 'wl') { drag = { mode: V.tool, x: p.x, y: p.y, zoom: V.zoom, wc: V.wc, ww: V.ww }; cv.setPointerCapture(ev.pointerId); return; }
      const h = CT.item('h'); if (!h || !e.svDone || e.hDone || S.busy) return;
      if (e.sel === 'sv') { e.sel = 'h'; CT.changed(); }
      const [, yS] = toC(t, 0, h.start), [, yE] = toC(t, 0, h.end), tol = 12 * (devicePixelRatio || 1);
      const [, z] = toW(t, p.x, p.y);
      let mode = null;
      if (Math.abs(p.y - yS) < tol) mode = 'start'; else if (Math.abs(p.y - yE) < tol) mode = 'end';
      else if (z < h.start && z > h.end) mode = 'move';
      if (!mode) return;
      drag = { mode, z, s: h.start, en: h.end }; cv.setPointerCapture(ev.pointerId);
    });
    cv.addEventListener('pointermove', ev => {
      if (!drag) return;
      const p = CT.ptr(cv, ev), t = xf(cv), h = CT.item('h');
      if (drag.mode === 'zoom') { V.zoom = CT.clamp(drag.zoom * Math.exp(-(p.y - drag.y) / 200), 0.5, 4); return CT.drawPlan(); }
      if (drag.mode === 'wl') { V.ww = CT.clamp(drag.ww + (p.x - drag.x) * 0.6, 10, 400); V.wc = CT.clamp(drag.wc - (p.y - drag.y) * 0.4, 0, 255); baseImg = null; return CT.drawPlan(); }
      const [, z] = toW(t, p.x, p.y), r = v => Math.round(v * 2) / 2, top = 10, bot = -200;
      if (drag.mode === 'start') h.start = r(CT.clamp(z, h.end + 5, top));
      else if (drag.mode === 'end') h.end = r(CT.clamp(z, bot, h.start - 5));
      else { let d = z - drag.z; d = CT.clamp(d, bot - drag.en, top - drag.s); h.start = r(drag.s + d); h.end = r(drag.en + d); }
      S.exam.moved = true;
      CT.drawPlan(); renderRange(); renderParams();
    });
    const up = () => { if (drag) { drag = null; CT.changed(); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }

  /* ---------------- scanning ---------------- */
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
  function progress(frac, text) {
    const pb = $('#progress'); if (frac == null) { pb.hidden = true; return; }
    pb.hidden = false; pb.querySelector('i').style.width = (frac * 100).toFixed(1) + '%'; pb.querySelector('span').textContent = text;
  }
  function arm() {
    const it = pendingScan(); if (!it) return;
    if (it.type === 'heli' && !S.exam.moved) CT.toast('Tip: check the scan range on the surview before scanning.');
    V.armed = it.key; S.exam.sel = it.key; V.showRange = null;
    CT.status('Press Start Scan', false);
    CT.changed();
    if (it.type === 'surview') setTimeout(() => CT.Phantom.scouts(), 30); // prepare the projections while waiting
  }
  async function startScan() {
    const e = S.exam, it = CT.item(V.armed); if (!it) return;
    V.armed = null; S.busy = true; S.step = 'acq'; CT.renderTabs(); CT.changed();
    if (it.type === 'surview') {
      CT.Phantom.scouts();
      const views = CT.dose.svViews(it);
      CT.status('X-Ray On', true);
      for (const vw of views) {
        const t0 = performance.now(), dur = 1900;
        for (;;) { const f = Math.min(1, (performance.now() - t0) / dur); V.reveal[vw] = f; progress((views.indexOf(vw) + f) / views.length, `Surview ${vw[0].toUpperCase() + vw.slice(1)}  ${Math.round(f * 100)}%`); CT.drawPlan(); if (f >= 1) break; await nextFrame(); }
      }
      e.svDone = true; e.svTime = new Date(); CT.track('surview_done', { exam_card: e.card.name }); e.sel = CT.item('h') ? 'h' : 'sv';
      e.series.push({ num: 100, kind: 'scout', label: 'Surview', views, n: views.length, item: it });
      CT.status(CT.item('h') ? 'Surview completed. Plan the scan range.' : 'Surview completed.', false);
    } else {
      const T = CT.dose.heliTime(it), dur = CT.clamp(T * 450, 2500, 7000), t0 = performance.now();
      CT.status('X-Ray On', true);
      for (;;) {
        const f = Math.min(1, (performance.now() - t0) / dur);
        V.scanZ = it.start + (it.end - it.start) * f;
        progress(f, `${it.label}  ${CT.num(T * f, 1)} / ${CT.num(T, 1)} s`); CT.drawPlan();
        if (f >= 1) break; await nextFrame();
      }
      V.scanZ = null; e.hDone = true; e.hTime = new Date();
      CT.status('Reconstructing images...', false);
      for (const r of e.items.filter(i => i.type === 'recon')) {
        const ser = CT.makeSeries(e, r, it);
        for (let i = 0; i < ser.n; i++) {
          ser.get(i);
          if (i % 2 === 0 || i === ser.n - 1) { progress((i + 1) / ser.n, `Recon ${r.idx} ${CT.reconLabel(r)}:  ${i + 1} / ${ser.n}`); await sleep(0); }
        }
        e.series.push(ser);
      }
      e.reconDone = true; CT.track('scan_done', { exam_card: e.card.name });
      CT.status('Exam completed. Review the images or End Exam.', false);
      CT.toast('Reconstruction finished. Open the View tab to review the images.');
    }
    progress(null); S.busy = false; S.step = 'plan';
    CT.renderTabs(); CT.changed();
  }

  /* image series built from the phantom (lazy per image, cached as Int16) */
  CT.makeSeries = function (e, r, h) {
    const axial = r.orient === 'axial';
    const zTop = Math.max(h.start, h.end), zBot = Math.min(h.start, h.end);
    const n = CT.dose.nImages(r, h);
    const pos = [];
    for (let i = 0; i < n; i++) {
      if (axial) pos.push(r.resultDir === 'Head to feet' ? zTop - r.thick / 2 - i * r.inc : zBot + r.thick / 2 + i * r.inc);
      else pos.push(-CT.dose.coronalSpan / 2 + 3 + i * r.inc);
    }
    const opts = { W: 512, fov: h.fov, thick: r.thick, mas: h.mas, kv: h.kv, filter: r.filter };
    const cache = new Array(n);
    return {
      num: 200 + parseInt(r.idx.split('.')[1], 10), kind: axial ? 'axial' : 'coronal', label: CT.reconLabel(r), desc: h.label,
      n, pos, zTop, zBot, r: Object.assign({}, r), h: Object.assign({}, h), fov: h.fov, examUid: e.uid,
      get(i) {
        i = CT.clamp(i, 0, n - 1);
        if (!cache[i]) {
          const z = pos[i];
          const im = axial ? CT.Phantom.axial(z, opts) : CT.Phantom.coronal(z, zTop, zBot, opts);
          cache[i] = { hu: Int16Array.from(im.hu, v => CT.clamp(Math.round(v), -1024, 3071)), W: im.W, H: im.H, pxmm: im.pxmm };
        }
        return cache[i];
      }
    };
  };

  /* ---------------- Show All dialog ---------------- */
  function showAll(openKey) {
    const e = S.exam;
    const body = el('div');
    const draw = (key) => {
      body.replaceChildren();
      const ovSel = el('div', { class: 'ovsel' }, el('b', { text: 'Overview' }), el('select', { class: 'fld', id: 'ovMode', style: { width: '200px' } }, el('option', { text: 'All Parameters' })));
      body.append(ovSel);
      if (!key) {
        const tb = el('table', { class: 'grid ovtable' }, el('tr', null, ...['', '', 'Dose', 'Time', 'DLP', 'Orientation', 'Thickness', 'Increment', 'Filter'].map(t => el('th', { text: t }))));
        let n = 0;
        e.items.forEach(it => {
          const plus = el('button', { class: 'plus', text: '+', title: 'Show details', onclick: () => draw(it.key) });
          if (it.type === 'surview') {
            n++;
            CT.dose.svViews(it).forEach((v, vi) => tb.append(el('tr', null, el('td', { class: 'ix', text: vi ? '' : String(n) }), el('td', null, vi ? el('span', { style: { display: 'inline-block', width: '16px' } }) : plus, ' Surview, ' + v[0].toUpperCase() + v.slice(1)), el('td', { text: `${it.ma} mA, ${it.kv} kV` }), el('td', { class: 'num', text: '2' }), el('td', { class: 'num', text: CT.num(CT.dose.svViewDLP(it), 1) }), el('td'), el('td'), el('td'), el('td'))));
          } else if (it.type === 'heli') {
            n++;
            tb.append(el('tr', null, el('td', { class: 'ix', text: String(n) }), el('td', null, plus, ' ' + it.label), el('td', { text: `${it.mas} mAs, ${it.kv} kV` }), el('td', { class: 'num', text: CT.num(CT.dose.heliTime(it), 1) }), el('td', { class: 'num', text: CT.num(CT.dose.heliDLP(it), 0) }), el('td'), el('td'), el('td'), el('td')));
          } else {
            tb.append(el('tr', { class: e.sel === it.key ? 'cur' : '' }, el('td'), el('td', null, plus, ' ' + it.idx + ' ' + CT.reconLabel(it)), el('td'), el('td'), el('td'), el('td', null, el('span', { class: 'ori' + (it.orient === 'axial' ? '' : ' cor'), title: it.orient === 'axial' ? 'Axial' : 'Coronal' })), el('td', { class: 'num', text: CT.num(it.thick) }), el('td', { class: 'num', text: CT.num(it.inc) }), el('td', { text: it.filter })));
          }
        });
        body.append(el('div', { class: 'tablewrap' }, tb));
      } else body.append(detail(CT.item(key), () => draw(null)));
    };
    draw(openKey || null);
    CT.modal(CT.window(e.card.name + ' - Show All', body, [el('button', { class: 'btn', text: 'Save As...', onclick: () => CT.toast('Saving exam cards is disabled in the trainer.') }), el('button', { class: 'btn', text: 'Close', onclick: CT.closeModal })], 'saw'));
  }
  function detail(it, back) {
    const lock = itemDone(it) || S.busy, rd = () => { CT.changed(); refresh(); };
    const wrap = el('div');
    const refresh = () => {
      wrap.replaceChildren();
      const sec = (title, grid) => el('div', { class: 'dsec' }, el('div', { class: 'group-h', text: title }), grid);
      const g3 = (...rows) => el('div', { class: 'dgrid' }, ...rows.flat());
      const g2 = (...rows) => el('div', { class: 'dgrid two' }, ...rows.flat());
      const L = t => el('span', { text: t });
      const head = el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' } }, el('button', { class: 'plus', text: '−', title: 'Back to overview', onclick: back }), el('b', { text: it.type === 'recon' ? it.idx + ' ' + CT.reconLabel(it) : it.type === 'heli' ? '2 ' + it.label : '1 Surview, ' + it.mode[0].toUpperCase() + it.mode.slice(1) }));
      wrap.append(head);
      const distribution = sec('Distribution', g2(el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: it.autoStorage !== false, disabled: lock, onchange: ev => { it.autoStorage = ev.target.checked; } }), 'Auto Storage'), el('button', { class: 'btn', text: 'Local', disabled: true }),
        el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: !!it.autoFilm, disabled: lock, onchange: ev => { it.autoFilm = ev.target.checked; } }), 'Auto Film'), el('button', { class: 'btn', text: 'Auto Film Parameters', disabled: true })));
      if (it.type === 'surview') {
        const offF = lock || it.mode === 'lateral', offL = lock || it.mode === 'frontal';
        const two = (mk) => [mk('F', offF), mk('L', offL)];
        const rad = m => el('label', { class: 'chk' }, el('input', { type: 'radio', name: 'dMode', checked: it.mode === m, disabled: lock, onchange: () => { it.mode = m; rd(); } }), m[0].toUpperCase() + m.slice(1));
        const left = el('div', { style: { display: 'grid', gap: '10px' } },
          sec('General', g3(L('Label'), el('select', { class: 'fld', disabled: lock }, el('option', { text: '' })), L(''),
            rad('dual'), rad('frontal'), rad('lateral'),
            L('Start:'), ...two((c, d) => CT.numField('dStart' + c, it.start, v => { it.start = v; rd(); }, d)),
            L('End:'), ...two((c, d) => el('input', { class: 'fld num', readonly: true, disabled: d, value: CT.num(it.start - it.length, 1) })),
            L('Length (Z):'), ...two((c, d) => CT.numField('dLen' + c, it.length, v => { it.length = CT.clamp(v, 50, 214); rd(); }, d)),
            L('kV:'), ...two((c, d) => CT.selectField('dKv' + c, [80, 100, 120], it.kv, v => { it.kv = +v; refresh(); }, d)),
            L('mA:'), ...two((c, d) => CT.selectField('dMa' + c, [20, 30, 50], it.ma, v => { it.ma = +v; refresh(); }, d)),
            L('Scan Time:'), ...two(() => el('input', { class: 'fld num', disabled: true, value: '' })),
            L('Windowing:'), ...two((c, d) => el('select', { class: 'fld', disabled: d }, el('option', { text: 'Automatic' }))),
            L(''), ...two(() => el('span', { class: 'num', text: `C ${it.wc}  W ${it.ww}` })),
            L('Field of View:'), ...two((c, d) => CT.selectField('dFov' + c, [250, 350, 500], it.fov, v => { it.fov = +v; }, d)),
            el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: it.autoVoice, disabled: lock, onchange: ev => { it.autoVoice = ev.target.checked; } }), 'Auto Voice'), CT.selectField('dVoice', ['None', "Don't move", 'Breath hold'], it.voice, v => { it.voice = v; }, lock), L(''),
            L('Direction:'), ...['in', 'out'].map(d => el('label', { class: 'chk' }, el('input', { type: 'radio', name: 'dDir', checked: it.dir === d, disabled: lock, onchange: () => { it.dir = d; rd(); } }), d === 'in' ? 'In' : 'Out')))));
        const right = el('div', { style: { display: 'grid', gap: '10px', alignContent: 'start' } }, distribution,
          sec('Dose Management', el('div', { class: 'dose' }, el('span', null, 'CTDIvol: ', el('b', { text: CT.num(CT.dose.svCTDI(it), 2) + ' mGy' })), el('span', null, 'DLP: ', el('b', { text: CT.num(CT.dose.svDLP(it), 1) + ' mGy*cm' })))));
        wrap.append(el('div', { class: 'detail' }, left, right));
      } else if (it.type === 'heli') {
        const left = sec('General', g3(
          L('Scan Type'), el('input', { class: 'fld', readonly: true, value: 'Helical' }), L(''),
          L('Start'), CT.numField('dHs', it.start, v => { it.start = v; rd(); }, lock), L('mm'),
          L('End'), CT.numField('dHe', it.end, v => { it.end = v; rd(); }, lock), L('mm'),
          L('Length (Z)'), el('input', { class: 'fld num', readonly: true, value: CT.num(CT.dose.heliLen(it), 1) }), L('mm'),
          L('kV'), CT.selectField('dHkv', [80, 100, 120, 140], it.kv, v => { it.kv = +v; refresh(); }, lock), L(''),
          L('mAs'), CT.selectField('dHmas', MAS, it.mas, v => { it.mas = +v; refresh(); }, lock), L(''),
          L('Collimation'), CT.selectField('dColl', Object.keys(CT.COLLS), it.coll, v => { it.coll = v; refresh(); }, lock), L(''),
          L('Pitch'), CT.selectField('dPitch', CT.PITCHES, it.pitch, v => { it.pitch = +v; refresh(); }, lock), L(''),
          L('Rotation Time'), CT.selectField('dRot', CT.ROTS, it.rot, v => { it.rot = +v; refresh(); }, lock, CT.num), L('sec'),
          L('Scan Time'), el('input', { class: 'fld num', readonly: true, value: CT.num(CT.dose.heliTime(it), 1) }), L('sec'),
          L('Field of View'), CT.selectField('dHfov', [150, 200, 250, 300, 350, 500], it.fov, v => { it.fov = +v; rd(); }, lock), L('mm'),
          L('Gantry Tilt'), el('input', { class: 'fld num', readonly: true, value: '0' }), L('°'),
          el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: it.autoVoice, disabled: lock, onchange: ev => { it.autoVoice = ev.target.checked; } }), 'Auto Voice'), CT.selectField('dHvoice', ['None', "Don't move", 'Breath hold'], it.voice, v => { it.voice = v; }, lock), L('')));
        const right = el('div', { style: { display: 'grid', gap: '10px', alignContent: 'start' } }, distribution,
          sec('Dose Management', el('div', { class: 'dose' }, el('span', null, 'CTDIvol: ', el('b', { text: CT.num(CT.dose.heliCTDI(it), 1) + ' mGy' })), el('span', null, 'DLP: ', el('b', { text: CT.num(CT.dose.heliDLP(it), 0) + ' mGy*cm' })))));
        wrap.append(el('div', { class: 'detail' }, left, right));
      } else {
        const h = CT.item('h'), sizes = [0.67, 0.8, 1, 1.5, 2, 3, 5];
        const ori = el('div', { class: 'oricons' }, ...[['axial', 'AX'], ['coronal', 'COR'], ['sagittal', 'SAG']].map(([o, t]) => el('button', { class: it.orient === o ? 'on' : '', text: t, disabled: lock || o === 'sagittal', title: o, onclick: () => { it.orient = o; it.prefix = o === 'coronal' ? 'Cor ' : ''; rd(); } })));
        const left = el('div', { style: { display: 'grid', gap: '10px', alignContent: 'start' } },
          sec('General', g3(
            L('Label'), el('input', { class: 'fld', value: it.userLabel, placeholder: CT.reconLabel(Object.assign({}, it, { userLabel: '' })), disabled: lock, onchange: ev => { it.userLabel = ev.target.value; rd(); } }), L(''),
            L('Orientation'), ori, L(''),
            L('Thickness'), CT.selectField('dTh', sizes, it.thick, v => { it.thick = +v; if (it.inc > it.thick) it.inc = it.thick; rd(); }, lock, CT.num), L('mm'),
            L('Increment'), CT.selectField('dInc', sizes, it.inc, v => { it.inc = +v; rd(); }, lock, CT.num), L('mm'),
            L('No. of Images'), el('input', { class: 'fld num', readonly: true, value: CT.dose.nImages(it, h) }), L(''),
            L('Procedure'), el('input', { class: 'fld', readonly: true, value: it.procedure }), L(''),
            L('Result Direction'), CT.selectField('dDir2', ['Feet to head', 'Head to feet'], it.resultDir, v => { it.resultDir = v; }, lock), L(''),
            el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: it.omar, disabled: lock, onchange: ev => { it.omar = ev.target.checked; } }), 'O-MAR'), L(''), L(''),
            el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: it.review, disabled: lock, onchange: ev => { it.review = ev.target.checked; } }), 'Review Before Save'), L(''), L('')
          )),
          sec('Distribution', g2(el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: it.autoStorage, disabled: lock, onchange: ev => { it.autoStorage = ev.target.checked; } }), 'Auto Storage'), el('button', { class: 'btn', text: 'Local', disabled: true }),
            el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: it.autoFilm, disabled: lock, onchange: ev => { it.autoFilm = ev.target.checked; } }), 'Auto Film'), el('button', { class: 'btn', text: 'Auto Film Parameters', disabled: true }),
            L('Auto Launch'), CT.selectField('dLaunch', ['None', 'MPR', '3D'], it.autoLaunch, v => { it.autoLaunch = v; }, lock),
            el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: it.merge, disabled: lock, onchange: ev => { it.merge = ev.target.checked; } }), 'Merge Series'), L(''))));
        const right = sec('Reconstruction', g3(
          L('Recon Mode'), CT.selectField('dRm', ['Standard', 'iDose 2', 'iDose 4'], it.recMode, v => { it.recMode = v; }, lock), L(''),
          L(''), el('button', { class: 'btn', text: 'Apply to All Results', disabled: lock, onclick: () => { S.exam.items.filter(x => x.type === 'recon' && x !== it).forEach(x => { x.filter = it.filter; x.wc = it.wc; x.ww = it.ww; x.matrix = it.matrix; }); CT.toast('Filter, window and matrix copied to all results.'); rd(); } }), L(''),
          L('Filter'), CT.selectField('dF', CT.FILTERS, it.filter, v => { it.filter = v; }, lock), L(''),
          L('Enhancement'), CT.selectField('dEn', ['0.00', '0.50', '1.00', '2.00'], (+it.enh || 0).toFixed(2), v => { it.enh = +v; }, lock), L(''),
          L('Windowing'), CT.selectField('dWt', ['Type In', 'Temporal Bone', 'Brain', 'Bone'], it.winType, v => { it.winType = v; const m = { 'Temporal Bone': [600, 4095], Brain: [40, 80], Bone: [500, 2000] }[v]; if (m) { it.wc = m[0]; it.ww = m[1]; } refresh(); }, lock), L(''),
          L('C / W'), CT.numField('dWc', it.wc, v => { it.wc = v; it.winType = 'Type In'; }, lock), CT.numField('dWw', it.ww, v => { it.ww = Math.max(1, v); it.winType = 'Type In'; }, lock),
          L('Render Mode'), CT.selectField('dRmode', ['Average', 'MIP', 'MinIP'], it.render, v => { it.render = v; }, lock), L(''),
          L('Matrix'), CT.selectField('dMx', [512, 768, 1024], it.matrix, v => { it.matrix = +v; }, lock), L('')));
        wrap.append(el('div', { class: 'detail' }, left, right));
      }
    };
    refresh();
    return wrap;
  }

  /* ---------------- init ---------------- */
  CT.on('init', () => {
    bindVp(vpF()); bindVp(vpL());
    $('#goBtn').onclick = () => { if (V.armed) { V.armed = null; CT.status('Scan cancelled.'); CT.changed(); } else arm(); };
    $('#startScan').onclick = startScan;
    $('#showAllBtn').onclick = () => showAll(S.exam && S.exam.sel !== 'sv' && S.exam.sel !== 'h' ? S.exam.sel : null);
    $$('#planTools .vt').forEach(b => b.onclick = () => {
      if (b.dataset.tool === 'reset') { V.zoom = 1; V.panX = V.panY = 0; V.wc = 128; V.ww = 255; baseImg = null; return CT.drawPlan(); }
      V.tool = b.dataset.tool; $$('#planTools .vt').forEach(x => x.classList.toggle('on', x === b));
    });
    $('#couch').addEventListener('pointerdown', ev => {
      const p = CT.ptr($('#couch'), ev);
      const b = (V.blocks || []).find(b => p.x >= b.x0 - 4 && p.x <= b.x1 + 4 && p.y >= b.y0 - 6 && p.y <= b.y1 + 6);
      if (b && S.exam) { S.exam.sel = b.key; V.showRange = V.showRange === b.key ? null : b.key; CT.changed(); }
      else if (V.showRange) { V.showRange = null; CT.changed(); }
    });
    addEventListener('keydown', ev => { if (ev.code === 'Space' && V.armed && !S.busy && !$('#scr-plan').hidden && !ev.target.closest('input,select,textarea')) { ev.preventDefault(); startScan(); } });
  });
  CT.on('state', () => {
    if (!S.exam || $('#scr-plan').hidden) return;
    renderSide(); renderRange(); CT.drawPlan();
    if (S.step === 'plan' && !S.busy && !V.armed) {
      const p = pendingScan();
      CT.status(!p ? (S.exam.reconDone ? 'Exam completed. Review the images or End Exam.' : 'Surview completed.') : p.type === 'surview' ? 'Press Go to start the Surview' : 'Adjust the scan range, then press Go');
    }
  });
  CT.on('screen', id => { if (id === 'scr-plan') setTimeout(CT.changed, 0); });
  CT.on('resize', () => CT.drawPlan && CT.drawPlan());
  CT.planView = V;
})(window.CT);
