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
  formatINR,
  formatMonthLabel,
  getCurrentMonth
} from '../utils/formatters.js';
import {
  renderCategoryDoughnut,
  renderMonthlyBarChart
} from '../components/charts.js';
import { getNavIcon } from '../components/icons.js';
import { showToast } from '../components/toast.js';
import { isSupabaseConfigured } from '../services/supabaseClient.js';
import { askRuppeeAgent } from '../services/ai/aiService.js';
import {
  appendMessage,
  clearConversations,
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
  toProviderHistory,
  updateMessageActionStatus
} from '../services/ai/conversationService.js';
import { executeApprovedWriteTool } from '../services/ai/toolRegistry.js';

const SUGGESTED_PROMPTS = [
  'How much did I spend this month?',
  'Compare this month with last month.',
  'Where am I overspending?',
  'Find my biggest transactions.',
  'Suggest a realistic food budget.',
  'Analyse my financial health.'
];

let activeConversationId = null;
let activeAbortController = null;
let inlineChartCounter = 0;

function getScopeId(state) {
  return state?.user?.id || 'demo';
}

function formatMessageHtml(raw) {
  return escapeHtml(String(raw || ''))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

/**
 * Renders the Ruppee Agent AI Assistant page.
 * Uses the exact approved Light & Dark RupeeOS design system.
 * @param {HTMLElement} container
 * @param {{ state: object, navigate: Function, refresh: Function }} appContext
 */
export function render(container, appContext) {
  const { state, navigate, refresh } = appContext;
  const transactions = state.transactions || [];
  const categories = state.categories || [];
  const budgets = state.budgets || [];
  const settings = state.settings || {};

  const scopeId = getScopeId(state);
  const currentMonth = getCurrentMonth();
  const monthLabel = formatMonthLabel(currentMonth);
  const monthTx = filterTransactions(transactions, { month: currentMonth });
  const monthTotals = calculateTotals(monthTx);
  const allTimeTotals = calculateTotals(transactions);
  const categoryBreakdown = groupByCategory(monthTx, 'expense');
  const monthlyTrend = getMonthlyTrend(transactions, 6, currentMonth);
  const evaluatedBudgets = evaluateBudgets(budgets, transactions, currentMonth);

  const userName = settings.name || 'Suryansh Dixit';
  const isLiveCloudAi = settings?.mode === 'supabase' && isSupabaseConfigured() && Boolean(state?.user);

  // Ensure an active conversation exists
  let conversations = listConversations(scopeId);
  if (!activeConversationId || !getConversation(activeConversationId, scopeId)) {
    if (conversations.length > 0) {
      activeConversationId = conversations[0].id;
    } else {
      const created = createConversation(scopeId, 'New Conversation');
      appendMessage(
        created.id,
        {
          role: 'assistant',
          content: `Hello ${userName}. I am Ruppee Agent, grounded in your ${monthLabel} ledger (${monthTx.length} transactions this month, ${formatINR(allTimeTotals.balance)} net balance). Ask me about your spending, budgets, comparisons, or ask me to log a transaction.`
        },
        scopeId
      );
      activeConversationId = created.id;
      conversations = listConversations(scopeId);
    }
  }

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
      <section class="glass-card assistant-workspace" aria-label="Ruppee Agent workspace">
        <div class="card-header" style="border-block-end: 1px solid var(--border-hairline); padding-block-end: var(--space-3);">
          <div class="cluster" style="gap: var(--space-3);">
            <span class="kpi-icon" aria-hidden="true">${getNavIcon('assistant', 18)}</span>
            <div>
              <h2 class="card-title">Ruppee Agent</h2>
              <p class="card-subtitle">Context-aware financial intelligence · ${escapeHtml(monthLabel)}</p>
            </div>
          </div>
          <div class="cluster" style="gap: var(--space-2);">
            ${
              isLiveCloudAi
                ? `<span class="badge badge-safe">Live Cloud AI</span>`
                : `<a href="#settings" class="badge badge-warning" title="Sign in with Supabase Sync to enable live Gemini/Groq">Local Mode · Sign in for Live AI</a>`
            }
            <button type="button" class="btn btn-secondary btn-sm" id="ai-new-conv-btn">New Chat</button>
            <button type="button" class="btn btn-ghost btn-sm" id="ai-delete-conv-btn" title="Delete current conversation">Delete</button>
          </div>
        </div>

        <div class="assistant-conv-bar" id="ai-conv-bar" aria-label="Conversation history"></div>

        <div id="ai-messages" class="assistant-messages" aria-live="polite"></div>

        <div class="assistant-suggestions" aria-label="Suggested financial questions">
          ${SUGGESTED_PROMPTS.map(
            (prompt) => `<button type="button" class="assistant-chip" data-ai-prompt="${escapeHtml(prompt)}">${escapeHtml(prompt)}</button>`
          ).join('')}
        </div>

        <form id="ai-composer-form" class="assistant-composer">
          <label for="ai-input" class="visually-hidden">Ask Ruppee Agent</label>
          <input
            id="ai-input"
            type="text"
            class="input"
            placeholder="Ask Ruppee Agent about spending, budgets, or say 'add expense 250 for coffee in Food'..."
            autocomplete="off"
            style="flex: 1;"
          />
          <button type="button" class="btn btn-secondary" id="ai-stop-btn" hidden>Stop</button>
          <button type="submit" class="btn btn-primary" id="ai-send-btn">
            ${getNavIcon('send', 15)}
            <span>Ask</span>
          </button>
        </form>
      </section>

      <aside class="stack" aria-label="Financial health and overview">
        <section class="glass-card">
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

        <section class="glass-panel" style="padding: var(--space-5);">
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

        <section class="glass-card">
          <div class="card-body stack" style="gap: var(--space-2); padding-block: var(--space-4);">
            <span style="font-size: var(--text-xs); font-weight: var(--font-semibold); color: var(--text-secondary); text-transform: uppercase; letter-spacing: var(--tracking-wide);">Quick Navigation</span>
            <div class="cluster" style="gap: var(--space-2);">
              <a href="#transactions" class="btn btn-secondary btn-sm">Transactions</a>
              <a href="#budgets" class="btn btn-secondary btn-sm">Budgets</a>
              <a href="#settings" class="btn btn-secondary btn-sm">AI Settings</a>
            </div>
          </div>
        </section>
      </aside>
    </div>
  `;

  const convBarEl = container.querySelector('#ai-conv-bar');
  const messagesEl = container.querySelector('#ai-messages');
  const formEl = container.querySelector('#ai-composer-form');
  const inputEl = container.querySelector('#ai-input');
  const sendBtn = container.querySelector('#ai-send-btn');
  const stopBtn = container.querySelector('#ai-stop-btn');

  function renderConversationBar() {
    if (!convBarEl) return;
    const list = listConversations(scopeId);
    convBarEl.innerHTML = list
      .slice(0, 6)
      .map((c) => {
        const isActive = c.id === activeConversationId;
        return `<button type="button" class="assistant-chip ${isActive ? 'active' : ''}" data-conv-id="${escapeHtml(c.id)}">${escapeHtml(c.title)}</button>`;
      })
      .join('');

    convBarEl.querySelectorAll('[data-conv-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeConversationId = btn.getAttribute('data-conv-id');
        renderConversationBar();
        renderMessages();
      });
    });
  }

  function renderMessages() {
    if (!messagesEl) return;
    const conv = getConversation(activeConversationId, scopeId);
    const msgs = conv?.messages || [];
    messagesEl.innerHTML = '';

    for (const msg of msgs) {
      const wrapper = document.createElement('div');
      wrapper.className = `assistant-msg ${msg.role === 'user' ? 'assistant-msg--user' : 'assistant-msg--ai'}`;

      const bubble = document.createElement('div');
      bubble.className = 'assistant-bubble';
      bubble.innerHTML = formatMessageHtml(msg.content);
      wrapper.appendChild(bubble);

      if (msg.role === 'assistant') {
        const metaRow = document.createElement('div');
        metaRow.className = 'assistant-msg-actions';

        if (msg.fallbackUsed) {
          const note = document.createElement('span');
          note.className = 'badge badge-neutral';
          note.textContent = 'Backup response mode used';
          metaRow.appendChild(note);
        }

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn btn-ghost btn-sm';
        copyBtn.style.minBlockSize = '24px';
        copyBtn.style.padding = '0 8px';
        copyBtn.textContent = 'Copy';
        copyBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(msg.content);
            showToast('Response copied', 'success');
          } catch {
            showToast('Could not copy to clipboard', 'error');
          }
        });
        metaRow.appendChild(copyBtn);

        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'btn btn-ghost btn-sm';
        retryBtn.style.minBlockSize = '24px';
        retryBtn.style.padding = '0 8px';
        retryBtn.textContent = 'Retry';
        retryBtn.addEventListener('click', () => {
          const idx = msgs.indexOf(msg);
          const prevUser = msgs.slice(0, idx).reverse().find((m) => m.role === 'user');
          if (prevUser) {
            handleSend(prevUser.content);
          }
        });
        metaRow.appendChild(retryBtn);

        wrapper.appendChild(metaRow);
      }

      if (msg.pendingAction && msg.pendingAction.valid) {
        const card = document.createElement('div');
        card.className = 'action-confirm-card';
        const status = msg.actionStatus || 'pending';
        card.innerHTML = `
          <div style="font-size: var(--text-xs); font-weight: var(--font-semibold); color: var(--text-secondary); text-transform: uppercase;">
            Action Confirmation Required
          </div>
          <div style="font-size: var(--text-sm); color: var(--text-primary); margin-block: 4px 10px;">
            ${escapeHtml(msg.pendingAction.summary)}
          </div>
          ${
            status === 'pending'
              ? `
                <div class="cluster" style="gap: var(--space-2);">
                  <button type="button" class="btn btn-primary btn-sm" data-approve-msg="${escapeHtml(msg.id)}">Approve &amp; Save</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-cancel-msg="${escapeHtml(msg.id)}">Cancel</button>
                </div>
              `
              : `<span class="badge ${status === 'approved' ? 'badge-safe' : 'badge-neutral'}">${status === 'approved' ? 'Executed' : 'Cancelled'}</span>`
          }
        `;
        wrapper.appendChild(card);
      }

      if (msg.chart) {
        inlineChartCounter += 1;
        const chartId = `ai-inline-chart-${inlineChartCounter}`;
        const chartBox = document.createElement('div');
        chartBox.className = 'assistant-chart-box';
        chartBox.innerHTML = `<canvas id="${chartId}" aria-label="Ruppee Agent financial chart"></canvas>`;
        wrapper.appendChild(chartBox);
        messagesEl.appendChild(wrapper);

        if (msg.chart === 'doughnut') {
          renderCategoryDoughnut(chartId, categoryBreakdown, categories, { showLegend: true });
        } else if (msg.chart === 'bar') {
          renderMonthlyBarChart(chartId, monthlyTrend, { legendPosition: 'top' });
        }
      } else {
        messagesEl.appendChild(wrapper);
      }
    }

    messagesEl.querySelectorAll('[data-approve-msg]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const msgId = btn.getAttribute('data-approve-msg');
        const target = msgs.find((m) => m.id === msgId);
        if (!target?.pendingAction) return;
        try {
          btn.disabled = true;
          const result = await executeApprovedWriteTool(target.pendingAction);
          updateMessageActionStatus(activeConversationId, msgId, 'approved', result.message);
          appendMessage(
            activeConversationId,
            { role: 'assistant', content: result.message },
            scopeId
          );
          showToast(result.message, 'success');
          await refresh();
        } catch (err) {
          btn.disabled = false;
          showToast(err?.message || 'Failed to execute action', 'error');
        }
      });
    });

    messagesEl.querySelectorAll('[data-cancel-msg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const msgId = btn.getAttribute('data-cancel-msg');
        updateMessageActionStatus(activeConversationId, msgId, 'cancelled', 'Cancelled by user');
        renderMessages();
      });
    });

    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  async function handleSend(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return;

    appendMessage(activeConversationId, { role: 'user', content: text }, scopeId);
    renderConversationBar();
    renderMessages();

    if (activeAbortController) {
      activeAbortController.abort();
    }
    activeAbortController = new AbortController();

    sendBtn.disabled = true;
    stopBtn.hidden = false;

    const conv = getConversation(activeConversationId, scopeId);
    const history = toProviderHistory(conv?.messages || []);

    try {
      const response = await askRuppeeAgent({
        question: text,
        state,
        history,
        signal: activeAbortController.signal
      });

      if (response.liveFallbackReason) {
        showToast(`Live AI fallback: ${response.liveFallbackReason}`, 'warning');
      }

      appendMessage(
        activeConversationId,
        {
          role: 'assistant',
          content: response.answer,
          provider: response.provider,
          model: response.model,
          fallbackUsed: response.fallbackUsed,
          latencyMs: response.latencyMs,
          chart: response.chartType || null,
          pendingAction: response.toolProposal || null
        },
        scopeId
      );
      renderMessages();
    } catch (err) {
      if (err?.name === 'AbortError') {
        showToast('Request cancelled', 'info');
      } else {
        showToast(err?.message || 'Ruppee Agent could not complete that request', 'error');
      }
    } finally {
      activeAbortController = null;
      sendBtn.disabled = false;
      stopBtn.hidden = true;
    }
  }

  renderConversationBar();
  renderMessages();

  formEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = inputEl?.value || '';
    if (!val.trim()) return;
    inputEl.value = '';
    await handleSend(val);
  });

  stopBtn?.addEventListener('click', () => {
    if (activeAbortController) {
      activeAbortController.abort();
    }
  });

  container.querySelectorAll('[data-ai-prompt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prompt = btn.getAttribute('data-ai-prompt');
      if (prompt) handleSend(prompt);
    });
  });

  container.querySelector('#ai-new-conv-btn')?.addEventListener('click', () => {
    const created = createConversation(scopeId, 'New Conversation');
    appendMessage(
      created.id,
      {
        role: 'assistant',
        content: `Started a fresh conversation for ${monthLabel}. Ask me anything about your RupeeOS ledger.`
      },
      scopeId
    );
    activeConversationId = created.id;
    renderConversationBar();
    renderMessages();
  });

  container.querySelector('#ai-delete-conv-btn')?.addEventListener('click', () => {
    if (listConversations(scopeId).length <= 1) {
      clearConversations(scopeId);
      activeConversationId = null;
      render(container, appContext);
      showToast('Conversation cleared', 'info');
      return;
    }
    deleteConversation(activeConversationId, scopeId);
    const remaining = listConversations(scopeId);
    activeConversationId = remaining[0]?.id || null;
    renderConversationBar();
    renderMessages();
    showToast('Conversation deleted', 'info');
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
