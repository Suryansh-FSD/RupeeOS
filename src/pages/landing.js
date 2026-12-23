import '../styles/landing.css';
import { getBrandMarkSvg, getNavIcon } from '../components/icons.js';
import { openAuthModal } from '../components/authModal.js';
import { openModal } from '../components/modal.js';

let activeCleanup = null;

const SHOWCASE_VIEWS = {
  overview: `
    <div style="display: flex; flex-direction: column; gap: 1rem;">
      <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem;">
        <div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">Monthly Overview</div>
          <div style="font-size: 1.25rem; font-weight: 700; letter-spacing: -0.02em;">Net Cashflow &amp; Budgets</div>
        </div>
        <span class="lg-illustrative-tag">Illustrative preview</span>
      </div>

      <div class="lg-kpi-row">
        <div class="lg-mini-card">
          <div class="lg-mini-label">Available Balance</div>
          <div class="lg-mini-val">₹1,48,250</div>
        </div>
        <div class="lg-mini-card">
          <div class="lg-mini-label">Monthly Income</div>
          <div class="lg-mini-val" style="color: var(--success);">₹95,000</div>
        </div>
        <div class="lg-mini-card">
          <div class="lg-mini-label">Monthly Expenses</div>
          <div class="lg-mini-val">₹38,420</div>
        </div>
      </div>

      <div class="lg-hero-mid" style="margin-bottom: 0;">
        <div class="lg-chart-box">
          <div style="display: flex; justify-content: space-between; font-size: 0.76rem; color: var(--text-muted); margin-bottom: 0.35rem;">
            <span>Budget Health</span>
            <span>62% used</span>
          </div>
          <div style="display: flex; flex-direction: column; gap: 0.65rem; margin-top: 0.6rem;">
            <div>
              <div style="display: flex; justify-content: space-between; font-size: 0.78rem; margin-bottom: 0.25rem;">
                <span>Food &amp; Dining</span>
                <span class="tabular-nums">₹6,400 / ₹10,000</span>
              </div>
              <div style="height: 6px; border-radius: 999px; background: var(--progress-track); overflow: hidden;">
                <div style="width: 64%; height: 100%; background: linear-gradient(90deg, #38BDF8, #2563EB); border-radius: 999px;"></div>
              </div>
            </div>
            <div>
              <div style="display: flex; justify-content: space-between; font-size: 0.78rem; margin-bottom: 0.25rem;">
                <span>Transport</span>
                <span class="tabular-nums">₹2,850 / ₹5,000</span>
              </div>
              <div style="height: 6px; border-radius: 999px; background: var(--progress-track); overflow: hidden;">
                <div style="width: 57%; height: 100%; background: #38BDF8; border-radius: 999px;"></div>
              </div>
            </div>
          </div>
        </div>

        <div class="lg-tx-list">
          <div class="lg-tx-item">
            <span>Metro Transit Pass</span>
            <span class="tabular-nums" style="color: var(--danger);">-₹1,200</span>
          </div>
          <div class="lg-tx-item">
            <span>Fresh Market Groceries</span>
            <span class="tabular-nums" style="color: var(--danger);">-₹2,480</span>
          </div>
          <div class="lg-tx-item">
            <span>Monthly Salary Credit</span>
            <span class="tabular-nums" style="color: var(--success);">+₹95,000</span>
          </div>
        </div>
      </div>
    </div>
  `,
  analytics: `
    <div style="display: flex; flex-direction: column; gap: 1rem;">
      <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem;">
        <div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">Visual Analytics</div>
          <div style="font-size: 1.25rem; font-weight: 700; letter-spacing: -0.02em;">4-Month Cashflow Trend</div>
        </div>
        <span class="lg-illustrative-tag">Illustrative preview</span>
      </div>

      <div class="lg-chart-box" style="padding: 1.15rem;">
        <div style="display: flex; align-items: flex-end; gap: 1.15rem; height: 140px; padding-top: 0.5rem;">
          <div class="lg-bar-group">
            <div class="lg-bar lg-bar--in" style="height: 76%; width: 14px;"></div>
            <div class="lg-bar lg-bar--out" style="height: 44%; width: 14px;"></div>
          </div>
          <div class="lg-bar-group">
            <div class="lg-bar lg-bar--in" style="height: 82%; width: 14px;"></div>
            <div class="lg-bar lg-bar--out" style="height: 52%; width: 14px;"></div>
          </div>
          <div class="lg-bar-group">
            <div class="lg-bar lg-bar--in" style="height: 78%; width: 14px;"></div>
            <div class="lg-bar lg-bar--out" style="height: 39%; width: 14px;"></div>
          </div>
          <div class="lg-bar-group">
            <div class="lg-bar lg-bar--in" style="height: 92%; width: 14px;"></div>
            <div class="lg-bar lg-bar--out" style="height: 41%; width: 14px;"></div>
          </div>
        </div>
        <div style="display: flex; justify-content: space-around; font-size: 0.74rem; color: var(--text-muted); margin-top: 0.65rem;">
          <span>Sep</span><span>Oct</span><span>Nov</span><span>Dec</span>
        </div>
      </div>

      <div style="display: flex; gap: 0.75rem; flex-wrap: wrap;">
        <div class="lg-mini-card" style="flex: 1; min-width: 140px;">
          <div class="lg-mini-label">Savings Rate</div>
          <div class="lg-mini-val" style="color: var(--accent-primary);">59.5%</div>
        </div>
        <div class="lg-mini-card" style="flex: 1; min-width: 140px;">
          <div class="lg-mini-label">Top Category</div>
          <div class="lg-mini-val" style="font-family: var(--font-sans); font-size: 0.98rem;">Housing &amp; Utilities</div>
        </div>
      </div>
    </div>
  `,
  assistant: `
    <div style="display: flex; flex-direction: column; gap: 0.9rem;">
      <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem;">
        <div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">Ruppee Agent</div>
          <div style="font-size: 1.25rem; font-weight: 700; letter-spacing: -0.02em;">AI Financial Intelligence</div>
        </div>
        <span class="lg-illustrative-tag">Context-grounded</span>
      </div>

      <div class="lg-tx-item" style="padding: 0.85rem 1rem; justify-content: flex-start;">
        <span style="color: var(--accent-primary); font-weight: 600;">You:</span>
        <span>How is my Food &amp; Dining budget tracking this month?</span>
      </div>

      <div class="lg-ai-strip" style="flex-direction: column; align-items: flex-start; gap: 0.5rem; padding: 1rem;">
        <div style="display: flex; align-items: center; gap: 0.45rem; font-weight: 600; color: var(--accent-primary);">
          ${getNavIcon('sparkles', 15)}
          <span>Ruppee Agent</span>
        </div>
        <p style="margin: 0; font-size: 0.86rem; line-height: 1.55; color: var(--text-secondary);">
          You have spent <strong>₹6,400</strong> of your <strong>₹10,000</strong> Food &amp; Dining budget (64%).
          At your current pace, you are projected to finish the month comfortably under your limit.
        </p>
      </div>

      <div style="font-size: 0.76rem; color: var(--text-muted);">
        Powered by deterministic local calculations and optional Gemini / Groq edge routing.
      </div>
    </div>
  `
};

