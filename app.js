import { parseCSV, toCSV, cleanTable } from './clean.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let cleaned = null; let fileName = 'clean.csv';

const EXAMPLE = `Name,Phone,Email,Joined,Amount paid,Town
 john  kamau ,0712 345 678, John.Kamau@Mail.com ,3/1/2026,"KES 1,000",nairobi
JOHN KAMAU,+254 712-345-678,john.kamau@mail.com,2026-01-03,1000,Nairobi
grace   achieng,712000111,grace@mail,14-February-2025,Ksh2500,KISUMU
,,,,,
peter otieno,0110 123456,PETER@Example.co.ke,31/02/2026,"1,250.50", mombasa
mary wanjiku,07 22 33 44 55,mary.w@example.com,5 Mar 26,three hundred,nakuru
`;

function show(text, name) {
  const rows = parseCSV(text);
  if (rows.length < 2) { $('status').textContent = 'That file has no rows under the header. Pick a CSV with data.'; $('result').hidden = true; return; }
  const res = cleanTable(rows);
  cleaned = res.rows; fileName = name.replace(/\.csv$/i, '') + '-clean.csv';
  const r = res.report;
  const parts = [`${res.rows.length - 1} rows kept`, `${r.changed} cells fixed`];
  if (r.removedDupes) parts.push(`${r.removedDupes} duplicate ${r.removedDupes === 1 ? 'row' : 'rows'} removed`);
  if (r.removedEmpty) parts.push(`${r.removedEmpty} empty ${r.removedEmpty === 1 ? 'row' : 'rows'} removed`);
  if (r.bad) parts.push(`${r.bad} ${r.bad === 1 ? 'cell needs' : 'cells need'} checking`);
  $('summary').textContent = parts.join(', ') + '.';
  const [head, ...body] = res.rows;
  const typeName = { phone: 'phone', email: 'email', date: 'date', amount: 'amount', title: 'name', text: 'text' };
  $('table').innerHTML = `<thead><tr>${head.map((h, i) => `<th scope="col">${esc(h)}<span class="type">${typeName[res.types[i]]}</span></th>`).join('')}</tr></thead>
    <tbody>${body.map((row, ri) => `<tr>${row.map((v, ci) => {
      const n = res.cells[ri][ci];
      const tip = n === 'bad' ? ` title="Could not read this as a ${typeName[res.types[ci]]}"` : '';
      return `<td class="${n}"${tip}>${esc(v)}${n === 'bad' ? '<span class="flag" aria-label="check by hand"> ?</span>' : ''}</td>`;
    }).join('')}</tr>`).join('')}</tbody>`;
  $('status').textContent = '';
  $('result').hidden = false;
}

async function readFile(f) {
  if (!f) return;
  if (!/\.csv$/i.test(f.name) && f.type !== 'text/csv') { $('status').textContent = `${f.name} is not a CSV. In Excel use File > Save As > CSV, then try again.`; return; }
  if (f.size > 5 * 1024 * 1024) { $('status').textContent = 'That file is over 5 MB. Split it into smaller files first.'; return; }
  $('status').textContent = 'Reading…';
  show(await f.text(), f.name);
}

$('file').addEventListener('change', (e) => readFile(e.target.files[0]));
$('example').addEventListener('click', () => show(EXAMPLE, 'customers.csv'));
const drop = $('drop');
['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, () => drop.classList.remove('over')));
drop.addEventListener('drop', (e) => { e.preventDefault(); readFile(e.dataTransfer.files[0]); });
$('download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob(['﻿' + toCSV(cleaned)], { type: 'text/csv' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
});
