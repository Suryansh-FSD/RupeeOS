import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchRemoteInsights,
  generateLocalInsights,
  triggerN8nWebhook
} from '../src/services/insightsService.js';

test('generateLocalInsights produces rule-based insights and disclaimer', () => {
  const transactions = [
    {
      id: '1',
      title: 'Salary',
      amount: 20000,
      type: 'income',
      category: 'Salary',
      date: '2026-12-01'
    },
    {
      id: '2',
      title: 'Mess',
      amount: 6000,
      type: 'expense',
      category: 'Food',
      date: '2026-12-05'
    },
    {
      id: '3',
      title: 'Prev Mess',
      amount: 4000,
      type: 'expense',
      category: 'Food',
      date: '2026-11-05'
    }
  ];

  const budgets = [{ id: 'b1', month: '2026-12', category: 'Food', limit: 5000 }];
  const settings = { monthlySavingsGoal: 10000 };

  const insights = generateLocalInsights(transactions, budgets, settings, '2026-12');
  assert.ok(insights.some((i) => i.id.startsWith('top_cat_')));
  assert.ok(insights.some((i) => i.id.startsWith('mom_spend_') && i.severity === 'warning'));
  assert.ok(insights.some((i) => i.id.startsWith('budget_exceeded_') && i.severity === 'danger'));
  assert.ok(insights.some((i) => i.id.startsWith('savings_goal_') && i.severity === 'success'));
  assert.ok(
    insights.some(
      (i) =>
        i.id.startsWith('disclaimer_') &&
        i.message.toLowerCase().includes('not constitute financial advice')
    )
  );
});

test('generateLocalInsights handles empty inputs safely', () => {
  const insights = generateLocalInsights([], [], {}, '2026-12');
  assert.ok(insights.length >= 2);
  assert.ok(insights.some((i) => i.id.startsWith('no_expenses_')));
});

test('fetchRemoteInsights and triggerN8nWebhook fail gracefully when unconfigured', async () => {
  const aiRes = await fetchRemoteInsights({ month: '2026-12' }, '');
  assert.deepEqual(aiRes.insights, []);
  assert.ok(aiRes.error);

  const n8nRes = await triggerN8nWebhook({ event: 'budget_exceeded' }, 'not-a-url');
  assert.equal(n8nRes.ok, false);
  assert.ok(n8nRes.error);
});
