import { transactionsToCSV } from '../utils/finance.js';
import { escapeHtml, getTodayISO } from '../utils/formatters.js';
import { validateSettings } from '../utils/validators.js';
import {
  clearAllLocalData,
  DEFAULT_CATEGORIES,
  resetDemoData,
  saveSettings,
  STORAGE_KEYS
} from '../services/storageService.js';
import { isSupabaseConfigured } from '../services/supabaseClient.js';
import { signOut } from '../services/authService.js';
import { runIntegrationHealthCheck } from '../services/healthService.js';
import { fetchINRReferenceRates } from '../services/currencyService.js';
import { getAAProviderStatus } from '../services/bankIntegrationService.js';
import { confirmAction, openModal } from '../components/modal.js';
import { openAuthModal } from '../components/authModal.js';
import { showToast } from '../components/toast.js';
import { downloadTextFile, openCsvImportModal } from './transactions.js';
import { getNavIcon } from '../components/icons.js';
import { GEMINI_MODELS } from '../services/ai/geminiProvider.js';
import { GROQ_MODELS } from '../services/ai/groqProvider.js';
import { normalizeAiPolicy } from '../services/ai/providerRouter.js';
import { probeFinancialAgent } from '../services/ai/aiService.js';

function getStatusBadgeMeta(status) {
  switch (status) {
    case 'operational':
      return { label: 'Operational', className: 'badge-safe' };
    case 'authenticated':
      return { label: 'Authenticated', className: 'badge-safe' };
    case 'connected':
      return { label: 'Connected', className: 'badge-safe' };
    case 'reachable':
      return { label: 'Reachable', className: 'badge-primary' };
    case 'configured':
      return { label: 'Configured', className: 'badge-primary' };
    case 'awaiting_credentials':
      return { label: 'Awaiting Credentials', className: 'badge-warning' };
    case 'disconnected':
      return { label: 'Disconnected', className: 'badge-neutral' };
    case 'error':
    default:
      return { label: 'Error', className: 'badge-exceeded' };
  }
}

/**
 * Renders the Settings, Cloud Sync & Data Management page.
 * @param {HTMLElement} container
 * @param {{ state: object, navigate: Function, refresh: Function }} appContext
 */
