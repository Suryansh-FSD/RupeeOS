/**
 * Rule-based local financial insights + optional remote AI & n8n webhook hooks for RupeeOS.
 */

import {
  calculateTotals,
  evaluateBudgets,
  filterTransactions,
  groupByCategory
} from '../utils/finance.js';
import {
  formatINR,
  formatMonthLabel,
  getCurrentMonth
} from '../utils/formatters.js';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient.js';

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/**
 * Returns the previous calendar month ('YYYY-MM') for a given 'YYYY-MM'.
 * @param {string} month
 * @returns {string}
 */
function getPreviousMonth(month) {
  const match = MONTH_RE.exec(String(month || '').trim());
  if (!match) return '';
  const year = Number(match[1]);
  const mon = Number(match[2]);
  const d = new Date(Date.UTC(year, mon - 2, 1));
  const prevYear = d.getUTCFullYear();
  const prevMon = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${prevYear}-${prevMon}`;
}

/**
 * Validates that a URL uses http or https protocol.
 * @param {unknown} rawUrl
 * @returns {string|null}
 */
function validateHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return null;
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Generates deterministic, rule-based financial insights for a given month.
 * @param {Array<object>} transactions
 * @param {Array<object>} budgets
 * @param {object} [settings={}]
 * @param {string} [month=getCurrentMonth()]
 * @returns {Array<{ id: string, severity: 'info'|'warning'|'success'|'danger', title: string, message: string }>}
 */
export function generateLocalInsights(
  transactions,
  budgets,
  settings = {},
  month = getCurrentMonth()
) {
  const targetMonth = MONTH_RE.test(String(month || '').trim())
    ? String(month).trim()
    : getCurrentMonth();
  const safeTx = Array.isArray(transactions) ? transactions : [];
  const safeBudgets = Array.isArray(budgets) ? budgets : [];
  const safeSettings = settings && typeof settings === 'object' ? settings : {};

  const insights = [];
  const monthLabel = formatMonthLabel(targetMonth) || targetMonth;
  const monthTx = filterTransactions(safeTx, { month: targetMonth });
  const monthTotals = calculateTotals(monthTx);

  // 1. Top spending category
  const expenseCategories = groupByCategory(monthTx, 'expense');
  if (expenseCategories.length > 0) {
    const top = expenseCategories[0];
    insights.push({
      id: `top_cat_${targetMonth}`,
      severity: 'info',
      title: `Top Spend: ${top.category}`,
      message: `${top.category} accounts for ${top.percentage}% (${formatINR(top.total)}) of your ${monthLabel} expenses across ${top.count} transaction${top.count === 1 ? '' : 's'}.`
    });
  } else {
    insights.push({
      id: `no_expenses_${targetMonth}`,
      severity: 'info',
      title: 'No Expenses Recorded',
      message: `You have no recorded expenses for ${monthLabel} yet. Log daily transactions to unlock spending breakdowns.`
    });
  }

  // 2. Month-over-month spend delta
  const prevMonth = getPreviousMonth(targetMonth);
  if (prevMonth) {
    const prevTx = filterTransactions(safeTx, { month: prevMonth });
    const prevTotals = calculateTotals(prevTx);

    if (prevTotals.expense > 0 && monthTotals.expense > 0) {
      const delta = monthTotals.expense - prevTotals.expense;
      const pctChange = Math.round((Math.abs(delta) / prevTotals.expense) * 1000) / 10;

      if (delta > 0) {
        insights.push({
          id: `mom_spend_${targetMonth}`,
          severity: pctChange >= 20 ? 'warning' : 'info',
          title: 'Monthly Spending Up',
          message: `Your ${monthLabel} spending is up ${pctChange}% (${formatINR(delta)} more) compared to ${formatMonthLabel(prevMonth)}.`
        });
      } else if (delta < 0) {
        insights.push({
          id: `mom_spend_${targetMonth}`,
          severity: 'success',
          title: 'Monthly Spending Down',
          message: `Nice discipline! Your ${monthLabel} spending is down ${pctChange}% (${formatINR(Math.abs(delta))} less) compared to ${formatMonthLabel(prevMonth)}.`
        });
      }
    }
  }

  // 3. Budget warnings & exceeded alerts
  const budgetStatuses = evaluateBudgets(safeBudgets, safeTx, targetMonth);
  const exceeded = budgetStatuses.filter((b) => b.status === 'exceeded');
  const warnings = budgetStatuses.filter((b) => b.status === 'warning');

  if (exceeded.length > 0) {
    const names = exceeded.map((b) => `${b.category} (${b.percentage}%)`).join(', ');
    insights.push({
      id: `budget_exceeded_${targetMonth}`,
      severity: 'danger',
      title: 'Budget Limit Exceeded',
      message: `You have exceeded your ${monthLabel} budget in: ${names}. Consider pausing non-essential spending in these categories.`
    });
  }

  if (warnings.length > 0) {
    const names = warnings.map((b) => `${b.category} (${b.percentage}%)`).join(', ');
    insights.push({
      id: `budget_warning_${targetMonth}`,
      severity: 'warning',
      title: 'Approaching Budget Limit',
      message: `You have used 80% or more of your ${monthLabel} budget in: ${names}.`
    });
  }

  // 4. Savings rate vs monthlySavingsGoal
  const goal = Number(safeSettings.monthlySavingsGoal);
  const hasGoal = Number.isFinite(goal) && goal > 0;
  const monthlySavings = monthTotals.balance;

  if (monthTotals.income > 0) {
    if (hasGoal) {
      if (monthlySavings >= goal) {
        insights.push({
          id: `savings_goal_${targetMonth}`,
          severity: 'success',
          title: 'Savings Goal On Track',
          message: `Your net savings of ${formatINR(monthlySavings)} (${monthTotals.savingsRate}% of income) meets your ${formatINR(goal)} monthly goal.`
        });
      } else {
        const shortfall = goal - monthlySavings;
        insights.push({
          id: `savings_goal_${targetMonth}`,
          severity: monthlySavings < 0 ? 'danger' : 'warning',
          title: 'Below Monthly Savings Goal',
          message: `You are ${formatINR(shortfall)} away from your ${formatINR(goal)} monthly savings goal (current savings rate: ${monthTotals.savingsRate}%).`
        });
      }
    } else if (monthTotals.savingsRate >= 20) {
      insights.push({
        id: `savings_health_${targetMonth}`,
        severity: 'success',
        title: 'Healthy Savings Rate',
        message: `You saved ${monthTotals.savingsRate}% (${formatINR(monthlySavings)}) of your ${monthLabel} income.`
      });
    } else if (monthlySavings < 0) {
      insights.push({
        id: `savings_health_${targetMonth}`,
        severity: 'danger',
        title: 'Expenses Exceed Income',
        message: `Your ${monthLabel} expenses exceed income by ${formatINR(Math.abs(monthlySavings))}.`
      });
    }
  }

  // 5. Informational disclaimer (never promise guaranteed returns)
  insights.push({
    id: `disclaimer_${targetMonth}`,
    severity: 'info',
    title: 'Informational Summary Only',
    message:
      'These insights are generated from your recorded cashflow for informational budgeting guidance only and do not constitute financial advice or guaranteed returns.'
  });

  return insights;
}

/**
 * Normalizes AI insight payloads returned from an endpoint or Edge Function.
 * @param {unknown} data
 * @returns {{ insights: string[], answer: string, model?: string } | null}
 */
function normalizeInsightsResponse(data) {
  const rawList = Array.isArray(data) ? data : data?.insights;
  if (!Array.isArray(rawList)) {
    return null;
  }

  const insights = rawList
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
  const answer =
    !Array.isArray(data) && typeof data?.answer === 'string' ? data.answer.trim() : '';
  const model =
    !Array.isArray(data) && typeof data?.model === 'string' ? data.model.trim() : undefined;

  return model ? { insights, answer, model } : { insights, answer };
}

/**
 * Invokes the Supabase Edge Function 'ai-insights' with a timeout guard.
 * @param {import('@supabase/supabase-js').SupabaseClient} client
 * @param {object} summaryPayload
 * @param {number} timeoutMs
 * @returns {Promise<{ insights: string[], answer: string, model?: string, error?: string }>}
 */
async function invokeSupabaseAiInsights(client, summaryPayload, timeoutMs) {
  let timer = null;
  try {
    const invokePromise = client.functions.invoke('ai-insights', {
      body: summaryPayload ?? {}
    });
    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const err = new Error('AI insights request timed out.');
        err.name = 'AbortError';
        reject(err);
      }, timeoutMs);
    });

    const { data, error } = await Promise.race([invokePromise, timeoutPromise]);

    if (error) {
      let detail = error.message || 'Failed to invoke ai-insights Edge Function.';
      try {
        if (error.context && typeof error.context.json === 'function') {
          const errBody = await error.context.json();
          if (typeof errBody?.error === 'string' && errBody.error.trim()) {
            detail = errBody.error.trim();
          }
        }
      } catch {
        // Ignore body parse errors and keep original error message.
      }
      return { insights: [], answer: '', error: detail };
    }

    if (data && typeof data === 'object' && typeof data.error === 'string' && !data.insights) {
      return { insights: [], answer: '', error: data.error };
    }

    const normalized = normalizeInsightsResponse(data);
    if (!normalized) {
      return {
        insights: [],
        answer: '',
        error: 'Unexpected response format from AI Edge Function.'
      };
    }

    return normalized;
  } catch (err) {
    const message =
      err?.name === 'AbortError'
        ? 'AI insights request timed out.'
        : err?.message || 'Failed to reach AI Edge Function.';
    return { insights: [], answer: '', error: message };
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

/**
 * Fetches extended AI insights from a user-configured backend endpoint or
 * the authenticated Supabase Edge Function ('ai-insights').
 * Never fabricates AI responses when unconfigured or unreachable.
 * @param {object} summaryPayload
 * @param {string} aiEndpoint
 * @param {number} [timeoutMs=10000]
 * @returns {Promise<{ insights: string[], answer: string, model?: string, error?: string }>}
 */
export async function fetchRemoteInsights(
  summaryPayload,
  aiEndpoint,
  timeoutMs = 10000
) {
  const hasEndpointText = typeof aiEndpoint === 'string' && aiEndpoint.trim().length > 0;

  if (!hasEndpointText) {
    if (isSupabaseConfigured()) {
      const client = getSupabaseClient();
      if (client) {
        try {
          const { data: sessionData } = await client.auth.getSession();
          if (sessionData?.session) {
            return await invokeSupabaseAiInsights(client, summaryPayload, timeoutMs);
          }
        } catch {
          // Fall through to unconfigured/unauthenticated error below.
        }
      }
    }

    return {
      insights: [],
      answer: '',
      error: 'AI insights endpoint is not configured or invalid.'
    };
  }

  const validUrl = validateHttpUrl(aiEndpoint);
  if (!validUrl) {
    return {
      insights: [],
      answer: '',
      error: 'AI insights endpoint is not configured or invalid.'
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(validUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(summaryPayload ?? {}),
      signal: controller.signal
    });

    if (!response.ok) {
      return {
        insights: [],
        answer: '',
        error: `AI endpoint responded with HTTP ${response.status}.`
      };
    }

    const data = await response.json();
    const normalized = normalizeInsightsResponse(data);
    if (!normalized) {
      return {
        insights: [],
        answer: '',
        error: 'Unexpected response format from AI endpoint.'
      };
    }

    return normalized;
  } catch (err) {
    const message =
      err?.name === 'AbortError'
        ? 'AI insights request timed out.'
        : err?.message || 'Failed to reach AI insights endpoint.';
    return { insights: [], answer: '', error: message };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Sends a budget threshold or summary event to an optional n8n webhook URL.
 * @param {object} eventPayload
 * @param {string} webhookUrl
 * @param {number} [timeoutMs=8000]
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function triggerN8nWebhook(
  eventPayload,
  webhookUrl,
  timeoutMs = 8000
) {
  const validUrl = validateHttpUrl(webhookUrl);
  if (!validUrl) {
    return {
      ok: false,
      error: 'n8n webhook URL is not configured or invalid.'
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(validUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(eventPayload ?? {}),
      signal: controller.signal
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `Webhook responded with HTTP ${response.status}.`
      };
    }

    return { ok: true };
  } catch (err) {
    const message =
      err?.name === 'AbortError'
        ? 'n8n webhook request timed out.'
        : err?.message || 'Failed to trigger n8n webhook.';
    return { ok: false, error: message };
  }
}
