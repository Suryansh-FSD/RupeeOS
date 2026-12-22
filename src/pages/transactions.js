import {
  calculateTotals,
  filterTransactions,
  transactionsToCSV
} from '../utils/finance.js';
import {
  escapeHtml,
  formatDate,
  formatINR,
  getTodayISO
} from '../utils/formatters.js';
import {
  parseAndValidateCSV,
  validateTransaction
} from '../utils/validators.js';
import {
  deleteTransaction,
  getReceiptSignedUrl,
  getSettings,
  importTransactions,
  saveTransaction,
  uploadTransactionReceipt
} from '../services/storageService.js';
import { getSession } from '../services/authService.js';
import { extractReceiptDetails } from '../services/ocrService.js';
import { isSupabaseConfigured } from '../services/supabaseClient.js';
import { confirmAction, openModal } from '../components/modal.js';
import { showToast } from '../components/toast.js';
import { getEmptyStateIllustration, getNavIcon } from '../components/icons.js';

const viewState = {
  search: '',
  type: 'all',
  category: 'all',
  month: '',
  sortBy: 'date-desc'
};

/**
 * Triggers a browser download for a text/CSV/JSON file.
 * @param {string} content
 * @param {string} filename
 * @param {string} mimeType
 */
export function downloadTextFile(content, filename, mimeType = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Builds category lookup map (lowercase name -> category object).
 * @param {Array<object>} categories
 * @returns {Map<string, object>}
 */
function buildCategoryMap(categories) {
  const map = new Map();
  for (const cat of categories || []) {
    if (cat?.name) {
      map.set(cat.name.toLowerCase(), cat);
    }
  }
  return map;
}

/**
 * Returns true when Supabase cloud sync is enabled, configured, and authenticated.
 * @param {object} [state]
 * @returns {boolean}
 */
function isSupabaseActiveFromState(state) {
  return (
    state?.settings?.mode === 'supabase' &&
    isSupabaseConfigured() &&
    Boolean(state?.user)
  );
}

/**
 * Opens the Add/Edit Transaction modal with inline field validation.
 * @param {{
 *   transaction?: object | null,
 *   categories: Array<object>,
 *   onSaved: () => Promise<void> | void,
 *   isSupabaseMode?: boolean | null
 * }} options
 */
export function openTransactionModal({
  transaction = null,
  categories = [],
  onSaved,
  isSupabaseMode = null
}) {
  const isEdit = Boolean(transaction?.id);
  const initialType = transaction?.type === 'income' ? 'income' : 'expense';
  const defaultDate = transaction?.date || getTodayISO();
  let supabaseActive = isSupabaseMode === true;

  const renderCategoryOptions = (txType, selectedName) => {
    const matching = categories.filter(
      (c) => c.type === 'both' || c.type === txType
    );
    const list = matching.length > 0 ? matching : categories;
    const hasSelected = list.some(
      (c) => c.name.toLowerCase() === String(selectedName || '').toLowerCase()
    );
    const fallbackSelected = hasSelected ? selectedName : list[0]?.name || 'Other';

    return list
      .map((c) => {
        const isSel = c.name.toLowerCase() === String(fallbackSelected).toLowerCase();
        return `<option value="${escapeHtml(c.name)}" ${isSel ? 'selected' : ''}>${escapeHtml(c.icon || '')} ${escapeHtml(c.name)}</option>`;
      })
      .join('');
  };

  const contentHtml = `
    <form id="tx-form" class="form-grid" novalidate>
      <div class="form-row">
        <div class="form-group">
          <label for="tx-type">Type</label>
          <select id="tx-type" name="type" required>
            <option value="expense" ${initialType === 'expense' ? 'selected' : ''}>Expense</option>
            <option value="income" ${initialType === 'income' ? 'selected' : ''}>Income</option>
          </select>
          <span class="field-error" data-error-for="type"></span>
        </div>

        <div class="form-group">
          <label for="tx-amount">Amount (₹)</label>
          <input
            id="tx-amount"
            name="amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="e.g. 450"
            value="${transaction?.amount != null ? escapeHtml(transaction.amount) : ''}"
            required
          />
          <span class="field-error" data-error-for="amount"></span>
        </div>
      </div>

      <div class="form-group">
        <label for="tx-title">Title</label>
        <input
          id="tx-title"
          name="title"
          type="text"
          maxlength="80"
          placeholder="e.g. Hostel Mess & Tiffin"
          value="${escapeHtml(transaction?.title || '')}"
          required
        />
        <span class="field-error" data-error-for="title"></span>
      </div>

      <div class="form-row">
        <div class="form-group">
          <label for="tx-category">Category</label>
          <select id="tx-category" name="category" required>
            ${renderCategoryOptions(initialType, transaction?.category)}
          </select>
          <span class="field-error" data-error-for="category"></span>
        </div>

        <div class="form-group">
          <label for="tx-date">Date</label>
          <input
            id="tx-date"
            name="date"
            type="date"
            value="${escapeHtml(defaultDate)}"
            required
          />
          <span class="field-error" data-error-for="date"></span>
        </div>
      </div>

      <div class="form-group">
        <label for="tx-notes">Notes (optional)</label>
        <textarea
          id="tx-notes"
          name="notes"
          maxlength="300"
          placeholder="UPI ref, payment method, or short note..."
        >${escapeHtml(transaction?.notes || '')}</textarea>
        <span class="field-error" data-error-for="notes"></span>
      </div>

      <div class="form-group">
        <label for="tx-receipt">Receipt Attachment (optional)</label>
        <input
          id="tx-receipt"
          name="receipt"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          ${supabaseActive ? '' : 'disabled'}
        />
        <span id="tx-receipt-hint" class="form-hint" style="font-size: var(--text-xs); color: var(--text-muted);">
          ${
            supabaseActive
              ? transaction?.receiptPath
                ? 'Uploads privately to the receipts bucket. Selecting a new file replaces the existing receipt.'
                : 'Uploads privately to the receipts bucket (JPEG, PNG, WebP, or PDF).'
              : 'Switch to Supabase Mode in Settings to upload private receipts'
          }
        </span>
        <div
          id="tx-ocr-controls"
          style="display: ${supabaseActive && transaction?.receiptPath ? 'flex' : 'none'}; flex-direction: column; gap: var(--space-2); margin-top: var(--space-2);"
        >
          <div class="cluster" style="gap: var(--space-2);">
            <button type="button" class="btn btn-secondary btn-sm" id="tx-ocr-btn">
              Extract Receipt (OCR)
            </button>
          </div>
          <div id="tx-ocr-status" class="alert-banner alert-banner--info" role="status">
            Ready to extract merchant, total, date, and line items for manual review.
          </div>
        </div>
      </div>

      <div class="dialog-footer" style="margin: 0 calc(var(--space-5) * -1) calc(var(--space-5) * -1);">
        <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
        <button type="submit" class="btn btn-primary" id="tx-submit-btn">
          ${isEdit ? 'Save Changes' : 'Add Transaction'}
        </button>
      </div>
    </form>
  `;

  openModal({
    title: isEdit ? 'Edit Transaction' : 'Add Transaction',
    contentHtml,
    onMount(dialog, close) {
      const form = dialog.querySelector('#tx-form');
      const typeSelect = dialog.querySelector('#tx-type');
      const categorySelect = dialog.querySelector('#tx-category');
      const receiptInput = dialog.querySelector('#tx-receipt');
      const receiptHint = dialog.querySelector('#tx-receipt-hint');
      const ocrControls = dialog.querySelector('#tx-ocr-controls');
      const ocrBtn = dialog.querySelector('#tx-ocr-btn');
      const ocrStatus = dialog.querySelector('#tx-ocr-status');
      const titleInput = dialog.querySelector('#tx-title');
      const amountInput = dialog.querySelector('#tx-amount');
      const dateInput = dialog.querySelector('#tx-date');
      const notesInput = dialog.querySelector('#tx-notes');
      const cancelBtn = dialog.querySelector('[data-action="cancel"]');
      const submitBtn = dialog.querySelector('#tx-submit-btn');

      let pendingTxId = transaction?.id || '';
      let uploadedReceiptPath = transaction?.receiptPath || '';
      let uploadedReceiptFile = null;

      const setOcrStatus = (variant, html) => {
        if (!ocrStatus) return;
        ocrStatus.className = `alert-banner alert-banner--${variant}`;
        ocrStatus.innerHTML = html;
      };

      const syncOcrControls = () => {
        if (!ocrControls) return;
        const hasReceipt = Boolean(receiptInput?.files?.[0] || uploadedReceiptPath);
        ocrControls.style.display = supabaseActive && hasReceipt ? 'flex' : 'none';
      };

      syncOcrControls();

      if (isSupabaseMode === null) {
        Promise.all([getSettings(), getSession()])
          .then(([settings, { user }]) => {
            supabaseActive =
              settings?.mode === 'supabase' &&
              isSupabaseConfigured() &&
              Boolean(user);
            if (receiptInput) {
              receiptInput.disabled = !supabaseActive;
            }
            if (receiptHint) {
              receiptHint.textContent = supabaseActive
                ? transaction?.receiptPath
                  ? 'Uploads privately to the receipts bucket. Selecting a new file replaces the existing receipt.'
                  : 'Uploads privately to the receipts bucket (JPEG, PNG, WebP, or PDF).'
                : 'Switch to Supabase Mode in Settings to upload private receipts';
            }
            syncOcrControls();
          })
          .catch(() => {});
      }

      receiptInput?.addEventListener('change', () => {
        if (receiptInput.files?.[0]) {
          setOcrStatus('info', 'Ready to extract merchant, total, date, and line items for manual review.');
        }
        syncOcrControls();
      });

      ocrBtn?.addEventListener('click', async () => {
        if (!supabaseActive) return;

        const selectedFile = receiptInput?.files?.[0] || null;
        let targetPath = uploadedReceiptPath;

        ocrBtn.disabled = true;
        ocrBtn.textContent = 'Extracting...';
        setOcrStatus('info', 'Uploading receipt &amp; extracting details with OCR...');

        try {
          if (selectedFile && selectedFile !== uploadedReceiptFile) {
            if (!pendingTxId) {
              pendingTxId =
                typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                  ? crypto.randomUUID()
                  : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
            }
            const { path, error: uploadError } = await uploadTransactionReceipt(
              selectedFile,
              pendingTxId
            );
            if (uploadError || !path) {
              throw uploadError || new Error('Failed to upload receipt before OCR.');
            }
            uploadedReceiptPath = path;
            uploadedReceiptFile = selectedFile;
            targetPath = path;
          }

          if (!targetPath) {
            throw new Error('Select a receipt file first.');
          }

          const ocrResult = await extractReceiptDetails(targetPath);
          if (!ocrResult || ocrResult.error) {
            const errMsg =
              ocrResult?.error?.message ||
              (typeof ocrResult?.error === 'string' ? ocrResult.error : null) ||
              'Receipt OCR failed.';
            setOcrStatus('danger', `<strong>OCR Error:</strong> ${escapeHtml(errMsg)}`);
            return;
          }

          const extracted = ocrResult.extraction || ocrResult.data || ocrResult;
          if (!extracted || typeof extracted !== 'object') {
            setOcrStatus('danger', '<strong>OCR Error:</strong> No receipt details extracted.');
            return;
          }

          if (typeof extracted.merchant === 'string' && extracted.merchant.trim() && titleInput) {
            titleInput.value = extracted.merchant.trim().slice(0, 80);
          }

          const totalVal = Number(extracted.total ?? extracted.amount);
          if (Number.isFinite(totalVal) && totalVal > 0 && amountInput) {
            amountInput.value = String(totalVal);
          }

          const rawDate = typeof extracted.date === 'string' ? extracted.date.trim() : '';
          if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate) && dateInput) {
            const parsedDate = new Date(`${rawDate}T00:00:00Z`);
            if (
              !Number.isNaN(parsedDate.getTime()) &&
              parsedDate.toISOString().slice(0, 10) === rawDate
            ) {
              dateInput.value = rawDate;
            }
          }

          if (notesInput) {
            const summaryParts = [];
            const currencyCode =
              typeof extracted.currency === 'string' && extracted.currency.trim()
                ? extracted.currency.trim().toUpperCase()
                : 'INR';

            if (extracted.tax != null && Number.isFinite(Number(extracted.tax))) {
              summaryParts.push(`Tax (${currencyCode}): ${Number(extracted.tax)}`);
            }

            if (Array.isArray(extracted.lineItems) && extracted.lineItems.length > 0) {
              const itemsText = extracted.lineItems
                .map((item) => {
                  if (typeof item === 'string') return item.trim();
                  if (!item || typeof item !== 'object') return '';
                  const name = item.name || item.description || item.title || 'Item';
                  const price = item.amount ?? item.total ?? item.price;
                  return price != null && Number.isFinite(Number(price))
                    ? `${name} (${price})`
                    : String(name);
                })
                .filter(Boolean)
                .join(', ');
              if (itemsText) {
                summaryParts.push(`Items: ${itemsText}`);
              }
            }

            if (summaryParts.length > 0) {
              const ocrSummary = summaryParts.join(' | ');
              const existingNotes = notesInput.value.trim();
              const combined = existingNotes ? `${existingNotes}\n${ocrSummary}` : ocrSummary;
              notesInput.value = combined.slice(0, 300);
            }
          }

          const confidenceNum = Number(extracted.confidence);
          const confidenceLabel = Number.isFinite(confidenceNum)
            ? confidenceNum <= 1
              ? `${Math.round(confidenceNum * 100)}%`
              : `${Math.round(confidenceNum)}%`
            : 'N/A';
          const currencyLabel =
            typeof extracted.currency === 'string' && extracted.currency.trim()
              ? extracted.currency.trim().toUpperCase()
              : 'INR';
          const taxLabel =
            extracted.tax != null && Number.isFinite(Number(extracted.tax))
              ? `${currencyLabel} ${Number(extracted.tax)}`
              : 'N/A';

          setOcrStatus(
            'success',
            `<div><strong>OCR Extracted</strong> (Confidence: ${escapeHtml(confidenceLabel)}, Currency: ${escapeHtml(currencyLabel)}, Tax: ${escapeHtml(taxLabel)}). Review fields before saving.</div>`
          );
        } catch (err) {
          const msg = err?.message || 'Receipt OCR failed.';
          setOcrStatus('danger', `<strong>OCR Error:</strong> ${escapeHtml(msg)}`);
        } finally {
          ocrBtn.disabled = false;
          ocrBtn.textContent = 'Extract Receipt (OCR)';
        }
      });

      cancelBtn?.addEventListener('click', close);

      typeSelect?.addEventListener('change', () => {
        const currentSelected = categorySelect.value;
        categorySelect.innerHTML = renderCategoryOptions(typeSelect.value, currentSelected);
      });

      const clearFieldErrors = () => {
        form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
        form.querySelectorAll('.field-error').forEach((el) => {
          el.textContent = '';
          el.classList.remove('is-visible');
        });
      };

      const showFieldErrors = (errors) => {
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
        clearFieldErrors();

        const formData = new FormData(form);
        const payload = {
          ...(isEdit
            ? {
                id: transaction.id,
                createdAt: transaction.createdAt,
                ...(transaction.receiptPath ? { receiptPath: transaction.receiptPath } : {})
              }
            : {}),
          title: String(formData.get('title') || '').trim(),
          amount: formData.get('amount'),
          type: String(formData.get('type') || 'expense'),
          category: String(formData.get('category') || '').trim(),
          date: String(formData.get('date') || '').trim(),
          notes: String(formData.get('notes') || '').trim()
        };

        const validation = validateTransaction(payload);
        if (!validation.valid) {
          showFieldErrors(validation.errors);
          return;
        }

        try {
          submitBtn.disabled = true;
          submitBtn.textContent = isEdit ? 'Saving...' : 'Adding...';

          const receiptFile = receiptInput?.files?.[0] || null;
          if (supabaseActive) {
            if (receiptFile && receiptFile !== uploadedReceiptFile) {
              if (!pendingTxId) {
                pendingTxId =
                  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                    ? crypto.randomUUID()
                    : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
              }
              payload.id = pendingTxId;

              submitBtn.textContent = 'Uploading receipt...';
              const { path, error } = await uploadTransactionReceipt(receiptFile, pendingTxId);
              if (error || !path) {
                throw error || new Error('Failed to upload receipt.');
              }
              uploadedReceiptPath = path;
              uploadedReceiptFile = receiptFile;
              payload.receiptPath = path;
              submitBtn.textContent = isEdit ? 'Saving...' : 'Adding...';
            } else if (uploadedReceiptPath) {
              if (pendingTxId) {
                payload.id = pendingTxId;
              }
              payload.receiptPath = uploadedReceiptPath;
            }
          }

          await saveTransaction(payload);
          close();
          showToast(isEdit ? 'Transaction updated' : 'Transaction added', 'success');
          if (typeof onSaved === 'function') {
            await onSaved();
          }
        } catch (err) {
          submitBtn.disabled = false;
          submitBtn.textContent = isEdit ? 'Save Changes' : 'Add Transaction';
          showToast(err?.message || 'Failed to save transaction', 'error');
        }
      });

      dialog.querySelector('#tx-amount')?.focus();
    }
  });
}

