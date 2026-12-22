import { evaluateBudgets } from '../utils/finance.js';
import {
  escapeHtml,
  formatINR,
  formatMonthLabel,
  getCurrentMonth
} from '../utils/formatters.js';
import { validateBudget } from '../utils/validators.js';
import { deleteBudget, saveBudget } from '../services/storageService.js';
import { triggerN8nWebhook } from '../services/insightsService.js';
import { confirmAction, openModal } from '../components/modal.js';
import { showToast } from '../components/toast.js';
import { getEmptyStateIllustration, getNavIcon } from '../components/icons.js';

const viewState = {
  selectedMonth: getCurrentMonth()
};

/**
 * Opens the Add/Edit Budget modal with inline validation.
 * @param {{
 *   month: string,
 *   budget?: object | null,
 *   categories: Array<object>,
 *   onSaved: () => Promise<void> | void
 * }} options
 */
function openBudgetModal({ month, budget = null, categories = [], onSaved }) {
  const isEdit = Boolean(budget?.id);
  const expenseCategories = categories.filter(
    (c) => c.type === 'expense' || c.type === 'both'
  );
  const categoryNames = ['Overall', ...expenseCategories.map((c) => c.name)];
  const selectedCategory = budget?.category || 'Overall';

  const optionsHtml = categoryNames
    .map(
      (name) =>
        `<option value="${escapeHtml(name)}" ${name.toLowerCase() === selectedCategory.toLowerCase() ? 'selected' : ''}>${name === 'Overall' ? '🎯 Overall Monthly Budget' : escapeHtml(name)}</option>`
    )
    .join('');

  const contentHtml = `
    <form id="budget-form" class="form-grid" novalidate>
      <div class="form-row">
        <div class="form-group">
          <label for="bgt-month">Month</label>
          <input
            id="bgt-month"
            name="month"
            type="month"
            value="${escapeHtml(budget?.month || month)}"
            ${isEdit ? 'readonly' : ''}
            required
          />
          <span class="field-error" data-error-for="month"></span>
        </div>

        <div class="form-group">
          <label for="bgt-category">Category</label>
          <select id="bgt-category" name="category" ${isEdit ? 'disabled' : ''} required>
            ${optionsHtml}
          </select>
          ${isEdit ? `<input type="hidden" name="category" value="${escapeHtml(selectedCategory)}" />` : ''}
          <span class="field-error" data-error-for="category"></span>
        </div>
      </div>

      <div class="form-group">
        <label for="bgt-limit">Monthly Spending Limit (₹)</label>
        <input
          id="bgt-limit"
          name="limit"
          type="number"
          step="1"
          min="1"
          placeholder="e.g. 4500"
          value="${budget?.limit != null ? escapeHtml(budget.limit) : ''}"
          required
        />
        <span class="field-error" data-error-for="limit"></span>
      </div>

      <div class="dialog-footer" style="margin: 0 calc(var(--space-5) * -1) calc(var(--space-5) * -1);">
        <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
        <button type="submit" class="btn btn-primary" id="bgt-submit-btn">
          ${isEdit ? 'Update Budget' : 'Save Budget'}
        </button>
      </div>
    </form>
  `;

  openModal({
    title: isEdit ? `Edit ${selectedCategory} Budget` : 'Set Monthly Budget',
    contentHtml,
    onMount(dialog, close) {
      const form = dialog.querySelector('#budget-form');
      const submitBtn = dialog.querySelector('#bgt-submit-btn');
      dialog.querySelector('[data-action="cancel"]')?.addEventListener('click', close);

      const clearErrors = () => {
        form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
        form.querySelectorAll('.field-error').forEach((el) => {
          el.textContent = '';
          el.classList.remove('is-visible');
        });
      };

      const showErrors = (errors) => {
        for (const [field, msg] of Object.entries(errors)) {
          const input = form.querySelector(`[name="${field}"]`);
          const errEl = form.querySelector(`[data-error-for="${field}"]`);
          if (input) input.setAttribute('aria-invalid', 'true');
          if (errEl) {
            errEl.textContent = msg;
            errEl.classList.add('is-visible');
          }
        }
      };

      form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearErrors();

        const fd = new FormData(form);
        const payload = {
          ...(isEdit ? { id: budget.id } : {}),
          month: String(fd.get('month') || month).trim(),
          category: String(fd.get('category') || selectedCategory).trim(),
          limit: fd.get('limit')
        };

        const validation = validateBudget(payload);
        if (!validation.valid) {
          showErrors(validation.errors);
          return;
        }

        try {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Saving...';
          await saveBudget(payload);
          close();
          showToast(`Budget saved for ${payload.category}`, 'success');
          if (typeof onSaved === 'function') {
            await onSaved();
          }
        } catch (err) {
          submitBtn.disabled = false;
          submitBtn.textContent = isEdit ? 'Update Budget' : 'Save Budget';
          showToast(err?.message || 'Failed to save budget', 'error');
        }
      });

      dialog.querySelector('#bgt-limit')?.focus();
    }
  });
}

