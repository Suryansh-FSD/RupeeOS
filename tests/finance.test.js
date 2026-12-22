import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTotals,
  evaluateBudgets,
  filterTransactions,
  getDailyTrend,
  getMonthlyTrend,
  groupByCategory,
  transactionsToCSV
} from '../src/utils/finance.js';
import { parseAndValidateCSV } from '../src/utils/validators.js';

const sampleTx = [
  {
    id: '1',
    title: 'Monthly Allowance',
    amount: 15000,
    type: 'income',
    category: 'Allowance',
    date: '2026-12-01',
    notes: 'Family'
  },
  {
    id: '2',
    title: 'Hostel Mess',
    amount: 4500,
    type: 'expense',
    category: 'Food',
    date: '2026-12-05',
    notes: 'December mess'
  },
  {
    id: '3',
    title: 'Metro Card',
    amount: 1200,
    type: 'expense',
    category: 'Travel',
    date: '2026-12-10',
    notes: 'DMRC'
  },
  {
    id: '4',
    title: 'November Rent',
    amount: 6000,
    type: 'expense',
    category: 'Bills',
    date: '2026-11-02',
    notes: ''
  }
];

test('calculateTotals computes income, expense, balance, and savingsRate', () => {
  assert.deepEqual(calculateTotals([]), {
    income: 0,
    expense: 0,
    balance: 0,
    savingsRate: 0
  });

  const decTotals = calculateTotals(sampleTx.slice(0, 3));
  assert.equal(decTotals.income, 15000);
  assert.equal(decTotals.expense, 5700);
  assert.equal(decTotals.balance, 9300);
  assert.equal(decTotals.savingsRate, 62);
});

test('filterTransactions filters by search, type, category, month, range and sorts', () => {
  const bySearch = filterTransactions(sampleTx, { search: 'dmrc' });
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].id, '3');

  const decExpenses = filterTransactions(sampleTx, {
    month: '2026-12',
    type: 'expense',
    sortBy: 'amount-asc'
  });
  assert.deepEqual(
    decExpenses.map((t) => t.id),
    ['3', '2']
  );

  const range = filterTransactions(sampleTx, {
    startDate: '2026-12-01',
    endDate: '2026-12-06'
  });
  assert.equal(range.length, 2);
});

test('groupByCategory aggregates totals, counts, and percentages', () => {
  const groups = groupByCategory(sampleTx.slice(0, 3), 'expense');
  assert.equal(groups.length, 2);
  assert.equal(groups[0].category, 'Food');
  assert.equal(groups[0].total, 4500);
  assert.equal(groups[0].count, 1);
  assert.equal(groups[0].percentage, 78.9);
});

test('getMonthlyTrend returns chronological buckets ending at endMonth', () => {
  const trend = getMonthlyTrend(sampleTx, 3, '2026-12');
  assert.equal(trend.length, 3);
  assert.deepEqual(
    trend.map((m) => m.month),
    ['2026-10', '2026-11', '2026-12']
  );
  assert.equal(trend[1].expense, 6000);
  assert.equal(trend[2].income, 15000);
  assert.equal(trend[2].expense, 5700);
  assert.equal(trend[2].savings, 9300);
});

test('getDailyTrend returns all days of the month with accurate totals', () => {
  const daily = getDailyTrend(sampleTx, '2026-12');
  assert.equal(daily.length, 31);
  assert.equal(daily[0].income, 15000);
  assert.equal(daily[4].expense, 4500);
  assert.equal(daily[9].expense, 1200);
  assert.deepEqual(getDailyTrend(sampleTx, 'invalid'), []);
});

test('evaluateBudgets computes safe/warning/exceeded and synthesizes Overall', () => {
  const budgets = [
    { id: 'b1', month: '2026-12', category: 'Food', limit: 5000 }, // 4500/5000 = 90% warning
    { id: 'b2', month: '2026-12', category: 'Travel', limit: 1000 } // 1200/1000 = 120% exceeded
  ];

  const evaluated = evaluateBudgets(budgets, sampleTx, '2026-12');
  assert.equal(evaluated.length, 3);
  assert.equal(evaluated[0].category, 'Overall');
  assert.equal(evaluated[0].limit, 6000);
  assert.equal(evaluated[0].spent, 5700);
  assert.equal(evaluated[0].status, 'warning'); // 95%

  assert.equal(evaluated[1].category, 'Travel');
  assert.equal(evaluated[1].status, 'exceeded');

  assert.equal(evaluated[2].category, 'Food');
  assert.equal(evaluated[2].status, 'warning');
});

test('transactionsToCSV round-trips with parseAndValidateCSV', () => {
  const txWithSpecialChars = [
    {
      title: 'Coffee, "Latte"',
      amount: 250,
      type: 'expense',
      category: 'Food',
      date: '2026-12-21',
      notes: 'Line 1\nLine 2'
    }
  ];
  const csv = transactionsToCSV(txWithSpecialChars);
  const parsed = parseAndValidateCSV(csv, ['Food']);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].title, 'Coffee, "Latte"');
  assert.equal(parsed.rows[0].notes, 'Line 1\nLine 2');
});

