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

const PROMPT_CARDS = [
  {
    icon: 'reports',
    title: 'Spending Breakdown',
    desc: 'Where did I spend the most this month?',
    prompt: 'How much did I spend this month and where did it go?'
  },
  {
    icon: 'budgets',
    title: 'Budget Health',
    desc: 'Check category caps & overspending alerts',
    prompt: 'Where am I overspending and how are my budgets looking?'
  },
  {
    icon: 'trending-up',
    title: 'Month Comparison',
    desc: 'Compare this month against last month',
    prompt: 'Compare this month with last month.'
  },
  {
    icon: 'sparkles',
    title: 'Smart Savings Plan',
    desc: 'Find top expenses & a realistic food budget',
    prompt: 'Find my biggest transactions and suggest a realistic food budget.'
  }
];

let activeConversationId = null;
let activeAbortController = null;
let isGenerating = false;
let inlineChartCounter = 0;

function getScopeId(state) {
  return state?.user?.id || 'demo';
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatMessageHtml(raw) {
  const lines = escapeHtml(String(raw || '')).split('\n');
  const htmlLines = lines.map((line) => {
    const bolded = line.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    if (/^[•\-*]\s+/.test(bolded)) {
      return `<div class="ai-list-item"><span class="ai-list-dot" aria-hidden="true">•</span><span>${bolded.replace(/^[•\-*]\s+/, '')}</span></div>`;
    }
    if (/^\d+\.\s+/.test(bolded)) {
      return `<div class="ai-list-item">${bolded}</div>`;
    }
    return bolded ? `<p class="ai-p">${bolded}</p>` : '<div class="ai-spacer"></div>';
  });
  return htmlLines.join('');
}

const DONUT_COLORS = ['#FAFAFA', '#D4D4D8', '#A1A1AA', '#71717A', '#52525B'];

/**
 * Renders the rebuilt Ruppee Agent AI Assistant page.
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
  const firstName = userName.trim().split(/\s+/)[0] || 'Suryansh';
  const isLiveCloudAi = isSupabaseConfigured();

  let conversations = listConversations(scopeId);
  if (!activeConversationId || !getConversation(activeConversationId, scopeId)) {
    if (conversations.length > 0) {
      activeConversationId = conversations[0].id;
    } else {
      const created = createConversation(scopeId, 'New Conversation');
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
    <div class="ai-page-grid">
      <section class="glass-card ai-main-panel" aria-label="Ruppee Agent conversation">
        <header class="ai-panel-header">
          <div class="ai-identity">
            <span class="ai-identity-mark" aria-hidden="true">${getNavIcon('assistant', 18)}</span>
            <div>
              <div class="cluster" style="gap: 8px;">
                <h1 class="ai-title">Ruppee Agent</h1>
                <span class="badge ${isLiveCloudAi ? 'badge-safe' : 'badge-neutral'}">
                  ${isLiveCloudAi ? 'Live AI' : 'Local Engine'}
                </span>
              </div>
              <p class="card-subtitle">Grounded in your ${escapeHtml(monthLabel)} ledger · ${monthTx.length} transactions</p>
            </div>
          </div>

          <div class="ai-header-controls">
            <select id="ai-conv-select" class="ref-period-select" aria-label="Select conversation"></select>
            <button type="button" class="btn btn-secondary btn-sm" id="ai-new-conv-btn">New Chat</button>
            <button type="button" class="btn btn-ghost btn-sm" id="ai-delete-conv-btn" aria-label="Delete conversation" title="Delete conversation">
              ${getNavIcon('trash', 15)}
            </button>
          </div>
        </header>

        <div id="ai-messages" class="ai-messages-scroll" aria-live="polite"></div>

        <form id="ai-composer-form" class="ai-composer">
          <label for="ai-input" class="visually-hidden">Ask Ruppee Agent</label>
          <input
            id="ai-input"
            type="text"
            class="ai-composer-input"
            placeholder="Ask about your spending, budgets, or say 'add expense 250 for coffee in Food'..."
            autocomplete="off"
          />
          <button type="button" class="btn btn-secondary btn-sm" id="ai-stop-btn" hidden>Stop</button>
          <button type="submit" class="btn btn-primary btn-sm" id="ai-send-btn">
            ${getNavIcon('send', 14)}
            <span>Send</span>
          </button>
        </form>
      </section>

      <aside class="ai-side-rail" aria-label="Financial health overview">
        <section class="glass-card ai-rail-card">
          <div class="ref-card-header">
            <div>
              <h2 class="card-title">Financial Health</h2>
              <p class="card-subtitle">${escapeHtml(monthLabel)} snapshot</p>
            </div>
            <span class="badge ${healthBadgeClass}">${healthLabel}</span>
          </div>
          <div class="ref-card-body stack" style="gap: var(--space-3);">
            <div class="ai-stat-pair">
              <div class="ai-stat-box">
                <span class="ai-stat-label">Net Balance</span>
                <span class="ai-stat-val tabular-nums">${escapeHtml(formatINR(allTimeTotals.balance))}</span>
              </div>
              <div class="ai-stat-box">
                <span class="ai-stat-label">Savings Rate</span>
                <span class="ai-stat-val tabular-nums">${monthTotals.savingsRate}%</span>
              </div>
            </div>

            <div class="stack" style="gap: 6px;">
              <div class="toolbar" style="font-size: var(--text-xs); color: var(--text-secondary);">
                <span>Income vs Expense</span>
                <span class="tabular-nums">
                  <span class="amount-income">+${escapeHtml(formatCompactINR(monthTotals.income))}</span>
                  ·
                  <span class="amount-expense">-${escapeHtml(formatCompactINR(monthTotals.expense))}</span>
                </span>
              </div>
              <div class="progress-bar" role="progressbar" aria-valuenow="${Math.round(savingsPct)}" aria-valuemin="0" aria-valuemax="100" aria-label="Monthly savings rate">
                <div class="progress-fill ${monthTotals.savingsRate >= 20 ? 'safe' : 'warning'}" style="width: ${savingsPct}%;"></div>
              </div>
            </div>

            <div class="ai-budget-summary tabular-nums">
              <span>Budgets:</span>
              <span>${safeCount} safe · ${warnCount} watch · ${exceededCount} exceeded</span>
            </div>
          </div>
        </section>

        <section class="glass-card ai-rail-card">
          <div class="ref-card-header">
            <h2 class="card-title">Top Categories</h2>
            <a href="#reports" class="ref-view-all">Reports ${getNavIcon('arrow-right', 13)}</a>
          </div>
          <div class="ref-card-body">
            ${
              categoryBreakdown.length === 0
                ? `<p style="font-size: var(--text-xs); color: var(--text-secondary);">No expenses recorded in ${escapeHtml(monthLabel)}.</p>`
                : `
                  <ul class="ref-donut-legend">
                    ${categoryBreakdown
                      .slice(0, 5)
                      .map(
                        (item, idx) => `
                          <li class="ref-donut-legend-row">
                            <div class="ref-donut-legend-left">
                              <span class="donut-legend-dot" style="background: ${DONUT_COLORS[idx % DONUT_COLORS.length]};" aria-hidden="true"></span>
                              <span class="ref-donut-cat">${escapeHtml(item.category)}</span>
                            </div>
                            <div class="ref-donut-legend-right tabular-nums">
                              <span class="ref-donut-amt">${escapeHtml(formatCompactINR(item.total))}</span>
                              <span class="ref-donut-pct">${item.percentage}%</span>
                            </div>
                          </li>
                        `
                      )
                      .join('')}
                  </ul>
                `
            }
          </div>
        </section>

        <section class="glass-card ai-rail-card">
          <div class="ref-card-header" style="padding-block-end: var(--space-2);">
            <h2 class="card-title">Quick Links</h2>
          </div>
          <div class="ref-card-body cluster" style="gap: var(--space-2);">
            <a href="#transactions" class="btn btn-secondary btn-sm">Transactions</a>
            <a href="#budgets" class="btn btn-secondary btn-sm">Budgets</a>
            <a href="#settings" class="btn btn-secondary btn-sm">AI Settings</a>
          </div>
        </section>
      </aside>
    </div>
  `;

  const convSelectEl = container.querySelector('#ai-conv-select');
  const messagesEl = container.querySelector('#ai-messages');
  const formEl = container.querySelector('#ai-composer-form');
  const inputEl = container.querySelector('#ai-input');
  const sendBtn = container.querySelector('#ai-send-btn');
  const stopBtn = container.querySelector('#ai-stop-btn');

  function renderConversationSelector() {
    if (!convSelectEl) return;
    const list = listConversations(scopeId);
    convSelectEl.innerHTML = list
      .map(
        (c) =>
          `<option value="${escapeHtml(c.id)}" ${c.id === activeConversationId ? 'selected' : ''}>${escapeHtml(c.title)}</option>`
      )
      .join('');
  }

  function renderWelcomeState() {
    const welcome = document.createElement('div');
    welcome.className = 'ai-welcome-state';
    welcome.innerHTML = `
      <div class="ai-welcome-hero">
        <span class="ai-welcome-badge">${getNavIcon('assistant', 20)}</span>
        <h2 class="ai-welcome-title">${escapeHtml(getGreeting())}, ${escapeHtml(firstName)}</h2>
        <p class="ai-welcome-sub">
          Ask me anything about your ${escapeHtml(monthLabel)} cashflow, spending spikes, category budgets, or log a new transaction.
        </p>
      </div>
      <div class="ai-prompt-grid">
        ${PROMPT_CARDS.map(
          (card) => `
            <button type="button" class="ai-prompt-card" data-ai-prompt="${escapeHtml(card.prompt)}">
              <span class="ai-prompt-icon" aria-hidden="true">${getNavIcon(card.icon, 16)}</span>
              <div class="ai-prompt-copy">
                <span class="ai-prompt-title">${escapeHtml(card.title)}</span>
                <span class="ai-prompt-desc">${escapeHtml(card.desc)}</span>
              </div>
            </button>
          `
        ).join('')}
      </div>
    `;

    welcome.querySelectorAll('[data-ai-prompt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prompt = btn.getAttribute('data-ai-prompt');
        if (prompt) handleSend(prompt);
      });
    });

    return welcome;
  }

  function renderMessages() {
    if (!messagesEl) return;
    const conv = getConversation(activeConversationId, scopeId);
    const msgs = conv?.messages || [];
    messagesEl.innerHTML = '';

    if (msgs.length === 0 && !isGenerating) {
      messagesEl.appendChild(renderWelcomeState());
      return;
    }

    for (const msg of msgs) {
      const row = document.createElement('div');
      row.className = `ai-msg-row ${msg.role === 'user' ? 'ai-msg-row--user' : 'ai-msg-row--assistant'}`;

      const bubble = document.createElement('div');
      bubble.className = 'ai-msg-bubble';
      bubble.innerHTML = formatMessageHtml(msg.content);
      row.appendChild(bubble);

      if (msg.role === 'assistant') {
        const actions = document.createElement('div');
        actions.className = 'ai-msg-actions';

        if (msg.fallbackUsed) {
          const note = document.createElement('span');
          note.className = 'badge badge-neutral';
          note.textContent = 'Backup mode';
          actions.appendChild(note);
        }

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'ai-action-link';
        copyBtn.textContent = 'Copy';
        copyBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(msg.content);
            showToast('Response copied', 'success');
          } catch {
            showToast('Could not copy to clipboard', 'error');
          }
        });
        actions.appendChild(copyBtn);

        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'ai-action-link';
        retryBtn.textContent = 'Retry';
        retryBtn.addEventListener('click', () => {
          const idx = msgs.indexOf(msg);
          const prevUser = msgs.slice(0, idx).reverse().find((m) => m.role === 'user');
          if (prevUser) handleSend(prevUser.content);
        });
        actions.appendChild(retryBtn);

        row.appendChild(actions);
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
        row.appendChild(card);
      }

      if (msg.chart) {
        inlineChartCounter += 1;
        const chartId = `ai-inline-chart-${inlineChartCounter}`;
        const chartBox = document.createElement('div');
        chartBox.className = 'assistant-chart-box';
        chartBox.innerHTML = `<canvas id="${chartId}" aria-label="Ruppee Agent chart"></canvas>`;
        row.appendChild(chartBox);
        messagesEl.appendChild(row);

        if (msg.chart === 'doughnut') {
          renderCategoryDoughnut(chartId, categoryBreakdown, categories, { showLegend: true });
        } else if (msg.chart === 'bar') {
          renderMonthlyBarChart(chartId, monthlyTrend, { legendPosition: 'top' });
        }
      } else {
        messagesEl.appendChild(row);
      }
    }

    if (isGenerating) {
      const thinking = document.createElement('div');
      thinking.className = 'ai-msg-row ai-msg-row--assistant';
      thinking.innerHTML = `<div class="ai-msg-bubble ai-thinking">Analyzing your ${escapeHtml(monthLabel)} ledger...</div>`;
      messagesEl.appendChild(thinking);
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
          appendMessage(activeConversationId, { role: 'assistant', content: result.message }, scopeId);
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
    renderConversationSelector();

    if (activeAbortController) activeAbortController.abort();
    activeAbortController = new AbortController();
    isGenerating = true;
    sendBtn.disabled = true;
    stopBtn.hidden = false;
    renderMessages();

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
    } catch (err) {
      if (err?.name === 'AbortError') {
        showToast('Request cancelled', 'info');
      } else {
        showToast(err?.message || 'Ruppee Agent could not complete that request', 'error');
      }
    } finally {
      activeAbortController = null;
      isGenerating = false;
      sendBtn.disabled = false;
      stopBtn.hidden = true;
      renderMessages();
    }
  }

  renderConversationSelector();
  renderMessages();

  convSelectEl?.addEventListener('change', (e) => {
    activeConversationId = e.target.value;
    renderMessages();
  });

  formEl?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = inputEl?.value || '';
    if (!val.trim()) return;
    inputEl.value = '';
    await handleSend(val);
  });

  stopBtn?.addEventListener('click', () => {
    if (activeAbortController) activeAbortController.abort();
  });

  container.querySelector('#ai-new-conv-btn')?.addEventListener('click', () => {
    const created = createConversation(scopeId, 'New Conversation');
    activeConversationId = created.id;
    renderConversationSelector();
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
    renderConversationSelector();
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