/**
 * Renders the Monthly Budgets page.
 * @param {HTMLElement} container
 * @param {{ state: object, navigate: Function, refresh: Function }} appContext
 */
export function render(container, appContext) {
  const { state, refresh } = appContext;
  const transactions = state.transactions || [];
  const categories = state.categories || [];
  const budgets = state.budgets || [];
  const settings = state.settings || {};

  const selectedMonth = viewState.selectedMonth || getCurrentMonth();
  const monthLabel = formatMonthLabel(selectedMonth) || selectedMonth;

  const evaluated = evaluateBudgets(budgets, transactions, selectedMonth);
  const overallBudget = evaluated.find((b) => b.category === 'Overall') || null;
  const categoryBudgets = evaluated.filter((b) => b.category !== 'Overall');
  const explicitOverallRecord = budgets.find(
    (b) => b.month === selectedMonth && b.category.toLowerCase() === 'overall'
  );

  const categoryMap = new Map(
    categories.map((c) => [String(c.name || '').toLowerCase(), c])
  );

  const overallCardHtml = overallBudget
    ? (() => {
        const clampedPct = Math.min(100, Math.max(0, overallBudget.percentage));
        const statusLabel =
          overallBudget.status === 'exceeded'
            ? 'Exceeded'
            : overallBudget.status === 'warning'
              ? 'Warning'
              : 'On Track';
        const remainingText =
          overallBudget.remaining >= 0
            ? `${formatINR(overallBudget.remaining)} remaining`
            : `Over by ${formatINR(Math.abs(overallBudget.remaining))}`;

        return `
          <section class="card glass-card" aria-label="Overall monthly budget">
            <div class="card-header">
              <div>
                <h2 class="card-title">Overall Monthly Budget — ${escapeHtml(monthLabel)}</h2>
                <p class="card-subtitle">
                  ${explicitOverallRecord ? 'Explicit overall limit' : 'Auto-summed from category budgets'}
                </p>
              </div>
              <div class="cluster">
                <span class="badge badge-${escapeHtml(overallBudget.status)}">${statusLabel} (${overallBudget.percentage}%)</span>
                <button type="button" class="btn btn-secondary btn-sm" id="bgt-edit-overall-btn">
                  ${getNavIcon('edit', 14)}
                  <span>${explicitOverallRecord ? 'Edit Overall Limit' : 'Set Explicit Limit'}</span>
                </button>
              </div>
            </div>
            <div class="card-body stack" style="gap: var(--space-3);">
              <div class="toolbar">
                <div>
                  <span style="font-size: var(--text-xs); color: var(--text-muted); text-transform: uppercase;">Spent</span>
                  <div class="kpi-value tabular-nums" style="font-size: var(--text-xl);">
                    ${escapeHtml(formatINR(overallBudget.spent))}
                  </div>
                </div>
                <div style="text-align: center;">
                  <span style="font-size: var(--text-xs); color: var(--text-muted); text-transform: uppercase;">Monthly Limit</span>
                  <div class="kpi-value tabular-nums" style="font-size: var(--text-xl);">
                    ${escapeHtml(formatINR(overallBudget.limit))}
                  </div>
                </div>
                <div style="text-align: end;">
                  <span style="font-size: var(--text-xs); color: var(--text-muted); text-transform: uppercase;">Status</span>
                  <div class="tabular-nums" style="font-weight: var(--font-semibold); color: ${overallBudget.remaining >= 0 ? 'var(--color-income)' : 'var(--color-expense)'};">
                    ${escapeHtml(remainingText)}
                  </div>
                </div>
              </div>
              <div class="progress-bar" role="progressbar" aria-valuenow="${Math.round(clampedPct)}" aria-valuemin="0" aria-valuemax="100" aria-label="Overall monthly budget usage">
                <div class="progress-fill ${escapeHtml(overallBudget.status)}" style="width: ${clampedPct}%;"></div>
              </div>
            </div>
          </section>
        `;
      })()
    : '';

  const categoryCardsHtml =
    categoryBudgets.length === 0
      ? `
        <div class="empty-state glass-card">
          <div class="empty-state-icon" aria-hidden="true">${getEmptyStateIllustration('no-budgets')}</div>
          <h2 class="empty-state-title">No category budgets for ${escapeHtml(monthLabel)}</h2>
          <p class="empty-state-desc">
            Create spending limits for categories like Food, Travel, or Shopping to get early alerts at 80% usage.
          </p>
          <button type="button" class="btn btn-primary" id="bgt-empty-add-btn">
            ${getNavIcon('plus', 16)}
            <span>Set Category Budget</span>
          </button>
        </div>
      `
      : `
        <section class="grid-3 stagger-grid" aria-label="Category budgets">
          ${categoryBudgets
            .map((b) => {
              const cat = categoryMap.get(b.category.toLowerCase());
              const icon = cat?.icon || '📦';
              const clampedPct = Math.min(100, Math.max(0, b.percentage));
              const statusLabel =
                b.status === 'exceeded' ? 'Exceeded' : b.status === 'warning' ? 'Warning' : 'Safe';
              const remainingLabel =
                b.remaining >= 0
                  ? `${formatINR(b.remaining)} left`
                  : `Over by ${formatINR(Math.abs(b.remaining))}`;

              return `
                <article class="card glass-card">
                  <div class="card-header">
                    <div class="cluster" style="gap: var(--space-2);">
                      <span aria-hidden="true">${escapeHtml(icon)}</span>
                      <h3 class="card-title">${escapeHtml(b.category)}</h3>
                    </div>
                    <span class="badge badge-${escapeHtml(b.status)}">${statusLabel} (${b.percentage}%)</span>
                  </div>
                  <div class="card-body stack" style="gap: var(--space-3);">
                    <div class="toolbar" style="font-size: var(--text-sm);">
                      <span class="tabular-nums"><strong>${escapeHtml(formatINR(b.spent))}</strong> spent</span>
                      <span class="tabular-nums" style="color: var(--text-muted);">of ${escapeHtml(formatINR(b.limit))}</span>
                    </div>
                    <div class="progress-bar" role="progressbar" aria-valuenow="${Math.round(clampedPct)}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(b.category)} budget">
                      <div class="progress-fill ${escapeHtml(b.status)}" style="width: ${clampedPct}%;"></div>
                    </div>
                    <div style="font-size: var(--text-xs); font-weight: var(--font-medium); color: ${b.remaining >= 0 ? 'var(--text-secondary)' : 'var(--color-expense)'};">
                      ${escapeHtml(remainingLabel)}
                    </div>
                  </div>
                  <div class="card-footer">
                    <button type="button" class="btn btn-ghost btn-sm" data-edit-bgt="${escapeHtml(b.id)}">
                      ${getNavIcon('edit', 14)}
                      <span>Edit Limit</span>
                    </button>
                    <button type="button" class="btn btn-ghost btn-sm" style="color: var(--color-expense);" data-delete-bgt="${escapeHtml(b.id)}">
                      ${getNavIcon('trash', 14)}
                      <span>Delete</span>
                    </button>
                  </div>
                </article>
              `;
            })
            .join('')}
        </section>
      `;

  container.innerHTML = `
    <section class="glass-toolbar" aria-label="Budget controls">
      <div class="cluster">
        <label for="bgt-month-select" class="cluster" style="font-size: var(--text-sm); font-weight: var(--font-medium); gap: var(--space-2);">
          ${getNavIcon('calendar', 15)}
          <span>Budget Month:</span>
        </label>
        <input
          id="bgt-month-select"
          type="month"
          class="input"
          value="${escapeHtml(selectedMonth)}"
          style="width: auto;"
        />
      </div>
      <div class="cluster">
        ${
          settings.n8nWebhookUrl
            ? `<button type="button" class="btn btn-secondary btn-sm" id="bgt-test-n8n-btn">${getNavIcon('bell', 15)}<span>Test n8n Alert</span></button>`
            : ''
        }
        <button type="button" class="btn btn-primary btn-sm" id="bgt-add-btn">
          ${getNavIcon('plus', 15)}
          <span>Set Budget</span>
        </button>
      </div>
    </section>

    ${overallCardHtml}
    ${categoryCardsHtml}
  `;

  container.querySelector('#bgt-month-select')?.addEventListener('change', (e) => {
    if (e.target.value) {
      viewState.selectedMonth = e.target.value;
      render(container, appContext);
    }
  });

  const openAdd = () =>
    openBudgetModal({
      month: selectedMonth,
      categories,
      onSaved: refresh
    });

  container.querySelector('#bgt-add-btn')?.addEventListener('click', openAdd);
  container.querySelector('#bgt-empty-add-btn')?.addEventListener('click', openAdd);

  container.querySelector('#bgt-edit-overall-btn')?.addEventListener('click', () => {
    openBudgetModal({
      month: selectedMonth,
      budget: explicitOverallRecord || {
        month: selectedMonth,
        category: 'Overall',
        limit: overallBudget?.limit || ''
      },
      categories,
      onSaved: refresh
    });
  });

  container.querySelectorAll('[data-edit-bgt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-edit-bgt');
      const existing = budgets.find((b) => b.id === id);
      if (existing) {
        openBudgetModal({
          month: selectedMonth,
          budget: existing,
          categories,
          onSaved: refresh
        });
      }
    });
  });

  container.querySelectorAll('[data-delete-bgt]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-delete-bgt');
      const existing = budgets.find((b) => b.id === id);
      if (!existing) return;

      const confirmed = await confirmAction({
        title: 'Delete Budget',
        message: `Remove the ${existing.category} budget (${formatINR(existing.limit)}) for ${monthLabel}?`,
        confirmLabel: 'Delete',
        danger: true
      });
      if (!confirmed) return;

      try {
        await deleteBudget(id);
        showToast(`Deleted ${existing.category} budget`, 'success');
        await refresh();
      } catch (err) {
        showToast(err?.message || 'Failed to delete budget', 'error');
      }
    });
  });

  const n8nBtn = container.querySelector('#bgt-test-n8n-btn');
  n8nBtn?.addEventListener('click', async () => {
    n8nBtn.disabled = true;
    n8nBtn.textContent = 'Sending...';
    const alerts = evaluated.filter((b) => b.status !== 'safe');
    const result = await triggerN8nWebhook(
      {
        event: 'rupeeos_budget_alert_test',
        month: selectedMonth,
        user: settings.name || 'RupeeOS User',
        overall: overallBudget,
        alerts
      },
      settings.n8nWebhookUrl
    );
    n8nBtn.disabled = false;
    n8nBtn.innerHTML = `${getNavIcon('bell', 15)}<span>Test n8n Alert</span>`;

    if (result.ok) {
      showToast('n8n webhook triggered successfully', 'success');
    } else {
      showToast(result.error || 'Failed to trigger n8n webhook', 'error');
    }
  });
}