test('floating-point paise precision avoids IEEE-754 drift across all calculations', () => {
  const fpTx = [
    { id: '1', title: 'A', amount: 100.1, type: 'income', category: 'Salary', date: '2026-12-01' },
    { id: '2', title: 'B', amount: 200.2, type: 'income', category: 'Salary', date: '2026-12-02' },
    { id: '3', title: 'C', amount: 100.1, type: 'expense', category: 'Food', date: '2026-12-03' },
    { id: '4', title: 'D', amount: 200.2, type: 'expense', category: 'Food', date: '2026-12-03' }
  ];

  const totals = calculateTotals(fpTx);
  assert.equal(totals.income, 300.3);
  assert.equal(totals.expense, 300.3);
  assert.equal(totals.balance, 0);
  assert.equal(totals.savingsRate, 0);

  const cats = groupByCategory(fpTx, 'expense');
  assert.equal(cats[0].total, 300.3);
  assert.equal(cats[0].percentage, 100);

  const monthly = getMonthlyTrend(fpTx, 1, '2026-12');
  assert.equal(monthly[0].income, 300.3);
  assert.equal(monthly[0].expense, 300.3);
  assert.equal(monthly[0].savings, 0);

  const daily = getDailyTrend(fpTx, '2026-12');
  assert.equal(daily[2].expense, 300.3);

  const budgets = [{ id: 'b1', month: '2026-12', category: 'Food', limit: 500.5 }];
  const evaluated = evaluateBudgets(budgets, fpTx, '2026-12');
  assert.equal(evaluated[0].spent, 300.3);
  assert.equal(evaluated[0].remaining, 200.2);
});

test('calculateTotals handles invalid inputs and negative balance / savingsRate', () => {
  assert.deepEqual(calculateTotals(null), {
    income: 0,
    expense: 0,
    balance: 0,
    savingsRate: 0
  });

  const mixed = [
    null,
    { amount: NaN, type: 'income' },
    { amount: Infinity, type: 'expense' },
    { amount: -100, type: 'expense' },
    { amount: 1000, type: 'income' },
    { amount: 1500, type: 'expense' }
  ];
  const res = calculateTotals(mixed);
  assert.equal(res.income, 1000);
  assert.equal(res.expense, 1500);
  assert.equal(res.balance, -500);
  assert.equal(res.savingsRate, -50);
});

test('evaluateBudgets handles threshold boundaries, explicit Overall, and invalid month', () => {
  const budgets = [
    { id: 'b_overall', month: '2026-12', category: 'Overall', limit: 10000 },
    { id: 'b_safe', month: '2026-12', category: 'Books', limit: 1000 }, // 79.9% -> safe
    { id: 'b_warn_low', month: '2026-12', category: 'Food', limit: 1000 }, // 80.0% -> warning
    { id: 'b_warn_high', month: '2026-12', category: 'Travel', limit: 1000 }, // 99.9% -> warning
    { id: 'b_exact', month: '2026-12', category: 'Bills', limit: 1000 }, // 100.0% -> exceeded
    { id: 'b_bad', month: '2026-12', category: 'Misc', limit: Infinity }
  ];
  const txs = [
    { amount: 799, type: 'expense', category: 'Books', date: '2026-12-01' },
    { amount: 800, type: 'expense', category: 'Food', date: '2026-12-01' },
    { amount: 999, type: 'expense', category: 'Travel', date: '2026-12-01' },
    { amount: 1000, type: 'expense', category: 'Bills', date: '2026-12-01' }
  ];

  const evaluated = evaluateBudgets(budgets, txs, '2026-12');
  assert.equal(evaluated.length, 5);
  assert.equal(evaluated[0].id, 'b_overall');
  assert.equal(evaluated[0].limit, 10000);
  assert.equal(evaluated[0].spent, 3598);
  assert.equal(evaluated[0].status, 'safe');

  const byCat = Object.fromEntries(evaluated.map((e) => [e.category, e]));
  assert.equal(byCat.Books.status, 'safe');
  assert.equal(byCat.Food.status, 'warning');
  assert.equal(byCat.Travel.status, 'warning');
  assert.equal(byCat.Bills.status, 'exceeded');

  assert.deepEqual(evaluateBudgets(budgets, txs, ''), []);
  assert.deepEqual(evaluateBudgets(budgets, txs, 'invalid'), []);
});

test('filterTransactions handles ISO timestamps, missing fields, and sort modes', () => {
  const txs = [
    { id: '1', title: 'Early', amount: 200, type: 'expense', category: 'Food', date: '2026-12-01T09:00:00Z' },
    { id: '2', title: 'Late', amount: 500, type: 'expense', category: 'Food', date: '2026-12-05T23:59:59Z' },
    { id: '3', title: 'BadAmt', amount: 'not-a-num', type: 'expense', category: 'Food', date: '2026-12-03' }
  ];

  const ranged = filterTransactions(txs, {
    startDate: '2026-12-01',
    endDate: '2026-12-05',
    sortBy: 'amount-desc'
  });
  assert.deepEqual(
    ranged.map((t) => t.id),
    ['2', '1', '3']
  );

  assert.deepEqual(filterTransactions(null, {}), []);
});

