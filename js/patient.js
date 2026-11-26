/* CT Console Trainer — Patient screen: demographics, position, exam cards */
(function (CT) {
  'use strict';
  const { $, $$, el } = CT;
  const S = CT.S;

  CT.WORKLIST = [
    { id: '1001', last: 'KARIM HASSAN', first: 'AHMED', gender: 'M', y: '2016', m: '03', d: '12', weight: '31', acc: 'ACC-24117', proc: 'CT FOR TEMPORAL BONE', ref: 'Dr. ENT Clinic' },
    { id: '1002', last: 'MAHDI SALEH', first: 'ZAHRAA', gender: 'F', y: '2021', m: '07', d: '04', weight: '18', acc: 'ACC-24118', proc: 'CT FOR TEMPORAL BONE', ref: 'Dr. Pediatrics' },
    { id: '1003', last: 'ADNAN JASIM', first: 'YOUSIF', gender: 'M', y: '1984', m: '11', d: '20', weight: '78', acc: 'ACC-24119', proc: 'CT FOR TEMPORAL BONE', ref: 'Dr. ENT Clinic' },
    { id: '1004', last: 'HUSSEIN ALI', first: 'NOOR', gender: 'F', y: '1992', m: '02', d: '15', weight: '64', acc: 'ACC-24120', proc: 'CT BRAIN', ref: 'Dr. Neurology' },
    { id: '1005', last: 'SAAD KADHIM', first: 'MUSTAFA', gender: 'M', y: '1975', m: '09', d: '30', weight: '85', acc: 'ACC-24121', proc: 'CT SINUS', ref: 'Dr. ENT Clinic' },
    { id: '1006', last: 'FALAH ABBAS', first: 'MARYAM', gender: 'F', y: '2019', m: '12', d: '01', weight: '22', acc: 'ACC-24122', proc: 'CT BRAIN', ref: 'Dr. Emergency' }
  ];

  const F = { id: 'pId', last: 'pLast', first: 'pFirst', y: 'pY', m: 'pM', d: 'pD', weight: 'pWeight', acc: 'pAcc', proc: 'pProc', ref: 'pRef', req: 'pReq', op: 'pOp', voice: 'pVoice' };

  /* ---------- validation ---------- */
  CT.patientCheck = function () {
    const p = S.patient, age = CT.ageOf(p);
    const ok = {
      id: !!p.id.trim(), last: !!p.last.trim(), gender: !!p.gender, dob: !!age || !!p.anon, agegroup: !!p.ageGroup
    };
    ok.all = ok.id && ok.last && ok.gender && ok.agegroup; // required on the console: ID, Last Name, Gender, Age Group
    return ok;
  };
  CT.cardAgeOk = function (card) {
    const age = CT.ageOf(S.patient); if (!age || !card) return true;
    return age.years >= card.age[0] && age.years < card.age[1];
  };

  function syncReq() {
    const ok = CT.patientCheck();
    $$('[data-req]').forEach(l => l.classList.toggle('done', !!ok[l.dataset.req]));
    const card = CT.card(S.cardId);
    const ready = ok.all && !!S.patient.pos && card && card.supported && !S.busy;
    $('#okBtn').disabled = !ready;
    if (S.step === 'patient' && !S.busy) {
      CT.status(!ok.all ? 'Fill in Patient Details' : !card ? 'Select Exam Card.' : !card.supported ? 'Exam card not available' : !S.patient.pos ? 'Select Patient Position' : 'Press OK to plan the exam');
    }
    const locked = !!(S.exam && S.exam.svDone);
    $$('#demo input, #demo select, #moreBtn, #findBtn, #posBtn').forEach(e => { e.disabled = locked; });
    $$('#examCards button').forEach(b => { b.disabled = locked; });
  }

  function fromForm() {
    const p = S.patient;
    for (const k in F) p[k] = $('#' + F[k]).value;
    p.gender = ($('input[name=pGender]:checked') || {}).value || '';
    const ag = ($('input[name=pAgeGroup]:checked') || {}).value || '';
    const age = CT.ageOf(p);
    $('#pAge').value = age ? age.text : p.anon ? 'Unknown' : '';
    if (age && !p.agManual) {
      p.ageGroup = CT.ageGroupFor(age.years);
      const r = $('input[name=pAgeGroup][value=' + p.ageGroup + ']'); if (r) r.checked = true;
    } else p.ageGroup = ag;
  }
  CT.toForm = function () {
    const p = S.patient;
    for (const k in F) $('#' + F[k]).value = p[k] || '';
    $$('input[name=pGender]').forEach(r => { r.checked = r.value === p.gender; });
    $$('input[name=pAgeGroup]').forEach(r => { r.checked = r.value === p.ageGroup; });
    const age = CT.ageOf(p); $('#pAge').value = age ? age.text : p.anon ? 'Unknown' : '';
    drawPos($('#posCanvas'), p.pos);
    $('#posName').textContent = p.pos ? CT.POSITIONS.find(x => x.id === p.pos).name : 'Select patient position';
    syncAlerts();
    renderCards();
  };
  function syncAlerts() {
    const p = S.patient, a = [];
    if (p.allergy) a.push('Allergy: ' + p.allergy);
    if (p.preg === 'Pregnant' || p.preg === 'Possibly pregnant') a.push(p.preg);
    const box = $('#pAlerts'); box.textContent = a.length ? a.join(' · ') : 'No Alerts'; box.classList.toggle('has', a.length > 0);
  }

  /* ---------- patient position pictures ---------- */
  function drawPos(cv, id) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    const k = H / 132;
    // gantry
    g.fillStyle = '#c9ccd2'; g.strokeStyle = '#7d828c'; g.lineWidth = 2 * k;
    g.beginPath(); g.roundRect(6 * k, 8 * k, 40 * k, H - 16 * k, 10 * k); g.fill(); g.stroke();
    g.fillStyle = '#f7f1e1'; g.beginPath(); g.ellipse(26 * k, H / 2, 9 * k, 30 * k, 0, 0, 7); g.fill(); g.stroke();
    // table
    g.fillStyle = '#9aa1ad'; g.fillRect(30 * k, H * 0.66, W - 36 * k, 9 * k);
    g.fillStyle = '#6d7480'; g.fillRect(W * 0.55, H * 0.66 + 9 * k, 16 * k, H * 0.25);
    if (!id) { g.fillStyle = '#8a7a52'; g.font = `${13 * k}px sans-serif`; g.fillText('?', W * 0.55, H * 0.5); return; }
    const pos = CT.POSITIONS.find(p => p.id === id);
    const headFirst = id.startsWith('HF'), dec = !!pos.dec, prone = id.endsWith('P');
    const x0 = 50 * k, x1 = W - 18 * k, top = H * 0.66;
    const L = x1 - x0, bodyH = (dec ? 26 : 18) * k;
    g.save();
    if (!headFirst) { g.translate(x0 + x1, 0); g.scale(-1, 1); }
    g.fillStyle = '#e9b97c'; g.strokeStyle = '#8a5a2a'; g.lineWidth = 1.4 * k;
    const hx = x0 + 14 * k, hy = top - (dec ? 15 : 11) * k, hr = (dec ? 11 : 10) * k;
    // body (torso + legs)
    g.beginPath(); g.roundRect(hx + hr - 2 * k, top - bodyH, L * 0.48, bodyH, 6 * k); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(hx + hr + L * 0.44, top - bodyH * 0.8, L * 0.42, bodyH * 0.8, 5 * k); g.fill(); g.stroke();
    // feet
    g.beginPath();
    const fx = hx + hr + L * 0.86;
    if (dec) g.ellipse(fx + 3 * k, top - bodyH * 0.4, 4 * k, 8 * k, 0, 0, 7);
    else g.ellipse(fx, prone ? top - 3 * k : top - bodyH * 0.8 - 6 * k, 4 * k, 7 * k, 0, 0, 7);
    g.fill(); g.stroke();
    // head + face direction
    g.beginPath(); g.arc(hx, hy, hr, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#8a5a2a';
    if (dec) {
      const left = id.endsWith('L');
      g.font = `bold ${12 * k}px sans-serif`; g.fillStyle = '#5a3d10';
      g.save(); if (!headFirst) { g.translate(hx * 2, 0); g.scale(-1, 1); } g.fillText(left ? 'L' : 'R', hx - 4 * k, top - bodyH - 6 * k); g.restore();
      g.fillStyle = '#8a5a2a'; g.beginPath(); g.arc(hx - 2 * k, hy + 1 * k, 2.2 * k, 0, 7); g.fill();
    } else {
      g.beginPath(); g.arc(hx, prone ? hy + hr - 1 * k : hy - hr + 1 * k, 3 * k, 0, 7); g.fill();
    }
    g.restore();
  }
  CT.drawPos = drawPos;

  function openPosList() {
    const list = $('#posList');
    if (!list.hidden) { list.hidden = true; return; }
    const mk = p => {
      const b = el('button', { class: S.patient.pos === p.id ? 'sel' : '', role: 'option', onclick: () => { S.patient.pos = p.id; list.hidden = true; CT.toForm(); CT.changed(); } });
      const cv = el('canvas', { width: 220, height: 88 }); drawPos(cv, p.id);
      b.append(cv, el('span', { text: p.name }));
      return b;
    };
    list.replaceChildren(...CT.POSITIONS.filter(p => !p.dec).map(mk));
    const sub = el('button', { class: 'sub', text: '', onclick: () => {
      const showing = list.querySelector('.decrow');
      if (showing) { $$('.decrow', list).forEach(n => n.remove()); return; }
      CT.POSITIONS.filter(p => p.dec).forEach(p => { const b = mk(p); b.classList.add('decrow'); list.append(b); });
    } }, el('span', { text: 'Decubitus' }), el('span', { text: '▸' }));
    list.append(sub);
    list.hidden = false;
  }

  /* ---------- region thumbnails ---------- */
  function drawRegion(cv, id) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height;
    g.fillStyle = '#0b0f1c'; g.fillRect(0, 0, W, H);
    const put = (r, sx, sy) => {
      const img = g.createImageData(r.W, r.H);
      for (let k = 0; k < r.W * r.H; k++) { const v = CT.clamp((r.hu[k] + 200) / 1600 * 255, 0, 255); img.data[k * 4] = img.data[k * 4 + 1] = img.data[k * 4 + 2] = v; img.data[k * 4 + 3] = 255; }
      const t = el('canvas', { width: r.W, height: r.H }); t.getContext('2d').putImageData(img, 0, 0);
      g.drawImage(t, sx || 0, sy || 0, W - 2 * (sx || 0), H - 2 * (sy || 0));
    };
    g.strokeStyle = '#cfd6e2'; g.fillStyle = '#9aa3b4'; g.lineWidth = 2;
    if (id === 'head') put(CT.Phantom.sagittal(0, 10, -150, { W: 96, fov: 260, thick: 2, filter: 'Standard (B)' }), 8, 0);
    else if (id === 'ear') put(CT.Phantom.axial(-116, { W: 96, fov: 200, thick: 1, filter: 'Standard (B)', mas: 300 }), 6, 0);
    else if (id === 'neck') put(CT.Phantom.sagittal(0, -110, -260, { W: 96, fov: 220, thick: 2, filter: 'Standard (B)' }), 8, 0);
    else if (id === 'thorax') { g.fillStyle = '#6b7385'; g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.44, H * 0.4, 0, 0, 7); g.fill(); g.fillStyle = '#10141f'; g.beginPath(); g.ellipse(W * 0.32, H / 2, W * 0.14, H * 0.28, 0, 0, 7); g.ellipse(W * 0.68, H / 2, W * 0.14, H * 0.28, 0, 0, 7); g.fill(); g.fillStyle = '#d8dde6'; g.fillRect(W / 2 - 2, H * 0.68, 4, 6); }
    else if (id === 'cardiac') { g.fillStyle = '#a1475a'; g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.24, H * 0.32, 0.5, 0, 7); g.fill(); g.strokeStyle = '#e7e9ee'; g.beginPath(); g.arc(W / 2, H / 2, 9, 0.5, 3); g.stroke(); }
    else if (id === 'spine') { g.fillStyle = '#c9ced8'; for (let i = 0; i < 6; i++) { g.fillRect(W / 2 - 7, 3 + i * 7.5, 14, 5.5); } }
    else if (id === 'abdomen') { g.fillStyle = '#6b7385'; g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.44, H * 0.4, 0, 0, 7); g.fill(); g.fillStyle = '#9da5b5'; g.beginPath(); g.ellipse(W * 0.33, H * 0.45, 9, 8, 0, 0, 7); g.fill(); g.fillStyle = '#e6e9ef'; g.beginPath(); g.arc(W / 2, H * 0.7, 4, 0, 7); g.fill(); }
    else if (id === 'ortho') { g.fillStyle = '#d6dbe4'; g.fillRect(W / 2 - 4, 2, 8, H / 2 - 6); g.beginPath(); g.ellipse(W / 2, H / 2 - 2, 10, 5, 0, 0, 7); g.ellipse(W / 2, H / 2 + 5, 9, 4, 0, 0, 7); g.fill(); g.fillRect(W / 2 - 4, H / 2 + 6, 8, H / 2 - 8); }
    else if (id === 'interv') { g.fillStyle = '#6b7385'; g.beginPath(); g.ellipse(W / 2, H / 2 + 4, W * 0.4, H * 0.32, 0, 0, 7); g.fill(); g.strokeStyle = '#f2f4f8'; g.beginPath(); g.moveTo(W * 0.85, 2); g.lineTo(W * 0.5, H * 0.55); g.stroke(); }
    else { g.fillStyle = '#fff'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.fillText('Suggested', W / 2, H / 2 - 3); g.fillText('Exam Cards', W / 2, H / 2 + 10); }
  }
  function renderRegions() {
    const box = $('#regions'); box.replaceChildren();
    [{ id: 'suggested', name: '' }, ...CT.REGIONS].forEach(r => {
      const cv = el('canvas', { width: 124, height: 96 });
      const b = el('button', { class: 'region' + (r.id === 'suggested' ? ' suggest' : '') + (S.region === r.id ? ' sel' : ''), title: r.id === 'suggested' ? 'Suggested Exam Cards' : r.name, onclick: () => { S.region = r.id; renderRegions(); renderCards(); CT.changed(); } }, cv, r.name ? el('span', { text: r.name }) : null);
      box.append(b);
      setTimeout(() => drawRegion(cv, r.id), 0);
    });
  }

  /* ---------- exam cards ---------- */
  function cardsFor(region) {
    if (region === 'suggested') {
      const proc = CT.PROCS.find(p => p.name === S.patient.proc);
      if (!proc) return [];
      return CT.CARDS.filter(c => c.region === proc.region && c.kind === 'clin' && CT.cardAgeOk(c));
    }
    return CT.CARDS.filter(c => c.region === region);
  }
  function renderCards() {
    const box = $('#examCards'), note = $('#ecNote'); box.replaceChildren(); note.textContent = '';
    $('#cardPrev').hidden = true;
    if (!S.region) { note.textContent = 'Select an anatomical region above to see its exam cards.'; return; }
    const list = cardsFor(S.region);
    if (!list.length) note.textContent = S.region === 'suggested' ? 'Choose a Procedure Description and enter the date of birth to get suggestions.' : '';
    list.forEach(c => box.append(el('button', {
      class: 'ecbtn ' + c.kind + (c.id === S.cardId ? ' sel' : '') + (c.supported ? '' : ' na'), text: c.name,
      onclick: e => selectCard(c, e.currentTarget)
    })));
    if (list.length && !list.some(c => c.supported)) note.textContent = 'Practice images are available for the Head and Ear exam cards only.';
    const sel = box.querySelector('.sel'); if (sel) showPreview(CT.card(S.cardId), sel);
  }
  function selectCard(c, btn) {
    if (S.exam && S.exam.svDone) return;
    S.cardId = c.id;
    if (S.exam && S.exam.card.id !== c.id) S.exam = null; // re-plan with the new card
    $$('#examCards .ecbtn').forEach(b => b.classList.toggle('sel', b === btn));
    showPreview(c, btn);
    if (!c.supported) CT.toast('This exam card is listed for realism. Practice images exist for Head and Ear cards.');
    CT.changed();
  }
  function showPreview(c, btn) {
    const pv = $('#cardPrev'); if (!c) { pv.hidden = true; return; }
    const rows = [el('div', { class: 'h', text: c.name })];
    if (c.kind === 'sv') rows.push(el('div', { class: 'r' }, el('span', { text: '1' }), el('span', { text: c.name })));
    else if (c.supported) {
      rows.push(el('div', { class: 'r' }, el('span', { text: '1' }), el('span', { text: 'Surview, ' + c.surview[0].toUpperCase() + c.surview.slice(1) })));
      rows.push(el('div', { class: 'r' }, el('span', { text: '2' }), el('span', { text: c.heli.label })));
      c.recons.forEach(r => rows.push(el('div', { class: 'r sub' }, el('span', { text: '' }), el('span', { text: r.idx + ' ' + CT.reconLabel(r) }))));
    } else rows.push(el('div', { class: 'r' }, el('span', { text: '' }), el('span', { text: 'Not available in this trainer' })));
    if (!CT.cardAgeOk(c)) { const a = CT.ageOf(S.patient); rows.push(el('div', { class: 'warn', text: `Patient age ${a.text} is outside this card (${c.age[0]}–${c.age[1] >= 200 ? '∞' : c.age[1]} y)` })); }
    pv.replaceChildren(...rows);
    const host = $('#cards').getBoundingClientRect(), b = btn.getBoundingClientRect(), k = host.width / $('#cards').offsetWidth;
    let left = (b.left - host.left) / k + 40, top = (b.bottom - host.top) / k + 4;
    left = Math.min(left, $('#cards').offsetWidth - 260);
    pv.style.left = left + 'px'; pv.style.top = top + 'px'; pv.hidden = false;
  }

  /* ---------- dialogs ---------- */
  function fillFrom(w) {
    Object.assign(S.patient, CT.blankPatient(), { op: S.patient.op, voice: S.patient.voice }, w);
    S.patient.agManual = false; S.patient.anon = false;
    const age = CT.ageOf(S.patient); S.patient.ageGroup = age ? CT.ageGroupFor(age.years) : '';
    S.cardId = null; S.region = 'suggested'; S.exam = null;
    renderRegions(); CT.toForm(); CT.changed();
  }
  function worklistWin(filter) {
    const q = (filter || '').toLowerCase();
    const rows = CT.WORKLIST.filter(w => !q || (w.id + ' ' + w.last + ' ' + w.first + ' ' + w.acc).toLowerCase().includes(q));
    const tb = el('table', { class: 'grid' }, el('tr', null, ...['Patient ID', 'Patient Name', 'Sex', 'Birth Date', 'Accession', 'Procedure', 'Referring'].map(h => el('th', { text: h }))));
    rows.forEach(w => tb.append(el('tr', { class: 'click', ondblclick: () => { CT.closeModal(); fillFrom(w); }, onclick: e => { $$('tr', tb).forEach(r => r.classList.remove('sel')); e.currentTarget.classList.add('sel'); tb.dataset.sel = w.id; } },
      ...[w.id, w.last + ', ' + w.first, w.gender, `${w.y}/${w.m}/${w.d}`, w.acc, w.proc, w.ref].map(t => el('td', { text: t })))));
    if (!rows.length) tb.append(el('tr', null, el('td', { colspan: 7, text: 'No matching patients.' })));
    return tb;
  }
  function openWorklist(title, filter) {
    const holder = el('div', { class: 'tablewrap', style: { height: '300px' } });
    const search = el('input', { class: 'fld', id: 'wlSearch', placeholder: 'Search ID, name or accession', value: filter || '', style: { width: '260px', marginBottom: '8px' } });
    const draw = () => holder.replaceChildren(worklistWin(search.value));
    search.addEventListener('input', draw); draw();
    const load = () => { const id = holder.querySelector('table').dataset.sel; const w = CT.WORKLIST.find(x => x.id === id); if (!w) return CT.toast('Select a patient first.', true); CT.closeModal(); fillFrom(w); };
    CT.modal(CT.window(title, el('div', null, search, holder, el('div', { class: 'unit', text: 'Example scheduled patients (fictional). Double-click a row or select it and press Load.' })),
      [el('button', { class: 'btn', text: 'Load', onclick: load }), el('button', { class: 'btn', text: 'Cancel', onclick: CT.closeModal })], '') );
    $('#modalRoot .win').style.width = '820px';
  }
  function openMore() {
    const p = S.patient;
    const f = (id, label, input) => el('div', { class: 'frow2', style: { gridTemplateColumns: '150px 1fr' } }, el('label', { class: 'lbl', for: id, text: label }), input);
    const h = el('input', { class: 'fld', id: 'mHeight', value: p.height, inputmode: 'decimal' });
    const pr = el('select', { class: 'fld', id: 'mPreg' }, ...['N/A', 'Not pregnant', 'Possibly pregnant', 'Pregnant'].map(o => el('option', { value: o, text: o, selected: p.preg === o })));
    const al = el('input', { class: 'fld', id: 'mAllergy', value: p.allergy, placeholder: 'e.g. iodinated contrast' });
    const cm = el('textarea', { class: 'fld', id: 'mComments', style: { height: '60px', padding: '4px' } }); cm.value = p.comments;
    const save = () => { p.height = h.value; p.preg = pr.value; p.allergy = al.value; p.comments = cm.value; syncAlerts(); CT.closeModal(); CT.changed(); };
    CT.modal(CT.window('Patient Details - More', el('div', { style: { width: '460px' } }, f('mHeight', 'Height [cm]', h), f('mPreg', 'Pregnancy Status', pr), f('mAllergy', 'Allergies', al), f('mComments', 'Comments', cm)),
      [el('button', { class: 'btn', text: 'OK', onclick: save }), el('button', { class: 'btn', text: 'Cancel', onclick: CT.closeModal })]));
  }
  CT.resetPatient = function () {
    S.patient = CT.blankPatient(); S.cardId = null; S.region = 'suggested'; S.exam = null;
    renderRegions(); CT.toForm(); CT.goStep('patient');
  };

  /* ---------- init ---------- */
  CT.on('init', () => {
    $('#pProc').append(el('option', { value: '', text: '' }), ...CT.PROCS.map(p => el('option', { value: p.name, text: p.name })));
    $('#pVoice').append(...CT.VOICES.map(v => el('option', { value: v, text: v })));
    $('#pVoice').value = 'English';
    $$('#demo input, #demo select').forEach(i => i.addEventListener('input', () => {
      if (i.name === 'pAgeGroup') S.patient.agManual = true;
      if (i.id === 'pY' || i.id === 'pM' || i.id === 'pD') { i.value = i.value.replace(/\D/g, ''); S.patient.agManual = false; }
      fromForm(); if (i.id === 'pProc' || i.id.match(/^p[YMD]$/)) renderCards(); CT.changed();
    }));
    $$('#demo input[type=radio]').forEach(i => i.addEventListener('change', () => { if (i.name === 'pAgeGroup') S.patient.agManual = true; fromForm(); CT.changed(); }));
    $('#pY').addEventListener('input', e => { if (e.target.value.length === 4) $('#pM').focus(); });
    $('#pM').addEventListener('input', e => { if (e.target.value.length === 2) $('#pD').focus(); });
    $('#posBtn').onclick = openPosList;
    document.addEventListener('pointerdown', e => { const l = $('#posList'); if (!l.hidden && !l.contains(e.target) && !$('#posBtn').contains(e.target)) l.hidden = true; });
    $('#moreBtn').onclick = openMore;
    $('#findBtn').onclick = () => openWorklist('Find Patient', S.patient.id || S.patient.last);
    $('#tbWorklist').onclick = () => openWorklist('Worklist', '');
    $('#tbNew').onclick = () => {
      if (S.busy) return CT.toast('Wait until the scan finishes.', true);
      if (S.exam) CT.ask('New Patient', '<p>The current exam is not finished. Start a new patient anyway?</p>', [{ label: 'New Patient', primary: 1, fn: CT.resetPatient }, { label: 'Cancel' }]);
      else CT.resetPatient();
    };
    $('#tbCurrent').onclick = () => CT.toast(S.patient.last ? 'Current patient: ' + CT.patientName(S.patient) + (S.patient.id ? ' (ID ' + S.patient.id + ')' : '') : 'No current patient.');
    $('#tbAnon').onclick = () => {
      if (S.exam && S.exam.svDone) return;
      const n = String(Date.now()).slice(-5);
      Object.assign(S.patient, CT.blankPatient(), { id: 'ANON' + n, last: 'ANONYMOUS', first: '', gender: 'O', ageGroup: 'Adult', anon: true, agManual: true, op: S.patient.op, voice: S.patient.voice });
      CT.toForm(); CT.changed(); CT.toast('Anonymous (emergency) patient created. Correct the details later in the patient record.');
    };
    $('#okBtn').onclick = () => {
      const card = CT.card(S.cardId);
      if (!CT.cardAgeOk(card)) CT.toast('Note: the exam card age range does not match the patient age.', true);
      CT.emit('startExam');
    };
    renderRegions(); CT.toForm();
  });
  CT.on('state', syncReq);
})(window.CT);