/**
 * Opens the CSV Import modal with file upload, preview, and row-level error reporting.
 * @param {{ categories: Array<object>, onImported: () => Promise<void> | void }} options
 */
export function openCsvImportModal({ categories = [], onImported }) {
  let parsedRows = [];

  const contentHtml = `
    <div class="stack">
      <p class="form-hint" style="font-size: var(--text-sm); color: var(--text-secondary);">
        Upload a CSV file with headers: <code>title,amount,type,category,date,notes</code>.
        Dates must be <code>YYYY-MM-DD</code> and type must be <code>income</code> or <code>expense</code>.
      </p>

      <div class="toolbar">
        <label class="btn btn-secondary btn-sm" style="cursor: pointer;">
          Choose CSV File
          <input id="csv-file-input" type="file" accept=".csv,text/csv" class="visually-hidden" />
        </label>
        <button type="button" class="btn btn-ghost btn-sm" id="csv-sample-btn">
          Download Sample CSV
        </button>
      </div>

      <div class="form-group">
        <label for="csv-raw-text">Or paste CSV content</label>
        <textarea
          id="csv-raw-text"
          rows="5"
          placeholder="title,amount,type,category,date,notes&#10;Metro Recharge,800,expense,Travel,${getTodayISO()},DMRC card"
        ></textarea>
      </div>

      <div id="csv-preview-area"></div>

      <div class="dialog-footer" style="margin: 0 calc(var(--space-5) * -1) calc(var(--space-5) * -1);">
        <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
        <button type="button" class="btn btn-secondary" id="csv-validate-btn">Preview &amp; Validate</button>
        <button type="button" class="btn btn-primary" id="csv-import-btn" disabled>Import Transactions</button>
      </div>
    </div>
  `;

  openModal({
    title: 'Import Transactions from CSV',
    size: 'lg',
    contentHtml,
    onMount(dialog, close) {
      const fileInput = dialog.querySelector('#csv-file-input');
      const rawTextarea = dialog.querySelector('#csv-raw-text');
      const previewArea = dialog.querySelector('#csv-preview-area');
      const validateBtn = dialog.querySelector('#csv-validate-btn');
      const importBtn = dialog.querySelector('#csv-import-btn');
      const sampleBtn = dialog.querySelector('#csv-sample-btn');
      const cancelBtn = dialog.querySelector('[data-action="cancel"]');

      cancelBtn?.addEventListener('click', close);

      sampleBtn?.addEventListener('click', () => {
        const sample = [
          'title,amount,type,category,date,notes',
          `Campus Canteen Lunch,140,expense,Food,${getTodayISO()},Thali + chai`,
          `Freelance Bug Fix,2500,income,Freelance,${getTodayISO()},Client payout`
        ].join('\r\n');
        downloadTextFile(sample, 'rupeeos-sample-transactions.csv');
      });

      const runPreview = () => {
        const text = rawTextarea.value;
        const { rows, errors } = parseAndValidateCSV(text, categories);
        parsedRows = rows;
        importBtn.disabled = rows.length === 0;
        importBtn.textContent =
          rows.length > 0 ? `Import ${rows.length} Transaction${rows.length === 1 ? '' : 's'}` : 'Import Transactions';

        const errorHtml =
          errors.length > 0
            ? `
              <div class="alert-banner alert-banner--warning" style="margin-block-end: var(--space-3);">
                <div>
                  <strong>${errors.length} row issue${errors.length === 1 ? '' : 's'} found:</strong>
                  <ul style="margin-top: 4px; padding-left: 1rem; list-style: disc;">
                    ${errors
                      .slice(0, 6)
                      .map((e) => `<li>Row ${escapeHtml(e.row)}: ${escapeHtml(e.message)}</li>`)
                      .join('')}
                    ${errors.length > 6 ? `<li>…and ${errors.length - 6} more</li>` : ''}
                  </ul>
                </div>
              </div>
            `
            : '';

        const previewHtml =
          rows.length > 0
            ? `
              <div class="alert-banner alert-banner--success" style="margin-block-end: var(--space-3);">
                <strong>${rows.length} valid row${rows.length === 1 ? '' : 's'} ready to import.</strong>
              </div>
              <div class="table-wrapper">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Title</th>
                      <th>Category</th>
                      <th>Type</th>
                      <th class="col-numeric">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rows
                      .slice(0, 5)
                      .map(
                        (r) => `
                        <tr>
                          <td data-label="Date">${escapeHtml(formatDate(r.date))}</td>
                          <td data-label="Title">${escapeHtml(r.title)}</td>
                          <td data-label="Category">${escapeHtml(r.category)}</td>
                          <td data-label="Type"><span class="badge badge-${escapeHtml(r.type)}">${escapeHtml(r.type)}</span></td>
                          <td data-label="Amount" class="col-numeric">${escapeHtml(formatINR(r.amount))}</td>
                        </tr>
                      `
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
              ${rows.length > 5 ? `<p class="form-hint" style="margin-top: 6px;">Showing first 5 of ${rows.length} valid rows.</p>` : ''}
            `
            : '';

        previewArea.innerHTML = errorHtml + previewHtml;
      };

      fileInput?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        rawTextarea.value = await file.text();
        runPreview();
      });

      validateBtn?.addEventListener('click', runPreview);

      importBtn?.addEventListener('click', async () => {
        if (parsedRows.length === 0) return;
        try {
          importBtn.disabled = true;
          importBtn.textContent = 'Importing...';
          const result = await importTransactions(parsedRows);
          close();
          showToast(
            `Imported ${result.added} transaction${result.added === 1 ? '' : 's'}${result.skipped ? ` (${result.skipped} duplicate${result.skipped === 1 ? '' : 's'} skipped)` : ''}`,
            'success'
          );
          if (typeof onImported === 'function') {
            await onImported();
          }
        } catch (err) {
          importBtn.disabled = false;
          showToast(err?.message || 'CSV import failed', 'error');
        }
      });
    }
  });
}

