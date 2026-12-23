import '@fontsource/google-sans/400.css';
import '@fontsource/google-sans/500.css';
import '@fontsource/google-sans/600.css';
import '@fontsource/google-sans/700.css';
import './styles/motion.css';
import './styles/glass-components.css';
import { escapeHtml, getCurrentMonth } from './utils/formatters.js';
import { evaluateBudgets } from './utils/finance.js';
import {
  getBudgets,
  getCategories,
  getSettings,
  getTransactions,
  initStorage,
  saveSettings,
  subscribeToRealtimeChanges
} from './services/storageService.js';
import { getSession, onAuthStateChange, signOut } from './services/authService.js';
import { isSupabaseConfigured } from './services/supabaseClient.js';
import { showToast } from './components/toast.js';
import { destroyAllCharts } from './components/charts.js';
import { getBrandMarkSvg, getNavIcon } from './components/icons.js';
import { openPasswordRecoveryModal } from './components/authModal.js';
import { dismissLoadingScreen } from './utils/motion.js';

import * as landingPage from './pages/landing.js';
import * as authPage from './pages/auth.js';
import * as dashboardPage from './pages/dashboard.js';
import * as transactionsPage from './pages/transactions.js';
import * as budgetsPage from './pages/budgets.js';
import * as categoriesPage from './pages/categories.js';
import * as reportsPage from './pages/reports.js';
import * as assistantPage from './pages/assistant.js';
import * as settingsPage from './pages/settings.js';

const GENERAL_ROUTES = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', title: 'Dashboard', module: dashboardPage },
  { id: 'transactions', label: 'Transactions', icon: 'transactions', title: 'Transactions', module: transactionsPage },
  { id: 'budgets', label: 'Budgets', icon: 'budgets', title: 'Budgets', module: budgetsPage },
  { id: 'categories', label: 'Categories', icon: 'categories', title: 'Categories', module: categoriesPage },
  { id: 'reports', label: 'Reports', icon: 'reports', title: 'Reports', module: reportsPage },
  { id: 'settings', label: 'Settings', icon: 'settings', title: 'Settings', module: settingsPage }
];

const ASSISTANT_ROUTE = {
  id: 'assistant',
  label: 'AI Assistant',
  icon: 'assistant',
  title: 'AI Assistant',
  module: assistantPage
};

const ROUTES = [...GENERAL_ROUTES, ASSISTANT_ROUTE];
const ROUTE_MAP = new Map(ROUTES.map((r) => [r.id, r]));

const appState = {
  transactions: [],
  categories: [],
  budgets: [],
  settings: {},
  user: null
};

const THEME_STORAGE_KEY = 'rupeeos_theme';

let activeRouteId = 'landing';
let shellMounted = false;
let cleanupLanding = null;
let unsubscribeRealtime = null;
let realtimeActiveKey = null;

export function getActiveTheme() {
  return 'dark';
}

