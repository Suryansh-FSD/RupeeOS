import './styles/motion.css';
import { escapeHtml } from './utils/formatters.js';
import { evaluateBudgets } from './utils/finance.js';
import { getCurrentMonth } from './utils/formatters.js';
import {
  getBudgets,
  getCategories,
  getSettings,
  getTransactions,
  initStorage,
  subscribeToRealtimeChanges
} from './services/storageService.js';
import { getSession, onAuthStateChange } from './services/authService.js';
import { isSupabaseConfigured } from './services/supabaseClient.js';
import { showToast } from './components/toast.js';
import { destroyAllCharts } from './components/charts.js';
import { getBrandMarkSvg, getNavIcon } from './components/icons.js';
import { dismissLoadingScreen } from './utils/motion.js';

import * as dashboardPage from './pages/dashboard.js';
import * as transactionsPage from './pages/transactions.js';
import * as budgetsPage from './pages/budgets.js';
import * as categoriesPage from './pages/categories.js';
import * as reportsPage from './pages/reports.js';
import * as assistantPage from './pages/assistant.js';
import * as settingsPage from './pages/settings.js';

const ROUTES = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: 'dashboard',
    title: 'Dashboard',
    subtitle: 'Overview of your balance, cashflow & spending pulse',
    module: dashboardPage
  },
  {
    id: 'transactions',
    label: 'Transactions',
    icon: 'transactions',
    title: 'Transactions',
    subtitle: 'Search, filter, import & manage every rupee',
    module: transactionsPage
  },
  {
    id: 'budgets',
    label: 'Budgets',
    icon: 'budgets',
    title: 'Monthly Budgets',
    subtitle: 'Track category caps & real-time spending alerts',
    module: budgetsPage
  },
  {
    id: 'categories',
    label: 'Categories',
    icon: 'categories',
    title: 'Categories',
    subtitle: 'Organize income & expense tags with custom icons',
    module: categoriesPage
  },
  {
    id: 'reports',
    label: 'Reports',
    icon: 'reports',
    title: 'Reports & Analytics',
    subtitle: 'Deep-dive spending breakdown & exportable statements',
    module: reportsPage
  },
  {
    id: 'assistant',
    label: 'AI Assistant',
    icon: 'assistant',
    title: 'AI Assistant',
    subtitle: 'Ask questions & explore your financial health',
    module: assistantPage
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: 'settings',
    title: 'Settings',
    subtitle: 'Profile, cloud sync, backups & preferences',
    module: settingsPage
  }
];

const ROUTE_MAP = new Map(ROUTES.map((r) => [r.id, r]));

const appState = {
  transactions: [],
  categories: [],
  budgets: [],
  settings: {},
  user: null
};

let activeRouteId = 'dashboard';
let unsubscribeRealtime = null;
let realtimeActiveKey = null;

function isSupabaseSyncActive() {
  return (
    appState.settings?.mode === 'supabase' &&
    isSupabaseConfigured() &&
    Boolean(appState.user)
  );
}

function syncRealtimeSubscription() {
  const shouldSubscribe = isSupabaseSyncActive();
  const nextKey = shouldSubscribe ? appState.user?.id || 'supabase' : null;

  if (!shouldSubscribe) {
    if (typeof unsubscribeRealtime === 'function') {
      unsubscribeRealtime();
      unsubscribeRealtime = null;
    }
    realtimeActiveKey = null;
    return;
  }

  if (realtimeActiveKey === nextKey && typeof unsubscribeRealtime === 'function') {
    return;
  }

  if (typeof unsubscribeRealtime === 'function') {
    unsubscribeRealtime();
    unsubscribeRealtime = null;
  }

  unsubscribeRealtime = subscribeToRealtimeChanges(() => {
    refresh();
  });
  realtimeActiveKey = nextKey;
}

function getRouteFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  return ROUTE_MAP.has(raw) ? raw : 'dashboard';
}

async function loadAppState() {
  const [{ user }, settings, categories, transactions, budgets] = await Promise.all([
    getSession(),
    getSettings(),
    getCategories(),
    getTransactions(),
    getBudgets()
  ]);

  appState.user = user;
  appState.settings = settings;
  appState.categories = categories;
  appState.transactions = transactions;
  appState.budgets = budgets;
}

