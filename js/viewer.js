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
    // orientation box (viewing direction), bottom-left as on the console
    if (s.kind !== 'scout') {
      const bx = 22 * dpr, by = cv.height - 62 * dpr, bs = 26 * dpr;
      g.strokeStyle = '#e0413b'; g.lineWidth = 1.5 * dpr; g.strokeRect(bx, by, bs, bs);
      g.fillStyle = '#e0413b'; g.font = `bold ${12 * dpr}px Noto Sans, sans-serif`; g.textAlign = 'center';
      const [ct, tp, bt, lf, rt] = s.kind === 'axial' ? ['F', 'A', 'P', 'R', 'L'] : ['A', 'H', 'F', 'R', 'L'];
      g.fillText(ct, bx + bs / 2, by + bs / 2 + 4 * dpr);
      g.fillStyle = '#ffb547'; g.font = `${10 * dpr}px Noto Sans, sans-serif`;
      g.fillText(tp, bx + bs / 2, by - 3 * dpr); g.fillText(bt, bx + bs / 2, by + bs + 11 * dpr);
      g.fillText(lf, bx - 8 * dpr, by + bs / 2 + 4 * dpr); g.fillText(rt, bx + bs + 8 * dpr, by + bs / 2 + 4 * dpr); g.textAlign = 'left';
    }
    // overlays
    const p = VV.study.patient, age = CT.ageOf(p), d = new Date(VV.study.date);
    $('#ovTL').innerHTML = `<div class="w" style="font-size:16px;font-weight:700">${esc(CT.patientName(p))}</div>${esc(p.id)} ${p.gender || ''}/${age ? age.text : ''}<br>${s.num}-${VV.idx + 1}<br>${imgMeta.pos}`;
    const kvmas = s.kind === 'scout' ? `${s.item.kv} kV<br>${s.item.ma} mA` : `${s.h.kv} kV, ${s.h.mas} mAs`;
    const geo = s.kind === 'scout' ? `FOV 350.0 mm<br>Length: ${CT.num(s.item.length, 1)} mm` : `FOV ${CT.num(s.fov, 1)} mm<br>SW ${CT.num(s.r.thick)} mm<br>ST ${CT.num(CT.dose.heliTime(s.h), 2)} Sec<br>Length: ${CT.num(CT.dose.heliLen(s.h), 1)} mm`;
    $('#ovTR').innerHTML = `Radiology Training Lab<br>CT Trainer<br>${CT.longDate(d)}<br>${kvmas}<br>${geo}<br><span class="b">Z ${VV.zoom.toFixed(2)}</span>`;
    $('#ovBR').innerHTML = `<span class="b">${s.kind === 'scout' ? '' : s.r.render}</span><br>C ${Math.round(VV.wc)}<br>W ${Math.round(VV.ww)}`;
    $('#ovBL').innerHTML = VV.msg || '';
    // slider
    const th = $('#vSlider .thumb'), f = s.n > 1 ? VV.idx / (s.n - 1) : 0;
    th.style.top = (f * 100) + '%';
    $('#vStatus').innerHTML = `<span>Series ${s.num} · Image ${VV.idx + 1} / ${s.n} · Tool: ${VV.tool.toUpperCase()} · Mouse wheel, arrow keys or the slider scroll through the images</span><span class="num" style="margin-left:auto">${CT.dateStr(new Date())} ${CT.timeStr(new Date())}</span>`;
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

  /* reference views: coronal + sagittal reformats with the current position in red (as on the console) */
  const refCache = {};
  function refImg(s, kd) {
    const key = s.examUid + s.num + kd;
    if (!refCache[key]) {
      const o = { W: 256, fov: s.fov, thick: 1, mas: s.h.mas, filter: s.r.filter };
      refCache[key] = kd === 'cor' ? CT.Phantom.coronal(8, s.zTop, s.zBot, o) : kd === 'sag' ? CT.Phantom.sagittal(-30, s.zTop, s.zBot, o) : CT.Phantom.axial((s.zTop + s.zBot) / 2, o);
    }
    return refCache[key];
  }
  function drawRefs() {
    const s = cur(), cvs = [$('#vRef1 canvas'), $('#vRef2 canvas')];
    cvs.forEach(c => { CT.fitCanvas(c); const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); });
    $('#ovR1').textContent = ''; $('#ovR2').textContent = ''; VV.refs = [];
    if (!s || s.kind === 'scout') return;
    const dpr = devicePixelRatio || 1, p = s.pos[VV.idx];
    (s.kind === 'axial' ? ['cor', 'sag'] : ['ax', 'sag']).forEach((kd, n) => {
      const c = cvs[n], g = c.getContext('2d'), ri = refImg(s, kd);
      const mmW = ri.W / ri.pxmm, mmH = ri.H / ri.pxmm, k = Math.min(c.width / mmW, c.height / mmH) * 0.95;
      const x0 = (c.width - mmW * k) / 2, y0 = (c.height - mmH * k) / 2;
      g.drawImage(winImage(ri, s.r.wc, s.r.ww), x0, y0, mmW * k, mmH * k);
      g.strokeStyle = '#ff3b3b'; g.lineWidth = 1.5 * dpr; g.beginPath();
      if (s.kind === 'axial') { const yy = y0 + (s.zTop - p) * k; g.moveTo(x0, yy); g.lineTo(x0 + mmW * k, yy); }
      else if (kd === 'ax') { const yy = y0 + (p + s.fov / 2) * k; g.moveTo(x0, yy); g.lineTo(x0 + mmW * k, yy); }
      else { const xx = x0 + (p + s.fov / 2) * k; g.moveTo(xx, y0); g.lineTo(xx, y0 + mmH * k); }
      g.stroke();
      g.fillStyle = '#ffb547'; g.font = `${10 * dpr}px Noto Sans, sans-serif`; g.textAlign = 'right';
      g.fillText('C ' + Math.round(s.r.wc), c.width - 6 * dpr, c.height - 18 * dpr); g.fillText('W ' + Math.round(s.r.ww), c.width - 6 * dpr, c.height - 6 * dpr); g.textAlign = 'left';
      $('#ovR' + (n + 1)).textContent = kd === 'cor' ? 'Coronal' : kd === 'sag' ? 'Sagittal' : 'Axial';
      VV.refs[n] = { kd, x0, y0, k };
    });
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
    // reference views: click to jump to the nearest image
    [1, 2].forEach(n => $('#vRef' + n + ' canvas').addEventListener('pointerdown', ev => {
      const s = cur(), Rf = VV.refs && VV.refs[n - 1]; if (!s || !Rf) return;
      const p = CT.ptr(ev.currentTarget, ev);
      const val = s.kind === 'axial' ? s.zTop - (p.y - Rf.y0) / Rf.k : Rf.kd === 'ax' ? (p.y - Rf.y0) / Rf.k - s.fov / 2 : (p.x - Rf.x0) / Rf.k - s.fov / 2;
      setIdx(nearest(s, val));
    }));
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
    if (!dirSel || !S.studies.includes(dirSel)) dirSel = S.studies[0] || null;
    const tb = $('#dirTable'); tb.replaceChildren(el('tr', null, ...['Patient Name', 'Patient ID', 'Accession No.', 'Date / Time', 'Procedure', 'Images'].map(t => el('th', { text: t }))));
    S.studies.forEach(st => tb.append(el('tr', { class: 'click' + (dirSel === st ? ' sel' : ''), onclick: () => { dirSel = st; renderDir(); }, ondblclick: () => { dirSel = st; openSel(); } },
      ...[CT.patientName(st.patient) + (st.demo ? ' (demo)' : ''), st.patient.id, st.patient.acc, CT.longDate(new Date(st.date)), st.patient.proc || st.card.name, String(st.series.reduce((a, s) => a + s.n, 0))].map(t => el('td', { text: t })))));
    $('#dirCount').textContent = `Studies (${S.studies.length})`;
    $('#dirSerCount').textContent = `Series (${dirSel ? dirSel.series.length : 0})`;
    $('#dirClock').textContent = CT.dateStr(new Date()) + '  ' + CT.timeStr(new Date()).slice(0, 5);
    $('#qrBtn').disabled = !dirSel;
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
    $('#dirOpen').onclick = openSel; $('#qrBtn').onclick = openSel;
  });
  CT.on('screen', id => {
    if (id === 'scr-viewer') {
      if (S.mode === 'scan' && S.exam && S.exam.reconDone) { const st = CT.studyFromExam(S.exam); if (VV.study !== st) CT.track('images_review'); CT.openStudy(st, VV.study === st); }
      else if (VV.study) { renderSeriesList(); }
      setTimeout(draw, 0);
    }
    if (id === 'scr-dir') renderDir();
  });
  CT.on('resize', () => draw());
  CT.viewerState = VV;
})(window.CT);