/**
 * Renders the Transactions page with full CRUD, filtering, and CSV import/export.
 * @param {HTMLElement} container
 * @param {{ state: object, navigate: Function, refresh: Function }} appContext
 */
export function render(container, appContext) {
  const { state, refresh } = appContext;
  const transactions = state.transactions || [];
  const categories = state.categories || [];
  const categoryMap = buildCategoryMap(categories);

  const filtered = filterTransactions(transactions, viewState);
  const summary = calculateTotals(filtered);
  const hasActiveFilters =
    Boolean(viewState.search) ||
    viewState.type !== 'all' ||
    viewState.category !== 'all' ||
    Boolean(viewState.month) ||
    viewState.sortBy !== 'date-desc';

  const categoryOptionsHtml = categories
    .map(
      (c) =>
        `<option value="${escapeHtml(c.name)}" ${viewState.category.toLowerCase() === c.name.toLowerCase() ? 'selected' : ''}>${escapeHtml(c.icon || '')} ${escapeHtml(c.name)}</option>`
    )
    .join('');

  const rowsHtml = filtered
    .map((tx) => {
      const cat = categoryMap.get(String(tx.category || '').toLowerCase());
      const catColor = cat?.color || '#64748b';
      const catIcon = cat?.icon || '📦';
      const amountClass = tx.type === 'income' ? 'amount-income' : 'amount-expense';
      const sign = tx.type === 'income' ? '+' : '-';

      return `
        <tr>
          <td data-label="Date">
            <time datetime="${escapeHtml(tx.date)}">${escapeHtml(formatDate(tx.date))}</time>
          </td>
          <td data-label="Title">
            <div style="font-weight: var(--font-medium);">${escapeHtml(tx.title)}</div>
            ${tx.notes ? `<div style="font-size: var(--text-xs); color: var(--text-muted);">${escapeHtml(tx.notes)}</div>` : ''}
          </td>
          <td data-label="Category">
            <span class="badge badge-neutral">
              <span aria-hidden="true" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${escapeHtml(catColor)};"></span>
              <span aria-hidden="true">${escapeHtml(catIcon)}</span>
              ${escapeHtml(tx.category)}
            </span>
          </td>
          <td data-label="Type">
            <span class="badge badge-${escapeHtml(tx.type)}">${tx.type === 'income' ? 'Income' : 'Expense'}</span>
          </td>
          <td data-label="Amount" class="col-numeric ${amountClass}">
            ${sign}${escapeHtml(formatINR(tx.amount))}
          </td>
          <td data-label="Actions" class="col-actions">
            <div class="cluster" style="justify-content: flex-end; gap: var(--space-1);">
              ${
                tx.receiptPath
                  ? `<button type="button" class="btn btn-ghost btn-sm" data-receipt-path="${escapeHtml(tx.receiptPath)}">
                      <span>Receipt</span>
                    </button>`
                  : ''
              }
              <button type="button" class="btn btn-ghost btn-sm" data-edit-id="${escapeHtml(tx.id)}">
                ${getNavIcon('edit', 14)}
                <span>Edit</span>
              </button>
              <button type="button" class="btn btn-ghost btn-sm" style="color: var(--color-expense);" data-delete-id="${escapeHtml(tx.id)}">
                ${getNavIcon('trash', 14)}
                <span>Delete</span>
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  container.innerHTML = `
    <section class="card glass-card" aria-label="Transaction filters and actions">
      <div class="card-body stack">
        <div class="glass-toolbar">
          <div class="cluster" style="flex: 1; min-width: 220px;">
            <search style="flex: 1; min-width: 200px; max-width: 340px;">
              <label for="tx-search-input" class="visually-hidden">Search transactions</label>
              <input
                id="tx-search-input"
                type="search"
                class="input"
                placeholder="Search title, category, or notes..."
                value="${escapeHtml(viewState.search)}"
              />
            </search>
          </div>
          <div class="cluster">
            <button type="button" class="btn btn-secondary btn-sm" id="tx-import-csv-btn">
              ${getNavIcon('upload', 15)}
              <span>Import CSV</span>
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="tx-export-csv-btn">
              ${getNavIcon('download', 15)}
              <span>Export CSV</span>
            </button>
            <button type="button" class="btn btn-primary btn-sm" id="tx-add-btn">
              ${getNavIcon('plus', 15)}
              <span>Add Transaction</span>
            </button>
          </div>
        </div>

        <div class="toolbar" style="gap: var(--space-3);">
          <div class="cluster" style="flex: 1;">
            <div>
              <label for="tx-filter-type" class="visually-hidden">Filter by type</label>
              <select id="tx-filter-type" class="select" aria-label="Filter by type" style="min-width: 130px;">
                <option value="all" ${viewState.type === 'all' ? 'selected' : ''}>All Types</option>
                <option value="expense" ${viewState.type === 'expense' ? 'selected' : ''}>Expenses</option>
                <option value="income" ${viewState.type === 'income' ? 'selected' : ''}>Income</option>
              </select>
            </div>
            <div>
              <label for="tx-filter-category" class="visually-hidden">Filter by category</label>
              <select id="tx-filter-category" class="select" aria-label="Filter by category" style="min-width: 160px;">
                <option value="all" ${viewState.category === 'all' ? 'selected' : ''}>All Categories</option>
                ${categoryOptionsHtml}
              </select>
            </div>
            <div>
              <label for="tx-filter-month" class="visually-hidden">Filter by month</label>
              <input
                id="tx-filter-month"
                type="month"
                class="input"
                aria-label="Filter by month"
                value="${escapeHtml(viewState.month)}"
              />
            </div>
            <div>
              <label for="tx-sort-by" class="visually-hidden">Sort transactions</label>
              <select id="tx-sort-by" class="select" aria-label="Sort transactions" style="min-width: 160px;">
                <option value="date-desc" ${viewState.sortBy === 'date-desc' ? 'selected' : ''}>Newest First</option>
                <option value="date-asc" ${viewState.sortBy === 'date-asc' ? 'selected' : ''}>Oldest First</option>
                <option value="amount-desc" ${viewState.sortBy === 'amount-desc' ? 'selected' : ''}>Highest Amount</option>
                <option value="amount-asc" ${viewState.sortBy === 'amount-asc' ? 'selected' : ''}>Lowest Amount</option>
              </select>
            </div>
            ${
              hasActiveFilters
                ? `<button type="button" class="btn btn-ghost btn-sm" id="tx-clear-filters-btn">Clear Filters</button>`
                : ''
            }
          </div>
        </div>

        <div class="toolbar" style="padding-top: var(--space-2); border-top: 1px solid var(--border-hairline); font-size: var(--text-xs); color: var(--text-secondary);">
          <span>Showing <strong>${filtered.length}</strong> of ${transactions.length} transaction${transactions.length === 1 ? '' : 's'}</span>
          <div class="cluster">
            <span>Income: <strong class="amount-income tabular-nums">${escapeHtml(formatINR(summary.income))}</strong></span>
            <span>Expenses: <strong class="amount-expense tabular-nums">${escapeHtml(formatINR(summary.expense))}</strong></span>
            <span>Net: <strong class="tabular-nums">${escapeHtml(formatINR(summary.balance))}</strong></span>
          </div>
        </div>
      </div>
    </section>

    ${
      filtered.length === 0
        ? `
          <div class="empty-state glass-card">
            <div class="empty-state-icon" aria-hidden="true">${getEmptyStateIllustration(transactions.length === 0 ? 'no-transactions' : 'no-search-results')}</div>
            <h2 class="empty-state-title">${transactions.length === 0 ? 'No transactions yet' : 'No matching transactions'}</h2>
            <p class="empty-state-desc">
              ${
                transactions.length === 0
                  ? 'Start logging your daily UPI, cash, or bank transactions to track every rupee.'
                  : 'Try adjusting your search query, category, type, or month filter.'
              }
            </p>
            <div class="cluster">
              ${
                hasActiveFilters
                  ? `<button type="button" class="btn btn-secondary" id="tx-empty-clear-btn">Reset Filters</button>`
                  : ''
              }
              <button type="button" class="btn btn-primary" id="tx-empty-add-btn">
                ${getNavIcon('plus', 16)}
                <span>Add Transaction</span>
              </button>
            </div>
          </div>
        `
        : `
          <div class="table-wrapper glass-card">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Type</th>
                  <th class="col-numeric">Amount</th>
                  <th class="col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </div>
        `
    }
  `;

  // Bind filter & search controls
  const searchInput = container.querySelector('#tx-search-input');
  searchInput?.addEventListener('input', (e) => {
    const caret = e.target.selectionStart;
    viewState.search = e.target.value;
    render(container, appContext);
    const nextInput = container.querySelector('#tx-search-input');
    if (nextInput) {
      nextInput.focus();
      if (typeof caret === 'number') {
        nextInput.setSelectionRange(caret, caret);
      }
    }
  });

  container.querySelector('#tx-filter-type')?.addEventListener('change', (e) => {
    viewState.type = e.target.value;
    render(container, appContext);
  });

  container.querySelector('#tx-filter-category')?.addEventListener('change', (e) => {
    viewState.category = e.target.value;
    render(container, appContext);
  });

  container.querySelector('#tx-filter-month')?.addEventListener('change', (e) => {
    viewState.month = e.target.value;
    render(container, appContext);
  });

  container.querySelector('#tx-sort-by')?.addEventListener('change', (e) => {
    viewState.sortBy = e.target.value;
    render(container, appContext);
  });

  const resetFilters = () => {
    viewState.search = '';
    viewState.type = 'all';
    viewState.category = 'all';
    viewState.month = '';
    viewState.sortBy = 'date-desc';
    render(container, appContext);
  };

  container.querySelector('#tx-clear-filters-btn')?.addEventListener('click', resetFilters);
  container.querySelector('#tx-empty-clear-btn')?.addEventListener('click', resetFilters);

  const supabaseMode = isSupabaseActiveFromState(state);

  const openAdd = () =>
    openTransactionModal({
      categories,
      onSaved: refresh,
      isSupabaseMode: supabaseMode
    });

  container.querySelector('#tx-add-btn')?.addEventListener('click', openAdd);
  container.querySelector('#tx-empty-add-btn')?.addEventListener('click', openAdd);

  container.querySelector('#tx-import-csv-btn')?.addEventListener('click', () => {
    openCsvImportModal({ categories, onImported: refresh });
  });

  container.querySelector('#tx-export-csv-btn')?.addEventListener('click', () => {
    if (filtered.length === 0) {
      showToast('No transactions to export', 'warning');
      return;
    }
    const csv = transactionsToCSV(filtered);
    downloadTextFile(csv, `rupeeos-transactions-${getTodayISO()}.csv`);
    showToast(`Exported ${filtered.length} transaction${filtered.length === 1 ? '' : 's'}`, 'success');
  });

  // Receipt signed URL buttons
  container.querySelectorAll('[data-receipt-path]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const receiptPath = btn.getAttribute('data-receipt-path');
      if (!receiptPath) return;

      btn.disabled = true;
      try {
        const { url, error } = await getReceiptSignedUrl(receiptPath);
        if (error || !url) {
          showToast(error?.message || 'Unable to open receipt', 'error');
          return;
        }
        window.open(url, '_blank', 'noopener,noreferrer');
      } catch (err) {
        showToast(err?.message || 'Unable to open receipt', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  });

  // Edit & Delete buttons
  container.querySelectorAll('[data-edit-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-edit-id');
      const tx = transactions.find((t) => t.id === id);
      if (tx) {
        openTransactionModal({
          transaction: tx,
          categories,
          onSaved: refresh,
          isSupabaseMode: supabaseMode
        });
      }
    });
  });

  container.querySelectorAll('[data-delete-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-delete-id');
      const tx = transactions.find((t) => t.id === id);
      if (!tx) return;

      const confirmed = await confirmAction({
        title: 'Delete Transaction',
        message: `Are you sure you want to delete "${tx.title}" (${formatINR(tx.amount)})? This action cannot be undone.`,
        confirmLabel: 'Delete',
        danger: true
      });
      if (!confirmed) return;

      try {
        await deleteTransaction(id);
        showToast('Transaction deleted', 'success');
        await refresh();
      } catch (err) {
        showToast(err?.message || 'Failed to delete transaction', 'error');
      }
    });
  });
}
