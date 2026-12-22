import test from 'node:test';
import assert from 'node:assert/strict';

import { buildFinancialContext } from '../src/services/ai/financialContext.js';
import {
  DEFAULT_GEMINI_MODEL,
  isSupportedGeminiModel,
  resolveGeminiModel
} from '../src/services/ai/geminiProvider.js';
import {
  DEFAULT_GROQ_MODEL,
  isSupportedGroqModel,
  resolveGroqModel
} from '../src/services/ai/groqProvider.js';
import {
  classifyQueryComplexity,
  normalizeAiPolicy,
  routeProviderRequest,
  selectProviderPlan
} from '../src/services/ai/providerRouter.js';
import {
  executeApprovedWriteTool,
  executeReadTool,
  isWriteTool,
  prepareWriteProposal
} from '../src/services/ai/toolRegistry.js';
import {
  appendMessage,
  clearConversations,
  createConversation,
  getConversation,
  listConversations,
  toProviderHistory,
  updateMessageActionStatus
} from '../src/services/ai/conversationService.js';
import { runLocalFinancialEngine } from '../src/services/ai/aiService.js';
import { DEFAULT_CATEGORIES } from '../src/services/storageService.js';

const SAMPLE_STATE = {
  transactions: [
    { id: 't1', title: 'Salary', amount: 18500, type: 'income', category: 'Salary', date: '2026-12-01' },
    { id: 't2', title: 'Swiggy Dinner', amount: 1200, type: 'expense', category: 'Food', date: '2026-12-10' },
    { id: 't3', title: 'Metro Card', amount: 800, type: 'expense', category: 'Travel', date: '2026-12-12' },
    { id: 't4', title: 'Groceries', amount: 2400, type: 'expense', category: 'Food', date: '2026-11-15' }
  ],
  categories: DEFAULT_CATEGORIES,
  budgets: [
    { id: 'b1', month: '2026-12', category: 'Food', limit: 3000 }
  ],
  settings: {
    name: 'Suryansh Dixit',
    email: 'private@example.com',
    monthlySavingsGoal: 5000
  },
  month: '2026-12'
};

test('Gemini & Groq providers validate official supported models and reject unverified ones', () => {
  assert.equal(isSupportedGeminiModel('gemini-3.8-flash'), true);
  assert.equal(isSupportedGeminiModel('gemini-3.5-flash-lite'), true);
  assert.equal(resolveGeminiModel('gemini-1.0-fake'), DEFAULT_GEMINI_MODEL);

  assert.equal(isSupportedGroqModel('openai/gpt-oss-120b'), true);
  assert.equal(isSupportedGroqModel('openai/gpt-oss-20b'), true);
  assert.equal(resolveGroqModel('mixtral-unverified'), DEFAULT_GROQ_MODEL);
});

test('Provider Router selects Gemini by default and routes lightweight queries to Groq when enabled', () => {
  const defaultPlan = selectProviderPlan('Why are my expenses increasing?', {});
  assert.equal(defaultPlan.primary, 'gemini');
  assert.equal(defaultPlan.secondary, null);

  const fastPlan = selectProviderPlan('How much did I spend?', {
    groqEnabled: true,
    routingMode: 'fast-groq-lightweight',
    fallbackEnabled: true
  });
  assert.equal(fastPlan.complexity, 'lightweight');
  assert.equal(fastPlan.primary, 'groq');
  assert.equal(fastPlan.secondary, 'gemini');
});

test('Provider Router respects disabled fallback and never silently switches on failure', async () => {
  let groqCalled = false;
  await assert.rejects(
    () =>
      routeProviderRequest({
        query: 'Analyse my financial health',
        policy: { groqEnabled: true, fallbackEnabled: false },
        executors: {
          gemini: async () => {
            throw new Error('Gemini 429 Rate Limit');
          },
          groq: async () => {
            groqCalled = true;
            return { answer: 'Should not run' };
          }
        }
      }),
    /Gemini 429 Rate Limit/
  );
  assert.equal(groqCalled, false);
});