function getInitials(name) {
  const parts = String(name || 'SD').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function renderAppShell() {
  const root = document.getElementById('app');
  if (!root) return;

  const sidebarNavHtml = ROUTES.map(
    (r) => `
      <a href="#${r.id}" class="nav-item" data-route="${r.id}">
        <span class="nav-icon" aria-hidden="true">${getNavIcon(r.icon, 18)}</span>
        <span class="nav-label">${escapeHtml(r.label)}</span>
      </a>
    `
  ).join('');

  const bottomNavHtml = ROUTES.map(
    (r) => `
      <a href="#${r.id}" class="nav-item" data-route="${r.id}">
        <span class="nav-icon" aria-hidden="true">${getNavIcon(r.icon, 18)}</span>
        <span class="nav-label">${escapeHtml(r.label)}</span>
      </a>
    `
  ).join('');

  root.innerHTML = `
    <a href="#main-content" class="skip-link">Skip to main content</a>
    <div class="app-shell">
      <aside class="sidebar glass-nav" aria-label="Primary navigation">
        <div class="sidebar-brand">
          <div class="brand-mark-svg" aria-hidden="true">${getBrandMarkSvg(38)}</div>
          <div class="brand-text">
            <span class="brand-name">Rupee<span class="brand-name-accent">OS</span></span>
            <span class="brand-tagline">Personal Wealth OS</span>
          </div>
        </div>

        <nav class="sidebar-nav">
          ${sidebarNavHtml}
        </nav>

        <div class="sidebar-footer">
          <a href="#settings" class="sidebar-profile-pill" data-route="settings" aria-label="Account and settings">
            <span id="sidebar-user-avatar" class="profile-avatar" aria-hidden="true">SD</span>
            <div class="profile-meta">
              <div id="sidebar-user-name" class="profile-name">Suryansh Dixit</div>
              <div class="profile-sub">INR (₹) · Wealth OS</div>
            </div>
          </a>
        </div>
      </aside>

      <div class="app-main">
        <header class="app-header glass-nav">
          <div class="header-left">
            <div class="header-title-group">
              <h1 id="header-page-title" class="page-title">Dashboard</h1>
              <p id="header-page-subtitle" class="page-subtitle">Overview of your balance, cashflow &amp; spending pulse</p>
            </div>
          </div>

          <div class="header-actions">
            <button type="button" class="header-search-trigger" id="header-search-btn" aria-label="Search transactions">
              ${getNavIcon('search', 15)}
              <span class="header-search-label">Search transactions…</span>
              <kbd class="header-kbd">/</kbd>
            </button>

            <span id="header-mode-badge" class="mode-badge">Demo Mode</span>

            <button type="button" class="header-icon-btn" id="header-alerts-btn" aria-label="Budget alerts">
              ${getNavIcon('bell', 18)}
              <span id="header-alert-dot" class="alert-dot" hidden></span>
            </button>

            <button type="button" class="btn btn-primary btn-sm" id="header-add-tx-btn">
              ${getNavIcon('plus', 16)}
              <span>Add Transaction</span>
            </button>
          </div>
        </header>

        <main id="main-content" class="page-content" tabindex="-1"></main>
      </div>

      <nav class="bottom-nav glass-nav" aria-label="Mobile navigation">
        ${bottomNavHtml}
      </nav>
    </div>
  `;

  document.getElementById('header-add-tx-btn')?.addEventListener('click', () => {
    transactionsPage.openTransactionModal({
      categories: appState.categories,
      onSaved: refresh,
      isSupabaseMode: isSupabaseSyncActive()
    });
  });

  document.getElementById('header-search-btn')?.addEventListener('click', () => {
    navigate('transactions');
    requestAnimationFrame(() => {
      document.getElementById('tx-search-input')?.focus();
    });
  });

  document.getElementById('header-alerts-btn')?.addEventListener('click', () => {
    navigate('budgets');
  });

  document.addEventListener('keydown', (e) => {
    if (
      e.key === '/' &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      document.activeElement?.tagName !== 'INPUT' &&
      document.activeElement?.tagName !== 'TEXTAREA' &&
      document.activeElement?.tagName !== 'SELECT'
    ) {
      e.preventDefault();
      navigate('transactions');
      requestAnimationFrame(() => {
        document.getElementById('tx-search-input')?.focus();
      });
    }
  });

  root.querySelectorAll('.nav-item[data-route], .sidebar-profile-pill[data-route]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const routeId = link.getAttribute('data-route');
      if (routeId) {
        e.preventDefault();
        navigate(routeId);
      }
    });
  });
}