function openLegalModal(kind) {
  const isPrivacy = kind === 'privacy';
  const title = isPrivacy ? 'Privacy Policy' : 'Terms of Service';
  const bodyHtml = isPrivacy
    ? `
      <div class="stack" style="font-size: 0.9rem; line-height: 1.65; color: var(--text-secondary);">
        <p style="margin: 0;">
          <strong>Local-First &amp; User-Controlled Storage:</strong> RupeeOS can run entirely in your browser
          using LocalStorage Demo Mode, or sync to your configured Supabase project when you sign in.
        </p>
        <p style="margin: 0;">
          <strong>Authentication &amp; Isolation:</strong> When Supabase Cloud Sync is enabled, authentication is
          handled by Supabase Auth and database access is scoped to your authenticated user ID via Postgres Row-Level Security.
        </p>
        <p style="margin: 0;">
          <strong>AI &amp; Receipt Processing:</strong> Financial context sent to the AI assistant strips personal
          identifiers such as email addresses. Receipt OCR is only invoked when you explicitly upload a receipt in Supabase mode.
        </p>
      </div>
    `
    : `
      <div class="stack" style="font-size: 0.9rem; line-height: 1.65; color: var(--text-secondary);">
        <p style="margin: 0;">
          <strong>Personal Finance Tool:</strong> RupeeOS is a personal expense tracking and budgeting application
          designed to help you organize transactions, budgets, and insights.
        </p>
        <p style="margin: 0;">
          <strong>Not Financial Advice:</strong> Analytics, projections, and AI-generated insights are for informational
          purposes only and do not constitute licensed financial, tax, or investment advice.
        </p>
        <p style="margin: 0;">
          <strong>Data Responsibility:</strong> You remain the owner of your financial records and can export your
          transactions as CSV or JSON at any time from Settings.
        </p>
      </div>
    `;

  openModal({
    title,
    contentHtml: `
      ${bodyHtml}
      <div class="dialog-footer" style="margin: var(--space-5) calc(var(--space-5) * -1) calc(var(--space-5) * -1);">
        <button type="button" class="btn btn-primary" data-action="close-legal">Close</button>
      </div>
    `,
    onMount(dialog, close) {
      dialog.querySelector('[data-action="close-legal"]')?.addEventListener('click', close);
    }
  });
}