test('Provider Router falls back safely to Groq when enabled and attributes Groq honestly', async () => {
  const result = await routeProviderRequest({
    query: 'Analyse my financial health',
    policy: { groqEnabled: true, fallbackEnabled: true },
    executors: {
      gemini: async () => {
        throw new Error('Gemini timeout');
      },
      groq: async ({ model }) => ({
        answer: 'Verified summary from backup model',
        model
      })
    }
  });

  assert.equal(result.provider, 'groq');
  assert.equal(result.model, DEFAULT_GROQ_MODEL);
  assert.equal(result.fallbackUsed, true);
  assert.equal(result.primaryError, 'Gemini timeout');
});

test('Financial Context strips PII (email) and computes verified totals', () => {
  const ctx = buildFinancialContext(SAMPLE_STATE);
  const serialized = JSON.stringify(ctx);
  assert.equal(serialized.includes('private@example.com'), false);
  assert.equal(ctx.currentMonthTotals.income, 18500);
  assert.equal(ctx.currentMonthTotals.expense, 2000);
  assert.equal(ctx.budgets.find((b) => b.category === 'Food')?.remaining, 1800);
});

test('Tool Registry executes read tools and blocks unvalidated/unconfirmed write tools', async () => {
  const summary = executeReadTool('get_financial_summary', { month: '2026-12' }, SAMPLE_STATE);
  assert.equal(summary.monthTotals.expense, 2000);

  const suggestion = executeReadTool('suggest_budget', { category: 'Food' }, SAMPLE_STATE);
  assert.equal(suggestion.hasHistory, true);
  assert.ok(suggestion.suggestedLimit >= 500);

  assert.equal(isWriteTool('create_transaction'), true);
  assert.equal(isWriteTool('get_financial_summary'), false);

  // Invalid / malicious write arguments are rejected
  const badProposal = prepareWriteProposal(
    'create_transaction',
    { title: '', amount: -500, type: 'expense', category: 'Food' },
    SAMPLE_STATE
  );
  assert.equal(badProposal.valid, false);

  // Unapproved or invalid write execution throws
  await assert.rejects(() => executeApprovedWriteTool(badProposal), /Invalid or unapproved/);
});

test('Conversation Memory isolates users and preserves provider-agnostic history', () => {
  clearConversations('user_a');
  clearConversations('user_b');

  const convA = createConversation('user_a', 'Monthly Review');
  appendMessage(convA.id, { role: 'user', content: 'How much did I spend?' }, 'user_a');
  appendMessage(
    convA.id,
    {
      role: 'assistant',
      content: 'You spent ₹2,000.',
      provider: 'gemini',
      pendingAction: { valid: true, tool: 'create_budget', summary: 'Set Food budget' }
    },
    'user_a'
  );

  // Cross-user isolation: user_b cannot see user_a conversations
  assert.equal(listConversations('user_b').length, 0);
  assert.equal(getConversation(convA.id, 'user_b'), null);

  const loadedA = getConversation(convA.id, 'user_a');
  assert.equal(loadedA.messages.length, 2);
  const history = toProviderHistory(loadedA.messages);
  assert.deepEqual(history, [
    { role: 'user', content: 'How much did I spend?' },
    { role: 'assistant', content: 'You spent ₹2,000.' }
  ]);

  updateMessageActionStatus(convA.id, loadedA.messages[1].id, 'approved', 'Done');
  assert.equal(getConversation(convA.id, 'user_a').messages[1].actionStatus, 'approved');
});

test('Local Financial Engine handles natural language queries and write proposals without fabricating numbers', () => {
  const res = runLocalFinancialEngine('Where am I spending the most?', SAMPLE_STATE);
  assert.equal(res.provider, 'local');
  assert.equal(res.chartType, 'doughnut');
  assert.ok(res.answer.includes('Food'));

  const writeRes = runLocalFinancialEngine('add expense 250 for Coffee in Food', SAMPLE_STATE);
  assert.equal(writeRes.toolProposal?.valid, true);
  assert.equal(writeRes.toolProposal?.tool, 'create_transaction');
});
