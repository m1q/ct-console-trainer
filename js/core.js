/* CT Console Trainer — core: state, catalog, helpers, layout, tabs, status */
window.CT = window.CT || {};
(function (CT) {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  CT.$ = $; CT.$$ = $$;

  CT.el = function (tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(kid));
    return e;
  };
  CT.num = (n, d = 2) => { if (n == null || isNaN(n)) return ''; const s = (+n).toFixed(d); return d ? s.replace(/\.?0+$/, '') : s; };
  CT.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  CT.store = {
    get(k, d) { try { const v = localStorage.getItem('ctTrainer.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ctTrainer.' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };

  /* ---------------- events ---------------- */
  const handlers = {};
  CT.on = (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); };
  CT.emit = (ev, data) => { (handlers[ev] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); };
  CT.changed = () => CT.emit('state');
  /* usage analytics (GitHub Pages build only); never sends anything typed into the forms */
  CT.track = (name, params) => { try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (e) { /* ignore */ } };

  /* ---------------- catalog ---------------- */
  CT.VOICES = ['Arabic', 'Chinese', 'Danish', 'Dutch', 'English', 'French', 'Georgian', 'German', 'Hebrew', 'Italian', 'Japanese', 'Norwegian', 'Russian', 'Spanish', 'Thai', 'Swedish', 'Turkish', 'Greek', 'Vietnamese', 'Romanian', 'Portuguese', 'Korean', 'Czech', 'Hungarian', 'Slovenian', 'Latvian', 'Lithuanian', 'None'];
  CT.PROCS = [
    { name: 'CT FOR TEMPORAL BONE', region: 'ear' }, { name: 'CT BRAIN', region: 'head' }, { name: 'CT SINUS', region: 'head' },
    { name: 'CT NECK', region: 'neck' }, { name: 'CT CHEST', region: 'thorax' }, { name: 'CT C-SPINE', region: 'spine' }, { name: 'CT ABDOMEN', region: 'abdomen' }];
  CT.POSITIONS = [
    { id: 'HFS', name: 'Head First - Supine' }, { id: 'HFP', name: 'Head First - Prone' },
    { id: 'FFS', name: 'Feet First - Supine' }, { id: 'FFP', name: 'Feet First - Prone' },
    { id: 'HFDL', name: 'Head First - Decubitus Left', dec: 1 }, { id: 'HFDR', name: 'Head First - Decubitus Right', dec: 1 },
    { id: 'FFDL', name: 'Feet First - Decubitus Left', dec: 1 }, { id: 'FFDR', name: 'Feet First - Decubitus Right', dec: 1 }];
  CT.REGIONS = [
    { id: 'head', name: 'Head' }, { id: 'ear', name: 'Ear' }, { id: 'neck', name: 'Neck' }, { id: 'thorax', name: 'Thorax' },
    { id: 'cardiac', name: 'Cardiac' }, { id: 'spine', name: 'Spine' }, { id: 'abdomen', name: 'Abdomen' },
    { id: 'ortho', name: 'Orthoped' }, { id: 'interv', name: 'Interventi...' }];
  CT.FILTERS = ['Y-Sharp (YE)', 'Y-Detail (YD)', 'Sharp (C)', 'Detail (D)', 'Standard (B)', 'Smooth (A)', 'UB (Brain)', 'Lung (L)'];
  CT.COLLS = { '16 x 0.625': 10, '32 x 0.625': 20, '64 x 0.625': 40, '16 x 1.25': 20, '32 x 1.25': 40 };
  CT.PITCHES = [0.359, 0.563, 0.671, 0.985, 1.171];
  CT.ROTS = [0.4, 0.5, 0.75, 1.0, 1.5];

  const recon = o => Object.assign({
    type: 'recon', parent: 'h', prefix: '', orient: 'axial', thick: 1, inc: 1, filter: 'Y-Sharp (YE)', enh: 0, recMode: 'Standard',
    winType: 'Type In', wc: 600, ww: 4095, render: 'Average', matrix: 768, resultDir: 'Feet to head', omar: false, review: false,
    autoStorage: true, autoFilm: false, merge: false, autoLaunch: 'None', userLabel: ''
  }, o);
  const ear = (id, name, age, kv, mas) => ({
    id, region: 'ear', name, kind: 'clin', age, supported: true, proc: 'CT FOR TEMPORAL BONE', surview: 'dual',
    heli: { label: 'IAC/Temporal Bones, Heli', kv, mas, start: -76, end: -125, fov: 250 },
    target: { top: -100, bottom: -140, maxLen: 75, what: 'temporal bones (mastoid tip to above the petrous ridge)' },
    recons: [recon({ key: 'r1', idx: '2.1' }), recon({ key: 'r2', idx: '2.2', prefix: 'Cor ', orient: 'coronal' })]
  });
  const head = (id, name, age, mas) => ({
    id, region: 'head', name, kind: 'clin', age, supported: true, proc: 'CT BRAIN', surview: 'lateral',
    heli: { label: 'Brain, Heli', kv: 120, mas, start: -12, end: -134, fov: 250 },
    target: { top: -2, bottom: -132, maxLen: 150, what: 'whole brain (skull base to vertex)' },
    recons: [recon({ key: 'r1', idx: '2.1', thick: 5, inc: 5, filter: 'UB (Brain)', wc: 40, ww: 80, matrix: 512 }),
      recon({ key: 'r2', idx: '2.2', thick: 2, inc: 2, filter: 'Y-Sharp (YE)', wc: 500, ww: 2000, prefix: 'Bone ', matrix: 512 })]
  });
  const sinus = {
    id: 'sinus', region: 'head', name: 'Sinus', kind: 'clin', age: [6, 200], supported: true, proc: 'CT SINUS', surview: 'dual',
    heli: { label: 'Sinus, Heli', kv: 120, mas: 120, start: -78, end: -150, fov: 200 },
    target: { top: -80, bottom: -160, maxLen: 95, what: 'paranasal sinuses (frontal to maxillary floor)' },
    recons: [recon({ key: 'r1', idx: '2.1', thick: 2, inc: 2, filter: 'Y-Detail (YD)', wc: 400, ww: 2500, matrix: 512 }),
      recon({ key: 'r2', idx: '2.2', prefix: 'Cor ', orient: 'coronal', thick: 2, inc: 2, filter: 'Y-Detail (YD)', wc: 400, ww: 2500, matrix: 512 })]
  };
  const sv = (region, mode, supported) => ({ id: region + '-sv-' + mode, region, name: 'Surview, ' + mode[0].toUpperCase() + mode.slice(1), kind: 'sv', surview: mode, age: [0, 200], supported });
  const na = (region, names) => names.map((n, i) => ({ id: region + '-' + i, region, name: n, kind: 'clin', age: [0, 200], supported: false }));

  CT.CARDS = [
    ear('iac', 'IAC', [18, 200], 120, 350), ear('iac06', 'IAC 0-6y', [0, 6], 100, 200), ear('iac6', 'IAC 6yrs+', [6, 18], 120, 300),
    sv('ear', 'lateral', true), sv('ear', 'frontal', true), sv('ear', 'dual', true),
    head('brain', 'Brain', [18, 200], 280), head('brainc', 'Brain Child', [0, 18], 200), sinus,
    sv('head', 'lateral', true), sv('head', 'frontal', true), sv('head', 'dual', true),
    ...na('neck', ['Neck', 'Neck Angio']), sv('neck', 'dual', false),
    ...na('thorax', ['Chest', 'HRCT', 'Low Dose Chest']), sv('thorax', 'dual', false),
    ...na('cardiac', ['Calcium Score', 'Coronary CTA']),
    ...na('spine', ['C-Spine', 'L-Spine']), sv('spine', 'lateral', false),
    ...na('abdomen', ['Abdomen', 'KUB', 'Triphasic Liver']), sv('abdomen', 'frontal', false),
    ...na('ortho', ['Wrist', 'Knee', 'Ankle']),
    ...na('interv', ['Biopsy', 'Drainage'])
  ];
  CT.card = id => CT.CARDS.find(c => c.id === id);

  /* ---------------- dose / timing model (teaching approximations) ---------------- */
  CT.dose = {
    heliCTDI: h => 0.1507 * h.mas * Math.pow(h.kv / 120, 2.5),
    heliLen: h => Math.abs(h.end - h.start),
    heliDLP: h => CT.dose.heliCTDI(h) * (CT.dose.heliLen(h) + 16.7) / 10,
    heliTime: h => CT.dose.heliLen(h) / ((CT.COLLS[h.coll] || 10) * h.pitch / h.rot) + 0.1,
    svViewDLP: s => 0.5 * (s.length / 200) * (s.ma / 30) * Math.pow(s.kv / 80, 2.5),
    svViews: s => s.mode === 'dual' ? ['frontal', 'lateral'] : [s.mode],
    svDLP: s => CT.dose.svViewDLP(s) * CT.dose.svViews(s).length,
    svCTDI: s => CT.dose.svDLP(s) / (s.length / 10),
    nImages: (r, h) => Math.max(1, Math.round((r.orient === 'axial' ? CT.dose.heliLen(h) : CT.dose.coronalSpan) / r.inc)),
    coronalSpan: 96
  };
  CT.reconLabel = r => r.userLabel || (r.prefix + CT.num(r.thick) + 'x' + CT.num(r.inc));

  /* ---------------- state ---------------- */
  CT.blankPatient = () => ({ id: '', last: '', first: '', gender: '', y: '', m: '', d: '', ageGroup: '', weight: '', acc: '', proc: '', ref: '', req: '', op: '', voice: 'English', pos: '', height: '', preg: 'N/A', allergy: '', comments: '' });
  CT.S = {
    mode: 'scan', step: 'patient', patient: CT.blankPatient(), region: 'suggested', cardId: null, exam: null,
    studies: [], viewing: null, guideOpen: CT.store.get('guideOpen', true), lang: CT.store.get('lang', 'ar'), busy: false
  };

  CT.ageOf = p => {
    const y = +p.y, m = +p.m || 1, d = +p.d || 1;
    if (!y || y < 1900) return null;
    const now = new Date(), b = new Date(y, m - 1, d);
    if (isNaN(b) || b > now) return null;
    let yrs = now.getFullYear() - b.getFullYear();
    const md = (now.getMonth() - b.getMonth()) * 100 + (now.getDate() - b.getDate());
    if (md < 0) yrs--;
    const months = (now.getFullYear() - b.getFullYear()) * 12 + now.getMonth() - b.getMonth() - (now.getDate() < b.getDate() ? 1 : 0);
    return { years: yrs, months, text: yrs >= 2 ? yrs + 'Y' : months >= 1 ? months + 'M' : Math.max(0, Math.floor((now - b) / 864e5)) + 'D' };
  };
  CT.ageGroupFor = yrs => yrs == null ? '' : yrs < 1 ? 'Infant' : yrs < 18 ? 'Child' : 'Adult';
  CT.patientName = p => [p.last, p.first].filter(Boolean).join(' ').toUpperCase() || 'UNKNOWN';

  /* ---------------- layout: scale the 1280x800 console to the device ---------------- */
  CT.scale = 1;
  function fit() {
    const app = $('#app'), st = $('#stage');
    const gd = $('#guide'), gh = gd && !gd.hidden ? gd.offsetHeight + 20 : 0;
    const availH = Math.max(200, app.clientHeight - gh);
    const s = Math.min(app.clientWidth / 1294, availH / 814, 1.75);
    CT.scale = Math.max(0.2, s);
    st.style.setProperty('--s', CT.scale);
    st.style.top = (availH / 2) + 'px';
    const portraitPhone = innerWidth < 700 && innerHeight > innerWidth;
    $('#rotate').hidden = !portraitPhone || CT.rotateDismissed;
    CT.emit('resize');
  }
  CT.fit = fit;
  CT.fitCanvas = function (cv) {
    const r = cv.parentElement.getBoundingClientRect();
    const w = Math.max(10, Math.round(r.width * (devicePixelRatio || 1))), h = Math.max(10, Math.round(r.height * (devicePixelRatio || 1)));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; return true; }
    return false;
  };
  /* pointer position in canvas pixel space (works through the CSS scale transform) */
  CT.ptr = function (cv, e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height, k: cv.width / r.width * CT.scale };
  };

  /* ---------------- clock + status box ---------------- */
  const pad = n => String(n).padStart(2, '0');
  CT.dateStr = d => pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + '/' + String(d.getFullYear()).slice(2);
  CT.timeStr = d => pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  CT.longDate = d => d.getDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ', ' + d.getFullYear() + ' ' + CT.timeStr(d);
  function tick() { const d = new Date(); $('#sbDate').textContent = CT.dateStr(d); $('#sbTime').textContent = CT.timeStr(d); }
  CT.status = function (msg, xray) { $('#sbMsg').textContent = msg; $('#statusBox').classList.toggle('xray', !!xray); };

  let toastT;
  CT.toast = function (msg, bad) {
    const t = $('#toast'); t.textContent = msg; t.className = bad ? 'bad' : ''; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3200);
  };

  /* ---------------- modal windows ---------------- */
  CT.modal = function (win) { const root = $('#modalRoot'); root.replaceChildren(win); root.classList.toggle('docked', win.classList.contains('saw')); root.hidden = false; };
  CT.closeModal = function () { const root = $('#modalRoot'); root.hidden = true; root.classList.remove('docked'); root.replaceChildren(); CT.emit('modalClosed'); };
  CT.window = function (title, body, foot, cls) {
    return CT.el('div', { class: 'win ' + (cls || ''), role: 'dialog', 'aria-label': title },
      CT.el('div', { class: 'win-h' }, CT.el('span', { text: title }), CT.el('button', { 'aria-label': 'Close', text: '✕', onclick: CT.closeModal })),
      CT.el('div', { class: 'win-b' }, body), foot ? CT.el('div', { class: 'win-f' }, foot) : null);
  };
  CT.ask = function (title, html, buttons) {
    const foot = buttons.map(b => CT.el('button', { class: 'btn', style: b.primary ? { fontWeight: 700 } : null, text: b.label, onclick: () => { CT.closeModal(); b.fn && b.fn(); } }));
    CT.modal(CT.window(title, CT.el('div', { html }), foot, 'msgwin'));
  };

  /* ---------------- tabs / mode / screens ---------------- */
  CT.showScreen = function (id) {
    ['scr-patient', 'scr-plan', 'scr-viewer', 'scr-dir'].forEach(s => { $('#' + s).hidden = s !== id; });
    $('#statusBox').hidden = !(id === 'scr-patient' || id === 'scr-plan');
    CT.emit('screen', id);
  };
  CT.goStep = function (step) {
    const S = CT.S; S.step = step;
    if (step === 'patient') CT.showScreen('scr-patient');
    else if (step === 'plan' || step === 'acq') CT.showScreen('scr-plan');
    else if (step === 'view') { CT.showScreen('scr-viewer'); }
    CT.renderTabs(); CT.changed();
  };
  CT.renderTabs = function () {
    const S = CT.S, nav = $('#tabs'); nav.replaceChildren();
    const ex = S.exam;
    let tabs;
    if (S.mode === 'scan') {
      tabs = [
        { id: 'patient', label: 'Patient', on: !S.busy },
        { id: 'plan', label: 'Plan', on: !!ex && !S.busy },
        { id: 'acq', label: 'Acquisition', on: !!ex && (S.busy || ex.svDone) },
        { id: 'view', label: 'View', on: !!ex && ex.reconDone && !S.busy },
        { id: 'end', label: 'End Exam', on: !!ex && ex.svDone && !S.busy }];
    } else {
      tabs = [{ id: 'dir', label: 'Directory', on: true }, { id: 'rev', label: 'Review', on: !!S.viewing },
        { id: 'ana', label: 'Analysis', on: false }, { id: 'film', label: 'Film', on: false }, { id: 'rep', label: 'Report', on: false }];
    }
    const cur = S.mode === 'scan' ? S.step : S.revStep;
    tabs.forEach(t => nav.append(CT.el('button', {
      class: 'tab' + (cur === t.id ? ' active' : ''), disabled: !t.on, text: t.label,
      onclick: () => CT.emit('tab', t.id)
    })));
    $('#modeBtn').textContent = (S.mode === 'scan' ? 'Scan' : 'Review') + ' ▾';
  };
  CT.on('tab', id => {
    const S = CT.S;
    if (S.mode === 'scan') {
      if (id === 'end') return CT.emit('endExam');
      if (id === 'acq') return CT.goStep('plan');
      CT.goStep(id);
    } else {
      S.revStep = id;
      CT.showScreen(id === 'dir' ? 'scr-dir' : 'scr-viewer');
      CT.renderTabs(); CT.changed();
    }
  });
  CT.setMode = function (mode) {
    const S = CT.S; if (S.busy) return CT.toast('Wait until the current scan finishes.', true);
    S.mode = mode;
    if (mode === 'scan') CT.goStep(S.step === 'view' && !S.exam ? 'patient' : S.step);
    else { S.revStep = 'dir'; CT.showScreen('scr-dir'); CT.renderTabs(); CT.changed(); }
  };

  document.addEventListener('DOMContentLoaded', () => {
    addEventListener('resize', fit); fit(); tick(); setInterval(tick, 1000);
    $('#rotateGo').onclick = () => { CT.rotateDismissed = true; fit(); };
    $('#modeBtn').onclick = () => CT.setMode(CT.S.mode === 'scan' ? 'review' : 'scan');
    $('#modalRoot').addEventListener('pointerdown', e => { if (e.target.id === 'modalRoot') CT.closeModal(); });
    CT.emit('init');
    CT.renderTabs(); CT.goStep('patient');
  });
})(window.CT);