export function setTheme() {
  document.documentElement.setAttribute('data-theme', 'dark');
}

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
  if (!raw || raw === 'landing' || raw === 'home') {
    return 'landing';
  }
  if (raw === 'auth' || raw === 'signin' || raw === 'signup') {
    return raw;
  }
  return ROUTE_MAP.has(raw) ? raw : 'landing';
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

  const generalNavHtml = GENERAL_ROUTES.map(
    (r) => `
      <a href="#${r.id}" class="nav-item" data-route="${r.id}">
        <span class="nav-icon" aria-hidden="true">${getNavIcon(r.icon, 17)}</span>
        <span class="nav-label">${escapeHtml(r.label)}</span>
      </a>
    `
  ).join('');

  const bottomNavHtml = ROUTES.map(
    (r) => `
      <a href="#${r.id}" class="nav-item" data-route="${r.id}">
        <span class="nav-icon" aria-hidden="true">${getNavIcon(r.icon, 17)}</span>
        <span class="nav-label">${escapeHtml(r.id === 'assistant' ? 'AI' : r.label)}</span>
      </a>
    `
  ).join('');

  root.innerHTML = `
    <a href="#main-content" class="skip-link">Skip to main content</a>
    <div class="app-shell">
      <aside class="sidebar" aria-label="Primary navigation">
        <a href="#home" class="sidebar-brand" data-route="home" title="RupeeOS Home">
          <span class="brand-mark-svg" aria-hidden="true">${getBrandMarkSvg(22)}</span>
          <span class="brand-name">RupeeOS</span>
        </a>

        <div class="sidebar-section-label">General</div>
        <nav class="sidebar-nav">
          ${generalNavHtml}
        </nav>

        <div class="sidebar-divider" aria-hidden="true"></div>

        <a href="#assistant" class="nav-item nav-item--assistant" data-route="assistant">
          <span class="nav-icon" aria-hidden="true">${getNavIcon('assistant', 17)}</span>
          <span class="nav-label">AI Assistant</span>
          <span class="beta-badge">Beta</span>
        </a>

        <div class="sidebar-divider" aria-hidden="true"></div>

        <div class="sidebar-footer">
          <div class="sidebar-section-label" style="padding-inline: var(--space-2); margin-bottom: var(--space-2);">Profile</div>
          <a href="#settings" class="sidebar-profile-row" data-route="settings">
            <span id="sidebar-user-avatar" class="profile-avatar" aria-hidden="true">SD</span>
            <span id="sidebar-user-name" class="profile-name">Suryansh Dixit</span>
            <span class="profile-chevron" aria-hidden="true">${getNavIcon('chevron-down', 14)}</span>
          </a>
          <button type="button" class="nav-item sidebar-signout-btn" id="sidebar-signout-btn">
            <span class="nav-icon" aria-hidden="true">${getNavIcon('log-out', 17)}</span>
            <span class="nav-label">Sign Out</span>
          </button>
        </div>
      </aside>

      <div class="app-main">
        <header class="app-header">
          <div class="header-search-wrap">
            <span class="header-search-icon" aria-hidden="true">${getNavIcon('search', 16)}</span>
            <label for="header-global-search" class="visually-hidden">Search transactions, categories</label>
            <input
              id="header-global-search"
              type="search"
              class="header-search-input"
              placeholder="Search transactions, categories..."
              autocomplete="off"
            />
          </div>

          <div class="header-actions">
            <button
              type="button"
              class="header-circle-btn"
              id="header-alerts-btn"
              aria-label="Budget notifications"
            >
              ${getNavIcon('bell', 17)}
              <span id="header-alert-dot" class="alert-dot" hidden></span>
            </button>

            <a href="#settings" class="header-profile-pill" data-route="settings">
              <span id="header-user-avatar" class="profile-avatar" aria-hidden="true">SD</span>
              <span id="header-user-name" class="header-profile-name">Suryansh Dixit</span>
              <span class="profile-chevron" aria-hidden="true">${getNavIcon('chevron-down', 14)}</span>
            </a>
          </div>
        </header>

        <main id="main-content" class="page-content" tabindex="-1"></main>
      </div>

      <nav class="bottom-nav" aria-label="Mobile navigation">
        ${bottomNavHtml}
      </nav>
    </div>
  `;

  document.getElementById('header-alerts-btn')?.addEventListener('click', () => {
    navigate('budgets');
  });

  const globalSearch = document.getElementById('header-global-search');
  globalSearch?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      navigate('transactions');
      requestAnimationFrame(() => {
        const txSearch = document.getElementById('tx-search-input');
        if (txSearch) {
          txSearch.value = globalSearch.value;
          txSearch.dispatchEvent(new Event('input', { bubbles: true }));
          txSearch.focus();
        }
      });
    }
  });

  document.getElementById('sidebar-signout-btn')?.addEventListener('click', async () => {
    if (isSupabaseSyncActive()) {
      await signOut();
      await saveSettings({ mode: 'demo' });
      showToast('Signed out of Supabase Sync', 'info');
      await refresh();
    } else {
      navigate('settings');
    }
  });

  root.querySelectorAll('[data-route]').forEach((link) => {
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
  document.title = `${route.title} — RupeeOS`;

  const userName = appState.settings?.name || 'Suryansh Dixit';
  const initials = getInitials(userName);

  ['sidebar-user-name', 'header-user-name'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = userName;
  });

  ['sidebar-user-avatar', 'header-user-avatar'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = initials;
  });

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

