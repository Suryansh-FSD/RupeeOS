import { escapeHtml, formatINR } from '../utils/formatters.js';
import { validateCategory } from '../utils/validators.js';
import { deleteCategory, saveCategory } from '../services/storageService.js';
import { confirmAction, openModal } from '../components/modal.js';
import { showToast } from '../components/toast.js';
import { getEmptyStateIllustration, getNavIcon } from '../components/icons.js';

const viewState = {
  typeFilter: 'all'
};

const QUICK_EMOJIS = ['🍔', '🚇', '🛍️', '📚', '🎬', '⚡', '💊', '📦', '💼', '🏠', '💻', '🎮', '☕', '🎁', '✈️', '🏋️'];

/**
 * Opens the Add/Edit Category modal with inline validation.
 * @param {{
 *   category?: object | null,
 *   categories: Array<object>,
 *   onSaved: () => Promise<void> | void
 * }} options
 */
function openCategoryModal({ category = null, categories = [], onSaved }) {
  const isEdit = Boolean(category?.id);
  const initialType = category?.type || 'expense';
  const initialColor = category?.color || '#D4D4D8';
  const initialIcon = category?.icon || '📦';

  const contentHtml = `
    <form id="cat-form" class="form-grid" novalidate>
      <div class="form-group">
        <label for="cat-name">Category Name</label>
        <input
          id="cat-name"
          name="name"
          type="text"
          maxlength="30"
          placeholder="e.g. Subscriptions"
          value="${escapeHtml(category?.name || '')}"
          ${category?.isDefault ? 'readonly' : ''}
          required
        />
        ${category?.isDefault ? '<span class="form-hint">Default category names are locked.</span>' : ''}
        <span class="field-error" data-error-for="name"></span>
      </div>

      <div class="form-row">
        <div class="form-group">
          <label for="cat-type">Type</label>
          <select id="cat-type" name="type" required>
            <option value="expense" ${initialType === 'expense' ? 'selected' : ''}>Expense</option>
            <option value="income" ${initialType === 'income' ? 'selected' : ''}>Income</option>
            <option value="both" ${initialType === 'both' ? 'selected' : ''}>Both</option>
          </select>
          <span class="field-error" data-error-for="type"></span>
        </div>

        <div class="form-group">
          <label for="cat-color">Color</label>
          <input
            id="cat-color"
            name="color"
            type="color"
            value="${escapeHtml(initialColor)}"
            style="padding: 4px; cursor: pointer;"
            required
          />
          <span class="field-error" data-error-for="color"></span>
        </div>
      </div>

      <div class="form-group">
        <label for="cat-icon">Icon / Emoji</label>
        <input
          id="cat-icon"
          name="icon"
          type="text"
          maxlength="16"
          placeholder="e.g. ☕"
          value="${escapeHtml(initialIcon)}"
          required
        />
        <div class="cluster" style="gap: 4px; margin-top: 6px;">
          ${QUICK_EMOJIS.map(
            (em) =>
              `<button type="button" class="btn btn-ghost btn-sm" data-pick-emoji="${escapeHtml(em)}" style="min-block-size: 32px; padding: 2px 8px; font-size: 1rem;">${escapeHtml(em)}</button>`
          ).join('')}
        </div>
        <span class="field-error" data-error-for="icon"></span>
      </div>

      <div class="dialog-footer" style="margin: 0 calc(var(--space-5) * -1) calc(var(--space-5) * -1);">
        <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
        <button type="submit" class="btn btn-primary" id="cat-submit-btn">
          ${isEdit ? 'Save Changes' : 'Create Category'}
        </button>
      </div>
    </form>
  `;

  openModal({
    title: isEdit ? `Edit Category: ${category.name}` : 'Add Custom Category',
    contentHtml,
    onMount(dialog, close) {
      const form = dialog.querySelector('#cat-form');
      const iconInput = dialog.querySelector('#cat-icon');
      const submitBtn = dialog.querySelector('#cat-submit-btn');

      dialog.querySelector('[data-action="cancel"]')?.addEventListener('click', close);

      dialog.querySelectorAll('[data-pick-emoji]').forEach((btn) => {
        btn.addEventListener('click', () => {
          iconInput.value = btn.getAttribute('data-pick-emoji') || '📦';
        });
      });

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
          ...(isEdit ? { id: category.id, isDefault: Boolean(category.isDefault) } : {}),
          name: String(fd.get('name') || '').trim(),
          type: String(fd.get('type') || 'expense'),
          color: String(fd.get('color') || '#64748b').trim(),
          icon: String(fd.get('icon') || '').trim()
        };

        const validation = validateCategory(payload, categories);
        if (!validation.valid) {
          showErrors(validation.errors);
          return;
        }

        try {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Saving...';
          await saveCategory(payload);
          close();
          showToast(isEdit ? 'Category updated' : 'Category created', 'success');
          if (typeof onSaved === 'function') {
            await onSaved();
          }
        } catch (err) {
          submitBtn.disabled = false;
          submitBtn.textContent = isEdit ? 'Save Changes' : 'Create Category';
          showToast(err?.message || 'Failed to save category', 'error');
        }
      });

      if (!category?.isDefault) {
        dialog.querySelector('#cat-name')?.focus();
      }
    }
  });
}

/**
 * Renders the Categories management page.
 * @param {HTMLElement} container
 * @param {{ state: object, navigate: Function, refresh: Function }} appContext
 */
