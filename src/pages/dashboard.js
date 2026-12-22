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
import { openTransactionModal } from './transactions.js';
import { showToast } from '../components/toast.js';
import { getEmptyStateIllustration, getNavIcon } from '../components/icons.js';
import { animateCounter } from '../utils/motion.js';

const DONUT_COLORS = [
  '#8B7CE8',
  '#35C9A2',
  '#60A5FA',
  '#E8BC65',
  '#F07886',
  '#A78BFA',
  '#38BDF8',
  '#A1A9B8'
];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Renders the RupeeOS Dashboard page.
 * @param {HTMLElement} container
 * @param {{ state: object, navigate: Function, refresh: Function }} appContext
 */
export function render(container, appContext) {
  const { state, navigate, refresh } = appContext;
  const transactions = state.transactions || [];
  const categories = state.categories || [];
  const budgets = state.budgets || [];
  const settings = state.settings || {};

  const currentMonth = getCurrentMonth();
  const currentMonthLabel = formatMonthLabel(currentMonth);

  const allTimeTotals = calculateTotals(transactions);
  const monthTx = filterTransactions(transactions, { month: currentMonth });
  const monthTotals = calculateTotals(monthTx);

  const categoryBreakdown = groupByCategory(monthTx, 'expense');
  const monthlyTrend = getMonthlyTrend(transactions, 6, currentMonth);
  const evaluatedBudgets = evaluateBudgets(budgets, transactions, currentMonth);

  const alertBudgets = evaluatedBudgets.filter(
    (b) => b.status === 'warning' || b.status === 'exceeded'
  );
  const hasExceeded = alertBudgets.some((b) => b.status === 'exceeded');

  const recentTx = filterTransactions(transactions, { sortBy: 'date-desc' }).slice(0, 6);
  const insights = generateLocalInsights(transactions, budgets, settings, currentMonth);

  const categoryMap = new Map(
    categories.map((c) => [String(c.name || '').toLowerCase(), c])
  );

  const alertBannerHtml =
    alertBudgets.length > 0
      ? `
        <div class="alert-banner ${hasExceeded ? 'alert-banner--danger' : 'alert-banner--warning'}" role="status">
          <span aria-hidden="true" style="font-size: 1.1rem;">${hasExceeded ? '🚨' : '⚠️'}</span>
          <div style="flex: 1;">
            <strong>${hasExceeded ? 'Budget Limit Exceeded' : 'Approaching Budget Limit'} (${escapeHtml(currentMonthLabel)}):</strong>
            <span>
              ${alertBudgets
                .map((b) => `${escapeHtml(b.category)} (${b.percentage}%)`)
                .join(' • ')}
            </span>
          </div>
          <a href="#budgets" class="btn btn-secondary btn-sm">Review Budgets</a>
        </div>
      `
      : '';

  const categoryLegendHtml =
    categoryBreakdown.length === 0
      ? `<p style="font-size: var(--text-sm); color: var(--text-muted);">No expenses recorded for ${escapeHtml(currentMonthLabel)} yet.</p>`
      : `
        <ul class="donut-legend-list">
          ${categoryBreakdown
            .slice(0, 5)
            .map((item, idx) => {
              const cat = categoryMap.get(String(item.category || '').toLowerCase());
              const color = cat?.color || DONUT_COLORS[idx % DONUT_COLORS.length];
              return `
                <li class="donut-legend-row">
                  <div class="cluster" style="gap: var(--space-2); min-width: 0; flex: 1;">
                    <span class="donut-legend-dot" style="background: ${escapeHtml(color)};" aria-hidden="true"></span>
                    <span style="font-weight: var(--font-medium); color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                      ${escapeHtml(item.category)}
                    </span>
                  </div>
                  <div class="cluster" style="gap: var(--space-3); flex-shrink: 0;">
                    <span class="tabular-nums" style="font-size: var(--text-xs); color: var(--text-muted);">${item.percentage}%</span>
                    <span class="tabular-nums" style="font-weight: var(--font-semibold); color: var(--text-primary);">${escapeHtml(formatCompactINR(item.total))}</span>
                  </div>
                </li>
              `;
            })
            .join('')}
        </ul>
      `;

  const recentTxHtml =
    recentTx.length === 0
      ? `
        <div class="empty-state" style="padding: var(--space-6);">
          <div class="empty-state-icon" aria-hidden="true">${getEmptyStateIllustration('no-transactions')}</div>
          <div class="empty-state-title">No transactions recorded yet</div>
          <p class="empty-state-desc">Add your first income or expense to see recent activity here.</p>
          <button type="button" class="btn btn-primary btn-sm" id="dash-empty-add-btn">
            ${getNavIcon('plus', 16)}
            <span>Add Transaction</span>
          </button>
        </div>
      `
      : `
        <ul class="stack" style="gap: var(--space-2);">
          ${recentTx
            .map((tx) => {
              const cat = categoryMap.get(String(tx.category || '').toLowerCase());
              const icon = cat?.icon || '📦';
              const isIncome = tx.type === 'income';
              return `
                <li class="tx-row-item">
                  <div class="cluster" style="gap: var(--space-3); min-width: 0; flex: 1;">
                    <span class="tx-icon-tile" aria-hidden="true">${escapeHtml(icon)}</span>
                    <div style="min-width: 0;">
                      <div style="font-weight: var(--font-semibold); font-size: var(--text-sm); color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                        ${escapeHtml(tx.title)}
                      </div>
                      <div style="font-size: var(--text-xs); color: var(--text-muted);">
                        ${escapeHtml(tx.category)} · <time datetime="${escapeHtml(tx.date)}">${escapeHtml(formatDate(tx.date))}</time>
                      </div>
                    </div>
                  </div>
                  <div style="text-align: end; flex-shrink: 0;">
                    <div class="tabular-nums ${isIncome ? 'amount-income' : 'amount-expense'}" style="font-weight: var(--font-semibold); font-size: var(--text-sm);">
                      ${isIncome ? '+' : '-'}${escapeHtml(formatINR(tx.amount))}
                    </div>
                  </div>
                </li>
              `;
            })
            .join('')}
        </ul>
      `;

  const budgetSummaryHtml =
    evaluatedBudgets.length === 0
      ? `
        <div class="empty-state" style="padding: var(--space-6);">
          <div class="empty-state-icon" aria-hidden="true">${getEmptyStateIllustration('no-budgets')}</div>
          <div class="empty-state-title">No budgets set for ${escapeHtml(currentMonthLabel)}</div>
          <p class="empty-state-desc">Set category limits to get warned before overspending.</p>
          <a href="#budgets" class="btn btn-secondary btn-sm">Set Monthly Budgets</a>
        </div>
      `
      : `
        <ul class="stack" style="gap: var(--space-4);">
          ${evaluatedBudgets
            .slice(0, 5)
            .map((b) => {
              const clampedPct = Math.min(100, Math.max(0, b.percentage));
              const badgeLabel =
                b.status === 'exceeded' ? 'Exceeded' : b.status === 'warning' ? 'Warning' : 'Safe';
              return `
                <li class="stack" style="gap: var(--space-2);">
                  <div class="toolbar" style="gap: var(--space-2);">
                    <span style="font-size: var(--text-sm); font-weight: var(--font-semibold); color: var(--text-primary);">
                      ${escapeHtml(b.category)}
                    </span>
                    <div class="cluster" style="gap: var(--space-2);">
                      <span class="tabular-nums" style="font-size: var(--text-xs); color: var(--text-secondary);">
                        ${escapeHtml(formatINR(b.spent))} / ${escapeHtml(formatINR(b.limit))}
                      </span>
                      <span class="badge badge-${escapeHtml(b.status)}">${badgeLabel} (${b.percentage}%)</span>
                    </div>
                  </div>
                  <div class="progress-bar" role="progressbar" aria-valuenow="${Math.round(clampedPct)}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(b.category)} budget usage">
                    <div class="progress-fill ${escapeHtml(b.status)}" style="width: ${clampedPct}%;"></div>
                  </div>
                </li>
              `;
            })
            .join('')}
        </ul>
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
            <div class="cluster" style="gap: var(--space-2); color: var(--color-primary-ink);">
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

  const userName = settings.name || 'Suryansh Dixit';

  container.innerHTML = `
    ${alertBannerHtml}

    <section class="dashboard-top-grid stagger-grid" aria-label="Primary balance and cashflow">
      <article class="balance-hero-card">
        <div class="balance-card-top">
          <div class="balance-card-chip">
            ${getNavIcon('credit-card', 14)}
            <span>RupeeOS Account · INR</span>
          </div>
          <div class="balance-card-brand">
            <span>${escapeHtml(getGreeting())}</span>
          </div>
        </div>

        <div class="balance-card-amount-wrap">
          <span class="balance-card-label">Total Net Balance</span>
          <span class="balance-card-value tabular-nums" data-countup="${allTimeTotals.balance}">
            ${escapeHtml(formatINR(allTimeTotals.balance))}
          </span>
          <span class="balance-card-sub">
            ${escapeHtml(userName)} · ${escapeHtml(currentMonthLabel)}
          </span>
        </div>

        <div class="balance-card-actions">
          <button type="button" class="btn btn-primary btn-sm" id="dash-hero-add-btn">
            ${getNavIcon('plus', 15)}
            <span>Add Transaction</span>
          </button>
          <a href="#assistant" class="btn btn-secondary btn-sm">
            ${getNavIcon('assistant', 15)}
            <span>AI Assistant</span>
          </a>
          <a href="#reports" class="btn btn-secondary btn-sm">
            ${getNavIcon('reports', 15)}
            <span>Reports</span>
          </a>
        </div>

        <div class="balance-card-meta">
          <span class="tabular-nums">Savings Rate: <strong>${monthTotals.savingsRate}%</strong></span>
          <span class="tabular-nums">${transactions.length} total entries</span>
        </div>
      </article>

      <article class="card glass-card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Monthly Cashflow Trend</h2>
            <p class="card-subtitle">Income vs. Expenses across the last 6 months</p>
          </div>
          <a href="#reports" class="btn btn-ghost btn-sm">Full Report</a>
        </div>
        <div class="card-body">
          <div class="chart-container">
            <canvas id="dash-monthly-chart" aria-label="Monthly income versus expenses"></canvas>
          </div>
        </div>
      </article>
    </section>

    <section class="kpi-grid stagger-grid" aria-label="Financial overview">
      <article class="kpi-card kpi-card--balance">
        <div class="kpi-header">
          <span class="kpi-label">Total Balance</span>
          <span class="kpi-icon" aria-hidden="true">${getNavIcon('wallet', 18)}</span>
        </div>
        <span class="kpi-value tabular-nums ${allTimeTotals.balance >= 0 ? 'kpi-value--primary' : 'kpi-value--expense'}" data-countup="${allTimeTotals.balance}">
          ${escapeHtml(formatINR(allTimeTotals.balance))}
        </span>
        <span class="kpi-meta">
          <span class="badge badge-primary">${transactions.length} txns</span>
          <span>All-time net cashflow</span>
        </span>
      </article>

      <article class="kpi-card kpi-card--income">
        <div class="kpi-header">
          <span class="kpi-label">Monthly Income</span>
          <span class="kpi-icon" aria-hidden="true">${getNavIcon('trending-up', 18)}</span>
        </div>
        <span class="kpi-value tabular-nums kpi-value--income" data-countup="${monthTotals.income}">
          ${escapeHtml(formatINR(monthTotals.income))}
        </span>
        <span class="kpi-meta">
          <span class="badge badge-income">+Inflow</span>
          <span>${escapeHtml(currentMonthLabel)}</span>
        </span>
      </article>

      <article class="kpi-card kpi-card--expense">
        <div class="kpi-header">
          <span class="kpi-label">Monthly Expenses</span>
          <span class="kpi-icon" aria-hidden="true">${getNavIcon('trending-down', 18)}</span>
        </div>
        <span class="kpi-value tabular-nums kpi-value--expense" data-countup="${monthTotals.expense}">
          ${escapeHtml(formatINR(monthTotals.expense))}
        </span>
        <span class="kpi-meta">
          <span class="badge badge-expense">-Outflow</span>
          <span>${escapeHtml(currentMonthLabel)}</span>
        </span>
      </article>

      <article class="kpi-card kpi-card--savings">
        <div class="kpi-header">
          <span class="kpi-label">Monthly Savings</span>
          <span class="kpi-icon" aria-hidden="true">${getNavIcon('piggy-bank', 18)}</span>
        </div>
        <span class="kpi-value tabular-nums ${monthTotals.balance >= 0 ? 'kpi-value--savings' : 'kpi-value--expense'}" data-countup="${monthTotals.balance}">
          ${escapeHtml(formatINR(monthTotals.balance))}
        </span>
        <span class="kpi-meta">
          <span class="badge ${monthTotals.savingsRate >= 20 ? 'badge-safe' : 'badge-neutral'} tabular-nums">${monthTotals.savingsRate}% saved</span>
          ${settings.monthlySavingsGoal ? `<span>Goal: ${escapeHtml(formatINR(settings.monthlySavingsGoal))}</span>` : '<span>Net this month</span>'}
        </span>
      </article>
    </section>

    <section class="dashboard-mid-grid stagger-grid" aria-label="Spending breakdown and budgets">
      <article class="card glass-card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Spending Breakdown</h2>
            <p class="card-subtitle">${escapeHtml(currentMonthLabel)} category distribution</p>
          </div>
          <a href="#reports" class="btn btn-ghost btn-sm">Details</a>
        </div>
        <div class="card-body">
          <div class="donut-split">
            <div class="chart-container" style="block-size: 220px;">
              <canvas id="dash-category-chart" aria-label="Expense breakdown by category"></canvas>
            </div>
            <div>
              ${categoryLegendHtml}
            </div>
          </div>
        </div>
      </article>

      <article class="card glass-card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Budget Progress</h2>
            <p class="card-subtitle">${escapeHtml(currentMonthLabel)} category limits</p>
          </div>
          <a href="#budgets" class="btn btn-ghost btn-sm">Manage Budgets</a>
        </div>
        <div class="card-body">
          ${budgetSummaryHtml}
        </div>
      </article>
    </section>

    <section class="dashboard-bottom-grid stagger-grid" aria-label="Recent activity and smart insights">
      <article class="card glass-card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Recent Transactions</h2>
            <p class="card-subtitle">Latest recorded activity</p>
          </div>
          <a href="#transactions" class="btn btn-ghost btn-sm">View All</a>
        </div>
        <div class="card-body">
          ${recentTxHtml}
        </div>
      </article>

      <article class="card glass-card">
        <div class="card-header">
          <div>
            <h2 class="card-title cluster" style="gap: var(--space-2);">
              <span style="color: var(--color-primary-ink);" aria-hidden="true">${getNavIcon('sparkles', 18)}</span>
              <span>Smart Spending Insights</span>
            </h2>
            <p class="card-subtitle">Automated pulse for ${escapeHtml(currentMonthLabel)}</p>
          </div>
          ${
            settings.aiEndpoint
              ? `<button type="button" class="btn btn-secondary btn-sm" id="dash-ai-insights-btn">${getNavIcon('sparkles', 15)}<span>Fetch AI Insights</span></button>`
              : `<a href="#settings" class="btn btn-ghost btn-sm">Configure AI</a>`
          }
        </div>
        <div class="card-body stack" style="gap: var(--space-3);">
          <div class="stack" style="gap: var(--space-3);">
            ${insightsHtml}
          </div>
          <div id="dash-remote-insights" class="stack" style="gap: var(--space-2);"></div>
        </div>
      </article>
    </section>
  `;

  container.querySelectorAll('.kpi-value[data-countup], .balance-card-value[data-countup]').forEach((el) => {
    const target = Number(el.dataset.countup);
    animateCounter(el, target, (v) => formatINR(v), 600);
  });

  renderCategoryDoughnut('dash-category-chart', categoryBreakdown, categories, { showLegend: false });
  renderMonthlyBarChart('dash-monthly-chart', monthlyTrend);

  container.querySelector('#dash-hero-add-btn')?.addEventListener('click', () => {
    openTransactionModal({ categories, onSaved: refresh });
  });

  container.querySelector('#dash-empty-add-btn')?.addEventListener('click', () => {
    openTransactionModal({ categories, onSaved: refresh });
  });

  const aiBtn = container.querySelector('#dash-ai-insights-btn');
  aiBtn?.addEventListener('click', async () => {
    const remoteBox = container.querySelector('#dash-remote-insights');
    if (!remoteBox) return;

    aiBtn.disabled = true;
    aiBtn.textContent = 'Analyzing...';
    const payload = {
      month: currentMonth,
      totals: monthTotals,
      topCategories: categoryBreakdown.slice(0, 5),
      budgets: evaluatedBudgets
    };

    const result = await fetchRemoteInsights(payload, settings.aiEndpoint);
    aiBtn.disabled = false;
    aiBtn.innerHTML = `${getNavIcon('sparkles', 15)}<span>Fetch AI Insights</span>`;

    if (result.error) {
      showToast(result.error, 'error');
      return;
    }

    if (result.insights.length === 0) {
      showToast('AI endpoint returned no additional insights', 'info');
      return;
    }

    remoteBox.innerHTML = result.insights
      .map(
        (text) => `
        <div class="insight-card insight-card--indigo">
          <div class="cluster" style="gap: var(--space-2); color: var(--color-primary-ink);">
            ${getNavIcon('sparkles', 15)}
            <strong style="color: var(--text-primary); font-size: var(--text-sm);">AI Insight</strong>
          </div>
          <p style="font-size: var(--text-sm); color: var(--text-secondary); margin: 0;">${escapeHtml(text)}</p>
        </div>
      `
      )
      .join('');
    showToast('AI insights loaded', 'success');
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
