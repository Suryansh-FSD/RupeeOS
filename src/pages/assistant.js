import {
  calculateTotals,
  evaluateBudgets,
  filterTransactions,
  getMonthlyTrend,
  groupByCategory
} from '../utils/finance.js';
import {
  escapeHtml,
  formatCompactINR,
  formatDate,
  formatINR,
  formatMonthLabel,
  getCurrentMonth
} from '../utils/formatters.js';
import {
  fetchRemoteInsights,
  generateLocalInsights
} from '../services/insightsService.js';
import {
  renderCategoryDoughnut,
  renderMonthlyBarChart
} from '../components/charts.js';
import { getNavIcon } from '../components/icons.js';

const SUGGESTED_PROMPTS = [
  'Where did I spend the most this month?',
  'Compare my income vs expenses',
  'How are my budgets looking?',
  'Show my savings rate & top 3 expenses'
];

let conversationHistory = [];
let inlineChartCounter = 0;

function buildAssistantReply(query, context) {
  const {
    transactions,
    categories,
    budgets,
    settings,
    currentMonth,
    monthLabel,
    monthTotals,
    allTimeTotals,
    categoryBreakdown,
    monthlyTrend,
    evaluatedBudgets,
    insights
  } = context;

  const q = String(query || '').toLowerCase();

  if (transactions.length === 0) {
    return {
      text: `You do not have any transactions recorded yet. Add an income or expense entry to unlock spending breakdowns, budget tracking, and cashflow analysis.`,
      chart: null
    };
  }

  if (q.includes('budget') || q.includes('limit') || q.includes('overspend')) {
    if (evaluatedBudgets.length === 0) {
      return {
        text: `No budgets are configured for ${monthLabel}. You can set category limits on the Budgets page to track spending thresholds.`,
        chart: null
      };
    }
    const lines = evaluatedBudgets.slice(0, 5).map((b) => {
      const state = b.status === 'exceeded' ? 'Exceeded' : b.status === 'warning' ? 'Approaching limit' : 'On track';
      return `• ${b.category}: ${formatINR(b.spent)} / ${formatINR(b.limit)} (${b.percentage}% — ${state})`;
    });
    return {
      text: `Budget status for ${monthLabel}:\n${lines.join('\n')}`,
      chart: null
    };
  }

  if (q.includes('income') || q.includes('cashflow') || q.includes('trend') || q.includes('compare')) {
    const netText = monthTotals.balance >= 0 ? `a surplus of ${formatINR(monthTotals.balance)}` : `a deficit of ${formatINR(Math.abs(monthTotals.balance))}`;
    return {
      text: `In ${monthLabel}, your income is ${formatINR(monthTotals.income)} and expenses are ${formatINR(monthTotals.expense)}, resulting in ${netText} (${monthTotals.savingsRate}% savings rate). Here is your 6-month cashflow comparison:`,
      chart: {
        type: 'bar',
        data: monthlyTrend
      }
    };
  }

  if (q.includes('saving') || q.includes('top 3') || q.includes('largest') || q.includes('biggest')) {
    const topExpenses = filterTransactions(transactions, { month: currentMonth, type: 'expense', sortBy: 'amount-desc' }).slice(0, 3);
    const goalText = settings.monthlySavingsGoal
      ? `Your monthly savings goal is ${formatINR(settings.monthlySavingsGoal)} (current net: ${formatINR(monthTotals.balance)}).`
      : `Your current monthly savings rate is ${monthTotals.savingsRate}%.`;

    if (topExpenses.length === 0) {
      return {
        text: `${goalText} No expenses have been logged in ${monthLabel} yet.`,
        chart: null
      };
    }

    const topLines = topExpenses.map(
      (tx, i) => `${i + 1}. ${tx.title} (${tx.category}) — ${formatINR(tx.amount)} on ${formatDate(tx.date)}`
    );
    return {
      text: `${goalText}\n\nTop ${topExpenses.length} expenses in ${monthLabel}:\n${topLines.join('\n')}`,
      chart: null
    };
  }

  if (q.includes('spend') || q.includes('category') || q.includes('most') || q.includes('breakdown') || q.includes('where')) {
    if (categoryBreakdown.length === 0) {
      return {
        text: `No expenses are recorded for ${monthLabel} yet. All-time net balance stands at ${formatINR(allTimeTotals.balance)}.`,
        chart: null
      };
    }
    const top = categoryBreakdown[0];
    const runnerUp = categoryBreakdown[1];
    const summary = runnerUp
      ? `Your highest spending category in ${monthLabel} is ${top.category} at ${formatINR(top.total)} (${top.percentage}% of expenses), followed by ${runnerUp.category} at ${formatINR(runnerUp.total)} (${runnerUp.percentage}%).`
      : `Your spending in ${monthLabel} is concentrated in ${top.category} at ${formatINR(top.total)} (${top.percentage}%).`;

    return {
      text: summary,
      chart: {
        type: 'doughnut',
        data: categoryBreakdown,
        categories
      }
    };
  }

  // General financial summary fallback using real data + local insights
  const primaryInsight = insights[0]?.message || `Total balance across all entries is ${formatINR(allTimeTotals.balance)}.`;
  return {
    text: `Here is your ${monthLabel} snapshot: Income ${formatINR(monthTotals.income)}, Expenses ${formatINR(monthTotals.expense)}, Net ${formatINR(monthTotals.balance)} (${monthTotals.savingsRate}% saved).\n\n${primaryInsight}`,
    chart: null
  };
}

