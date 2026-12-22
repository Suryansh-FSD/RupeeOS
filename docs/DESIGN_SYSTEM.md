# RupeeOS Design System — Obsidian & Lavender Fintech

## 1. Visual Identity & Aesthetic Direction

RupeeOS uses an **Obsidian & Lavender** dark-fintech design system inspired by the uploaded three-screen purple fintech reference, reimagined specifically for a **1440px laptop/desktop experience** while adapting cleanly down to `390px` mobile screens.

- **Canvas & Surfaces**: Near-black obsidian canvas (`#09080E`) layered with dark charcoal surfaces (`#12101B`, `#1A1626`, `#141120`) and frosted glassmorphism (`backdrop-filter: blur(14px)`).
- **Atmospheric Backdrop**: Non-competing `.ambient-backdrop` layer with soft purple radial orbs and subtle concentric lavender geometric rings.
- **Primary & Secondary Accents**: Lavender (`#A78BFA`, `#C4B5FD`) and rich violet gradients (`linear-gradient(135deg, #A855F7 0%, #7C3AED 48%, #4C1D95 100%)`).
- **Semantic Financial Colors**:
  - **Income / Safe**: Emerald (`#34D399`)
  - **Expense / Danger**: Soft Coral (`#FB7185`)
  - **Savings / Liquidity**: Cyan (`#38BDF8`)
  - **Warning**: Amber (`#FBBF24`)
- **Analytics Palette**: Purple (`#A855F7`), Yellow (`#FBBF24`), Pink (`#F472B6`), Cyan (`#38BDF8`), Emerald (`#34D399`), Lavender (`#C4B5FD`), Coral (`#FB7185`), Indigo (`#818CF8`).

## 2. Typography

- **UI & Headings**: `'Plus Jakarta Sans', system-ui, sans-serif`
- **Tabular Financial Numerals**: `'JetBrains Mono', ui-monospace, monospace` with `font-variant-numeric: tabular-nums; font-feature-settings: "tnum" 1;` applied to `.tabular-nums`, `.amount`, `.kpi-value`, and `time`.
- **Contrast**: Crisp white `#F8F7FC` primary text, `#D0C9E2` secondary text, and `#9D94B8` muted lavender-grey text on `#09080E` / `#12101B`.

## 3. CSS Tokens (`src/styles/tokens.css`)

All surface, ink, border, gradient, spacing (`4px` base), radius, shadow, and motion tokens are defined as CSS custom properties in `:root` inside `src/styles/tokens.css`.

## 4. Component Inventory (`src/styles/main.css` & `src/components/`)

- **App Shell**: Fixed `232px` left sidebar (`.sidebar`), `68px` sticky top header (`.app-header`) with `/` quick-search trigger, mode badge, alert bell, and `+ Add Transaction` CTA; `72px` compact sidebar at `768px–1023px`; `64px` mobile bottom navigation at `<= 767px`.
- **Hero Balance Card**: `.balance-hero-card` with violet gradient, glass action pills (`.btn-card-glass`), and tabular balance readout.
- **KPI Tiles**: `.kpi-grid` / `.kpi-card` with semantic icon badges and animated counters (`animateCounter`).
- **Charts (`src/components/charts.js`)**:
  - `renderCategoryDoughnut`: `72%` cutout, `borderRadius: 6`, `spacing: 3`, centered total spent readout, and optional split legend (`.donut-split`).
  - `renderMonthlyBarChart`: Grouped emerald vs. purple bars with rounded caps.
  - `renderDailyLineChart`: Smooth `#C084FC` curve with vertical purple gradient area fill.
  - `renderBudgetBarChart`: Horizontal limit vs. actual spent bars.
- **Modals & Toasts**: Native `<dialog class="rupee-dialog">` with `overscroll-behavior: contain` on `:modal` and `::backdrop`, light-dismiss, `Esc` handling, and `.toast-container` notifications.
- **Motion (`src/styles/motion.css`)**: GPU-composited `transform`/`opacity` animations opt-in via `@media (prefers-reduced-motion: no-preference)`.
