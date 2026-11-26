/* CT Console Trainer — image viewer (Review) and local directory */
(function (CT) {
  'use strict';
  const { $, $$, el } = CT;
  const S = CT.S;
  const VV = { study: null, si: 0, idx: 0, zoom: 1, panX: 0, panY: 0, wc: 600, ww: 4095, tool: 'scroll', marks: [], live: null };

  /* ---------------- studies ---------------- */
  CT.studyFromExam = function (e) {
    let st = S.studies.find(s => s.uid === e.uid);
    const snap = JSON.parse(JSON.stringify(S.patient));
    if (!st) { st = { uid: e.uid, patient: snap, card: e.card, date: e.started, series: e.series, exam: e }; S.studies.unshift(st); }
    else { st.series = e.series; st.patient = snap; }
    return st;
  };
  function demoStudy() {
    if (S.studies.some(s => s.demo)) return;
    const card = CT.card('iac');
    const h = Object.assign({ key: 'h', type: 'heli', coll: '16 x 0.625', pitch: 0.563, rot: 1, dir: 'out' }, card.heli, { start: -97, end: -143 });
    const e = { uid: 'DEMO1', card, started: new Date(Date.now() - 864e5 * 3), series: [] };
    e.series.push({ num: 100, kind: 'scout', label: 'Surview', views: ['frontal', 'lateral'], n: 2, item: { start: 10, length: 200, kv: 80, ma: 30 } });
    card.recons.forEach(r => e.series.push(CT.makeSeries(e, Object.assign({}, r, { thick: 0.67, inc: 0.67, procedure: card.proc }), h)));
    S.studies.push({ uid: e.uid, demo: true, patient: Object.assign(CT.blankPatient(), { id: 'DEMO-01', last: 'DEMO', first: 'TEMPORAL BONE', gender: 'F', y: '1990', m: '05', d: '10', acc: 'DEMO-ACC', proc: 'CT FOR TEMPORAL BONE' }), card, date: e.started, series: e.series });
  }

  /* ---------------- open / series ---------------- */
  CT.openStudy = function (st, keepView) {
    VV.study = st; S.viewing = st;
    if (!keepView) { VV.si = Math.min(1, st.series.length - 1); resetView(); }
    renderSeriesList(); draw();
  };
  function cur() { return VV.study && VV.study.series[VV.si]; }
  function resetView() {
    const s = cur(); VV.zoom = 1; VV.panX = VV.panY = 0; VV.marks = [];
    if (!s) return;
    if (s.kind === 'scout') { VV.wc = 128; VV.ww = 255; VV.idx = s.n - 1; }
    else { VV.wc = s.r.wc; VV.ww = s.r.ww; VV.idx = Math.floor(s.n / 2); }
    const pre = $('#wPreset'); pre.value = VV.wc + ',' + VV.ww;
  }
  function renderSeriesList() {
    const box = $('#seriesList'); box.replaceChildren();
    const st = VV.study; if (!st) return;
    box.append(el('div', { class: 'st', text: CT.dateStr(new Date(st.date)) + ' - ' + CT.patientName(st.patient) }));
    st.series.forEach((s, i) => box.append(el('button', {
      class: i === VV.si ? 'sel' : '', text: `${s.num}  ${s.kind === 'scout' ? 'Surview' : s.label} (${s.n})`,
      onclick: () => { VV.si = i; resetView(); renderSeriesList(); draw(); }
    })));
  }

  /* ---------------- drawing ---------------- */
  const off = document.createElement('canvas');
  function winImage(im, wc, ww) {
    off.width = im.W; off.height = im.H;
    const g = off.getContext('2d'), d = g.createImageData(im.W, im.H), lo = wc - ww / 2;
    for (let k = 0; k < im.hu.length; k++) { const v = CT.clamp((im.hu[k] - lo) / ww * 255, 0, 255); d.data[k * 4] = d.data[k * 4 + 1] = d.data[k * 4 + 2] = v; d.data[k * 4 + 3] = 255; }
    g.putImageData(d, 0, 0); return off;
  }
  function scoutImage(view) {
    const s = CT.Phantom.scouts()[view === 'frontal' ? 'fro' : 'lat'];
    const im = { W: s.w, H: s.h, hu: new Float32Array(s.g.length) };
    for (let n = 0; n < s.g.length; n++) im.hu[n] = Math.pow(CT.clamp((s.g[n] - 0.12) / 0.88, 0, 1), 1.7) * 255;
    return { im, s, mmW: s.w * s.du, mmH: s.h * s.dz };
  }
  /* returns the image-space transform for the main viewport */
  function layout(cv, mmW, mmH) {
    const k = Math.min(cv.width / mmW, cv.height / mmH) * 0.94 * VV.zoom;
    const w = mmW * k, h = mmH * k;
    return { k, x: (cv.width - w) / 2 + VV.panX * cv.width, y: (cv.height - h) / 2 + VV.panY * cv.height, w, h };
  }
  function draw() {
    if ($('#scr-viewer').hidden) return;
    const cv = $('#vMain canvas'); CT.fitCanvas(cv);
    const g = cv.getContext('2d'), dpr = devicePixelRatio || 1;
    g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
    const s = cur();
    ['#ovTL', '#ovTR', '#ovBL', '#ovBR'].forEach(id => { $(id).innerHTML = ''; });
    if (!s) { $('#vStatus').textContent = 'No images. Complete a scan or choose a study in the Directory.'; drawRefs(); return; }
    let L, imgMeta;
    if (s.kind === 'scout') {
      const view = s.views[CT.clamp(VV.idx, 0, s.n - 1)];
      const sc = scoutImage(view); L = layout(cv, sc.mmW, sc.mmH);
      g.imageSmoothingEnabled = true; g.drawImage(winImage(sc.im, VV.wc, VV.ww), L.x, L.y, L.w, L.h);
      imgMeta = { pos: '', letters: view === 'frontal' ? ['H', 'F', 'R', 'L'] : ['H', 'F', 'A', 'P'] };
    } else {
      const im = s.get(VV.idx); L = layout(cv, im.W / im.pxmm, im.H / im.pxmm);
      g.imageSmoothingEnabled = true; g.drawImage(winImage(im, VV.wc, VV.ww), L.x, L.y, L.w, L.h);
      imgMeta = { im, pos: CT.num(s.pos[VV.idx], 1) + ' mm', letters: s.kind === 'axial' ? ['A', 'P', 'R', 'L'] : ['H', 'F', 'R', 'L'] };
    }
    VV.L = L; VV.im = imgMeta.im;
    // orientation letters
    g.fillStyle = '#ffb547'; g.font = `${13 * dpr}px Noto Sans, sans-serif`; g.textAlign = 'center';
    const [t, b, l, r] = imgMeta.letters;
    g.fillText(t, cv.width / 2, 40 * dpr); g.fillText(b, cv.width / 2, cv.height - 10 * dpr);
    g.textAlign = 'left'; g.fillText(l, 10 * dpr, cv.height / 2); g.textAlign = 'right'; g.fillText(r, cv.width - 26 * dpr, cv.height / 2); g.textAlign = 'left';
    // 10 cm scale
    const rl = 100 * L.k, rx = cv.width - 34 * dpr, ry = cv.height * 0.28;
    g.strokeStyle = '#ffb547'; g.lineWidth = dpr; g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx, ry + rl);
    for (let i = 0; i <= 10; i++) { g.moveTo(rx, ry + i * rl / 10); g.lineTo(rx - (i % 5 ? 4 : 8) * dpr, ry + i * rl / 10); } g.stroke();
    g.font = `${11 * dpr}px Noto Sans, sans-serif`; g.textAlign = 'right'; g.fillText('10 cm', rx - 6 * dpr, ry + rl + 14 * dpr); g.textAlign = 'left';
    // measurements
    VV.marks.forEach(m => drawMark(g, m, dpr));
    // overlays
    const p = VV.study.patient, age = CT.ageOf(p), d = new Date(VV.study.date);
    $('#ovTL').innerHTML = `<div class="w" style="font-size:13px;font-weight:700">${esc(CT.patientName(p))}</div>${esc(p.id)}<br>${p.gender || ''}/${age ? age.text : ''}<br>${s.num}-${VV.idx + 1}<br>${imgMeta.pos}`;
    const kvmas = s.kind === 'scout' ? `${s.item.kv} kV<br>${s.item.ma} mA` : `${s.h.kv} kV, ${s.h.mas} mAs`;
    const geo = s.kind === 'scout' ? `FOV 350.0 mm<br>Length: ${CT.num(s.item.length, 1)} mm` : `FOV ${CT.num(s.fov, 1)} mm<br>SW ${CT.num(s.r.thick)} mm<br>ST ${CT.num(CT.dose.heliTime(s.h), 2)} Sec<br>Length: ${CT.num(CT.dose.heliLen(s.h), 1)} mm`;
    $('#ovTR').innerHTML = `Radiology Training Lab<br>CT Trainer<br>${CT.longDate(d)}<br>${kvmas}<br>${geo}<br><span class="b">Z ${VV.zoom.toFixed(2)}</span>`;
    $('#ovBR').innerHTML = `<span class="b">${s.kind === 'scout' ? '' : s.r.render}</span><br>C ${Math.round(VV.wc)}<br>W ${Math.round(VV.ww)}`;
    $('#ovBL').innerHTML = VV.msg || '';
    // slider
    const th = $('#vSlider .thumb'), f = s.n > 1 ? VV.idx / (s.n - 1) : 0;
    th.style.top = (f * 100) + '%';
    $('#vStatus').textContent = `Series ${s.num} · Image ${VV.idx + 1} / ${s.n} · Tool: ${VV.tool.toUpperCase()} · Mouse wheel, arrow keys or the slider scroll through the images`;
    drawRefs();
  }
  const esc = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function drawMark(g, m, dpr) {
    const L = VV.L, X = u => L.x + u * L.k, Y = v => L.y + v * L.k;
    g.strokeStyle = '#7dff8a'; g.fillStyle = '#7dff8a'; g.lineWidth = 1.5 * dpr; g.font = `${11 * dpr}px Noto Sans, sans-serif`;
    if (m.t === 'dist') {
      g.beginPath(); g.moveTo(X(m.a[0]), Y(m.a[1])); g.lineTo(X(m.b[0]), Y(m.b[1])); g.stroke();
      const len = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]);
      g.fillText(CT.num(len, 1) + ' mm', X(m.b[0]) + 6 * dpr, Y(m.b[1]));
    } else {
      const r = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]);
      g.beginPath(); g.arc(X(m.a[0]), Y(m.a[1]), r * L.k, 0, 7); g.stroke();
      if (VV.im && m.idx === VV.idx) {
        const im = VV.im; let s = 0, s2 = 0, n = 0;
        const ci = m.a[0] * im.pxmm, cj = m.a[1] * im.pxmm, rp = r * im.pxmm;
        for (let j = Math.max(0, Math.floor(cj - rp)); j <= Math.min(im.H - 1, cj + rp); j++) for (let i = Math.max(0, Math.floor(ci - rp)); i <= Math.min(im.W - 1, ci + rp); i++) {
          if ((i - ci) ** 2 + (j - cj) ** 2 > rp * rp) continue; const v = im.hu[j * im.W + i]; s += v; s2 += v * v; n++;
        }
        if (n) { const mean = s / n, sd = Math.sqrt(Math.max(0, s2 / n - mean * mean)); g.fillText(`Mean ${CT.num(mean, 1)} HU  SD ${CT.num(sd, 1)}  Area ${CT.num(Math.PI * r * r / 100, 2)} cm²`, X(m.a[0]) + r * L.k + 6 * dpr, Y(m.a[1])); }
      }
    }
  }

  /* reference views: lateral surview with position line + orthogonal reformat */
  const refCache = {};
  function drawRefs() {
    const s = cur(), c1 = $('#vRef1 canvas'), c2 = $('#vRef2 canvas');
    [c1, c2].forEach(c => { CT.fitCanvas(c); const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); });
    $('#ovR1').textContent = ''; $('#ovR2').textContent = '';
    if (!s || s.kind === 'scout') return;
    const dpr = devicePixelRatio || 1;
    // ref 1: lateral surview
    const sc = scoutImage('lateral'), g1 = c1.getContext('2d');
    const k1 = Math.min(c1.width / sc.mmW, c1.height / sc.mmH), w1 = sc.mmW * k1, h1 = sc.mmH * k1, x1 = (c1.width - w1) / 2, y1 = (c1.height - h1) / 2;
    g1.drawImage(winImage(sc.im, 128, 255), x1, y1, w1, h1);
    const zy = z => y1 + (sc.s.z1 - z) * k1, yx = y => x1 + (y - sc.s.u0) * k1;
    g1.strokeStyle = 'rgba(255,255,255,.6)'; g1.lineWidth = dpr; g1.strokeRect(yx(-s.fov / 2), zy(s.zTop), s.fov * k1, (s.zTop - s.zBot) * k1);
    g1.strokeStyle = '#ff3b3b'; g1.lineWidth = 1.5 * dpr; g1.beginPath();
    if (s.kind === 'axial') { const yy = zy(s.pos[VV.idx]); g1.moveTo(yx(-s.fov / 2), yy); g1.lineTo(yx(s.fov / 2), yy); }
    else { const xx = yx(s.pos[VV.idx]); g1.moveTo(xx, zy(s.zTop)); g1.lineTo(xx, zy(s.zBot)); }
    g1.stroke();
    $('#ovR1').textContent = 'Surview, Lateral';
    VV.ref1 = { x1, y1, k1, s: sc.s };
    // ref 2: orthogonal reformat
    const key = s.examUid + s.num;
    if (!refCache[key]) {
      const o = { W: 256, fov: s.fov, thick: 1, mas: s.h.mas, filter: s.r.filter };
      refCache[key] = s.kind === 'axial' ? CT.Phantom.coronal(10, s.zTop, s.zBot, o) : CT.Phantom.axial((s.zTop + s.zBot) / 2, o);
    }
    const ri = refCache[key], g2 = c2.getContext('2d');
    const mmW = ri.W / ri.pxmm, mmH = ri.H / ri.pxmm, k2 = Math.min(c2.width / mmW, c2.height / mmH) * 0.95;
    const x2 = (c2.width - mmW * k2) / 2, y2 = (c2.height - mmH * k2) / 2;
    g2.drawImage(winImage(ri, s.r.wc, s.r.ww), x2, y2, mmW * k2, mmH * k2);
    g2.strokeStyle = '#ff3b3b'; g2.lineWidth = 1.5 * dpr; g2.beginPath();
    if (s.kind === 'axial') { const yy = y2 + (s.zTop - s.pos[VV.idx]) * k2; g2.moveTo(x2, yy); g2.lineTo(x2 + mmW * k2, yy); }
    else { const yy = y2 + (s.pos[VV.idx] + s.fov / 2) * k2; g2.moveTo(x2, yy); g2.lineTo(x2 + mmW * k2, yy); }
    g2.stroke();
    $('#ovR2').textContent = s.kind === 'axial' ? 'Coronal reference' : 'Axial reference';
    VV.ref2 = { x2, y2, k2 };
  }

  /* ---------------- interaction ---------------- */
  function setIdx(i) { const s = cur(); if (!s) return; VV.idx = CT.clamp(Math.round(i), 0, s.n - 1); draw(); }
  function toImg(p) { const L = VV.L; return [(p.x - L.x) / L.k, (p.y - L.y) / L.k]; }
  function bindMain() {
    const cv = $('#vMain canvas'); let drag = null;
    cv.addEventListener('wheel', ev => { ev.preventDefault(); setIdx(VV.idx + Math.sign(ev.deltaY)); }, { passive: false });
    cv.addEventListener('pointerdown', ev => {
      if (!cur()) return;
      const p = CT.ptr(cv, ev); cv.setPointerCapture(ev.pointerId);
      drag = { x: p.x, y: p.y, idx: VV.idx, wc: VV.wc, ww: VV.ww, zoom: VV.zoom, panX: VV.panX, panY: VV.panY };
      if ((VV.tool === 'dist' || VV.tool === 'roi') && cur().kind !== 'scout') { const a = toImg(p); drag.mark = { t: VV.tool, a, b: a, idx: VV.idx }; VV.marks.push(drag.mark); }
    });
    cv.addEventListener('pointermove', ev => {
      if (!drag) return;
      const p = CT.ptr(cv, ev), dx = p.x - drag.x, dy = p.y - drag.y, dpr = devicePixelRatio || 1;
      if (VV.tool === 'scroll') setIdx(drag.idx + dy / (6 * dpr));
      else if (VV.tool === 'wl') { const sc = cur().kind === 'scout' ? 0.5 : 8; VV.ww = Math.max(1, drag.ww + dx * sc); VV.wc = drag.wc - dy * sc * 0.5; $('#wPreset').value = ''; draw(); }
      else if (VV.tool === 'zoom') { VV.zoom = CT.clamp(drag.zoom * Math.exp(-dy / (200 * dpr)), 0.5, 8); draw(); }
      else if (VV.tool === 'pan') { VV.panX = drag.panX + dx / cv.width; VV.panY = drag.panY + dy / cv.height; draw(); }
      else if (drag.mark) { drag.mark.b = toImg(p); draw(); }
    });
    const up = () => { drag = null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    // slider
    const sl = $('#vSlider'); let sd = false;
    const slide = ev => { const r = sl.getBoundingClientRect(); const s = cur(); if (s) setIdx((ev.clientY - r.top) / r.height * (s.n - 1)); };
    sl.addEventListener('pointerdown', ev => { sd = true; sl.setPointerCapture(ev.pointerId); slide(ev); });
    sl.addEventListener('pointermove', ev => { if (sd) slide(ev); });
    sl.addEventListener('pointerup', () => { sd = false; });
    // reference views: click to jump
    $('#vRef1 canvas').addEventListener('pointerdown', ev => {
      const s = cur(), R = VV.ref1; if (!s || !R || s.kind === 'scout') return;
      const p = CT.ptr($('#vRef1 canvas'), ev);
      const val = s.kind === 'axial' ? R.s.z1 - (p.y - R.y1) / R.k1 : R.s.u0 + (p.x - R.x1) / R.k1;
      setIdx(nearest(s, val));
    });
    $('#vRef2 canvas').addEventListener('pointerdown', ev => {
      const s = cur(), R = VV.ref2; if (!s || !R || s.kind === 'scout') return;
      const p = CT.ptr($('#vRef2 canvas'), ev);
      const val = s.kind === 'axial' ? s.zTop - (p.y - R.y2) / R.k2 : (p.y - R.y2) / R.k2 - s.fov / 2;
      setIdx(nearest(s, val));
    });
    addEventListener('keydown', ev => {
      if ($('#scr-viewer').hidden || ev.target.closest('input,select,textarea') || !$('#modalRoot').hidden) return;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowRight' || ev.key === 'PageDown') { setIdx(VV.idx + (ev.key === 'PageDown' ? 10 : 1)); ev.preventDefault(); }
      if (ev.key === 'ArrowUp' || ev.key === 'ArrowLeft' || ev.key === 'PageUp') { setIdx(VV.idx - (ev.key === 'PageUp' ? 10 : 1)); ev.preventDefault(); }
    });
  }
  const nearest = (s, v) => { let b = 0; s.pos.forEach((p, i) => { if (Math.abs(p - v) < Math.abs(s.pos[b] - v)) b = i; }); return b; };

  /* ---------------- directory ---------------- */
  let dirSel = null;
  function renderDir() {
    demoStudy();
    const tb = $('#dirTable'); tb.replaceChildren(el('tr', null, ...['Patient Name', 'Patient ID', 'Accession No.', 'Date / Time', 'Procedure', 'Images'].map(t => el('th', { text: t }))));
    S.studies.forEach(st => tb.append(el('tr', { class: 'click' + (dirSel === st ? ' sel' : ''), onclick: () => { dirSel = st; renderDir(); }, ondblclick: () => { dirSel = st; openSel(); } },
      ...[CT.patientName(st.patient) + (st.demo ? ' (demo)' : ''), st.patient.id, st.patient.acc, CT.longDate(new Date(st.date)), st.patient.proc || st.card.name, String(st.series.reduce((a, s) => a + s.n, 0))].map(t => el('td', { text: t })))));
    $('#dirCount').textContent = `Studies: ${S.studies.length}`;
    const ser = $('#dirSeries'); ser.replaceChildren(el('tr', null, ...['Series No.', '# Images', 'Modality', 'Type', 'Description'].map(t => el('th', { text: t }))));
    $('#dirOpen').disabled = !dirSel;
    const qc = $('#qrCanvas'), g = qc.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, qc.width, qc.height);
    if (!dirSel) return;
    dirSel.series.forEach(s => ser.append(el('tr', null, ...[String(s.num), String(s.n), 'CT', s.kind === 'scout' ? 'LOCALIZER' : 'ORIGINAL', s.kind === 'scout' ? 'Surview' : s.desc + ' ' + s.label].map(t => el('td', { text: t })))));
    const ax = dirSel.series.find(s => s.kind === 'axial');
    if (ax) { const im = ax.get(Math.floor(ax.n / 2)); g.drawImage(winImage(im, ax.r.wc, ax.r.ww), 0, 0, qc.width, qc.height); }
  }
  function openSel() { if (!dirSel) return; CT.openStudy(dirSel); S.revStep = 'rev'; CT.showScreen('scr-viewer'); CT.renderTabs(); draw(); }

  /* ---------------- init ---------------- */
  CT.on('init', () => {
    bindMain();
    $$('#vTools .vt').forEach(b => b.onclick = () => {
      const t = b.dataset.tool;
      if (t === 'clear') { VV.marks = []; return draw(); }
      if (t === 'reset') { resetView(); return draw(); }
      VV.tool = t; $$('#vTools .vt').forEach(x => x.classList.toggle('on', x === b)); draw();
    });
    $('#wPreset').addEventListener('change', e => { if (!e.target.value) return; const [c, w] = e.target.value.split(',').map(Number); VV.wc = c; VV.ww = w; draw(); });
    $('#toDirBtn').onclick = () => { if (S.mode !== 'review') CT.setMode('review'); else { S.revStep = 'dir'; CT.showScreen('scr-dir'); CT.renderTabs(); } };
    $('#dirOpen').onclick = openSel;
  });
  CT.on('screen', id => {
    if (id === 'scr-viewer') {
      if (S.mode === 'scan' && S.exam && S.exam.reconDone) { const st = CT.studyFromExam(S.exam); CT.openStudy(st, VV.study === st); }
      else if (VV.study) { renderSeriesList(); }
      setTimeout(draw, 0);
    }
    if (id === 'scr-dir') renderDir();
  });
  CT.on('resize', () => draw());
  CT.viewerState = VV;
})(window.CT);