/**
 * Renders the Finwise-inspired RupeeOS AI Assistant page.
 * @param {HTMLElement} container
 * @param {{ state: object, navigate: Function, refresh: Function }} appContext
 */
export function render(container, appContext) {
  const { state, navigate } = appContext;
  const transactions = state.transactions || [];
  const categories = state.categories || [];
  const budgets = state.budgets || [];
  const settings = state.settings || {};

  const currentMonth = getCurrentMonth();
  const monthLabel = formatMonthLabel(currentMonth);
  const monthTx = filterTransactions(transactions, { month: currentMonth });
  const monthTotals = calculateTotals(monthTx);
  const allTimeTotals = calculateTotals(transactions);
  const categoryBreakdown = groupByCategory(monthTx, 'expense');
  const monthlyTrend = getMonthlyTrend(transactions, 6, currentMonth);
  const evaluatedBudgets = evaluateBudgets(budgets, transactions, currentMonth);
  const insights = generateLocalInsights(transactions, budgets, settings, currentMonth);

  const userName = settings.name || 'Suryansh Dixit';

  if (conversationHistory.length === 0) {
    conversationHistory.push({
      role: 'ai',
      text: `Hello ${userName}. I have analyzed your ${monthLabel} ledger (${monthTx.length} transactions this month, ${formatINR(allTimeTotals.balance)} net balance). Ask me about your spending breakdown, budgets, or cashflow trends.`,
      chart: null
    });
  }

  const contextData = {
    transactions,
    categories,
    budgets,
    settings,
    currentMonth,
    monthLabel,
    monthTotals,
    allTimeTotals,
    categoryBreakdown,
    monthlyTrend,
    evaluatedBudgets,
    insights
  };

  const safeCount = evaluatedBudgets.filter((b) => b.status === 'safe').length;
  const warnCount = evaluatedBudgets.filter((b) => b.status === 'warning').length;
  const exceededCount = evaluatedBudgets.filter((b) => b.status === 'exceeded').length;

  const savingsPct = Math.max(0, Math.min(100, monthTotals.savingsRate));
  const healthLabel =
    monthTotals.savingsRate >= 25 && exceededCount === 0
      ? 'Strong'
      : monthTotals.savingsRate >= 10 && exceededCount === 0
        ? 'Balanced'
        : 'Needs Attention';
  const healthBadgeClass =
    healthLabel === 'Strong'
      ? 'badge-safe'
      : healthLabel === 'Balanced'
        ? 'badge-primary'
        : 'badge-warning';

  container.innerHTML = `
    <div class="assistant-layout stagger-grid">
      <section class="glass-card assistant-workspace" aria-label="AI Financial Assistant workspace">
        <div class="card-header" style="border-block-end: 1px solid var(--border-hairline); padding-block-end: var(--space-4);">
          <div class="cluster" style="gap: var(--space-3);">
            <span class="kpi-icon" aria-hidden="true">${getNavIcon('assistant', 18)}</span>
            <div>
              <h2 class="card-title">RupeeOS Assistant</h2>
              <p class="card-subtitle">Grounded in your ${escapeHtml(monthLabel)} ledger · Zero invented figures</p>
            </div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="ai-clear-btn">New Session</button>
        </div>

        <div id="ai-messages" class="assistant-messages" aria-live="polite"></div>

        <div class="assistant-suggestions" aria-label="Suggested financial questions">
          ${SUGGESTED_PROMPTS.map(
            (prompt) => `<button type="button" class="assistant-chip" data-ai-prompt="${escapeHtml(prompt)}">${escapeHtml(prompt)}</button>`
          ).join('')}
        </div>

        <form id="ai-composer-form" class="assistant-composer">
          <label for="ai-input" class="visually-hidden">Ask a financial question</label>
          <input
            id="ai-input"
            type="text"
            class="input"
            placeholder="Ask about spending, budgets, savings rate, or monthly trends..."
            autocomplete="off"
            style="flex: 1;"
          />
          <button type="submit" class="btn btn-primary" id="ai-send-btn">
            ${getNavIcon('send', 15)}
            <span>Ask</span>
          </button>
        </form>
      </section>

      <aside class="stack" aria-label="Financial health and overview">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Financial Health</h2>
              <p class="card-subtitle">${escapeHtml(monthLabel)} overview</p>
            </div>
            <span class="badge ${healthBadgeClass}">${healthLabel}</span>
          </div>
          <div class="card-body stack" style="gap: var(--space-4);">
            <div class="stack" style="gap: var(--space-2);">
              <div class="toolbar">
                <span style="font-size: var(--text-xs); color: var(--text-secondary);">Monthly Savings Rate</span>
                <span class="tabular-nums" style="font-size: var(--text-sm); font-weight: var(--font-semibold); color: var(--text-primary);">${monthTotals.savingsRate}%</span>
              </div>
              <div class="progress-bar" role="progressbar" aria-valuenow="${Math.round(savingsPct)}" aria-valuemin="0" aria-valuemax="100" aria-label="Monthly savings rate">
                <div class="progress-fill ${monthTotals.savingsRate >= 20 ? 'safe' : 'warning'}" style="width: ${savingsPct}%;"></div>
              </div>
            </div>

            <div class="grid-2" style="gap: var(--space-3);">
              <div class="insight-card" style="padding: var(--space-3);">
                <span style="font-size: var(--text-xs); color: var(--text-secondary);">Monthly Income</span>
                <span class="tabular-nums amount-income" style="font-size: var(--text-base); font-weight: var(--font-bold);">${escapeHtml(formatCompactINR(monthTotals.income))}</span>
              </div>
              <div class="insight-card" style="padding: var(--space-3);">
                <span style="font-size: var(--text-xs); color: var(--text-secondary);">Monthly Expenses</span>
                <span class="tabular-nums amount-expense" style="font-size: var(--text-base); font-weight: var(--font-bold);">${escapeHtml(formatCompactINR(monthTotals.expense))}</span>
              </div>
            </div>

            <div class="toolbar" style="padding-block-start: var(--space-2); border-block-start: 1px solid var(--border-hairline); font-size: var(--text-xs); color: var(--text-secondary);">
              <span>Budgets</span>
              <span class="tabular-nums">${safeCount} safe · ${warnCount} watch · ${exceededCount} exceeded</span>
            </div>
          </div>
        </section>

        <section class="glass-panel" style="border-radius: var(--radius-xl); padding: var(--space-5);">
          <div class="toolbar" style="margin-block-end: var(--space-3);">
            <h2 class="card-title">Top Spending Categories</h2>
            <a href="#reports" class="btn btn-ghost btn-sm">Reports</a>
          </div>
          ${
            categoryBreakdown.length === 0
              ? `<p style="font-size: var(--text-sm); color: var(--text-secondary);">No expenses recorded for ${escapeHtml(monthLabel)}.</p>`
              : `
                <ul class="donut-legend-list">
                  ${categoryBreakdown
                    .slice(0, 4)
                    .map(
                      (item) => `
                        <li class="donut-legend-row">
                          <span style="color: var(--text-primary); font-weight: var(--font-medium);">${escapeHtml(item.category)}</span>
                          <span class="tabular-nums" style="color: var(--text-secondary);">${escapeHtml(formatINR(item.total))} (${item.percentage}%)</span>
                        </li>
                      `
                    )
                    .join('')}
                </ul>
              `
          }
        </section>

        <section class="card">
          <div class="card-body stack" style="gap: var(--space-2); padding-block: var(--space-4);">
            <span style="font-size: var(--text-xs); font-weight: var(--font-semibold); color: var(--text-secondary); text-transform: uppercase; letter-spacing: var(--tracking-wide);">Quick Navigation</span>
            <div class="cluster" style="gap: var(--space-2);">
              <a href="#transactions" class="btn btn-secondary btn-sm">Transactions</a>
              <a href="#budgets" class="btn btn-secondary btn-sm">Budgets</a>
              <a href="#reports" class="btn btn-secondary btn-sm">Reports</a>
            </div>
          </div>
        </section>
      </aside>
    </div>
  `;

  const messagesEl = container.querySelector('#ai-messages');
  const formEl = container.querySelector('#ai-composer-form');
  const inputEl = container.querySelector('#ai-input');

  function renderMessages() {
    if (!messagesEl) return;
    messagesEl.innerHTML = '';

    for (const msg of conversationHistory) {
      const wrapper = document.createElement('div');
      wrapper.className = `assistant-msg ${msg.role === 'user' ? 'assistant-msg--user' : 'assistant-msg--ai'}`;

      const bubble = document.createElement('div');
      bubble.className = 'assistant-bubble';
      bubble.innerHTML = escapeHtml(msg.text).replace(/\n/g, '<br>');
      wrapper.appendChild(bubble);

      if (msg.chart) {
        inlineChartCounter += 1;
        const chartId = `ai-inline-chart-${inlineChartCounter}`;
        const chartBox = document.createElement('div');
        chartBox.className = 'assistant-chart-box';
        chartBox.innerHTML = `<canvas id="${chartId}" aria-label="Assistant financial chart"></canvas>`;
        wrapper.appendChild(chartBox);
        messagesEl.appendChild(wrapper);

        if (msg.chart.type === 'doughnut') {
          renderCategoryDoughnut(chartId, msg.chart.data, msg.chart.categories || [], { showLegend: true });
        } else if (msg.chart.type === 'bar') {
          renderMonthlyBarChart(chartId, msg.chart.data);
        }
      } else {
        messagesEl.appendChild(wrapper);
      }
    }

    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  async function handleSend(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return;

    conversationHistory.push({ role: 'user', text, chart: null });
    const reply = buildAssistantReply(text, contextData);
    conversationHistory.push({ role: 'ai', text: reply.text, chart: reply.chart });

    if (settings.aiEndpoint) {
      const remote = await fetchRemoteInsights(
        {
          question: text,
          month: currentMonth,
          totals: monthTotals,
          topCategories: categoryBreakdown.slice(0, 5),
          budgets: evaluatedBudgets
        },
        settings.aiEndpoint
      );
      if (!remote.error && remote.insights?.length > 0) {
        conversationHistory.push({
          role: 'ai',
          text: remote.insights.join('\n'),
          chart: null
        });
      }
    }

    renderMessages();
  }

  renderMessages();

  formEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = inputEl?.value || '';
    if (!val.trim()) return;
    inputEl.value = '';
    await handleSend(val);
  });

  container.querySelectorAll('[data-ai-prompt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prompt = btn.getAttribute('data-ai-prompt');
      if (prompt) handleSend(prompt);
    });
  });

  container.querySelector('#ai-clear-btn')?.addEventListener('click', () => {
    conversationHistory = [
      {
        role: 'ai',
        text: `Started a fresh session for ${monthLabel}. Ask me about your spending, budgets, or cashflow.`,
        chart: null
      }
    ];
    renderMessages();
  });

  container.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const target = link.getAttribute('href')?.replace(/^#/, '');
      if (target) {
        e.preventDefault();
        navigate(target);
      }
    });
  });
}
