import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAndValidateCSV,
  validateBudget,
  validateCategory,
  validateSettings,
  validateTransaction
} from '../src/utils/validators.js';

test('validateTransaction accepts valid input and rejects invalid fields', () => {
  const ok = validateTransaction({
    title: 'Mess Lunch',
    amount: 120,
    type: 'expense',
    category: 'Food',
    date: '2026-12-21',
    notes: 'Hostel canteen'
  });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.errors, {});

  const bad = validateTransaction({
    title: '   ',
    amount: -50,
    type: 'transfer',
    category: '',
    date: '2026-02-30',
    notes: 'x'.repeat(301)
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.title);
  assert.ok(bad.errors.amount);
  assert.ok(bad.errors.type);
  assert.ok(bad.errors.category);
  assert.ok(bad.errors.date);
  assert.ok(bad.errors.notes);
});

test('validateBudget checks month, category, and positive finite limit', () => {
  assert.equal(
    validateBudget({ month: '2026-12', category: 'Food', limit: 5000 }).valid,
    true
  );

  const bad = validateBudget({ month: '2026-13', category: '', limit: 0 });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.month);
  assert.ok(bad.errors.category);
  assert.ok(bad.errors.limit);
});

test('validateCategory enforces uniqueness case-insensitively and hex color', () => {
  const existing = [{ id: 'cat_food', name: 'Food' }];

  // Duplicate name for new category
  const dup = validateCategory(
    { name: 'food', type: 'expense', color: '#f97316', icon: '🍔' },
    existing
  );
  assert.equal(dup.valid, false);
  assert.ok(dup.errors.name);

  // Editing same category ID is allowed
  const editSame = validateCategory(
    { id: 'cat_food', name: 'Food', type: 'expense', color: '#f97316', icon: '🍔' },
    existing
  );
  assert.equal(editSame.valid, true);

  // Invalid hex color
  const badColor = validateCategory(
    { name: 'Books', type: 'expense', color: 'orange', icon: '📚' },
    existing
  );
  assert.equal(badColor.valid, false);
  assert.ok(badColor.errors.color);
});

test('validateSettings validates name, goal, and optional URLs', () => {
  assert.equal(
    validateSettings({
      name: 'Suryansh Dixit',
      monthlySavingsGoal: 5000,
      aiEndpoint: 'https://api.example.com/insights',
      n8nWebhookUrl: ''
    }).valid,
    true
  );

  const bad = validateSettings({
    name: '',
    monthlySavingsGoal: -100,
    aiEndpoint: 'ftp://invalid.example.com',
    n8nWebhookUrl: 'not-a-url'
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.monthlySavingsGoal);
  assert.ok(bad.errors.aiEndpoint);
  assert.ok(bad.errors.n8nWebhookUrl);
});

test('parseAndValidateCSV handles RFC-4180 quotes, commas, newlines, and errors', () => {
  const csv = [
    '\uFEFFtitle,amount,type,category,date,notes',
    '"Metro, Blue Line",60,expense,food,2026-12-21,"Paid ""UPI""\nQuick"',
    'Bad Row,-10,expense,Food,2026-12-21,Negative',
    'Unknown Cat,100,expense,Crypto,2026-12-21,Test'
  ].join('\r\n');

  const result = parseAndValidateCSV(csv, ['Food', 'Travel']);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].title, 'Metro, Blue Line');
  assert.equal(result.rows[0].amount, 60);
  assert.equal(result.rows[0].category, 'Food');
  assert.equal(result.rows[0].notes, 'Paid "UPI"\nQuick');
  assert.equal(result.errors.length, 2);
  assert.equal(result.errors[0].row, 3);
  assert.equal(result.errors[1].row, 4);
});

test('validateTransaction rejects booleans, arrays, Infinity, leap-year invalid dates, and null payload', () => {
  assert.equal(validateTransaction(null).valid, false);

  const boolAmount = validateTransaction({
    title: 'Test',
    amount: true,
    type: 'expense',
    category: 'Food',
    date: '2024-02-29'
  });
  assert.equal(boolAmount.valid, false);
  assert.ok(boolAmount.errors.amount);

  const arrAmount = validateTransaction({
    title: 'Test',
    amount: [100],
    type: 'expense',
    category: 'Food',
    date: '2025-02-29'
  });
  assert.equal(arrAmount.valid, false);
  assert.ok(arrAmount.errors.amount);
  assert.ok(arrAmount.errors.date);

  const infAmount = validateTransaction({
    title: 'x'.repeat(81),
    amount: Infinity,
    type: 'income',
    category: 'Salary',
    date: '2024-02-29',
    notes: 123
  });
  assert.equal(infAmount.valid, false);
  assert.ok(infAmount.errors.title);
  assert.ok(infAmount.errors.amount);
  assert.ok(infAmount.errors.notes);
});

test('validateBudget and validateSettings reject non-numeric / boolean / unsafe values', () => {
  assert.equal(validateBudget(null).valid, false);
  assert.equal(
    validateBudget({ month: '2026-00', category: 'Food', limit: true }).valid,
    false
  );
  assert.equal(
    validateBudget({ month: '2026-12', category: 'Food', limit: Infinity }).valid,
    false
  );

  assert.equal(validateSettings(null).valid, false);
  const badSettings = validateSettings({
    name: 'x'.repeat(81),
    monthlySavingsGoal: true,
    aiEndpoint: 'javascript:alert(1)'
  });
  assert.equal(badSettings.valid, false);
  assert.ok(badSettings.errors.name);
  assert.ok(badSettings.errors.monthlySavingsGoal);
  assert.ok(badSettings.errors.aiEndpoint);
});

test('validateCategory accepts 3-char hex and rejects invalid type or long icon', () => {
  assert.equal(
    validateCategory({ name: 'Books', type: 'both', color: '#f90', icon: '📚' }).valid,
    true
  );

  const bad = validateCategory({
    name: 'x'.repeat(31),
    type: 'invalid',
    color: '#12345',
    icon: 'x'.repeat(17)
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.type);
  assert.ok(bad.errors.color);
  assert.ok(bad.errors.icon);
});

test('parseAndValidateCSV handles empty input, missing headers, and omitted optional notes', () => {
  const empty = parseAndValidateCSV('   ');
  assert.equal(empty.rows.length, 0);
  assert.equal(empty.errors.length, 1);

  const missingHeader = parseAndValidateCSV('title,amount,type\nLunch,100,expense');
  assert.equal(missingHeader.rows.length, 0);
  assert.match(missingHeader.errors[0].message, /Missing required CSV header/);

  const noNotes = parseAndValidateCSV(
    'Title,Amount,Type,Category,Date\nStipend,5000,INCOME,Salary,2026-12-01'
  );
  assert.equal(noNotes.errors.length, 0);
  assert.equal(noNotes.rows.length, 1);
  assert.equal(noNotes.rows[0].type, 'income');
  assert.equal(noNotes.rows[0].notes, '');
});
