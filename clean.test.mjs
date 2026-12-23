import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, toCSV, detectDelimiter, cleanPhone, cleanDate, cleanAmount, cleanEmail, titleCase, cleanTable } from './clean.js';

test('parse quoted fields, embedded commas, quotes and new lines', () => {
  const rows = parseCSV('a,b\r\n"x, y","say ""hi"""\n"line1\nline2",z');
  assert.deepEqual(rows, [['a', 'b'], ['x, y', 'say "hi"'], ['line1\nline2', 'z']]);
});

test('semicolon files (Excel in many locales)', () => {
  assert.equal(detectDelimiter('name;phone\nA;1'), ';');
  assert.deepEqual(parseCSV('name;phone\nA;1'), [['name', 'phone'], ['A', '1']]);
});

test('round trip', () => {
  const rows = [['a', 'b,c'], ['"q"', 'x']];
  assert.deepEqual(parseCSV(toCSV(rows)), rows);
});

test('Kenyan phones', () => {
  assert.equal(cleanPhone('0712 345 678'), '+254712345678');
  assert.equal(cleanPhone('254-712-345-678'), '+254712345678');
  assert.equal(cleanPhone('712345678'), '+254712345678');
  assert.equal(cleanPhone('0110 123456'), '+254110123456');
  assert.equal(cleanPhone('12345'), null);
});

test('dates are day-first and validated', () => {
  assert.equal(cleanDate('3/1/2026'), '2026-01-03');
  assert.equal(cleanDate('2026-1-3'), '2026-01-03');
  assert.equal(cleanDate('5 Mar 26'), '2026-03-05');
  assert.equal(cleanDate('14-February-2025'), '2025-02-14');
  assert.equal(cleanDate('31/02/2026'), null);
  assert.equal(cleanDate('soon'), null);
});

test('amounts, emails, names', () => {
  assert.equal(cleanAmount('KES 1,250.50'), '1250.5');
  assert.equal(cleanAmount('Ksh2,000'), '2000');
  assert.equal(cleanAmount('two'), null);
  assert.equal(cleanEmail('  Jane@Mail.COM '), 'jane@mail.com');
  assert.equal(cleanEmail('jane@'), null);
  assert.equal(titleCase('  mary   wanjiku-o\'neil '), "Mary Wanjiku-O'Neil");
});

test('table: trims, fixes, drops empty and duplicate rows, flags bad cells', () => {
  const rows = parseCSV([
    'Name,Phone,Joined,Amount',
    ' john  kamau ,0712345678,3/1/2026,"KES 1,000"',
    'JOHN KAMAU,+254 712 345 678,2026-01-03,1000',
    ',,,',
    'aisha ali,999,someday,500',
  ].join('\n'));
  const { rows: out, report, cells, types } = cleanTable(rows);
  assert.deepEqual(types, ['title', 'phone', 'date', 'amount']);
  assert.deepEqual(out, [
    ['Name', 'Phone', 'Joined', 'Amount'],
    ['John Kamau', '+254712345678', '2026-01-03', '1000'],
    ['Aisha Ali', '999', 'someday', '500'],
  ]);
  assert.equal(report.removedEmpty, 1);
  assert.equal(report.removedDupes, 1);
  assert.equal(report.bad, 2);
  assert.deepEqual(cells[1], ['changed', 'bad', 'bad', '']);
});
