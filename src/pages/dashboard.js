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
  getCurrentMonth
} from '../utils/formatters.js';
import { generateLocalInsights } from '../services/insightsService.js';
import {
  renderCategoryDoughnut,
  renderMonthlyBarChart
} from '../components/charts.js';
import { openTransactionModal } from './transactions.js';
import { getEmptyStateIllustration, getNavIcon } from '../components/icons.js';
import { animateCounter } from '../utils/motion.js';

const DONUT_COLORS = [
  '#FAFAFA',
  '#D4D4D8',
  '#A1A1AA',
  '#71717A',
  '#E4E4E7',
  '#52525B',
  '#B4B4BC',
  '#3F3F46'
];

const viewState = {
  cashflowRange: 4, // 1M -> 4 buckets, 3M -> 3, 6M -> 6, 1Y -> 12
  overviewScope: 'month'
};

/**
 * Renders the RupeeOS Dashboard page replicating the exact Light & Dark reference layout.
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
  const allTimeTotals = calculateTotals(transactions);

  const overviewTx =
    viewState.overviewScope === 'all'
      ? transactions
      : filterTransactions(transactions, { month: currentMonth });

  const categoryBreakdown = groupByCategory(overviewTx, 'expense');
  const monthlyTrend = getMonthlyTrend(transactions, viewState.cashflowRange, currentMonth);
  const evaluatedBudgets = evaluateBudgets(budgets, transactions, currentMonth);
  const recentTx = filterTransactions(transactions, { sortBy: 'date-desc' }).slice(0, 3);
  const insights = generateLocalInsights(transactions, budgets, settings, currentMonth);

  const categoryMap = new Map(
    categories.map((c) => [String(c.name || '').toLowerCase(), c])
  );

  const userName = settings.name || 'Suryansh Dixit';
  const firstName = userName.trim().split(/\s+/)[0] || 'Suryansh';

  const categoryLegendHtml =
    categoryBreakdown.length === 0
      ? `<p style="font-size: var(--text-xs); color: var(--text-secondary);">No expenses recorded yet.</p>`
      : `
        <ul class="ref-donut-legend">
          ${categoryBreakdown
            .slice(0, 5)
            .map((item, idx) => {
              const color = DONUT_COLORS[idx % DONUT_COLORS.length];
              return `
                <li class="ref-donut-legend-row">
                  <div class="ref-donut-legend-left">
                    <span class="donut-legend-dot" style="background: ${color};" aria-hidden="true"></span>
                    <span class="ref-donut-cat">${escapeHtml(item.category)}</span>
                  </div>
                  <div class="ref-donut-legend-right tabular-nums">
                    <span class="ref-donut-amt">${escapeHtml(formatCompactINR(item.total))}</span>
                    <span class="ref-donut-pct">${item.percentage}%</span>
                  </div>
                </li>
              `;
            })
            .join('')}
        </ul>
      `;

  const budgetRowsHtml =
    evaluatedBudgets.length === 0
      ? `
        <div class="empty-state" style="padding: var(--space-4);">
          <div class="empty-state-title">No budgets set</div>
          <a href="#budgets" class="btn btn-secondary btn-sm">Set Budget</a>
        </div>
      `
      : `
        <ul class="ref-budget-list">
          ${evaluatedBudgets
            .slice(0, 3)
            .map((b, idx) => {
              const cat = categoryMap.get(String(b.category || '').toLowerCase());
              const icon = cat?.icon || '🎯';
              const clampedPct = Math.min(100, Math.max(0, b.percentage));
              const fillColor = DONUT_COLORS[idx % DONUT_COLORS.length];
              return `
                <li class="ref-budget-item">
                  <span class="ref-budget-icon" aria-hidden="true">${escapeHtml(icon)}</span>
                  <div class="ref-budget-info">
                    <div class="ref-budget-top">
                      <span class="ref-budget-name">${escapeHtml(b.category)}</span>
                      <span class="ref-budget-pct tabular-nums">${b.percentage}%</span>
                    </div>
                    <div class="progress-bar" role="progressbar" aria-valuenow="${Math.round(clampedPct)}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(b.category)} budget">
                      <div class="progress-fill ref-budget-fill" data-light-color="${fillColor}" style="width: ${clampedPct}%;"></div>
                    </div>
                    <div class="ref-budget-amounts tabular-nums">
                      ${escapeHtml(formatINR(b.spent))} / ${escapeHtml(formatINR(b.limit))}
                    </div>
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
        <div class="empty-state" style="padding: var(--space-4);">
          <div class="empty-state-icon" aria-hidden="true">${getEmptyStateIllustration('no-transactions')}</div>
          <div class="empty-state-title">No recent transactions</div>
        </div>
      `
      : `
        <ul class="ref-tx-list">
          ${recentTx
            .map((tx) => {
              const cat = categoryMap.get(String(tx.category || '').toLowerCase());
              const icon = cat?.icon || '📦';
              const isIncome = tx.type === 'income';
              return `
                <li class="ref-tx-row">
                  <div class="ref-tx-left">
                    <span class="ref-tx-icon ${isIncome ? 'ref-tx-icon--income' : ''}" aria-hidden="true">${escapeHtml(icon)}</span>
                    <div class="ref-tx-meta">
                      <div class="ref-tx-title">${escapeHtml(tx.title)}</div>
                      <div class="ref-tx-date">${escapeHtml(formatDate(tx.date))}</div>
                    </div>
                  </div>
                  <div class="ref-tx-right">
                    <span class="tabular-nums ${isIncome ? 'amount-income' : 'amount-expense'}" style="font-weight: var(--font-semibold); font-size: var(--text-sm);">
                      ${isIncome ? '+' : '-'}${escapeHtml(formatINR(tx.amount))}
                    </span>
                    <button type="button" class="ref-tx-more" data-dash-edit="${escapeHtml(tx.id)}" aria-label="Edit ${escapeHtml(tx.title)}">
                      ⋮
                    </button>
                  </div>
                </li>
              `;
            })
            .join('')}
        </ul>
      `;

  const primaryInsight =
    insights[0]?.message ||
    'Track your monthly expenses and budgets consistently to uncover spending patterns.';

  container.innerHTML = `
    <section class="ref-greeting" aria-label="Welcome">
      <h1 class="ref-greeting-title">Welcome back, ${escapeHtml(firstName)}!</h1>
      <p class="ref-greeting-sub">Here's your financial overview for this month.</p>
    </section>

    <section class="ref-row-1" aria-label="Account balance, financial overview, and budgets">
      <div class="ref-debit-col">
        <article class="debit-card">
          <div class="debit-card-arc" aria-hidden="true"></div>
          <div class="debit-card-top">
            <span class="debit-card-brand">RUPEEOS</span>
            <span class="debit-card-type">Debit Card</span>
          </div>

          <div class="debit-card-balance-wrap">
            <div class="debit-card-balance tabular-nums" data-countup="${allTimeTotals.balance}">
              ${escapeHtml(formatINR(allTimeTotals.balance))}
            </div>
            <div class="debit-card-number tabular-nums">•••• •••• 4827</div>
          </div>

          <div class="debit-card-bottom">
            <span class="debit-card-avail">Available Balance</span>
            <span class="mastercard-mark" aria-hidden="true"><span></span><span></span></span>
          </div>
        </article>

        <div class="debit-card-actions">
          <button type="button" class="btn btn-primary btn-sm" id="dash-transfer-btn">
            ${getNavIcon('arrow-up-right', 14)}
            <span>Transfer</span>
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="dash-add-money-btn">
            ${getNavIcon('plus-circle', 14)}
            <span>Add Money</span>
          </button>
          <a href="#transactions" class="btn btn-secondary btn-sm">
            ${getNavIcon('more-horizontal', 14)}
            <span>More</span>
          </a>
        </div>
      </div>

      <article class="glass-card ref-card">
        <div class="ref-card-header">
          <h2 class="card-title">Financial Overview</h2>
          <select id="dash-overview-scope" class="ref-period-select" aria-label="Financial overview period">
            <option value="month" ${viewState.overviewScope === 'month' ? 'selected' : ''}>This Month</option>
            <option value="all" ${viewState.overviewScope === 'all' ? 'selected' : ''}>All Time</option>
          </select>
        </div>
        <div class="ref-card-body ref-donut-split">
          <div class="ref-donut-wrap">
            <canvas id="dash-category-chart" aria-label="Expense breakdown by category"></canvas>
          </div>
          ${categoryLegendHtml}
        </div>
      </article>

      <article class="glass-card ref-card">
        <div class="ref-card-header">
          <h2 class="card-title">Budget Overview</h2>
          <a href="#budgets" class="ref-period-pill">This Month ⌄</a>
        </div>
        <div class="ref-card-body">
          ${budgetRowsHtml}
        </div>
      </article>
    </section>

    <section class="ref-row-2" aria-label="Cash flow overview and recent transactions">
      <article class="glass-card ref-card">
        <div class="ref-card-header">
          <h2 class="card-title">Cash Flow Overview</h2>
          <div class="segmented-control" role="group" aria-label="Cashflow timeframe">
            <button type="button" class="segmented-btn ${viewState.cashflowRange === 4 ? 'active' : ''}" data-cf-range="4">1M</button>
            <button type="button" class="segmented-btn ${viewState.cashflowRange === 3 ? 'active' : ''}" data-cf-range="3">3M</button>
            <button type="button" class="segmented-btn ${viewState.cashflowRange === 6 ? 'active' : ''}" data-cf-range="6">6M</button>
            <button type="button" class="segmented-btn ${viewState.cashflowRange === 12 ? 'active' : ''}" data-cf-range="12">1Y</button>
          </div>
        </div>
        <div class="ref-card-body">
          <div class="chart-container" style="block-size: 215px;">
            <canvas id="dash-monthly-chart" aria-label="Cash flow overview"></canvas>
          </div>
        </div>
      </article>

      <article class="glass-card ref-card">
        <div class="ref-card-header">
          <h2 class="card-title">Recent Transactions</h2>
          <a href="#transactions" class="ref-view-all">
            <span>View All</span>
            ${getNavIcon('arrow-right', 14)}
          </a>
        </div>
        <div class="ref-card-body">
          ${recentTxHtml}
        </div>
      </article>
    </section>

    <section class="ref-row-3" aria-label="Financial insights and quick actions">
      <article class="glass-card ref-insights-card">
        <div class="ref-insights-left">
          <span class="ref-insights-icon" aria-hidden="true">${getNavIcon('sparkles', 18)}</span>
          <div>
            <h2 class="card-title">Financial Insights</h2>
            <p class="ref-insights-text">${escapeHtml(primaryInsight)}</p>
          </div>
        </div>
        <a href="#assistant" class="btn btn-primary btn-sm">
          <span>View Insights</span>
          ${getNavIcon('arrow-right', 14)}
        </a>
      </article>

      <article class="glass-card ref-card">
        <div class="ref-card-header" style="padding-block-end: var(--space-2);">
          <h2 class="card-title">Quick Actions</h2>
        </div>
        <div class="ref-quick-grid">
          <button type="button" class="ref-quick-tile" id="dash-qa-add">
            <span class="ref-quick-icon">${getNavIcon('plus-circle', 18)}</span>
            <span class="ref-quick-label">Add Transaction</span>
          </button>
          <a href="#budgets" class="ref-quick-tile">
            <span class="ref-quick-icon">${getNavIcon('budgets', 18)}</span>
            <span class="ref-quick-label">Set Budget</span>
          </a>
          <a href="#reports" class="ref-quick-tile">
            <span class="ref-quick-icon">${getNavIcon('reports', 18)}</span>
            <span class="ref-quick-label">View Reports</span>
          </a>
          <a href="#categories" class="ref-quick-tile">
            <span class="ref-quick-icon">${getNavIcon('dashboard', 18)}</span>
            <span class="ref-quick-label">Manage Categories</span>
          </a>
        </div>
      </article>
    </section>
  `;

  container.querySelectorAll('[data-countup]').forEach((el) => {
    const target = Number(el.dataset.countup);
    animateCounter(el, target, (v) => formatINR(v), 500);
  });

  renderCategoryDoughnut('dash-category-chart', categoryBreakdown, categories, { showLegend: false });
  renderMonthlyBarChart('dash-monthly-chart', monthlyTrend, { legendPosition: 'right' });

  container.querySelector('#dash-transfer-btn')?.addEventListener('click', () => {
    openTransactionModal({ categories, onSaved: refresh });
  });

  container.querySelector('#dash-add-money-btn')?.addEventListener('click', () => {
    openTransactionModal({
      transaction: { type: 'income' },
      categories,
      onSaved: refresh
    });
  });

  container.querySelector('#dash-qa-add')?.addEventListener('click', () => {
    openTransactionModal({ categories, onSaved: refresh });
  });

  container.querySelector('#dash-overview-scope')?.addEventListener('change', (e) => {
    viewState.overviewScope = e.target.value === 'all' ? 'all' : 'month';
    render(container, appContext);
  });

  container.querySelectorAll('[data-cf-range]').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewState.cashflowRange = Number(btn.getAttribute('data-cf-range')) || 4;
      render(container, appContext);
    });
  });

  container.querySelectorAll('[data-dash-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-dash-edit');
      const tx = transactions.find((t) => String(t.id) === String(id));
      if (tx) {
        openTransactionModal({ transaction: tx, categories, onSaved: refresh });
      }
    });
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