function renderCurrentView() {
  const root = document.getElementById('app');
  if (!root) return;

  if (activeRouteId === 'landing') {
    destroyAllCharts();
    shellMounted = false;
    document.title = 'RupeeOS — Your Money. Your Clarity. Your Control.';
    if (typeof cleanupLanding === 'function') {
      cleanupLanding();
      cleanupLanding = null;
    }
    cleanupLanding = landingPage.render(root, {
      navigate,
      getActiveTheme,
      setTheme,
      onAuthenticated: async () => {
        await loadAppState();
        syncRealtimeSubscription();
        navigate('dashboard');
      }
    });
    return;
  }

  if (activeRouteId === 'auth' || activeRouteId === 'signin' || activeRouteId === 'signup') {
    destroyAllCharts();
    shellMounted = false;
    document.title = activeRouteId === 'signup' ? 'Create Account — RupeeOS' : 'Sign In — RupeeOS';
    if (typeof cleanupLanding === 'function') {
      cleanupLanding();
      cleanupLanding = null;
    }
    cleanupLanding = authPage.render(root, {
      initialTab: activeRouteId === 'signup' ? 'signup' : 'signin',
      navigate,
      onAuthenticated: async () => {
        await loadAppState();
        syncRealtimeSubscription();
        navigate('dashboard');
      }
    });
    return;
  }

  if (typeof cleanupLanding === 'function') {
    cleanupLanding();
    cleanupLanding = null;
  }

  if (!shellMounted) {
    renderAppShell();
    shellMounted = true;
  }
  renderActivePage();
}

export function navigate(routeId) {
  const publicRoutes = new Set(['landing', 'auth', 'signin', 'signup']);
  const target = publicRoutes.has(routeId) ? routeId : ROUTE_MAP.has(routeId) ? routeId : 'dashboard';
  if (target === 'landing') {
    if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    activeRouteId = 'landing';
    renderCurrentView();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }
  const targetHash = `#${target}`;
  if (window.location.hash !== targetHash) {
    window.location.hash = targetHash;
    return;
  }
  activeRouteId = target;
  renderCurrentView();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

export async function refresh() {
  try {
    await loadAppState();
    syncRealtimeSubscription();
    if (activeRouteId !== 'landing' && activeRouteId !== 'auth' && activeRouteId !== 'signin' && activeRouteId !== 'signup') {
      renderActivePage();
    }
  } catch (err) {
    showToast(err?.message || 'Failed to refresh data', 'error');
  }
}

async function bootstrap() {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const oauthError =
      searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error');
    const isOAuthCallback =
      searchParams.has('code') ||
      hashParams.has('access_token') ||
      hashParams.has('refresh_token');

    await initStorage();
    await loadAppState();
    syncRealtimeSubscription();

    if (oauthError) {
      showToast(oauthError, 'error');
    } else if (isOAuthCallback && appState.user) {
      await saveSettings({ mode: 'supabase', email: appState.user.email || '' });
      if (window.location.search) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      activeRouteId = 'dashboard';
      window.location.hash = '#dashboard';
    } else {
      activeRouteId = getRouteFromHash();
    }

    renderCurrentView();
    dismissLoadingScreen();

    window.addEventListener('hashchange', () => {
      activeRouteId = getRouteFromHash();
      renderCurrentView();
      window.scrollTo({ top: 0, behavior: 'auto' });
    });

    onAuthStateChange(async (event, user) => {
      if (event === 'PASSWORD_RECOVERY') {
        openPasswordRecoveryModal(async () => {
          await refresh();
          navigate('dashboard');
        });
        return;
      }
      if (
        event === 'SIGNED_IN' &&
        user &&
        (activeRouteId === 'landing' || activeRouteId === 'auth' || activeRouteId === 'signin' || activeRouteId === 'signup')
      ) {
        await saveSettings({ mode: 'supabase', email: user.email || '' });
        await loadAppState();
        syncRealtimeSubscription();
        navigate('dashboard');
        return;
      }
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
