/* Reads a photo of a receipt on the phone itself. The photo is not sent anywhere to be read.
   What it finds is a guess for the person to check, so it only offers values it has good reason for. */
{
let worker = null;
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('No connection')) }; document.head.append(s) });
async function start(say) {
  if (worker) return worker;
  if (!window.Tesseract) await script('vendor/ocr/tesseract.min.js');
  const at = new URL('vendor/ocr/', location.href).href;
  const w = await Tesseract.createWorker('eng', 1, { workerPath: at + 'worker.min.js', corePath: at, langPath: at, workerBlobURL: false,
    logger: m => say?.(m.status === 'recognizing text' ? m.progress : null) });
  /* One column of text, and light measured around each letter, so a shadow across the paper does less harm. */
  await w.setParameters({ tessedit_pageseg_mode: '4', thresholding_method: '2', preserve_interword_spaces: '1', user_defined_dpi: '300' });
  return worker = w;
}
/* Grey, and large enough for small print without being slow on a phone. */
async function picture(file) {
  const b = await createImageBitmap(file), k = Math.min(3, Math.max(.2, Math.sqrt(3.2e6 / (b.width * b.height)))), c = document.createElement('canvas');
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11;
  x.putImageData(d, 0, 0); return c;
}

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const AMOUNT = /(?<![\d.,])(\d{1,3}(?:[ ,]\d{3})+|\d{1,7})\s?[.,]\s?(\d{2})(?![\d%]|[.,]\d)/g;
const amounts = l => [...l.matchAll(AMOUNT)].map(m => +(m[1].replace(/\D/g, '') + m[2])).filter(n => n > 0);
function findTotal(lines) {
  const best = [];
  lines.forEach((l, i) => {
    const t = l.toLowerCase().replace(/0/g, 'o').replace(/[1|]/g, 'l');
    if (/sub|discount|saving|items|qty|change|round/.test(t) || /(vat|tax)/.test(t) && !/incl|total due/.test(t)) return;
    const w = /grand|(amount|total|balance)\s*(due|payable|to pay)/.test(t) ? 3 : /\bt[oa]ta[l]?\b|\btotal/.test(t) ? 2 : /\b(amount|paid|eftpos|swipe)\b/.test(t) ? 1 : 0;
    if (!w) return;
    /* The figure can be printed on the line below its label. */
    let a = amounts(l); if (!a.length && lines[i + 1] && !/[a-z]{4}/i.test(lines[i + 1])) a = amounts(lines[i + 1]);
    if (a.length) best.push({ w, a: a.at(-1) });
  });
  best.sort((a, b) => b.w - a.w || b.a - a.a); return best[0]?.a || 0;
}
function findDate(text, today) {
  const ok = (y, m, d) => { y = +y; m = +m; d = +d; if (y < 100) y += 2000; if (m > 12 && d <= 12) [m, d] = [d, m]; const s = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate() && y > 2000 && s <= today ? s : '' };
  let m;
  for (m of text.matchAll(/\b(20\d\d)[-\/. ](\d{1,2})[-\/. ](\d{1,2})(?!\d)/g)) { const s = ok(m[1], m[2], m[3]); if (s) return s }
  for (m of text.matchAll(/(?<!\d)(\d{1,2})\s?[-\/.]\s?(\d{1,2})\s?[-\/.]\s?(20\d\d|\d\d)(?!\d)/g)) { const s = ok(m[3], m[2], m[1]); if (s) return s }
  for (m of text.matchAll(/(?<!\d)(\d{1,2})(?:st|nd|rd|th)?[-\/. ]*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[-\/., ]*(20\d\d|\d\d)(?!\d)/gi)) { const s = ok(m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, m[1]); if (s) return s }
  for (m of text.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2}),? (20\d\d)/gi)) { const s = ok(m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, m[2]); if (s) return s }
  return '';
}
const title = s => /[a-z]/.test(s) ? s : s.toLowerCase().replace(/(^|[\s&-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(?!Of|At|In|On|To|By|Of|Mr|Dr|St|Co)[A-Z][a-z]\b/g, w => w.toUpperCase());
function findShop(lines) {
  for (const l of lines.slice(0, 6)) {
    const s = l.replace(/[^A-Za-z0-9&'’\- .]/g, ' ').replace(/\s+/g, ' ').replace(/^[\W\d_]+|[\W_]+$/g, '');
    const words = s.split(' ').filter(w => /[A-Za-z]{3}/.test(w));
    if (!words.length || s.replace(/[^A-Za-z]/g, '').length < 4 || /receipt|invoice|welcome|thank|\btel\b|phone|vat|www|date|\btin\b|street|road|avenue|\bcopy\b|cashier|customer/i.test(l)) continue;
    return title(s).slice(0, 60);
  }
  return '';
}
function findNumber(text) { for (const m of text.matchAll(/\b(?:receipt|invoice|inv|slip|doc(?:ument)?)\b[ .]*(?:no|number|num|#|nr)?[ .]*[:#.]?[ ]*([A-Z0-9][A-Z0-9\-\/]{2,24})/gi)) if (/\d{3}/.test(m[1])) return m[1]; return '' }
function understand(text, today) {
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 1);
  return { amt: findTotal(lines), date: findDate(text, today), place: findShop(lines), no: findNumber(text) };
}
window.scan = {
  understand,
  async read(file, today, say) { const w = await start(say), { data } = await w.recognize(await picture(file)); return { ...understand(data.text, today), text: data.text } },
};
}