function updateShellChrome(route) {
  const titleEl = document.getElementById('header-page-title');
  if (titleEl) {
    titleEl.textContent = route.title;
  }

  const subtitleEl = document.getElementById('header-page-subtitle');
  if (subtitleEl) {
    subtitleEl.textContent = route.subtitle || '';
  }

  document.title = `${route.title} — RupeeOS`;

  const badgeEl = document.getElementById('header-mode-badge');
  if (badgeEl) {
    const isSupabase = isSupabaseSyncActive();
    badgeEl.textContent = isSupabase ? 'Supabase Sync' : 'Demo Mode';
    badgeEl.className = isSupabase ? 'mode-badge mode-badge--supabase' : 'mode-badge';
  }

  const userName = appState.settings?.name || 'Suryansh Dixit';
  const userEl = document.getElementById('sidebar-user-name');
  if (userEl) {
    userEl.textContent = userName;
  }

  const avatarEl = document.getElementById('sidebar-user-avatar');
  if (avatarEl) {
    avatarEl.textContent = getInitials(userName);
  }

  const alertDot = document.getElementById('header-alert-dot');
  if (alertDot) {
    const evaluated = evaluateBudgets(
      appState.budgets || [],
      appState.transactions || [],
      getCurrentMonth()
    );
    const hasAlerts = evaluated.some((b) => b.status === 'warning' || b.status === 'exceeded');
    alertDot.hidden = !hasAlerts;
  }

  document.querySelectorAll('.nav-item[data-route]').forEach((el) => {
    const isActive = el.getAttribute('data-route') === route.id;
    el.classList.toggle('active', isActive);
    if (isActive) {
      el.setAttribute('aria-current', 'page');
    } else {
      el.removeAttribute('aria-current');
    }
  });
}

function renderActivePage() {
  destroyAllCharts();

  const route = ROUTE_MAP.get(activeRouteId) || ROUTES[0];
  updateShellChrome(route);

  const mainContent = document.getElementById('main-content');
  if (!mainContent) return;

  mainContent.classList.remove('page-enter');
  void mainContent.offsetWidth;
  mainContent.classList.add('page-enter');

  route.module.render(mainContent, {
    state: appState,
    navigate,
    refresh
  });
}

export function navigate(routeId) {
  const target = ROUTE_MAP.has(routeId) ? routeId : 'dashboard';
  if (window.location.hash !== `#${target}`) {
    window.location.hash = `#${target}`;
    return;
  }
  activeRouteId = target;
  renderActivePage();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

export async function refresh() {
  try {
    await loadAppState();
    syncRealtimeSubscription();
    renderActivePage();
  } catch (err) {
    showToast(err?.message || 'Failed to refresh data', 'error');
  }
}

async function bootstrap() {
  try {
    await initStorage();
    await loadAppState();
    syncRealtimeSubscription();
    renderAppShell();

    activeRouteId = getRouteFromHash();
    renderActivePage();
    dismissLoadingScreen();

    window.addEventListener('hashchange', () => {
      activeRouteId = getRouteFromHash();
      renderActivePage();
      window.scrollTo({ top: 0, behavior: 'auto' });
    });

    onAuthStateChange(async () => {
      await refresh();
    });
  } catch (err) {
    dismissLoadingScreen();
    const root = document.getElementById('app');
    if (root) {
      root.innerHTML = `
        <div class="page-content">
          <div class="alert-banner alert-banner--danger">
            <strong>Failed to initialize RupeeOS:</strong> ${escapeHtml(err?.message || String(err))}
          </div>
        </div>
      `;
    }
  }
}

bootstrap();
