import {
  calculateTotals,
  evaluateBudgets,
  filterTransactions,
  getDailyTrend,
  groupByCategory,
  transactionsToCSV
} from '../utils/finance.js';
import {
  escapeHtml,
  formatINR,
  formatMonthLabel,
  getCurrentMonth
} from '../utils/formatters.js';
import {
  fetchRemoteInsights,
  generateLocalInsights
} from '../services/insightsService.js';
import {
  renderBudgetBarChart,
  renderCategoryDoughnut,
  renderDailyLineChart
} from '../components/charts.js';
import { downloadTextFile } from './transactions.js';
import { showToast } from '../components/toast.js';
import { getEmptyStateIllustration, getNavIcon } from '../components/icons.js';

const viewState = {
  selectedMonth: getCurrentMonth()
};

/**
 * Renders the Monthly Reports & Analytics page.
 * @param {HTMLElement} container
 * @param {{ state: object, navigate: Function, refresh: Function }} appContext
 */
export function render(container, appContext) {
  const { state } = appContext;
  const transactions = state.transactions || [];
  const categories = state.categories || [];
  const budgets = state.budgets || [];
  const settings = state.settings || {};

  const selectedMonth = viewState.selectedMonth || getCurrentMonth();
  const monthLabel = formatMonthLabel(selectedMonth) || selectedMonth;

  const monthTx = filterTransactions(transactions, { month: selectedMonth });
  const totals = calculateTotals(monthTx);
  const categoryBreakdown = groupByCategory(monthTx, 'expense');
  const dailyTrend = getDailyTrend(transactions, selectedMonth);
  const evaluatedBudgets = evaluateBudgets(budgets, transactions, selectedMonth);
  const insights = generateLocalInsights(transactions, budgets, settings, selectedMonth);

  const categoryMap = new Map(
    categories.map((c) => [String(c.name || '').toLowerCase(), c])
  );

  const breakdownTableOrEmptyHtml =
    categoryBreakdown.length === 0
      ? `
        <div class="empty-state" style="padding: var(--space-6);">
          <div class="empty-state-icon" aria-hidden="true">${getEmptyStateIllustration('empty-reports')}</div>
          <h3 class="empty-state-title">No expenses for ${escapeHtml(monthLabel)}</h3>
          <p class="empty-state-desc">Add expense transactions in this month to see category share breakdowns.</p>
        </div>
      `
      : `
        <div class="table-wrapper" style="border: none; border-radius: 0;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Category</th>
                <th class="col-numeric">Txns</th>
                <th class="col-numeric">Amount</th>
                <th class="col-numeric">% Share</th>
              </tr>
            </thead>
            <tbody>
              ${categoryBreakdown
                .map((item) => {
                  const cat = categoryMap.get(item.category.toLowerCase());
                  const icon = cat?.icon || '📦';
                  const color = cat?.color || '#64748b';
                  return `
                    <tr>
                      <td data-label="Category">
                        <span class="cluster" style="gap: var(--space-2);">
                          <span aria-hidden="true" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${escapeHtml(color)};"></span>
                          <span aria-hidden="true">${escapeHtml(icon)}</span>
                          <strong>${escapeHtml(item.category)}</strong>
                        </span>
                      </td>
                      <td data-label="Transactions" class="col-numeric">${item.count}</td>
                      <td data-label="Amount" class="col-numeric amount-expense">${escapeHtml(formatINR(item.total))}</td>
                      <td data-label="% Share" class="col-numeric">${item.percentage}%</td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `;

  const insightsHtml = insights
    .map((ins, idx) => {
      const cardVariant = idx % 2 === 1 ? 'insight-card insight-card--indigo' : 'insight-card';
      const badgeClass =
        ins.severity === 'danger'
          ? 'badge-exceeded'
          : ins.severity === 'warning'
            ? 'badge-warning'
            : ins.severity === 'success'
              ? 'badge-safe'
              : 'badge-primary';
      const badgeLabel =
        ins.severity === 'danger'
          ? 'Alert'
          : ins.severity === 'warning'
            ? 'Watch'
            : ins.severity === 'success'
              ? 'Healthy'
              : 'Tip';
      return `
        <div class="${cardVariant}">
          <div class="toolbar" style="gap: var(--space-2);">
            <div class="cluster" style="gap: var(--space-2); color: var(--accent-primary);">
              ${getNavIcon('sparkles', 16)}
              <strong style="color: var(--text-primary); font-size: var(--text-sm);">${escapeHtml(ins.title)}</strong>
            </div>
            <span class="badge ${badgeClass}">${badgeLabel}</span>
          </div>
          <p style="font-size: var(--text-sm); color: var(--text-secondary); margin: 0;">
            ${escapeHtml(ins.message)}
          </p>
        </div>
      `;
    })
    .join('');

  container.innerHTML = `
    <section class="glass-toolbar no-print" aria-label="Report controls">
      <div class="cluster">
        <label for="rep-month-select" class="cluster" style="font-size: var(--text-sm); font-weight: var(--font-medium); gap: var(--space-2);">
          ${getNavIcon('calendar', 15)}
          <span>Report Month:</span>
        </label>
        <input
          id="rep-month-select"
          type="month"
          class="input"
          value="${escapeHtml(selectedMonth)}"
          style="width: auto;"
        />
      </div>
      <div class="cluster">
        <button type="button" class="btn btn-secondary btn-sm" id="rep-export-csv-btn">
          ${getNavIcon('download', 15)}
          <span>Export Month CSV</span>
        </button>
        <button type="button" class="btn btn-primary btn-sm" id="rep-print-btn">
          ${getNavIcon('print', 15)}
          <span>Print Report</span>
        </button>
      </div>
    </section>

    <section class="kpi-grid stagger-grid" aria-label="Monthly summary">
      <article class="kpi-card kpi-card--income">
        <div class="kpi-header">
          <span class="kpi-label">Income (${escapeHtml(monthLabel)})</span>
          <span class="kpi-icon" aria-hidden="true">${getNavIcon('trending-up', 18)}</span>
        </div>
        <span class="kpi-value tabular-nums kpi-value--income">${escapeHtml(formatINR(totals.income))}</span>
        <span class="kpi-meta">${monthTx.filter((t) => t.type === 'income').length} income entries</span>
      </article>
      <article class="kpi-card kpi-card--expense">
        <div class="kpi-header">
          <span class="kpi-label">Expenses (${escapeHtml(monthLabel)})</span>
          <span class="kpi-icon" aria-hidden="true">${getNavIcon('trending-down', 18)}</span>
        </div>
        <span class="kpi-value tabular-nums kpi-value--expense">${escapeHtml(formatINR(totals.expense))}</span>
        <span class="kpi-meta">${monthTx.filter((t) => t.type === 'expense').length} expense entries</span>
      </article>
      <article class="kpi-card kpi-card--balance">
        <div class="kpi-header">
          <span class="kpi-label">Net Savings</span>
          <span class="kpi-icon" aria-hidden="true">${getNavIcon('wallet', 18)}</span>
        </div>
        <span class="kpi-value tabular-nums ${totals.balance >= 0 ? 'kpi-value--primary' : 'kpi-value--expense'}">
          ${escapeHtml(formatINR(totals.balance))}
        </span>
        <span class="kpi-meta">Income minus expenses</span>
      </article>
      <article class="kpi-card kpi-card--savings">
        <div class="kpi-header">
          <span class="kpi-label">Savings Rate</span>
          <span class="kpi-icon" aria-hidden="true">${getNavIcon('piggy-bank', 18)}</span>
        </div>
        <span class="kpi-value tabular-nums kpi-value--savings">${totals.savingsRate}%</span>
        <span class="kpi-meta">Goal: ${escapeHtml(formatINR(settings.monthlySavingsGoal || 0))}</span>
      </article>
    </section>

    <section class="card glass-card" aria-label="Daily spending trend">
      <div class="card-header">
        <div>
          <h2 class="card-title">Daily Cashflow Trend</h2>
          <p class="card-subtitle">Day-by-day activity for ${escapeHtml(monthLabel)}</p>
        </div>
      </div>
      <div class="card-body">
        <div class="chart-container chart-container--tall">
          <canvas id="rep-daily-chart" aria-label="Daily spending trend chart"></canvas>
        </div>
      </div>
    </section>

    <section class="grid-2 stagger-grid" aria-label="Category breakdown">
      <article class="card glass-card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Expense Share by Category</h2>
            <p class="card-subtitle">${escapeHtml(monthLabel)}</p>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container chart-container--doughnut">
            <canvas id="rep-category-chart" aria-label="Category breakdown doughnut chart"></canvas>
          </div>
        </div>
      </article>

      <article class="card glass-card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Category Breakdown Table</h2>
            <p class="card-subtitle">Sorted by highest spend</p>
          </div>
        </div>
        <div class="card-body" style="padding: 0;">
          ${breakdownTableOrEmptyHtml}
        </div>
      </article>
    </section>

    <section class="card glass-card" aria-label="Budget utilisation">
      <div class="card-header">
        <div>
          <h2 class="card-title">Budget Utilisation</h2>
          <p class="card-subtitle">Planned limit vs actual spent for ${escapeHtml(monthLabel)}</p>
        </div>
      </div>
      <div class="card-body">
        <div class="chart-container">
          <canvas id="rep-budget-chart" aria-label="Budget utilisation bar chart"></canvas>
        </div>
      </div>
    </section>

    <section class="card glass-card" aria-label="Monthly insights">
      <div class="card-header">
        <div>
          <h2 class="card-title cluster" style="gap: var(--space-2);">
            <span style="color: var(--accent-primary);" aria-hidden="true">${getNavIcon('sparkles', 18)}</span>
            <span>Financial Insights</span>
          </h2>
          <p class="card-subtitle">Rule-based analysis &amp; optional Gemini AI Q&amp;A for ${escapeHtml(monthLabel)}</p>
        </div>
        <span class="badge ${settings.aiEndpoint ? 'badge-primary' : 'badge-neutral'} no-print">
          ${settings.aiEndpoint ? 'AI Endpoint Configured' : 'Local Rules Only'}
        </span>
      </div>
      <div class="card-body stack" style="gap: var(--space-4);">
        <div class="grid-2 stagger-grid" style="gap: var(--space-3);">
          ${insightsHtml}
        </div>

        <form id="rep-ai-form" class="no-print stack" style="gap: var(--space-2); padding-top: var(--space-3); border-top: 1px solid var(--border-hairline);" novalidate>
          <label for="rep-ai-question" style="font-size: var(--text-sm); font-weight: var(--font-medium);">
            Ask AI about ${escapeHtml(monthLabel)} (optional)
          </label>
          <div class="cluster" style="gap: var(--space-2); align-items: stretch; flex-wrap: wrap;">
            <input
              id="rep-ai-question"
              name="question"
              type="text"
              class="input"
              maxlength="300"
              placeholder="e.g., Where can I cut spending this month?"
              style="flex: 1 1 260px;"
            />
            <button type="submit" class="btn btn-secondary btn-sm" id="rep-ai-btn">
              ${getNavIcon('sparkles', 15)}
              <span>Ask AI / Fetch Insights</span>
            </button>
          </div>
          ${
            !settings.aiEndpoint
              ? `<p style="font-size: var(--text-xs); color: var(--text-muted); margin: 0;">Configure an AI Insights Endpoint URL in Settings (e.g. a Supabase Edge Function backed by Gemini) to enable live AI answers.</p>`
              : ''
          }
        </form>

        <div id="rep-remote-insights" class="stack" style="gap: var(--space-2);" aria-live="polite"></div>
      </div>
    </section>
  `;

  renderDailyLineChart('rep-daily-chart', dailyTrend);
  renderCategoryDoughnut('rep-category-chart', categoryBreakdown, categories);
  renderBudgetBarChart('rep-budget-chart', evaluatedBudgets);

  container.querySelector('#rep-month-select')?.addEventListener('change', (e) => {
    if (e.target.value) {
      viewState.selectedMonth = e.target.value;
      render(container, appContext);
    }
  });

  container.querySelector('#rep-export-csv-btn')?.addEventListener('click', () => {
    if (monthTx.length === 0) {
      showToast(`No transactions in ${monthLabel} to export`, 'warning');
      return;
    }
    const csv = transactionsToCSV(monthTx);
    downloadTextFile(csv, `rupeeos-report-${selectedMonth}.csv`);
    showToast(`Exported ${monthTx.length} transaction(s) for ${monthLabel}`, 'success');
  });

  container.querySelector('#rep-print-btn')?.addEventListener('click', () => {
    window.print();
  });

  const aiForm = container.querySelector('#rep-ai-form');
  const aiBtn = container.querySelector('#rep-ai-btn');
  const aiQuestionInput = container.querySelector('#rep-ai-question');

  aiForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const remoteBox = container.querySelector('#rep-remote-insights');
    if (!remoteBox || !aiBtn) return;

    const question = String(aiQuestionInput?.value || '').trim();
    const summaryPayload = {
      month: selectedMonth,
      totals,
      categories: categoryBreakdown,
      budgets: evaluatedBudgets
    };

    aiBtn.disabled = true;
    aiBtn.innerHTML = `${getNavIcon('refresh', 15)}<span>Analyzing...</span>`;
    remoteBox.innerHTML = `
      <div class="alert-banner alert-banner--info" role="status">
        <div><strong>Requesting live AI insights...</strong> Connecting to your configured AI endpoint.</div>
      </div>
    `;

    try {
      const result = await fetchRemoteInsights(
        { ...summaryPayload, question },
        settings.aiEndpoint
      );

      if (result.error) {
        remoteBox.innerHTML = `
          <div class="alert-banner alert-banner--danger" role="alert">
            <div><strong>AI Insights Unavailable:</strong> ${escapeHtml(result.error)}</div>
          </div>
        `;
        showToast(result.error, 'error');
        return;
      }

      const answerText = typeof result.answer === 'string' ? result.answer.trim() : '';
      const insightItems = Array.isArray(result.insights) ? result.insights : [];

      if (!answerText && insightItems.length === 0) {
        remoteBox.innerHTML = `
          <div class="alert-banner alert-banner--info" role="status">
            <div>AI endpoint responded successfully, but returned no additional insights for this query.</div>
          </div>
        `;
        showToast('AI endpoint returned no additional insights', 'info');
        return;
      }

      const answerCardHtml = answerText
        ? `
          <div class="insight-card insight-card--indigo">
            <div class="cluster" style="gap: var(--space-2); color: var(--color-indigo);">
              ${getNavIcon('sparkles', 15)}
              <strong style="color: var(--text-primary); font-size: var(--text-sm);">AI Answer</strong>
            </div>
            <p style="font-size: var(--text-sm); color: var(--text-secondary); margin: 0;">${escapeHtml(answerText)}</p>
          </div>
        `
        : '';

      remoteBox.innerHTML = `
        <div class="alert-banner alert-banner--success" role="status">
          <div><strong>AI Insights Loaded</strong>${question ? ` for “${escapeHtml(question)}”` : ''}</div>
        </div>
        ${answerCardHtml}
        ${insightItems
          .map(
            (text) => `
          <div class="insight-card insight-card--indigo">
            <div class="cluster" style="gap: var(--space-2); color: var(--color-indigo);">
              ${getNavIcon('sparkles', 15)}
              <strong style="color: var(--text-primary); font-size: var(--text-sm);">AI Insight</strong>
            </div>
            <p style="font-size: var(--text-sm); color: var(--text-secondary); margin: 0;">${escapeHtml(text)}</p>
          </div>
        `
          )
          .join('')}
      `;
      showToast('AI insights loaded', 'success');
    } catch (err) {
      const message = err?.message || 'Unexpected error while fetching AI insights.';
      remoteBox.innerHTML = `
        <div class="alert-banner alert-banner--danger" role="alert">
          <div><strong>AI Request Failed:</strong> ${escapeHtml(message)}</div>
        </div>
      `;
      showToast(message, 'error');
    } finally {
      aiBtn.disabled = false;
      aiBtn.innerHTML = `${getNavIcon('sparkles', 15)}<span>Ask AI / Fetch Insights</span>`;
    }
  });
}
