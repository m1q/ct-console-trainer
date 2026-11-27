/* CT Console Trainer — practice guide (Arabic / English), End Exam report, About */
(function (CT) {
  'use strict';
  const { $, el } = CT;
  const S = CT.S;

  const TARGET_AR = {
    ear: 'العظم الصدغي: من أسفل قمة الخشاء (mastoid tip) إلى أعلى حافة الصخرة (petrous ridge)',
    head: 'الدماغ كاملاً: من قاعدة الجمجمة إلى قمة الرأس (vertex)',
    sinus: 'الجيوب الأنفية: من الجيب الجبهي إلى أرضية الجيب الفكي'
  };
  function targetKey(card) { return !card ? 'ear' : card.id === 'sinus' ? 'sinus' : card.region === 'head' ? 'head' : 'ear'; }
  function paramsText(card, ar) {
    const k = targetKey(card);
    const t = {
      ear: ['120 kV و 300 mAs (حسب البطاقة)، إعادة البناء 2.1 بسمك 0.67 mm وزيادة 0.67 mm، الفلتر Y-Sharp (YE)، النافذة C 600 / W 4095، والـ 2.2 Cor للمقاطع التاجية.',
        '120 kV, 300 mAs (per card); recon 2.1 at 0.67 mm thickness / 0.67 mm increment, filter Y-Sharp (YE), window C 600 / W 4095; 2.2 Cor gives the coronal images.'],
      head: ['إعادة البناء 2.1 بسمك 5 mm وفلتر UB (Brain) ونافذة الدماغ C 40 / W 80، و 2.2 للعظم بسمك 2 mm وفلتر حاد.',
        'Recon 2.1 at 5 mm with the UB (Brain) filter and brain window C 40 / W 80; 2.2 is a 2 mm bone series with a sharp filter.'],
      sinus: ['مقاطع 2 mm محورية وتاجية بفلتر Y-Detail (YD) ونافذة عظم.', '2 mm axial and coronal series with the Y-Detail (YD) filter and a bone window.']
    }[k];
    return ar ? t[0] : t[1];
  }

  /* ---------------- guide steps ---------------- */
  function steps() {
    const e = S.exam, card = CT.card(S.cardId), ok = CT.patientCheck();
    const tk = targetKey(card);
    return [
      { done: ok.all, ar: '<b>بيانات المريض:</b> الحقول المظللة بالبرتقالي إجبارية: Patient ID و Last Name و Gender و Age Group. أدخل تاريخ الميلاد (YYYY/MM/DD) حتى يُحسب العمر ويتحدد الـ Age Group تلقائياً. يمكنك تحميل مريض تجريبي من <b>Worklist</b>.',
        en: '<b>Patient details:</b> the orange fields are required: Patient ID, Last Name, Gender and Age Group. Enter the date of birth (YYYY/MM/DD) so the age and Age Group fill in. You can load an example patient from <b>Worklist</b>.' },
      { done: !!S.patient.pos, ar: '<b>وضعية المريض:</b> اضغط صورة الطاولة واختر <b>Head First - Supine</b> (الرأس أولاً، مستلقٍ على الظهر).',
        en: '<b>Patient position:</b> tap the table picture and choose <b>Head First - Supine</b>.' },
      { done: !!card && card.supported, ar: '<b>الـ Exam Card:</b> اضغط <b>Ear</b> ثم اختر البطاقة حسب العمر: <b>IAC 0-6y</b> حتى 6 سنوات، <b>IAC 6yrs+</b> من 6 سنوات، و <b>IAC</b> للبالغين. (أو Head ← Brain لفحص الدماغ.)',
        en: '<b>Exam card:</b> tap <b>Ear</b>, then pick by age: <b>IAC 0-6y</b> under 6, <b>IAC 6yrs+</b> from 6 years, <b>IAC</b> for adults. (Or Head → Brain for a brain scan.)' },
      { done: !!e, ar: 'اضغط <b>OK</b> للانتقال إلى شاشة التخطيط <b>Plan</b>.', en: 'Press <b>OK</b> to open the <b>Plan</b> screen.' },
      { done: !!e && e.svDone, ar: '<b>السكاوت (Surview):</b> اضغط <b>Go</b> ثم زر <b>Start Scan</b> الأصفر أسفل اليمين لأخذ الصورة الأمامية والجانبية.',
        en: '<b>Surview:</b> press <b>Go</b>, then the yellow <b>Start Scan</b> button (bottom right) to acquire the frontal and lateral surviews.' },
      { done: !!e && (e.moved || e.hDone), skip: e && !CT.item('h'), ar: `<b>التخطيط:</b> اسحب صندوق المسح (رقم 2) على السكاوت ليغطي ${TARGET_AR[tk]}. اسحب الحافة العليا أو السفلى لتغيير الطول، أو من الوسط لتحريكه. القيم تظهر في مربع Start / End.`,
        en: `<b>Planning:</b> drag scan box 2 on the surview to cover the ${card && card.target ? card.target.what : 'target anatomy'}. Drag the top or bottom edge to resize, or the middle to move it. Values show in the Start / End box.` },
      { done: !!e && (e.checked || e.hDone), skip: e && !CT.item('h'), ar: '<b>المعاملات:</b> اضغط <b>Show All...</b> وراجع: ' + paramsText(card, true), en: '<b>Parameters:</b> press <b>Show All...</b> and check: ' + paramsText(card, false) },
      { done: !!e && e.reconDone, skip: e && !CT.item('h'), ar: '<b>المسح الحلزوني:</b> اضغط <b>Go</b> ثم <b>Start Scan</b>، وانتظر انتهاء إعادة البناء (Reconstruction).', en: '<b>Helical scan:</b> press <b>Go</b>, then <b>Start Scan</b>, and wait for the reconstruction to finish.' },
      { done: !!e && e.viewed, skip: e && !CT.item('h'), ar: '<b>مراجعة الصور:</b> افتح تبويب <b>View</b>، مرّر بين المقاطع (عجلة الماوس أو السحب أو الشريط)، غيّر النافذة، وجرّب القياس.', en: '<b>Review:</b> open the <b>View</b> tab, scroll through the slices (wheel, drag or slider), change the window and try a measurement.' },
      { done: !!e && e.ended, ar: 'اضغط <b>End Exam</b> لإنهاء الفحص وعرض تقرير الجرعة وتقييم خطواتك.', en: 'Press <b>End Exam</b> to finish, then read the dose report and your step check.' }
    ].filter(s => !s.skip);
  }
  let listOpen = false;
  function renderGuide() {
    const g = $('#guide'), wasHidden = g.hidden;
    g.hidden = !S.guideOpen; $('#guideBtn').classList.toggle('on', S.guideOpen);
    if (wasHidden !== g.hidden) CT.fit();
    if (!S.guideOpen) return;
    const ar = S.lang === 'ar', list = steps(), curI = list.findIndex(s => !s.done);
    const allDone = curI < 0, cs = list[allDone ? list.length - 1 : curI];
    const cur = el('div', { class: 'g-cur' + (ar ? ' rtl' : '') + (allDone ? ' alldone' : ''), dir: ar ? 'rtl' : 'ltr' },
      el('span', { class: 'n', text: allDone ? '✓' : String(curI + 1) }),
      el('div', null, el('div', { class: 'of', text: allDone ? (ar ? 'أحسنت! اكتملت كل الخطوات' : 'All steps done') : (ar ? `الخطوة ${curI + 1} من ${list.length}` : `Step ${curI + 1} of ${list.length}`) }),
        el('div', { html: allDone ? (ar ? 'يمكنك بدء مريض جديد من <b>New</b> في شاشة Patient، أو مراجعة الدراسات من زر <b>Scan ▾</b> ← Review.' : 'Start a new patient with <b>New</b> on the Patient screen, or open stored studies from <b>Scan ▾</b> → Review.') : (ar ? cs.ar : cs.en) })));
    const ctrl = el('div', { class: 'g-ctrl' },
      el('div', { class: 'seg' }, el('button', { class: ar ? 'on' : '', text: 'عربي', onclick: () => { S.lang = 'ar'; CT.store.set('lang', 'ar'); renderGuide(); } }), el('button', { class: ar ? '' : 'on', text: 'EN', onclick: () => { S.lang = 'en'; CT.store.set('lang', 'en'); renderGuide(); } })),
      el('button', { class: 'gb', 'aria-label': 'Hide guide', text: '✕', onclick: () => { S.guideOpen = false; listOpen = false; CT.store.set('guideOpen', false); renderGuide(); } }),
      el('button', { class: 'gb', style: { gridColumn: 'span 2' }, 'aria-expanded': String(listOpen), text: listOpen ? (ar ? 'إخفاء الخطوات' : 'Hide steps') : (ar ? 'كل الخطوات' : 'All steps'), onclick: () => { listOpen = !listOpen; renderGuide(); } }));
    const pop = el('div', { class: 'g-list' + (ar ? ' rtl' : ''), hidden: !listOpen });
    list.forEach((s, i) => pop.append(el('div', { class: 'g-step' + (s.done ? ' done' : '') + (i === curI ? ' cur' : '') },
      el('span', { class: 'n', text: s.done ? '✓' : String(i + 1) }), el('div', { html: ar ? s.ar : s.en }))));
    pop.append(el('div', { class: 'g-tip', html: ar
      ? 'هذا تمرين على واجهة الجهاز فقط. الصور مأخوذة من رأس اصطناعي (phantom) وليست لمريض حقيقي، وأرقام الجرعة تقريبية للتعليم. زر <b>?</b> في الأعلى يُظهر أو يُخفي الدليل.'
      : 'Interface practice only. Images come from a synthetic head phantom, not a patient, and dose figures are teaching approximations. The <b>?</b> button at the top shows or hides this guide.' }));
    g.replaceChildren(pop, cur, ctrl);
  }

  /* ---------------- End Exam ---------------- */
  function checks() {
    const e = S.exam, p = S.patient, card = e.card, age = CT.ageOf(p), ar = S.lang === 'ar';
    const ok = CT.patientCheck(), out = [];
    const add = (pass, en, arT, noteEn, noteAr, warnOnly) => out.push({ pass, warn: !pass && warnOnly, t: ar ? arT : en, note: ar ? noteAr : noteEn });
    add(ok.all, 'Required patient details entered', 'إدخال بيانات المريض الإجبارية', ok.all ? '' : 'Patient ID, last name, gender and age group are required.', ok.all ? '' : 'رقم المريض والاسم الأخير والجنس والفئة العمرية حقول إجبارية.');
    add(!!p.weight, 'Weight entered', 'إدخال الوزن', p.weight ? '' : 'Weight is used for dose and contrast decisions.', p.weight ? '' : 'الوزن مهم لحساب الجرعة ومادة التباين.', true);
    const agOk = !age || CT.ageGroupFor(age.years) === p.ageGroup;
    add(agOk, 'Age group matches the age', 'الفئة العمرية مطابقة للعمر', agOk ? '' : `Age ${age && age.text} should be "${age && CT.ageGroupFor(age.years)}".`, agOk ? '' : `العمر ${age && age.text} يجب أن تكون فئته "${age && CT.ageGroupFor(age.years)}".`);
    const posOk = p.pos === 'HFS';
    add(posOk, 'Position: Head First - Supine', 'الوضعية: Head First - Supine', posOk ? '' : 'Head scans are done head first, supine.', posOk ? '' : 'فحوصات الرأس تكون الرأس أولاً والمريض مستلقٍ على ظهره.');
    const proc = CT.PROCS.find(x => x.name === p.proc);
    const cardOk = CT.cardAgeOk(card) && (!proc || proc.region === card.region || (proc.name === 'CT SINUS' && card.id === 'sinus'));
    add(cardOk, 'Exam card fits the procedure and age', 'الـ Exam Card مناسبة للإجراء والعمر', cardOk ? '' : `"${card.name}" does not match ${p.proc || 'the procedure'} / age ${age ? age.text : '?'}.`, cardOk ? '' : `البطاقة "${card.name}" لا تناسب ${p.proc || 'الإجراء'} أو العمر ${age ? age.text : '?'}.`);
    add(e.svDone, 'Surview acquired first', 'أخذ السكاوت أولاً', '', '');
    const h = CT.item('h');
    if (h && card.target) {
      const tg = card.target, top = Math.max(h.start, h.end), bot = Math.min(h.start, h.end), len = top - bot;
      const cov = top >= tg.top && bot <= tg.bottom;
      add(cov, 'Scan range covers the target', 'مدى المسح يغطي المنطقة المطلوبة', cov ? `${CT.num(top, 1)} to ${CT.num(bot, 1)} mm` : `Range ${CT.num(top, 1)} to ${CT.num(bot, 1)} mm must include ${tg.top} to ${tg.bottom} mm (${tg.what}).`,
        cov ? `${CT.num(top, 1)} إلى ${CT.num(bot, 1)} mm` : `المدى ${CT.num(top, 1)} إلى ${CT.num(bot, 1)} mm يجب أن يشمل ${tg.top} إلى ${tg.bottom} mm.`);
      const lenOk = len <= tg.maxLen;
      add(lenOk, 'Scan range not longer than needed', 'مدى المسح ليس أطول من اللازم', lenOk ? `${CT.num(len, 1)} mm` : `${CT.num(len, 1)} mm is more than ${tg.maxLen} mm: extra dose to the eyes/brain.`, lenOk ? `${CT.num(len, 1)} mm` : `${CT.num(len, 1)} mm أكثر من ${tg.maxLen} mm: جرعة إضافية بلا فائدة.`, true);
      const r1 = CT.item('r1'), k = targetKey(card);
      const sharp = /Sharp|Detail/.test(r1.filter);
      const rOk = k === 'ear' ? r1.thick <= 1 && sharp : k === 'head' ? /UB/.test(r1.filter) : r1.thick <= 2;
      add(rOk, 'Reconstruction suits the exam', 'إعادة البناء مناسبة للفحص', `${r1.idx}: ${CT.num(r1.thick)} mm, ${r1.filter}`, `${r1.idx}: ${CT.num(r1.thick)} mm، ${r1.filter}`);
      add(e.reconDone, 'Helical scan and reconstruction completed', 'إكمال المسح الحلزوني وإعادة البناء', '', '');
      add(!!e.viewed, 'Images reviewed before ending', 'مراجعة الصور قبل الإنهاء', '', '', true);
    }
    return out;
  }
  function doseRows() {
    const e = S.exam, rows = [];
    const sv = CT.item('sv'); if (e.svDone) rows.push(['Surview, ' + sv.mode, `${sv.kv} kV, ${sv.ma} mA`, CT.num(CT.dose.svCTDI(sv), 2), CT.num(CT.dose.svDLP(sv), 1)]);
    const h = CT.item('h'); if (h && e.hDone) rows.push([h.label, `${h.kv} kV, ${h.mas} mAs`, CT.num(CT.dose.heliCTDI(h), 1), CT.num(CT.dose.heliDLP(h), 0)]);
    const tot = (e.svDone ? CT.dose.svDLP(sv) : 0) + (h && e.hDone ? CT.dose.heliDLP(h) : 0);
    return { rows, tot };
  }
  function endSummary() {
    const e = S.exam, ar = S.lang === 'ar';
    e.ended = true; e.endTime = new Date();
    CT.studyFromExam(e);
    const d = doseRows();
    const tb = el('table', { class: 'grid' }, el('tr', null, ...['Scan', 'Technique', 'CTDIvol [mGy]', 'DLP [mGy*cm]'].map(t => el('th', { text: t }))),
      ...d.rows.map(r => el('tr', null, ...r.map(c => el('td', { class: 'num', text: c })))),
      el('tr', null, el('td', { html: '<b>Total</b>' }), el('td'), el('td'), el('td', { class: 'num', html: `<b>${CT.num(d.tot, 0)}</b>` })));
    const series = e.series.map(s => `${s.num} · ${s.kind === 'scout' ? 'Surview' : s.label} · ${s.n} images`).join('<br>');
    const left = el('div', null, el('div', { class: 'group-h', text: 'Dose Report' }), el('div', { class: 'tablewrap', style: { marginBottom: '10px' } }, tb),
      el('div', { class: 'group-h', text: 'Stored Series' }), el('div', { style: { padding: '8px', fontSize: '12px', lineHeight: 1.6 }, html: series || 'None' }),
      el('div', { class: 'unit', style: { padding: '0 8px' }, text: 'Dose values are teaching approximations from a simple model, not measurements.' }));
    const list = checks(), pass = list.filter(c => c.pass).length;
    CT.track('exam_end', { exam_card: e.card.name, score: pass, steps_total: list.length });
    const right = el('div', { class: ar ? 'rtl' : '' }, el('div', { class: 'group-h', text: ar ? 'تقييم الخطوات' : 'Step check' }),
      el('div', { style: { display: 'flex', alignItems: 'baseline', gap: '10px', padding: '6px 4px' } }, el('span', { class: 'score num', text: `${pass} / ${list.length}` }), el('span', { class: 'unit', text: ar ? 'خطوات صحيحة' : 'steps correct' })),
      ...list.map(c => el('div', { class: 'check' }, el('span', { class: 'mk ' + (c.pass ? 'y' : c.warn ? 'w' : 'n'), text: c.pass ? '✓' : c.warn ? '!' : '✕' }), el('div', null, c.t, c.note ? el('small', { text: c.note }) : null))));
    const foot = [
      el('button', { class: 'btn', text: 'Review Images', disabled: !e.reconDone, onclick: () => { CT.closeModal(); CT.goStep('view'); } }),
      el('button', { class: 'btn', style: { fontWeight: 700 }, text: 'New Patient', onclick: () => { CT.closeModal(); CT.resetPatient(); } })];
    CT.modal(CT.window('Exam Completed - ' + CT.patientName(S.patient), el('div', { style: { display: 'contents' } }, left, right), foot, 'endwin'));
    CT.status('Exam ended. Images stored.'); CT.renderTabs(); CT.changed();
  }
  CT.on('endExam', () => {
    const e = S.exam; if (!e || S.busy) return;
    if (e.ended) return endSummary();
    const msg = e.reconDone ? '<p>End the exam? The images will be stored in the local database.</p>' : '<p>The planned helical scan has not been done. End the exam anyway?</p>';
    CT.ask('End Exam', msg, [{ label: 'End Exam', primary: 1, fn: endSummary }, { label: 'Cancel' }]);
  });

  function about() {
    CT.modal(CT.window('About CT Console Trainer', el('div', { html:
      '<p><b>CT Console Trainer</b> is a practice mock-up of a CT scanner console workflow for radiography students: register the patient, choose the exam card, take the surview, plan the scan, check the parameters, scan and review the images.</p>' +
      '<p>It is for education only. It is not affiliated with or endorsed by any scanner manufacturer, and it is not a medical device. Images are drawn from a synthetic phantom, with no patient data. Dose numbers are teaching approximations.</p>' +
      '<p class="rtl">برنامج تعليمي لتمرين طلاب الأشعة على خطوات تشغيل جهاز المفراس (CT). غير تابع لأي شركة مصنّعة، والصور من رأس اصطناعي وليست لمرضى حقيقيين.</p>' }),
    [el('button', { class: 'btn', text: 'Close', onclick: CT.closeModal })], 'msgwin'));
  }

  CT.on('init', () => {
    $('#guideBtn').onclick = () => { S.guideOpen = !S.guideOpen; CT.store.set('guideOpen', S.guideOpen); renderGuide(); };
    $('#aboutBtn').onclick = about;
    $('#showAllBtn').addEventListener('click', () => { if (S.exam) { S.exam.checked = true; CT.changed(); } });
  });
  CT.on('screen', id => { if (id === 'scr-viewer' && S.mode === 'scan' && S.exam && S.exam.reconDone) { S.exam.viewed = true; renderGuide(); } });
  CT.on('state', renderGuide);
})(window.CT);
