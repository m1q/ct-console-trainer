# CT Console Trainer

A browser practice mock-up of a CT scanner console workflow (temporal bone / IAC exam) for radiography students:
register the patient, choose the patient position and exam card, take the surview, plan the scan range,
check the scan and reconstruction parameters, scan, review the images, and end the exam with a dose report and a step check.

برنامج تعليمي على المتصفح لتمرين طلاب الأشعة على خطوات تشغيل جهاز المفراس (CT) لفحص العظم الصدغي، مع دليل خطوات بالعربي والإنكليزي.

**Live:** https://m1q.github.io/ct-console-trainer/

Works best on an iPad or a computer in landscape.

## Notes

- Educational use only. Not affiliated with any scanner manufacturer and not a medical device.
- Images are generated in the browser from a synthetic head phantom (`js/phantom.js`). No patient data.
- Dose figures come from a simple teaching model, not measurements.
- The GitHub Pages build adds Google Analytics (ID in `tools/ga-id`): page views plus step events (`exam_start`, `surview_done`, `scan_done`, `images_review`, `exam_end` with the score). Nothing typed into the forms is sent.

## Files

- `index.html`: layout and styles (written as a page fragment, without doctype or head)
- `js/core.js`: state, exam card catalog, dose model, tabs, layout scaling
- `js/phantom.js`: synthetic head phantom, axial/coronal/sagittal slices and surview projections
- `js/patient.js`, `js/plan.js`, `js/viewer.js`, `js/extras.js`: the screens, the guide and the end-of-exam report

## Updating the site

Commit your changes to `main`, then run `tools/publish-pages.sh`. It wraps `index.html` in a full HTML document
and pushes the result to the `gh-pages` branch, which GitHub Pages serves.