test('groupByCategory supports income, all, and Other fallback', () => {
  const txs = [
    { amount: 500, type: 'income', category: '' },
    { amount: 1500, type: 'income', category: 'Freelance' }
  ];
  const groups = groupByCategory(txs, 'income');
  assert.equal(groups.length, 2);
  assert.equal(groups[0].category, 'Freelance');
  assert.equal(groups[0].percentage, 75);
  assert.equal(groups[1].category, 'Other');
  assert.equal(groups[1].percentage, 25);
});

test('transactionsToCSV neutralizes CSV formula injection payloads', () => {
  const malicious = [
    { title: '=SUM(A1:A2)', amount: 100, type: 'expense', category: 'Food', date: '2026-12-21', notes: '+cmd' },
    { title: '-1+1', amount: 50, type: 'expense', category: '@Admin', date: '2026-12-21', notes: '\t=2+2' },
    { title: '\r=3+3, "quoted"', amount: 25, type: 'expense', category: 'Food', date: '2026-12-21', notes: '' }
  ];

  const csv = transactionsToCSV(malicious);
  const lines = csv.split('\r\n');
  assert.equal(lines[1], "'=SUM(A1:A2),100,expense,Food,2026-12-21,'+cmd");
  assert.equal(lines[2], "'-1+1,50,expense,'@Admin,2026-12-21,'\t=2+2");
  assert.equal(lines[3], `"'\\r=3+3, ""quoted""",25,expense,Food,2026-12-21,`.replace('\\r', '\r'));
  assert.equal(transactionsToCSV([]), 'title,amount,type,category,date,notes');
});

test('14-step user journey math: totals, budget evaluation, date filtering, sorting, and CSV round-trip', () => {
  const journeyTx = [
    {
      id: 'j1',
      title: 'Freelance Payout',
      amount: 5000,
      type: 'income',
      category: 'Salary',
      date: '2026-12-01',
      notes: 'Client A'
    },
    {
      id: 'j2',
      title: 'Lunch',
      amount: 300,
      type: 'expense',
      category: 'Food',
      date: '2026-12-02',
      notes: 'Thali'
    },
    {
      id: 'j3',
      title: 'Metro & Cab',
      amount: 500,
      type: 'expense',
      category: 'Transport',
      date: '2026-12-03',
      notes: 'Commute'
    }
  ];

  const totals = calculateTotals(journeyTx);
  assert.deepEqual(totals, {
    income: 5000,
    expense: 800,
    balance: 4200,
    savingsRate: 84
  });

  const budgets = [{ id: 'b_food', month: '2026-12', category: 'Food', limit: 2000 }];
  const evaluated = evaluateBudgets(budgets, journeyTx, '2026-12');
  const foodBudget = evaluated.find((b) => b.category === 'Food');
  assert.ok(foodBudget);
  assert.equal(foodBudget.limit, 2000);
  assert.equal(foodBudget.spent, 300);
  assert.equal(foodBudget.remaining, 1700);
  assert.equal(foodBudget.percentage, 15);
  assert.equal(foodBudget.status, 'safe');

  // Empty data handling
  assert.deepEqual(evaluateBudgets([], [], '2026-12'), []);
  assert.deepEqual(groupByCategory([], 'expense'), []);
  assert.equal(getMonthlyTrend([], 3, '2026-12').length, 3);

  // Date filtering with missing date and endDate, plus all 4 sort modes
  const withMissingDate = [...journeyTx, { id: 'j4', title: 'No Date', amount: 100, type: 'expense', category: 'Food', date: '' }];
  assert.equal(filterTransactions(withMissingDate, { endDate: '2026-12-03' }).length, 3);
  assert.deepEqual(
    filterTransactions(journeyTx, { sortBy: 'date-asc' }).map((t) => t.id),
    ['j1', 'j2', 'j3']
  );
  assert.deepEqual(
    filterTransactions(journeyTx, { sortBy: 'date-desc' }).map((t) => t.id),
    ['j3', 'j2', 'j1']
  );
  assert.deepEqual(
    filterTransactions(journeyTx, { sortBy: 'amount-desc' }).map((t) => t.id),
    ['j1', 'j3', 'j2']
  );
  assert.deepEqual(
    filterTransactions(journeyTx, { sortBy: 'amount-asc' }).map((t) => t.id),
    ['j2', 'j3', 'j1']
  );

  // CSV export & import round-trip
  const csv = transactionsToCSV(journeyTx);
  const parsed = parseAndValidateCSV(csv, ['Salary', 'Food', 'Transport']);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.rows.length, 3);
  const roundTripTotals = calculateTotals(parsed.rows);
  assert.deepEqual(roundTripTotals, totals);
});
