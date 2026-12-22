import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeHtml,
  formatCompactINR,
  formatDate,
  formatINR,
  formatMonthLabel,
  getCurrentMonth,
  getTodayISO
} from '../src/utils/formatters.js';

test('formatINR formats Indian Rupees with en-IN grouping', () => {
  assert.equal(formatINR(124500), '₹1,24,500.00');
  assert.equal(formatINR(0), '₹0.00');
  assert.equal(formatINR(-1500), '-₹1,500.00');
  assert.equal(formatINR(12500, { maximumFractionDigits: 0 }), '₹12,500');
  assert.equal(formatINR('not-a-number'), '₹0.00');
  assert.equal(formatINR(Infinity), '₹0.00');
});

test('formatCompactINR formats numbers in Indian compact notation', () => {
  assert.equal(formatCompactINR(120000), '₹1.2L');
  assert.equal(formatCompactINR(100000), '₹1L');
  assert.equal(formatCompactINR(15000), '₹15K');
  assert.equal(formatCompactINR(1500), '₹1.5K');
  assert.equal(formatCompactINR(850), '₹850');
  assert.equal(formatCompactINR(12500000), '₹1.3Cr');
  assert.equal(formatCompactINR(-120000), '-₹1.2L');
  assert.equal(formatCompactINR(NaN), '₹0');
});

test('formatDate formats YYYY-MM-DD safely without timezone shift', () => {
  assert.equal(formatDate('2026-12-21'), '21 Dec 2026');
  assert.equal(formatDate('2026-01-05T14:30:00Z'), '5 Jan 2026');
  assert.equal(formatDate('2026-02-30'), '');
  assert.equal(formatDate('invalid'), '');
  assert.equal(formatDate(''), '');
});

test('formatMonthLabel formats YYYY-MM into Month YYYY', () => {
  assert.equal(formatMonthLabel('2026-12'), 'December 2026');
  assert.equal(formatMonthLabel('2026-01'), 'January 2026');
  assert.equal(formatMonthLabel('2026-13'), '');
  assert.equal(formatMonthLabel(''), '');
});

test('getCurrentMonth and getTodayISO return expected formats', () => {
  const sampleDate = new Date(2026, 11, 21); // Dec 21, 2026 local
  assert.equal(getCurrentMonth(sampleDate), '2026-12');
  assert.equal(getTodayISO(sampleDate), '2026-12-21');
});

test('escapeHtml escapes &, <, >, ", and single quotes', () => {
  assert.equal(
    escapeHtml(`<script>alert("XSS & 'more'")</script>`),
    '&lt;script&gt;alert(&quot;XSS &amp; &#39;more&#39;&quot;)&lt;/script&gt;'
  );
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
  assert.equal(escapeHtml(42), '42');
});