export function render(container, appContext) {
  const { state, refresh } = appContext;
  const categories = state.categories || [];
  const transactions = state.transactions || [];

  // Aggregate transaction counts and totals per category
  const statsMap = new Map();
  for (const tx of transactions) {
    const key = String(tx.category || 'Other').trim().toLowerCase();
    const prev = statsMap.get(key) || { count: 0, total: 0 };
    prev.count += 1;
    prev.total += Number(tx.amount) || 0;
    statsMap.set(key, prev);
  }

  const filtered = categories.filter((c) => {
    if (viewState.typeFilter === 'all') return true;
    return c.type === viewState.typeFilter || c.type === 'both';
  });

  const cardsHtml = filtered
    .map((cat) => {
      const stats = statsMap.get(cat.name.toLowerCase()) || { count: 0, total: 0 };
      const typeBadgeClass =
        cat.type === 'income' ? 'badge-income' : cat.type === 'expense' ? 'badge-expense' : 'badge-primary';

      return `
        <article class="card glass-card">
          <div class="card-header">
            <div class="cluster" style="gap: var(--space-3);">
              <span
                aria-hidden="true"
                style="display: grid; place-items: center; width: 38px; height: 38px; border-radius: var(--radius-md); background-color: ${escapeHtml(cat.color)}20; border: 1px solid ${escapeHtml(cat.color)}40; font-size: 1.2rem;"
              >${escapeHtml(cat.icon || '📦')}</span>
              <div>
                <h2 class="card-title">${escapeHtml(cat.name)}</h2>
                <div class="cluster" style="gap: 6px; margin-top: 2px;">
                  <span class="badge ${typeBadgeClass}">${escapeHtml(cat.type)}</span>
                  ${cat.isDefault ? '<span class="badge badge-neutral">Default</span>' : '<span class="badge badge-primary">Custom</span>'}
                </div>
              </div>
            </div>
          </div>
          <div class="card-body">
            <div class="toolbar" style="font-size: var(--text-sm);">
              <span style="color: var(--text-secondary);">
                <strong>${stats.count}</strong> transaction${stats.count === 1 ? '' : 's'}
              </span>
              <span class="tabular-nums" style="font-weight: var(--font-semibold);">
                ${escapeHtml(formatINR(stats.total))}
              </span>
            </div>
          </div>
          <div class="card-footer">
            <button type="button" class="btn btn-ghost btn-sm" data-edit-cat="${escapeHtml(cat.id)}">
              ${getNavIcon('edit', 14)}
              <span>Edit</span>
            </button>
            ${
              cat.isDefault
                ? `<span class="cluster" style="gap: 4px; font-size: var(--text-xs); color: var(--text-muted);" title="Built-in categories are protected">${getNavIcon('shield', 13)}<span>Protected</span></span>`
                : `<button type="button" class="btn btn-ghost btn-sm" style="color: var(--color-expense);" data-delete-cat="${escapeHtml(cat.id)}">${getNavIcon('trash', 14)}<span>Delete</span></button>`
            }
          </div>
        </article>
      `;
    })
    .join('');

  container.innerHTML = `
    <section class="glass-toolbar" aria-label="Category filters">
      <div class="cluster">
        <button type="button" class="btn btn-sm ${viewState.typeFilter === 'all' ? 'btn-primary' : 'btn-secondary'}" data-cat-filter="all">
          All (${categories.length})
        </button>
        <button type="button" class="btn btn-sm ${viewState.typeFilter === 'expense' ? 'btn-primary' : 'btn-secondary'}" data-cat-filter="expense">
          Expense
        </button>
        <button type="button" class="btn btn-sm ${viewState.typeFilter === 'income' ? 'btn-primary' : 'btn-secondary'}" data-cat-filter="income">
          Income
        </button>
      </div>
      <button type="button" class="btn btn-primary btn-sm" id="cat-add-btn">
        ${getNavIcon('plus', 15)}
        <span>Add Category</span>
      </button>
    </section>

    ${
      filtered.length === 0
        ? `
          <div class="empty-state glass-card">
            <div class="empty-state-icon" aria-hidden="true">${getEmptyStateIllustration('no-search-results')}</div>
            <h2 class="empty-state-title">No categories in this filter</h2>
            <p class="empty-state-desc">Add a custom category or switch the type filter above.</p>
          </div>
        `
        : `
          <section class="grid-3 stagger-grid" aria-label="Categories list">
            ${cardsHtml}
          </section>
        `
    }
  `;

  container.querySelectorAll('[data-cat-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewState.typeFilter = btn.getAttribute('data-cat-filter') || 'all';
      render(container, appContext);
    });
  });

  container.querySelector('#cat-add-btn')?.addEventListener('click', () => {
    openCategoryModal({ categories, onSaved: refresh });
  });

  container.querySelectorAll('[data-edit-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-edit-cat');
      const cat = categories.find((c) => c.id === id);
      if (cat) {
        openCategoryModal({ category: cat, categories, onSaved: refresh });
      }
    });
  });

  container.querySelectorAll('[data-delete-cat]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-delete-cat');
      const cat = categories.find((c) => c.id === id);
      if (!cat || cat.isDefault) return;

      const confirmed = await confirmAction({
        title: 'Delete Custom Category',
        message: `Delete "${cat.name}"? Any transactions assigned to "${cat.name}" will be safely reassigned to "Other".`,
        confirmLabel: 'Delete Category',
        danger: true
      });
      if (!confirmed) return;

      try {
        const result = await deleteCategory(id);
        showToast(
          result.reassignedCount > 0
            ? `Deleted "${cat.name}" and reassigned ${result.reassignedCount} transaction(s) to Other`
            : `Deleted "${cat.name}"`,
          'success'
        );
        await refresh();
      } catch (err) {
        showToast(err?.message || 'Failed to delete category', 'error');
      }
    });
  });
}