export function render(container, appContext) {
  const { state, refresh } = appContext;
  const settings = state.settings || {};
  const transactions = state.transactions || [];
  const categories = state.categories || [];
  const budgets = state.budgets || [];
  const user = state.user || null;

  const supabaseReady = isSupabaseConfigured();
  const isSupabaseMode = settings.mode === 'supabase' && supabaseReady && Boolean(user);
  const aaStatus = getAAProviderStatus();
  const redirectOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'http://localhost:5173';

  container.innerHTML = `
    <div class="grid-2 stagger-grid">
      <section class="card glass-card" aria-label="Profile and savings goal">
        <div class="card-header">
          <div>
            <h2 class="card-title">Profile &amp; Currency</h2>
            <p class="card-subtitle">Personalize your RupeeOS workspace</p>
          </div>
        </div>
        <div class="card-body">
          <form id="settings-profile-form" class="form-grid" novalidate>
            <div class="form-group">
              <label for="set-name">Display Name</label>
              <input
                id="set-name"
                name="name"
                type="text"
                maxlength="80"
                value="${escapeHtml(settings.name || 'Suryansh Dixit')}"
                required
              />
              <span class="field-error" data-error-for="name"></span>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label for="set-email">Email (optional)</label>
                <input
                  id="set-email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  value="${escapeHtml(settings.email || '')}"
                />
              </div>

              <div class="form-group">
                <label for="set-currency">Currency</label>
                <input id="set-currency" type="text" value="INR (₹)" readonly />
              </div>
            </div>

            <div class="form-group">
              <label for="set-savings-goal">Monthly Savings Goal (₹)</label>
              <input
                id="set-savings-goal"
                name="monthlySavingsGoal"
                type="number"
                min="0"
                step="100"
                value="${escapeHtml(settings.monthlySavingsGoal ?? 5000)}"
                required
              />
              <span class="field-error" data-error-for="monthlySavingsGoal"></span>
            </div>

            <div>
              <button type="submit" class="btn btn-primary" id="set-profile-save-btn">Save Profile</button>
            </div>
          </form>
        </div>
      </section>

      <section class="card glass-card" aria-label="Supabase cloud sync">
        <div class="card-header">
          <div>
            <h2 class="card-title cluster" style="gap: var(--space-2);">
              <span style="color: var(--accent-primary);" aria-hidden="true">${getNavIcon('shield', 18)}</span>
              <span>Storage &amp; Cloud Sync</span>
            </h2>
            <p class="card-subtitle">Demo LocalStorage vs. Supabase PostgreSQL</p>
          </div>
          <span class="badge ${isSupabaseMode ? 'badge-primary' : 'badge-warning'}">
            ${isSupabaseMode ? 'Supabase Sync' : 'Demo Mode'}
          </span>
        </div>
        <div class="card-body stack">
          <div class="alert-banner ${supabaseReady ? 'alert-banner--info' : 'alert-banner--warning'}">
            <div>
              <strong>Supabase Configuration:</strong>
              ${
                supabaseReady
                  ? 'Connected via environment variables.'
                  : 'Not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to enable cloud sync.'
              }
            </div>
          </div>

          <div style="font-size: var(--text-sm); color: var(--text-secondary);">
            ${
              user
                ? `Signed in as <strong>${escapeHtml(user.email || user.name || 'Authenticated User')}</strong>`
                : 'Currently using local browser storage (Demo Mode).'
            }
          </div>

          ${
            supabaseReady
              ? `<p class="form-hint" style="margin: 0; font-size: var(--text-xs); color: var(--text-muted);">
                  Google OAuth redirect URL: whitelist <code>${escapeHtml(redirectOrigin)}</code> in
                  <strong>Supabase Dashboard → Authentication → URL Configuration</strong>.
                </p>`
              : ''
          }

          <div class="cluster">
            ${
              supabaseReady
                ? user
                  ? `
                    <button type="button" class="btn btn-secondary btn-sm" id="set-toggle-mode-btn">
                      Switch to ${isSupabaseMode ? 'Demo Mode' : 'Supabase Sync'}
                    </button>
                    <button type="button" class="btn btn-ghost btn-sm" style="color: var(--color-expense);" id="set-signout-btn">
                      Sign Out
                    </button>
                  `
                  : `<button type="button" class="btn btn-primary btn-sm" id="set-signin-btn">Sign In / Sign Up for Cloud Sync</button>`
                : ''
            }
          </div>
        </div>
      </section>
    </div>

    <section class="card glass-card" aria-label="Ruppee Agent AI provider settings">
      <div class="card-header">
        <div>
          <h2 class="card-title cluster" style="gap: var(--space-2);">
            <span style="color: var(--accent-primary);" aria-hidden="true">${getNavIcon('assistant', 18)}</span>
            <span>Ruppee Agent — AI Provider Configuration</span>
          </h2>
          <p class="card-subtitle">Primary: Google Gemini · Secondary / Fallback: Groq (credentials stored strictly server-side)</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="set-probe-ai-btn">Check Provider Status</button>
      </div>
      <div class="card-body stack" style="gap: var(--space-4);">
        <form id="settings-ai-provider-form" class="form-grid" novalidate>
          <div class="form-group">
            <label for="set-gemini-model">Primary Gemini Model</label>
            <select id="set-gemini-model" name="geminiModel">
              ${GEMINI_MODELS.map(
                (m) =>
                  `<option value="${escapeHtml(m.id)}" ${(normalizeAiPolicy(settings.aiConfig).geminiModel === m.id) ? 'selected' : ''}>${escapeHtml(m.label)} (${escapeHtml(m.id)})</option>`
              ).join('')}
            </select>
          </div>

          <div class="form-group">
            <label for="set-routing-mode">Routing Policy</label>
            <select id="set-routing-mode" name="routingMode">
              <option value="gemini-primary" ${normalizeAiPolicy(settings.aiConfig).routingMode === 'gemini-primary' ? 'selected' : ''}>Gemini Primary (Recommended)</option>
              <option value="fast-groq-lightweight" ${normalizeAiPolicy(settings.aiConfig).routingMode === 'fast-groq-lightweight' ? 'selected' : ''}>Fast Groq for Lightweight Queries</option>
            </select>
          </div>

          <div class="form-group">
            <label for="set-groq-model">Secondary Groq Model</label>
            <select id="set-groq-model" name="groqModel">
              ${GROQ_MODELS.map(
                (m) =>
                  `<option value="${escapeHtml(m.id)}" ${(normalizeAiPolicy(settings.aiConfig).groqModel === m.id) ? 'selected' : ''}>${escapeHtml(m.label)} (${escapeHtml(m.id)})</option>`
              ).join('')}
            </select>
          </div>

          <div class="form-group" style="justify-content: flex-end;">
            <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: var(--text-sm); color: var(--text-primary);">
              <input id="set-groq-enabled" name="groqEnabled" type="checkbox" ${normalizeAiPolicy(settings.aiConfig).groqEnabled ? 'checked' : ''} style="width: 16px; height: 16px;" />
              <span>Enable Groq secondary provider</span>
            </label>
            <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: var(--text-sm); color: var(--text-primary); margin-top: 6px;">
              <input id="set-fallback-enabled" name="fallbackEnabled" type="checkbox" ${normalizeAiPolicy(settings.aiConfig).fallbackEnabled ? 'checked' : ''} style="width: 16px; height: 16px;" />
              <span>Allow safe fallback on provider failure</span>
            </label>
          </div>

          <div class="form-group--full toolbar">
            <span class="form-hint">API keys (GEMINI_API_KEY, GROQ_API_KEY) are never exposed to the browser.</span>
            <button type="submit" class="btn btn-primary btn-sm" id="set-ai-provider-save-btn">Save AI Policy</button>
          </div>
        </form>
        <div id="set-ai-probe-result" aria-live="polite"></div>
      </div>
    </section>

    <section class="card glass-card" aria-label="Optional AI and n8n integrations">
      <div class="card-header">
        <div>
          <h2 class="card-title cluster" style="gap: var(--space-2);">
            <span style="color: var(--accent-primary);" aria-hidden="true">${getNavIcon('sparkles', 18)}</span>
            <span>Optional Integrations</span>
          </h2>
          <p class="card-subtitle">Connect a custom Gemini AI insights endpoint or n8n budget alert webhook</p>
        </div>
      </div>
      <div class="card-body">
        <form id="settings-integrations-form" class="form-grid" novalidate>
          <div class="form-row">
            <div class="form-group">
              <label for="set-ai-endpoint">AI Insights Endpoint URL (optional)</label>
              <input
                id="set-ai-endpoint"
                name="aiEndpoint"
                type="url"
                placeholder="https://your-api.example.com/insights"
                value="${escapeHtml(settings.aiEndpoint || '')}"
              />
              <span class="field-error" data-error-for="aiEndpoint"></span>
            </div>

            <div class="form-group">
              <label for="set-n8n-webhook">n8n Webhook URL (optional)</label>
              <input
                id="set-n8n-webhook"
                name="n8nWebhookUrl"
                type="url"
                placeholder="https://n8n.example.com/webhook/budget-alert"
                value="${escapeHtml(settings.n8nWebhookUrl || '')}"
              />
              <span class="field-error" data-error-for="n8nWebhookUrl"></span>
            </div>
          </div>

          <div>
            <button type="submit" class="btn btn-secondary" id="set-integrations-save-btn">Save Integrations</button>
          </div>
        </form>
      </div>
    </section>

    <section class="card glass-card" aria-label="Integration health and external services">
      <div class="card-header">
        <div>
          <h2 class="card-title cluster" style="gap: var(--space-2);">
            <span style="color: var(--accent-primary);" aria-hidden="true">${getNavIcon('shield', 18)}</span>
            <span>Integration Health &amp; External Services</span>
          </h2>
          <p class="card-subtitle">Live runtime probes for Supabase, Gemini AI, Currency Rates &amp; RBI Account Aggregator</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="set-health-check-btn">
          ${getNavIcon('refresh', 15)}
          <span>Run Live Health Check</span>
        </button>
      </div>
      <div class="card-body stack" style="gap: var(--space-4);">
        <div class="alert-banner alert-banner--warning">
          <div class="stack" style="gap: var(--space-1); width: 100%;">
            <div class="toolbar" style="gap: var(--space-2);">
              <strong>Bank Sync (RBI Account Aggregator)</strong>
              <span class="badge badge-warning">Awaiting Credentials</span>
            </div>
            <p style="margin: 0; font-size: var(--text-sm);">${escapeHtml(aaStatus.message)}</p>
            <p style="margin: 0; font-size: var(--text-xs); color: var(--text-muted);">
              Supported AA Providers: ${aaStatus.providers.map((p) => `${escapeHtml(p.name)} (${escapeHtml(p.regulator)})`).join(' • ')}
            </p>
          </div>
        </div>

        <div id="set-health-results" class="stack" style="gap: var(--space-3);" aria-live="polite">
          <p style="font-size: var(--text-sm); color: var(--text-secondary); margin: 0;">
            Click <strong>Run Live Health Check</strong> to probe Supabase Auth, Postgres, Storage, Realtime, AI Edge Function, Frankfurter INR exchange rates, n8n webhook, and LocalStorage.
          </p>
        </div>
      </div>
    </section>

    <section class="card glass-card" aria-label="Data management">
      <div class="card-header">
        <div>
          <h2 class="card-title">Data Management</h2>
          <p class="card-subtitle">Import, export, or reset your financial records</p>
        </div>
      </div>
      <div class="card-body stack">
        <div class="cluster">
          <button type="button" class="btn btn-secondary btn-sm" id="set-import-csv-btn">
            ${getNavIcon('upload', 15)}
            <span>Import CSV</span>
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="set-export-csv-btn">
            ${getNavIcon('download', 15)}
            <span>Export CSV</span>
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="set-export-json-btn">
            ${getNavIcon('download', 15)}
            <span>Export JSON Backup</span>
          </button>
        </div>

        <div style="padding-top: var(--space-3); border-top: 1px solid var(--border-hairline);" class="cluster">
          <button type="button" class="btn btn-secondary btn-sm" id="set-reset-demo-btn">
            ${getNavIcon('refresh', 15)}
            <span>Reset Demo Data</span>
          </button>
          <button type="button" class="btn btn-danger btn-sm" id="set-clear-all-btn">
            ${getNavIcon('trash', 15)}
            <span>Clear All Local Data</span>
          </button>
        </div>
      </div>
    </section>
  `;

  const bindValidation = (form, submitBtn, getPayload, successMessage) => {
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
      form.querySelectorAll('.field-error').forEach((el) => {
        el.textContent = '';
        el.classList.remove('is-visible');
      });

      const payload = getPayload(new FormData(form));
      const mergedForValidation = {
        name: settings.name || 'Suryansh Dixit',
        monthlySavingsGoal: settings.monthlySavingsGoal ?? 5000,
        aiEndpoint: settings.aiEndpoint || '',
        n8nWebhookUrl: settings.n8nWebhookUrl || '',
        ...payload
      };

      const validation = validateSettings(mergedForValidation);
      if (!validation.valid) {
        for (const [field, msg] of Object.entries(validation.errors)) {
          const input = form.querySelector(`[name="${field}"]`);
          const errEl = form.querySelector(`[data-error-for="${field}"]`);
          if (input) input.setAttribute('aria-invalid', 'true');
          if (errEl) {
            errEl.textContent = msg;
            errEl.classList.add('is-visible');
          }
        }
        return;
      }

      try {
        submitBtn.disabled = true;
        await saveSettings(payload);
        showToast(successMessage, 'success');
        await refresh();
      } catch (err) {
        submitBtn.disabled = false;
        showToast(err?.message || 'Failed to save settings', 'error');
      }
    });
  };

  bindValidation(
    container.querySelector('#settings-profile-form'),
    container.querySelector('#set-profile-save-btn'),
    (fd) => ({
      name: String(fd.get('name') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      monthlySavingsGoal: Number(fd.get('monthlySavingsGoal'))
    }),
    'Profile settings saved'
  );

  bindValidation(
    container.querySelector('#settings-integrations-form'),
    container.querySelector('#set-integrations-save-btn'),
    (fd) => ({
      aiEndpoint: String(fd.get('aiEndpoint') || '').trim(),
      n8nWebhookUrl: String(fd.get('n8nWebhookUrl') || '').trim()
    }),
    'Integration URLs saved'
  );

  container.querySelector('#set-signin-btn')?.addEventListener('click', () => {
    openAuthModal(refresh);
  });

  container.querySelector('#set-toggle-mode-btn')?.addEventListener('click', async () => {
    try {
      const nextMode = isSupabaseMode ? 'demo' : 'supabase';
      await saveSettings({ mode: nextMode });
      showToast(`Switched to ${nextMode === 'supabase' ? 'Supabase Sync' : 'Demo Mode'}`, 'info');
      await refresh();
    } catch (err) {
      showToast(err?.message || 'Operation failed', 'error');
    }
  });

  container.querySelector('#set-signout-btn')?.addEventListener('click', async () => {
    try {
      const { error } = await signOut();
      if (error) {
        showToast(error.message, 'error');
        return;
      }
      await saveSettings({ mode: 'demo' });
      showToast('Signed out', 'info');
      await refresh();
    } catch (err) {
      showToast(err?.message || 'Operation failed', 'error');
    }
  });

  container.querySelector('#set-import-csv-btn')?.addEventListener('click', () => {
    openCsvImportModal({ categories, onImported: refresh });
  });

  container.querySelector('#set-export-csv-btn')?.addEventListener('click', () => {
    if (transactions.length === 0) {
      showToast('No transactions to export', 'warning');
      return;
    }
    downloadTextFile(
      transactionsToCSV(transactions),
      `rupeeos-all-transactions-${getTodayISO()}.csv`
    );
    showToast(`Exported ${transactions.length} transactions`, 'success');
  });

  container.querySelector('#set-export-json-btn')?.addEventListener('click', () => {
    const backup = JSON.stringify(
      { exportedAt: new Date().toISOString(), settings, categories, budgets, transactions },
      null,
      2
    );
    downloadTextFile(backup, `rupeeos-backup-${getTodayISO()}.json`, 'application/json');
    showToast('JSON backup downloaded', 'success');
  });

  container.querySelector('#set-reset-demo-btn')?.addEventListener('click', async () => {
    try {
      const confirmed = await confirmAction({
        title: 'Reset Demo Data',
        message:
          'Restore the default 18 sample Indian Rupee transactions, default categories, and current-month budgets? Existing local changes will be replaced.',
        confirmLabel: 'Reset Demo Data',
        danger: true
      });
      if (!confirmed) return;

      await resetDemoData();
      showToast('Demo data restored', 'success');
      await refresh();
    } catch (err) {
      showToast(err?.message || 'Operation failed', 'error');
    }
  });

  container.querySelector('#set-clear-all-btn')?.addEventListener('click', async () => {
    try {
      const confirmed = await confirmAction({
        title: 'Clear All Local Data',
        message:
          'Permanently delete all local transactions and budgets from this browser? Default categories will remain.',
        confirmLabel: 'Clear All Data',
        danger: true
      });
      if (!confirmed) return;

      await clearAllLocalData();
      // Mark seeded='1' with empty transactions & budgets so initStorage doesn't re-seed demo data
      localStorage.setItem(STORAGE_KEYS.SEEDED, '1');
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(DEFAULT_CATEGORIES));
      await saveSettings({ ...settings, mode: 'demo' });

      showToast('All local transactions and budgets cleared', 'info');
      await refresh();
    } catch (err) {
      showToast(err?.message || 'Operation failed', 'error');
    }
  });

  const healthBtn = container.querySelector('#set-health-check-btn');
  const healthResults = container.querySelector('#set-health-results');

  healthBtn?.addEventListener('click', async () => {
    if (!healthResults) return;
    healthBtn.disabled = true;
    healthBtn.innerHTML = `${getNavIcon('refresh', 15)}<span>Running Checks...</span>`;
    healthResults.innerHTML = `
      <div class="alert-banner alert-banner--info" role="status">
        <div><strong>Running live probes...</strong> Checking Supabase, AI endpoint, INR reference rates, and browser storage.</div>
      </div>
    `;

    try {
      const [healthReport, ratesReport] = await Promise.all([
        runIntegrationHealthCheck(),
        fetchINRReferenceRates()
      ]);

      const services = Array.isArray(healthReport?.services) ? healthReport.services : [];
      const checkedLabel = healthReport?.checkedAt
        ? new Date(healthReport.checkedAt).toLocaleTimeString('en-IN')
        : 'Just now';

      const serviceRowsHtml = services
        .map((svc) => {
          const badge = getStatusBadgeMeta(svc.status);
          const latencyText = Number.isFinite(svc.latencyMs) ? `${svc.latencyMs} ms` : '—';
          return `
            <div style="display: flex; flex-direction: column; gap: var(--space-1); padding: var(--space-3); border: 1px solid var(--border-hairline); border-radius: var(--radius-md); background: var(--surface-subtle, rgba(255,255,255,0.02));">
              <div class="toolbar" style="gap: var(--space-2);">
                <strong style="font-size: var(--text-sm);">${escapeHtml(svc.name)}</strong>
                <div class="cluster" style="gap: var(--space-2);">
                  <span class="tabular-nums" style="font-size: var(--text-xs); color: var(--text-muted);">${escapeHtml(latencyText)}</span>
                  <span class="badge ${badge.className}">${escapeHtml(badge.label)}</span>
                </div>
              </div>
              <p style="margin: 0; font-size: var(--text-xs); color: var(--text-secondary);">
                ${escapeHtml(svc.detail || 'No diagnostic details reported.')}
              </p>
            </div>
          `;
        })
        .join('');

      const ratesHtml =
        ratesReport && !ratesReport.error && ratesReport.rates
          ? `
            <div class="alert-banner alert-banner--success">
              <div class="stack" style="gap: var(--space-1); width: 100%;">
                <div class="toolbar" style="gap: var(--space-2);">
                  <strong>Live INR Reference Rates (Frankfurter / ECB)</strong>
                  <span class="badge badge-safe">Connected</span>
                </div>
                <div class="cluster tabular-nums" style="gap: var(--space-4); font-size: var(--text-sm);">
                  <span>1 INR = <strong>$${escapeHtml(String(ratesReport.rates.USD))}</strong> USD</span>
                  <span>1 INR = <strong>€${escapeHtml(String(ratesReport.rates.EUR))}</strong> EUR</span>
                  <span>1 INR = <strong>£${escapeHtml(String(ratesReport.rates.GBP))}</strong> GBP</span>
                </div>
                <span style="font-size: var(--text-xs); color: var(--text-muted);">Reference date: ${escapeHtml(ratesReport.date || 'Latest')}</span>
              </div>
            </div>
          `
          : `
            <div class="alert-banner alert-banner--danger">
              <div>
                <strong>INR Reference Rates Unavailable:</strong>
                ${escapeHtml(ratesReport?.error || 'Could not fetch live rates from Frankfurter API.')}
              </div>
            </div>
          `;

      healthResults.innerHTML = `
        <div class="toolbar" style="gap: var(--space-2);">
          <span style="font-size: var(--text-xs); color: var(--text-muted);">Last checked: ${escapeHtml(checkedLabel)}</span>
          <span style="font-size: var(--text-xs); color: var(--text-muted);">${services.length} services probed</span>
        </div>
        <div class="grid-2" style="gap: var(--space-3);">
          ${serviceRowsHtml}
        </div>
        ${ratesHtml}
      `;

      showToast('Live integration health check complete', 'success');
    } catch (err) {
      const msg = err?.message || 'Health check failed unexpectedly.';
      healthResults.innerHTML = `
        <div class="alert-banner alert-banner--danger" role="alert">
          <div><strong>Health Check Error:</strong> ${escapeHtml(msg)}</div>
        </div>
      `;
      showToast(msg, 'error');
    } finally {
      healthBtn.disabled = false;
      healthBtn.innerHTML = `${getNavIcon('refresh', 15)}<span>Run Live Health Check</span>`;
    }
  });

  const aiProviderForm = container.querySelector('#settings-ai-provider-form');
  aiProviderForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = container.querySelector('#set-ai-provider-save-btn');
    const fd = new FormData(aiProviderForm);
    const nextAiConfig = normalizeAiPolicy({
      primaryProvider: 'gemini',
      geminiModel: String(fd.get('geminiModel') || 'gemini-3.8-flash'),
      groqModel: String(fd.get('groqModel') || 'openai/gpt-oss-120b'),
      groqEnabled: Boolean(container.querySelector('#set-groq-enabled')?.checked),
      fallbackEnabled: Boolean(container.querySelector('#set-fallback-enabled')?.checked),
      routingMode: String(fd.get('routingMode') || 'gemini-primary')
    });

    try {
      if (saveBtn) saveBtn.disabled = true;
      await saveSettings({ aiConfig: nextAiConfig });
      showToast('Ruppee Agent provider policy saved', 'success');
      await refresh();
    } catch (err) {
      if (saveBtn) saveBtn.disabled = false;
      showToast(err?.message || 'Failed to save AI policy', 'error');
    }
  });

  const probeAiBtn = container.querySelector('#set-probe-ai-btn');
  const probeAiBox = container.querySelector('#set-ai-probe-result');
  probeAiBtn?.addEventListener('click', async () => {
    if (!probeAiBox) return;
    probeAiBtn.disabled = true;
    probeAiBtn.textContent = 'Probing...';
    const res = await probeFinancialAgent();
    probeAiBtn.disabled = false;
    probeAiBtn.textContent = 'Check Provider Status';

    if (!res.available) {
      probeAiBox.innerHTML = `<div class="alert-banner alert-banner--warning">${escapeHtml(res.reason)}</div>`;
      return;
    }

    const gemStatus = res.providers?.gemini?.configured ? 'Configured' : 'Awaiting Secret';
    const groqStatus = res.providers?.groq?.configured ? 'Configured' : 'Awaiting Secret';
    probeAiBox.innerHTML = `
      <div class="alert-banner alert-banner--success">
        <div>
          <strong>financial-agent Edge Function Online:</strong>
          Gemini (${escapeHtml(gemStatus)}) · Groq (${escapeHtml(groqStatus)})
        </div>
      </div>
    `;
  });
}
