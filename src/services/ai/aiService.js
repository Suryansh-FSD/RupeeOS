/**
 * Ruppee Agent Unified AI Service.
 * Orchestrates shared financial context, provider routing via Supabase Edge Function
 * (`financial-agent`), deterministic local intelligence fallback, and controlled tools.
 */

import { formatDate, formatINR, getTodayISO } from '../../utils/formatters.js';
import { filterTransactions } from '../../utils/finance.js';
import { getSupabaseClient, isSupabaseConfigured } from '../supabaseClient.js';
import { buildFinancialContext } from './financialContext.js';
import { normalizeAiPolicy } from './providerRouter.js';
import {
  executeReadTool,
  isWriteTool,
  prepareWriteProposal,
  TOOL_DECLARATIONS
} from './toolRegistry.js';

/**
 * Deterministic local fallback engine when Edge Function is unconfigured or in Demo Mode.
 * Never invents numbers — always uses verified calculations from `financialContext` and `toolRegistry`.
 */
export function runLocalFinancialEngine(question, state = {}, context = null) {
  const ctx = context || buildFinancialContext(state);
  const q = String(question || '').toLowerCase();

  if (ctx.transactionCount === 0) {
    return {
      answer:
        'You do not have any transactions recorded yet. Add your first income or expense entry so I can analyze your spending, budgets, and savings.',
      provider: 'local',
      model: 'deterministic-engine',
      fallbackUsed: false,
      chartType: null,
      toolProposal: null
    };
  }

  // Check for explicit write intent (e.g. "add expense 250 for coffee in Food")
  const addMatch = q.match(/(?:add|log|record|create)\s+(income|expense)\s+(?:of\s+)?(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s+(?:for|on|titled)?\s*(.+)/i);
  if (addMatch) {
    const type = addMatch[1].toLowerCase() === 'income' ? 'income' : 'expense';
    const amount = Number(addMatch[2]);
    const rawTitle = addMatch[3].trim();
    const matchedCat = (ctx.categories || []).find((c) =>
      rawTitle.toLowerCase().includes(String(c.name).toLowerCase())
    );
    const proposal = prepareWriteProposal(
      'create_transaction',
      {
        title: rawTitle.slice(0, 60),
        amount,
        type,
        category: matchedCat?.name || (type === 'income' ? 'Salary' : 'Other'),
        date: getTodayISO()
      },
      state
    );
    if (proposal.valid) {
      return {
        answer: `I prepared this ${type} entry for your confirmation. Review the details below and click **Approve & Save** to record it.`,
        provider: 'local',
        model: 'deterministic-engine',
        fallbackUsed: false,
        chartType: null,
        toolProposal: proposal
      };
    }
  }

  // Budget suggestion
  if (q.includes('suggest') && q.includes('budget')) {
    const matchedCat = (ctx.categories || []).find((c) =>
      q.includes(String(c.name).toLowerCase())
    );
    const targetCat = matchedCat?.name || 'Food';
    const suggestion = executeReadTool('suggest_budget', { category: targetCat }, state);
    if (!suggestion.hasHistory) {
      return {
        answer: `I could not find historical ${targetCat} expenses to estimate a budget. Try setting a starter cap on the Budgets page.`,
        provider: 'local',
        model: 'deterministic-engine',
        fallbackUsed: false,
        chartType: null,
        toolProposal: null
      };
    }
    const proposal = prepareWriteProposal(
      'create_budget',
      { month: ctx.currentMonth, category: targetCat, limit: suggestion.suggestedLimit },
      state
    );
    return {
      answer: `Verified history: ${suggestion.rationale} Recommended ${targetCat} budget for ${ctx.currentMonthLabel}: **${formatINR(suggestion.suggestedLimit)}**. You can apply it below.`,
      provider: 'local',
      model: 'deterministic-engine',
      fallbackUsed: false,
      chartType: null,
      toolProposal: proposal.valid ? proposal : null
    };
  }

  // Budget status / overspending
  if (q.includes('budget') || q.includes('overspend') || q.includes('limit')) {
    if (ctx.budgets.length === 0) {
      return {
        answer: `No budgets are configured for ${ctx.currentMonthLabel}. Set category limits on the Budgets page to track spending caps.`,
        provider: 'local',
        model: 'deterministic-engine',
        fallbackUsed: false,
        chartType: null,
        toolProposal: null
      };
    }
    const lines = ctx.budgets.slice(0, 6).map((b) => {
      const tag = b.status === 'exceeded' ? 'Exceeded' : b.status === 'warning' ? 'Approaching limit' : 'Safe';
      return `• ${b.category}: ${formatINR(b.spent)} / ${formatINR(b.limit)} (${b.percentage}% — ${tag}, ${formatINR(b.remaining)} remaining)`;
    });
    return {
      answer: `Verified budget status for ${ctx.currentMonthLabel}:\n${lines.join('\n')}`,
      provider: 'local',
      model: 'deterministic-engine',
      fallbackUsed: false,
      chartType: null,
      toolProposal: null
    };
  }

  // Month-over-month comparison / increasing expenses
  if (q.includes('compare') || q.includes('last month') || q.includes('increas') || q.includes('trend') || q.includes('cashflow')) {
    const { expenseDelta, expenseDeltaPct } = ctx.monthOverMonth;
    const prevExp = ctx.prevMonthTotals.expense;
    let momLine = '';
    if (prevExp > 0) {
      momLine =
        expenseDelta > 0
          ? `Spending increased by ${formatINR(expenseDelta)} (+${expenseDeltaPct}%) compared to ${ctx.prevMonthLabel} (${formatINR(prevExp)}).`
          : expenseDelta < 0
            ? `Spending decreased by ${formatINR(Math.abs(expenseDelta))} (${expenseDeltaPct}%) compared to ${ctx.prevMonthLabel}.`
            : `Spending is unchanged compared to ${ctx.prevMonthLabel}.`;
    } else {
      momLine = `No expenses recorded in ${ctx.prevMonthLabel || 'the previous month'} for comparison.`;
    }
    return {
      answer: `Verified ${ctx.currentMonthLabel} totals: Income ${formatINR(ctx.currentMonthTotals.income)}, Expenses ${formatINR(ctx.currentMonthTotals.expense)}, Net ${formatINR(ctx.currentMonthTotals.balance)}.\n\n${momLine}`,
      provider: 'local',
      model: 'deterministic-engine',
      fallbackUsed: false,
      chartType: 'bar',
      toolProposal: null
    };
  }

  // Biggest transactions
  if (q.includes('biggest') || q.includes('largest') || q.includes('top 3') || q.includes('top transactions')) {
    const topTx = filterTransactions(state.transactions || [], {
      month: ctx.currentMonth,
      type: 'expense',
      sortBy: 'amount-desc'
    }).slice(0, 5);
    if (topTx.length === 0) {
      return {
        answer: `No expenses recorded in ${ctx.currentMonthLabel} yet.`,
        provider: 'local',
        model: 'deterministic-engine',
        fallbackUsed: false,
        chartType: null,
        toolProposal: null
      };
    }
    const lines = topTx.map(
      (tx, i) => `${i + 1}. ${tx.title} (${tx.category}) — ${formatINR(tx.amount)} on ${formatDate(tx.date)}`
    );
    return {
      answer: `Top ${topTx.length} expenses in ${ctx.currentMonthLabel}:\n${lines.join('\n')}`,
      provider: 'local',
      model: 'deterministic-engine',
      fallbackUsed: false,
      chartType: null,
      toolProposal: null
    };
  }

  // Spending breakdown
  if (q.includes('spend') || q.includes('category') || q.includes('most') || q.includes('where') || q.includes('reduce')) {
    if (ctx.expenseBreakdown.length === 0) {
      return {
        answer: `No expenses are recorded for ${ctx.currentMonthLabel}. Your all-time net balance is ${ctx.formattedSummary.netBalance}.`,
        provider: 'local',
        model: 'deterministic-engine',
        fallbackUsed: false,
        chartType: null,
        toolProposal: null
      };
    }
    const top = ctx.expenseBreakdown[0];
    const second = ctx.expenseBreakdown[1];
    const rec = `Recommendation: Focusing on ${top.category} (${top.percentage}% of spend) offers the highest leverage to reduce monthly outflow.`;
    return {
      answer: `Verified ${ctx.currentMonthLabel} spending: **${formatINR(ctx.currentMonthTotals.expense)}** total. Highest category is **${top.category}** at ${formatINR(top.total)} (${top.percentage}%)${second ? `, followed by ${second.category} at ${formatINR(second.total)} (${second.percentage}%)` : ''}.\n\n${rec}`,
      provider: 'local',
      model: 'deterministic-engine',
      fallbackUsed: false,
      chartType: 'doughnut',
      toolProposal: null
    };
  }

  // Savings / Financial health
  const healthInsights = ctx.insights.slice(0, 2).map((ins) => `• ${ins.title}: ${ins.message}`);
  return {
    answer: `Verified ${ctx.currentMonthLabel} summary:\n• Income: ${ctx.formattedSummary.monthIncome}\n• Expenses: ${ctx.formattedSummary.monthExpense}\n• Net Savings: ${ctx.formattedSummary.monthSavings} (${ctx.currentMonthTotals.savingsRate}% rate)\n\n${healthInsights.join('\n')}`,
    provider: 'local',
    model: 'deterministic-engine',
    fallbackUsed: false,
    chartType: null,
    toolProposal: null
  };
}

/**
 * Probes the `financial-agent` Supabase Edge Function to check live provider readiness.
 */
export async function probeFinancialAgent() {
  if (!isSupabaseConfigured()) {
    return {
      available: false,
      reason: 'Supabase not configured (Demo Mode active).',
      providers: {
        gemini: { configured: false },
        groq: { configured: false }
      }
    };
  }

  const client = getSupabaseClient();
  const { data: sessionData } = await client.auth.getSession();
  const accessToken = sessionData?.session?.access_token;
  if (!accessToken) {
    return {
      available: false,
      reason: 'Sign in with Supabase Sync to connect live Gemini/Groq providers.',
      providers: {
        gemini: { configured: false },
        groq: { configured: false }
      }
    };
  }

  try {
    const { data, error } = await client.functions.invoke('financial-agent', {
      body: { probe: true }
    });
    if (error) {
      return {
        available: false,
        reason: error.message || 'financial-agent Edge Function unreachable.',
        providers: { gemini: { configured: false }, groq: { configured: false } }
      };
    }
    return {
      available: true,
      reason: 'Edge Function online.',
      providers: data?.providers || { gemini: { configured: false }, groq: { configured: false } }
    };
  } catch (err) {
    return {
      available: false,
      reason: err?.message || 'Failed to probe financial-agent.',
      providers: { gemini: { configured: false }, groq: { configured: false } }
    };
  }
}

/**
 * Sends a user query to Ruppee Agent.
 * Uses the `financial-agent` Supabase Edge Function when authenticated in Supabase Mode;
 * otherwise executes deterministically via the shared local financial context engine.
 */
export async function askRuppeeAgent({
  question,
  state,
  history = [],
  signal = undefined
}) {
  const context = buildFinancialContext(state);
  const policy = normalizeAiPolicy(state?.settings?.aiConfig);

  const isSupabaseMode =
    state?.settings?.mode === 'supabase' &&
    isSupabaseConfigured() &&
    Boolean(state?.user);

  if (isSupabaseMode) {
    let liveFallbackReason = '';
    try {
      const client = getSupabaseClient();
      const { data: sessionData } = await client.auth.getSession();
      const accessToken = sessionData?.session?.access_token;

      if (!accessToken) {
        liveFallbackReason = 'No active Supabase session token.';
      } else {
        const { data, error } = await client.functions.invoke('financial-agent', {
          body: {
            question,
            context,
            history,
            policy,
            tools: TOOL_DECLARATIONS
          },
          headers: {
            Authorization: `Bearer ${accessToken}`
          }
        });

        if (signal?.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }

        if (!error && data && typeof data.answer === 'string' && data.answer.trim()) {
          let toolProposal = null;
          if (data.toolCall && isWriteTool(data.toolCall.name)) {
            const prepared = prepareWriteProposal(data.toolCall.name, data.toolCall.args, state);
            if (prepared.valid) {
              toolProposal = prepared;
            }
          }

          return {
            answer: data.answer.trim(),
            provider: data.provider || policy.primaryProvider,
            model: data.model || policy.geminiModel,
            fallbackUsed: Boolean(data.fallbackUsed),
            latencyMs: data.latencyMs ?? null,
            tokenUsage: data.tokenUsage ?? null,
            chartType: data.chartType || null,
            toolProposal
          };
        }

        liveFallbackReason = error?.message || data?.error || 'Live AI service returned an empty response.';
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw err;
      }
      liveFallbackReason = err?.message || 'Could not reach live AI Edge Function.';
    }

    const localRes = runLocalFinancialEngine(question, state, context);
    return {
      ...localRes,
      liveFallbackReason
    };
  }

  return runLocalFinancialEngine(question, state, context);
}