/**
 * Renders the RupeeOS Liquid Glass Marketing Landing Page.
 * @param {HTMLElement} container
 * @param {{
 *   navigate: (routeId: string) => void,
 *   getActiveTheme: () => 'dark' | 'light',
 *   setTheme: (theme: 'dark' | 'light') => void,
 *   onAuthenticated: () => Promise<void> | void
 * }} ctx
 */
export function render(container, ctx) {
  if (typeof activeCleanup === 'function') {
    activeCleanup();
    activeCleanup = null;
  }

  const { navigate, getActiveTheme, setTheme, onAuthenticated } = ctx;
  const currentTheme = getActiveTheme();

  const handleGetStarted = () => {
    openAuthModal({
      initialTab: 'signup',
      onAuthenticated,
      onDemoMode: () => navigate('dashboard')
    });
  };

  const handleSignIn = () => {
    openAuthModal({
      initialTab: 'signin',
      onAuthenticated,
      onDemoMode: () => navigate('dashboard')
    });
  };

  container.innerHTML = `
    <div class="landing-root">
      <div class="lg-ambient" aria-hidden="true">
        <div class="lg-orb lg-orb--1"></div>
        <div class="lg-orb lg-orb--2"></div>
        <div class="lg-orb lg-orb--3"></div>
      </div>

      <!-- A. Floating Translucent Navigation -->
      <header class="lg-nav-wrap">
        <nav class="lg-nav" id="lg-navbar" aria-label="Landing navigation">
          <a href="#landing" class="lg-brand" id="lg-brand-home">
            <span class="lg-brand-mark" aria-hidden="true">${getBrandMarkSvg(18)}</span>
            <span>RupeeOS</span>
          </a>

          <div class="lg-nav-links">
            <a href="#features" class="lg-nav-link" data-scroll="features">Features</a>
            <a href="#how-it-works" class="lg-nav-link" data-scroll="how-it-works">How it works</a>
            <a href="#security" class="lg-nav-link" data-scroll="security">Security</a>
            <button type="button" class="lg-nav-link" id="lg-nav-signin">Sign in</button>
          </div>

          <div class="lg-nav-actions">
            <button
              type="button"
              class="lg-icon-btn"
              id="lg-theme-toggle"
              aria-label="${currentTheme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}"
              title="${currentTheme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}"
            >
              ${getNavIcon(currentTheme === 'light' ? 'moon' : 'sun', 16)}
            </button>
            <button type="button" class="lg-btn lg-btn--primary lg-btn--sm lg-nav-desktop-cta" id="lg-nav-get-started">
              Get Started
            </button>
            <button
              type="button"
              class="lg-icon-btn lg-mobile-toggle"
              id="lg-mobile-menu-btn"
              aria-label="Toggle navigation menu"
              aria-expanded="false"
            >
              ${getNavIcon('more-horizontal', 18)}
            </button>
          </div>
        </nav>

        <div class="lg-glass lg-mobile-drawer" id="lg-mobile-drawer" aria-label="Mobile menu">
          <a href="#features" class="lg-nav-link" data-scroll="features">Features</a>
          <a href="#how-it-works" class="lg-nav-link" data-scroll="how-it-works">How it works</a>
          <a href="#security" class="lg-nav-link" data-scroll="security">Security</a>
          <button type="button" class="lg-nav-link" style="text-align: left;" id="lg-mobile-signin">Sign in</button>
          <button type="button" class="lg-btn lg-btn--primary" style="margin-top: 0.35rem;" id="lg-mobile-get-started">
            Get Started
          </button>
        </div>
      </header>

      <main id="main-content">
        <!-- B. Hero Section -->
        <section class="lg-hero">
          <div class="lg-container lg-hero-grid">
            <div>
              <div class="lg-pill">
                <span class="lg-pill-dot" aria-hidden="true"></span>
                <span>Personal Wealth OS for Indian Rupees</span>
              </div>
              <h1 class="lg-hero-title">
                Your money.<br />
                Your clarity.<br />
                <span class="lg-hero-title-accent">Your control.</span>
              </h1>
              <p class="lg-hero-sub">
                Take control of every rupee with intelligent expense tracking, real-time insights and a smarter way to manage your finances.
              </p>
              <div class="lg-hero-ctas">
                <button type="button" class="lg-btn lg-btn--primary lg-btn--lg" id="lg-hero-get-started">
                  <span>Get Started</span>
                  ${getNavIcon('arrow-right', 16)}
                </button>
                <a href="#showcase" class="lg-btn lg-btn--glass lg-btn--lg" data-scroll="showcase">
                  <span>Explore RupeeOS</span>
                </a>
              </div>
              <p class="lg-hero-note">
                Cloud sync via Supabase Auth or instant local exploration in Demo Mode.
              </p>
            </div>

            <!-- Animated Liquid Glass Dashboard Preview -->
            <div class="lg-hero-stage">
              <div class="lg-glass lg-glass-shine lg-hero-panel lg-float-slow" data-tilt="subtle">
                <div class="lg-hero-panel-top">
                  <div style="display: flex; align-items: center; gap: 0.55rem;">
                    <span class="lg-brand-mark" style="width: 26px; height: 26px; border-radius: 8px;" aria-hidden="true">
                      ${getBrandMarkSvg(14)}
                    </span>
                    <span style="font-weight: 600; font-size: 0.88rem;">RupeeOS Dashboard</span>
                  </div>
                  <span class="lg-illustrative-tag">Illustrative preview</span>
                </div>

                <div class="lg-kpi-row">
                  <div class="lg-mini-card">
                    <div class="lg-mini-label">Net Balance</div>
                    <div class="lg-mini-val">₹1,48,250</div>
                  </div>
                  <div class="lg-mini-card">
                    <div class="lg-mini-label">Income</div>
                    <div class="lg-mini-val" style="color: var(--success);">₹95,000</div>
                  </div>
                  <div class="lg-mini-card">
                    <div class="lg-mini-label">Expenses</div>
                    <div class="lg-mini-val">₹38,420</div>
                  </div>
                </div>

                <div class="lg-hero-mid">
                  <div class="lg-chart-box">
                    <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.72rem; color: var(--text-muted);">
                      <span>Cashflow</span>
                      <svg width="86" height="22" viewBox="0 0 86 22" fill="none" aria-hidden="true">
                        <path
                          class="lg-sparkline-path"
                          d="M2 18 C 16 16, 24 8, 38 11 C 52 14, 62 4, 84 3"
                          stroke="#38BDF8"
                          stroke-width="2"
                          stroke-linecap="round"
                        />
                      </svg>
                    </div>
                    <div class="lg-bars" aria-hidden="true">
                      <div class="lg-bar-group">
                        <div class="lg-bar lg-bar--in" style="height: 70%;"></div>
                        <div class="lg-bar lg-bar--out" style="height: 45%;"></div>
                      </div>
                      <div class="lg-bar-group">
                        <div class="lg-bar lg-bar--in" style="height: 82%;"></div>
                        <div class="lg-bar lg-bar--out" style="height: 50%;"></div>
                      </div>
                      <div class="lg-bar-group">
                        <div class="lg-bar lg-bar--in" style="height: 75%;"></div>
                        <div class="lg-bar lg-bar--out" style="height: 36%;"></div>
                      </div>
                      <div class="lg-bar-group">
                        <div class="lg-bar lg-bar--in" style="height: 92%;"></div>
                        <div class="lg-bar lg-bar--out" style="height: 40%;"></div>
                      </div>
                    </div>
                  </div>

                  <div class="lg-tx-list">
                    <div class="lg-tx-item">
                      <span>Groceries</span>
                      <span class="tabular-nums">-₹2,480</span>
                    </div>
                    <div class="lg-tx-item">
                      <span>Metro Pass</span>
                      <span class="tabular-nums">-₹1,200</span>
                    </div>
                    <div class="lg-tx-item">
                      <span>Salary</span>
                      <span class="tabular-nums" style="color: var(--success);">+₹95,000</span>
                    </div>
                  </div>
                </div>

                <div class="lg-ai-strip">
                  <span style="color: var(--accent-primary); flex-shrink: 0;">${getNavIcon('sparkles', 16)}</span>
                  <span>
                    <strong>AI Insight:</strong> Savings rate is <strong>59.5%</strong> this month with all category budgets on track.
                  </span>
                </div>
              </div>

              <div class="lg-glass lg-float-badge lg-float-delayed">
                <span style="color: var(--success); display: inline-flex;">${getNavIcon('shield', 16)}</span>
                <div>
                  <div style="font-weight: 600; line-height: 1.2;">Row-Level Security</div>
                  <div style="font-size: 0.7rem; color: var(--text-muted);">Scoped to your account</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- C. Feature Showcase -->
        <section class="lg-section" id="features">
          <div class="lg-container">
            <div class="lg-section-head lg-reveal">
              <span class="lg-eyebrow">Capabilities</span>
              <h2 class="lg-section-title">Designed for effortless financial clarity.</h2>
              <p class="lg-section-desc">
                Every surface in RupeeOS brings structure to your daily transactions, budgets, receipts, and insights.
              </p>
            </div>

            <div class="lg-features-grid">
              <!-- 1. Smart Expense Tracking -->
              <article class="lg-glass lg-glass-shine lg-feature-card lg-reveal">
                <div>
                  <div class="lg-feature-icon">${getNavIcon('transactions', 20)}</div>
                  <h3 class="lg-feature-title">Smart Expense Tracking</h3>
                  <p class="lg-feature-desc">
                    Understand where every rupee goes with structured categories, instant search, and clean CSV import/export.
                  </p>
                </div>
                <div class="lg-feature-visual" aria-hidden="true">
                  <div class="lg-tx-item">
                    <span>Food &amp; Dining</span>
                    <span class="tabular-nums">-₹640</span>
                  </div>
                  <div class="lg-tx-item">
                    <span>Utilities &amp; Fiber</span>
                    <span class="tabular-nums">-₹1,199</span>
                  </div>
                </div>
              </article>

              <!-- 2. AI Financial Intelligence -->
              <article class="lg-glass lg-glass-shine lg-feature-card lg-reveal">
                <div>
                  <div class="lg-feature-icon">${getNavIcon('assistant', 20)}</div>
                  <h3 class="lg-feature-title">AI Financial Intelligence</h3>
                  <p class="lg-feature-desc">
                    Get meaningful insights into your spending with Ruppee Agent, grounded in your real verified totals.
                  </p>
                </div>
                <div class="lg-feature-visual" aria-hidden="true">
                  <div class="lg-ai-strip" style="font-size: 0.76rem; padding: 0.65rem 0.75rem;">
                    <span>${getNavIcon('sparkles', 14)}</span>
                    <span>Top spend category this month: Housing &amp; Utilities.</span>
                  </div>
                </div>
              </article>

              <!-- 3. Visual Analytics -->
              <article class="lg-glass lg-glass-shine lg-feature-card lg-reveal">
                <div>
                  <div class="lg-feature-icon">${getNavIcon('reports', 20)}</div>
                  <h3 class="lg-feature-title">Visual Analytics</h3>
                  <p class="lg-feature-desc">
                    Understand your financial patterns through interactive Chart.js cashflow trends and category breakdowns.
                  </p>
                </div>
                <div class="lg-feature-visual" aria-hidden="true">
                  <div style="display: flex; align-items: flex-end; gap: 0.5rem; height: 64px; padding-inline: 0.5rem;">
                    <div class="lg-bar lg-bar--in" style="height: 55%; flex: 1;"></div>
                    <div class="lg-bar lg-bar--out" style="height: 38%; flex: 1;"></div>
                    <div class="lg-bar lg-bar--in" style="height: 82%; flex: 1;"></div>
                    <div class="lg-bar lg-bar--out" style="height: 46%; flex: 1;"></div>
                    <div class="lg-bar lg-bar--in" style="height: 94%; flex: 1;"></div>
                  </div>
                </div>
              </article>

              <!-- 4. Receipt Intelligence -->
              <article class="lg-glass lg-glass-shine lg-feature-card lg-reveal">
                <div>
                  <div class="lg-feature-icon">${getNavIcon('search', 20)}</div>
                  <h3 class="lg-feature-title">Receipt Intelligence</h3>
                  <p class="lg-feature-desc">
                    Extract transaction information from uploaded receipts via Supabase Edge Functions into structured fields.
                  </p>
                </div>
                <div class="lg-feature-visual lg-receipt-box" aria-hidden="true">
                  <div class="lg-scan-beam"></div>
                  <div style="display: flex; justify-content: space-between; font-size: 0.76rem;">
                    <span style="color: var(--text-muted);">Merchant</span>
                    <span style="font-weight: 600;">Extracted</span>
                  </div>
                  <div style="display: flex; justify-content: space-between; font-size: 0.76rem;">
                    <span style="color: var(--text-muted);">Amount &amp; Date</span>
                    <span class="tabular-nums" style="color: var(--accent-primary);">Verified</span>
                  </div>
                </div>
              </article>

              <!-- 5. Multi-Currency Support -->
              <article class="lg-glass lg-glass-shine lg-feature-card lg-reveal">
                <div>
                  <div class="lg-feature-icon">${getNavIcon('trending-up', 20)}</div>
                  <h3 class="lg-feature-title">Multi-Currency Support</h3>
                  <p class="lg-feature-desc">
                    View supported INR reference rates and conversions for USD, EUR, and GBP powered by the Frankfurter ECB API.
                  </p>
                </div>
                <div class="lg-feature-visual" aria-hidden="true">
                  <div style="display: flex; justify-content: space-between; font-size: 0.78rem;">
                    <span>INR → USD / EUR / GBP</span>
                    <span style="color: var(--accent-primary); font-family: var(--font-mono);">ECB Live</span>
                  </div>
                  <div style="font-size: 0.74rem; color: var(--text-muted);">
                    Real-time reference rates without fabricated estimates.
                  </div>
                </div>
              </article>

              <!-- 6. Secure Financial Data -->
              <article class="lg-glass lg-glass-shine lg-feature-card lg-reveal" id="security">
                <div>
                  <div class="lg-feature-icon">${getNavIcon('shield', 20)}</div>
                  <h3 class="lg-feature-title">Secure Financial Data</h3>
                  <p class="lg-feature-desc">
                    Built on Supabase Auth and Postgres Row-Level Security so only your authenticated session can access your records and private receipts.
                  </p>
                </div>
                <div class="lg-feature-visual" aria-hidden="true">
                  <div class="lg-tx-item">
                    <span>Auth &amp; Recovery</span>
                    <span style="color: var(--success);">Supabase Auth</span>
                  </div>
                  <div class="lg-tx-item">
                    <span>Data Isolation</span>
                    <span style="color: var(--accent-primary);">Postgres RLS</span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        <!-- D. Interactive Product Showcase -->
        <section class="lg-section" id="showcase">
          <div class="lg-container">
            <div class="lg-section-head lg-reveal">
              <span class="lg-eyebrow">Interactive Preview</span>
              <h2 class="lg-section-title">Calm, focused workspace for every decision.</h2>
              <p class="lg-section-desc">
                Switch between views below to explore how RupeeOS organizes your daily overview, analytics, and AI assistant.
              </p>
            </div>

            <div class="lg-glass lg-glass-shine lg-showcase-frame lg-reveal" id="lg-showcase-frame">
              <div class="lg-window-bar">
                <div style="display: flex; align-items: center; gap: 0.85rem;">
                  <div class="lg-window-dots" aria-hidden="true">
                    <span class="lg-window-dot"></span>
                    <span class="lg-window-dot"></span>
                    <span class="lg-window-dot"></span>
                  </div>
                  <span style="font-size: 0.82rem; font-weight: 600; color: var(--text-secondary);">RupeeOS Workspace</span>
                </div>

                <div class="lg-showcase-tabs" role="tablist" aria-label="Product preview views">
                  <button type="button" class="lg-showcase-tab is-active" role="tab" aria-selected="true" data-view="overview">
                    Overview
                  </button>
                  <button type="button" class="lg-showcase-tab" role="tab" aria-selected="false" data-view="analytics">
                    Analytics
                  </button>
                  <button type="button" class="lg-showcase-tab" role="tab" aria-selected="false" data-view="assistant">
                    AI Assistant
                  </button>
                </div>

                <button type="button" class="lg-btn lg-btn--glass lg-btn--sm" id="lg-open-live-app">
                  <span>Open Live App</span>
                  ${getNavIcon('arrow-up-right', 14)}
                </button>
              </div>

              <div class="lg-showcase-body">
                <aside class="lg-showcase-sidebar" aria-hidden="true">
                  <div class="lg-side-pill is-active" data-side-view="overview">
                    ${getNavIcon('dashboard', 15)}
                    <span>Dashboard</span>
                  </div>
                  <div class="lg-side-pill" data-side-view="analytics">
                    ${getNavIcon('reports', 15)}
                    <span>Reports</span>
                  </div>
                  <div class="lg-side-pill" data-side-view="assistant">
                    ${getNavIcon('assistant', 15)}
                    <span>AI Assistant</span>
                  </div>
                </aside>

                <div class="lg-showcase-main" id="lg-showcase-content">
                  ${SHOWCASE_VIEWS.overview}
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- E. How It Works -->
        <section class="lg-section" id="how-it-works">
          <div class="lg-container">
            <div class="lg-section-head lg-reveal">
              <span class="lg-eyebrow">How It Works</span>
              <h2 class="lg-section-title">Clarity in three simple steps.</h2>
              <p class="lg-section-desc">
                Start in seconds with your email or Google account, or explore the full workspace locally.
              </p>
            </div>

            <div class="lg-steps-grid">
              <div class="lg-glass lg-glass-shine lg-step-card lg-reveal">
                <div class="lg-step-num">01</div>
                <h3 class="lg-feature-title">Create your RupeeOS account.</h3>
                <p class="lg-feature-desc">
                  Sign up with email or Google via Supabase Auth to sync your financial workspace securely across sessions.
                </p>
              </div>

              <div class="lg-glass lg-glass-shine lg-step-card lg-reveal">
                <div class="lg-step-num">02</div>
                <h3 class="lg-feature-title">Organize and track your finances.</h3>
                <p class="lg-feature-desc">
                  Record income and expenses in INR, configure monthly category budgets, and scan receipts in one place.
                </p>
              </div>

              <div class="lg-glass lg-glass-shine lg-step-card lg-reveal">
                <div class="lg-step-num">03</div>
                <h3 class="lg-feature-title">Understand your money with intelligent insights.</h3>
                <p class="lg-feature-desc">
                  Spot cashflow trends, monitor budget thresholds, and ask Ruppee Agent questions about your real numbers.
                </p>
              </div>
            </div>
          </div>
        </section>

        <!-- F. Final CTA -->
        <section class="lg-section">
          <div class="lg-container">
            <div class="lg-glass lg-glass-shine lg-cta-box lg-reveal">
              <h2 class="lg-cta-title">Make every rupee count.</h2>
              <p class="lg-section-desc" style="max-width: 460px; margin: 0 auto 2rem;">
                Your financial picture deserves more clarity.
              </p>
              <button type="button" class="lg-btn lg-btn--primary lg-btn--lg" id="lg-final-cta">
                <span>Start with RupeeOS</span>
                ${getNavIcon('arrow-right', 16)}
              </button>
            </div>
          </div>
        </section>
      </main>

      <!-- G. Footer -->
      <footer class="lg-footer">
        <div class="lg-container lg-footer-inner">
          <div style="display: flex; align-items: center; gap: 0.65rem;">
            <span class="lg-brand-mark" style="width: 28px; height: 28px; border-radius: 8px;" aria-hidden="true">
              ${getBrandMarkSvg(15)}
            </span>
            <span style="font-weight: 700; letter-spacing: -0.02em;">RupeeOS</span>
          </div>

          <div class="lg-footer-links">
            <a href="#features" class="lg-footer-link" data-scroll="features">Features</a>
            <a href="#security" class="lg-footer-link" data-scroll="security">Security</a>
            <button type="button" class="lg-footer-link" id="lg-footer-signin">Sign in</button>
            <button type="button" class="lg-footer-link" id="lg-footer-privacy">Privacy Policy</button>
            <button type="button" class="lg-footer-link" id="lg-footer-terms">Terms of Service</button>
          </div>
        </div>
      </footer>
    </div>
  `;

  // Auth & CTA bindings
  container.querySelector('#lg-nav-get-started')?.addEventListener('click', handleGetStarted);
  container.querySelector('#lg-mobile-get-started')?.addEventListener('click', handleGetStarted);
  container.querySelector('#lg-hero-get-started')?.addEventListener('click', handleGetStarted);
  container.querySelector('#lg-final-cta')?.addEventListener('click', handleGetStarted);

  container.querySelector('#lg-nav-signin')?.addEventListener('click', handleSignIn);
  container.querySelector('#lg-mobile-signin')?.addEventListener('click', handleSignIn);
  container.querySelector('#lg-footer-signin')?.addEventListener('click', handleSignIn);

  container.querySelector('#lg-open-live-app')?.addEventListener('click', () => navigate('dashboard'));
  container.querySelector('#lg-footer-privacy')?.addEventListener('click', () => openLegalModal('privacy'));
  container.querySelector('#lg-footer-terms')?.addEventListener('click', () => openLegalModal('terms'));

  // Theme toggle
  const themeBtn = container.querySelector('#lg-theme-toggle');
  themeBtn?.addEventListener('click', () => {
    const next = getActiveTheme() === 'dark' ? 'light' : 'dark';
    setTheme(next);
  });

  // Mobile menu toggle
  const mobileBtn = container.querySelector('#lg-mobile-menu-btn');
  const mobileDrawer = container.querySelector('#lg-mobile-drawer');
  mobileBtn?.addEventListener('click', () => {
    const isOpen = mobileDrawer?.classList.toggle('is-open');
    mobileBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  // Smooth scroll for in-page anchors (does not override hash routing)
  container.querySelectorAll('[data-scroll]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = link.getAttribute('data-scroll');
      const targetEl = targetId ? document.getElementById(targetId) : null;
      if (mobileDrawer?.classList.contains('is-open')) {
        mobileDrawer.classList.remove('is-open');
        mobileBtn?.setAttribute('aria-expanded', 'false');
      }
      targetEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  // Interactive Product Showcase tabs
  const showcaseContent = container.querySelector('#lg-showcase-content');
  const tabs = container.querySelectorAll('.lg-showcase-tab');
  const sidePills = container.querySelectorAll('[data-side-view]');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const view = tab.getAttribute('data-view');
      if (!view || !SHOWCASE_VIEWS[view] || !showcaseContent) return;
      tabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      sidePills.forEach((p) => {
        p.classList.toggle('is-active', p.getAttribute('data-side-view') === view);
      });
      showcaseContent.innerHTML = SHOWCASE_VIEWS[view];
    });
  });

  // Scroll navbar transition
  const navbar = container.querySelector('#lg-navbar');
  const onScroll = () => {
    if (!navbar) return;
    navbar.classList.toggle('lg-nav--scrolled', window.scrollY > 28);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Scroll reveal via IntersectionObserver
  const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  let observer = null;
  const revealEls = container.querySelectorAll('.lg-reveal');
  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // Cursor-responsive specular reflection & subtle tilt (pointer: fine & no reduced motion)
  const canHover = window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches;
  const shineCards = container.querySelectorAll('.lg-glass-shine');
  const showcaseFrame = container.querySelector('#lg-showcase-frame');
  const listeners = [];

  if (!prefersReducedMotion && canHover) {
    shineCards.forEach((card) => {
      let rafId = null;
      const onMove = (e) => {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = null;
          const rect = card.getBoundingClientRect();
          const x = ((e.clientX - rect.left) / rect.width) * 100;
          const y = ((e.clientY - rect.top) / rect.height) * 100;
          card.style.setProperty('--mx', `${x.toFixed(1)}%`);
          card.style.setProperty('--my', `${y.toFixed(1)}%`);
        });
      };
      card.addEventListener('mousemove', onMove, { passive: true });
      listeners.push(() => card.removeEventListener('mousemove', onMove));
    });

    if (showcaseFrame) {
      let tiltRaf = null;
      const onTiltMove = (e) => {
        if (tiltRaf) return;
        tiltRaf = requestAnimationFrame(() => {
          tiltRaf = null;
          const rect = showcaseFrame.getBoundingClientRect();
          const nx = (e.clientX - rect.left) / rect.width - 0.5;
          const ny = (e.clientY - rect.top) / rect.height - 0.5;
          showcaseFrame.style.transform = `perspective(1200px) rotateX(${(-ny * 2.5).toFixed(2)}deg) rotateY(${(nx * 2.5).toFixed(2)}deg)`;
        });
      };
      const onTiltLeave = () => {
        showcaseFrame.style.transform = '';
      };
      showcaseFrame.addEventListener('mousemove', onTiltMove, { passive: true });
      showcaseFrame.addEventListener('mouseleave', onTiltLeave, { passive: true });
      listeners.push(() => {
        showcaseFrame.removeEventListener('mousemove', onTiltMove);
        showcaseFrame.removeEventListener('mouseleave', onTiltLeave);
      });
    }
  }

  activeCleanup = () => {
    window.removeEventListener('scroll', onScroll);
    observer?.disconnect();
    listeners.forEach((fn) => fn());
  };

  return activeCleanup;
}
