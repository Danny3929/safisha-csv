// CSV parsing and cleaning. Pure functions, used by the page and the tests.

export function detectDelimiter(text) {
  const first = text.split(/\r?\n/, 1)[0] || '';
  const counts = [',', ';', '\t'].map((d) => [d, first.split(d).length - 1]);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ',';
}

// RFC 4180 style: quoted fields may hold delimiters, quotes ("") and new lines.
export function parseCSV(text, delim = detectDelimiter(text)) {
  const rows = []; let row = []; let field = ''; let q = false;
  const t = text.replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"' && t[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

export function toCSV(rows) {
  return rows.map((r) => r.map((v) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',')).join('\r\n') + '\r\n';
}

export const squash = (v) => v.replace(/\s+/g, ' ').trim();

export function cleanPhone(v) {
  const d = v.replace(/[^\d+]/g, '');
  let m;
  if ((m = /^(?:\+?254|0)?([17]\d{8})$/.exec(d))) return '+254' + m[1];
  return null;
}

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
// Day-first (Kenya/UK). Returns YYYY-MM-DD or null.
export function cleanDate(v) {
  const s = squash(v).toLowerCase();
  let y, mo, d, m;
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s))) [, y, mo, d] = m;
  else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(s))) [, d, mo, y] = m;
  else if ((m = /^(\d{1,2})[\s-]([a-z]{3})[a-z]*[\s-,]+(\d{2,4})$/.exec(s)) && MONTHS[m[2]]) { d = m[1]; mo = MONTHS[m[2]]; y = m[3]; }
  else return null;
  y = Number(y); mo = Number(mo); d = Number(d);
  if (y < 100) y += y < 70 ? 2000 : 1900;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function cleanAmount(v) {
  const s = v.replace(/kes|ksh|sh|usd|\$|\s/gi, '').replace(/,/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return String(Number(s));
}

export function cleanEmail(v) {
  const s = squash(v).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(s) ? s : null;
}

export const titleCase = (v) => squash(v).toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

// Guess a column type from its header and values.
export function guessType(header, values) {
  const h = header.toLowerCase();
  if (/phone|mobile|tel|simu/.test(h)) return 'phone';
  if (/mail/.test(h)) return 'email';
  if (/date|joined|dob|day/.test(h)) return 'date';
  if (/amount|price|total|kes|cost|paid|salary/.test(h)) return 'amount';
  if (/name|city|town|county/.test(h)) return 'title';
  const vs = values.filter((v) => squash(v));
  if (vs.length && vs.filter((v) => cleanDate(v)).length / vs.length > 0.8) return 'date';
  return 'text';
}

const fixers = { phone: cleanPhone, email: cleanEmail, date: cleanDate, amount: cleanAmount, title: titleCase, text: squash };

// Returns cleaned rows plus a report and per-cell notes: 'changed' or 'bad' (could not fix, left as is).
export function cleanTable(rows) {
  if (!rows.length) return { rows: [], types: [], cells: [], report: { removedEmpty: 0, removedDupes: 0, changed: 0, bad: 0 } };
  const width = Math.max(...rows.map((r) => r.length));
  const header = rows[0].map(squash);
  while (header.length < width) header.push(`Column ${header.length + 1}`);
  const body = rows.slice(1).map((r) => { const x = r.slice(); while (x.length < width) x.push(''); return x; });
  const types = header.map((h, i) => guessType(h, body.map((r) => r[i])));
  const report = { removedEmpty: 0, removedDupes: 0, changed: 0, bad: 0 };
  const seen = new Set(); const out = []; const cells = [];
  for (const r of body) {
    if (r.every((v) => !squash(v))) { report.removedEmpty++; continue; }
    const notes = [];
    const fixed = r.map((v, i) => {
      if (!squash(v)) { notes.push(''); return ''; }
      const f = fixers[types[i]](v);
      if (f === null) { notes.push('bad'); report.bad++; return squash(v); }
      notes.push(f !== v ? 'changed' : '');
      if (f !== v) report.changed++;
      return f;
    });
    const key = fixed.join('\u0001').toLowerCase();
    if (seen.has(key)) { report.removedDupes++; continue; }
    seen.add(key); out.push(fixed); cells.push(notes);
  }
  return { rows: [header, ...out], types, cells, report };
}
