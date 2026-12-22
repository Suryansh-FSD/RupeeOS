# RupeeOS — Personal Expense Tracker Architecture & Specification

**Project:** RupeeOS — Personal Expense Tracker  
**Institution:** ABES Engineering College, Ghaziabad (B.Tech CSE-DS Web Development Mini Project)  
**Author:** Suryansh Dixit  
**Tech Stack:** HTML5, CSS3, Vanilla JavaScript (ES Modules), Vite, Chart.js, Supabase (PostgreSQL + Auth) with `localStorage` Demo Fallback

---

## 1. Functional & Non-Functional Requirements

### 1.1 Functional Requirements
1. **Dual Persistence Mode (`demo` vs `supabase`)**
   - Works immediately out of the box in `demo` mode using `localStorage` pre-seeded with realistic Indian student/young-professional sample data.
   - Supports optional cloud sync and authentication via Supabase (`supabase` mode) when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured.
2. **Transaction Management (CRUD)**
   - Create, read, update, and delete `income` and `expense` transactions.
   - Search by title/notes, filter by type (`all` | `income` | `expense`), category, and month/date range, and sort by date or amount.
3. **Monthly Budget Planning & Threshold Alerts**
   - Set monthly spending limits (`YYYY-MM`) per category and an `'Overall'` monthly budget (falls back to sum of category budgets if `'Overall'` is not explicitly set).
   - Visual progress bars with status thresholds:
     - **Safe:** `< 80%` used (emerald/green)
     - **Warning:** `80% – 99.9%` used (amber/yellow)
     - **Exceeded:** `>= 100%` used (red/coral)
4. **Category Management**
   - Pre-configured default categories (8 expense + 3 income).
   - Create, edit, and delete custom categories with custom color and icon/emoji.
   - Protect default categories from deletion or safely reassign orphaned transactions to `'Other'`.
5. **Analytics, Reports & CSV Import/Export**
   - Interactive Chart.js visualizations: Category Doughnut/Pie, Monthly Income vs. Expense Bar, and Daily Spending Trend Line.
   - Export filtered/all transactions to RFC-4180 compliant CSV.
   - Import CSV files with header validation, row-level error reporting, and duplicate prevention.
6. **Smart Insights & Settings**
   - Rule-based local financial insights (top spending category, savings rate vs. `monthlySavingsGoal`, budget burn-rate warnings).
   - Optional external `aiEndpoint` or `n8nWebhookUrl` trigger for extended insights/automation.
   - Profile & preferences management, demo data reset, and mode switching.

### 1.2 Non-Functional Requirements
- **Beginner-Friendly & Maintainable:** Pure Vanilla JS ES Modules (`type="module"`), zero heavy framework lock-in, clean separation of `utils/`, `services/`, `components/`, and `pages/`.
- **Localization:** Indian Rupee (`₹`, `INR`) formatted using `Intl.NumberFormat('en-IN')` (e.g., `₹1,24,500.00`). Dates stored in ISO `YYYY-MM-DD` and displayed in `en-IN` readable format.
- **Responsive & Accessible UI:** Mobile-first CSS Grid/Flexbox layout (collapsible/fixed sidebar on desktop, bottom navigation bar on mobile), semantic HTML5, keyboard-accessible modals, ARIA labels, and WCAG AA color contrast.
- **Security:** All user-supplied strings escaped before DOM insertion (`escapeHtml`) to prevent XSS; Supabase tables protected with Row-Level Security (`auth.uid() = user_id`); secrets kept in `.env` (never committed).
- **Performance:** Fast Vite HMR and production bundle; instant client-side filtering and chart updates (`< 50ms` for typical personal datasets).

---

## 2. Core User Journeys

1. **First-Time Visitor (Demo Mode with Sample Data)**
   - User opens RupeeOS → `storageService.init()` detects first visit (`rupeeos_seeded` not set) → seeds 15–20 realistic INR transactions (hostel/rent, mess/food, metro, books, freelance/allowance), default categories, and current-month budgets.
   - Dashboard renders immediately with Total Balance, Monthly Income, Monthly Expense, Savings Rate KPIs, active budget alerts, and Chart.js visualizations.
2. **Daily Expense Logging (Transaction CRUD)**
   - User clicks **"+ Add Transaction"** (header CTA or Transactions page) → `modal.js` opens transaction form → `validators.js` validates amount (`> 0`), title, category, and date → `storageService.saveTransaction()` persists record → `toast.js` confirms `"Transaction added"` → active page re-renders KPIs and charts.
3. **Monthly Budget Planning & Threshold Warnings**
   - User navigates to **Budgets** → selects month (`YYYY-MM`) → sets/updates category limits or `'Overall'` budget → `finance.js` computes spent vs. limit → UI displays progress bars and surfaces warning/exceeded banners on both Budgets and Dashboard when usage hits `>= 80%` or `>= 100%`.
4. **Category Management**
   - User navigates to **Categories** → views default and custom categories with transaction counts → adds a custom category (name, type, color, icon) or edits an existing one. Deleting a custom category prompts confirmation and reassigns affected transactions to `'Other'`.
5. **Reports & CSV Import/Export**
   - User navigates to **Reports** → selects date range/month → views spending breakdown, savings summary, and rule-based insights → clicks **Export CSV** to download `.csv` or **Import CSV** to upload a bank/UPI statement CSV, preview valid/invalid rows, and merge into storage.
6. **Settings & Supabase vs. LocalStorage Mode**
   - User navigates to **Settings** → edits profile name, `monthlySavingsGoal`, or optional `aiEndpoint` / `n8nWebhookUrl`.
   - If Supabase env vars are present, user can sign up / sign in via `authService.js` and switch `mode` from `'demo'` to `'supabase'` (with option to migrate local demo data or load cloud data). User can also reset demo data or clear local storage.

---

## 3. Shared Data Contracts & Module Architecture

### 3.1 File Tree
```text
Rupee OS/
├── index.html
├── package.json
├── vite.config.js
├── .env.example
├── .gitignore
├── README.md
├── docs/
│   └── ARCHITECTURE.md
├── supabase/
│   └── schema.sql
├── src/
│   ├── main.js
│   ├── styles/
│   │   ├── tokens.css
│   │   └── main.css
│   ├── utils/
│   │   ├── formatters.js
│   │   ├── validators.js
│   │   └── finance.js
│   ├── services/
│   │   ├── supabaseClient.js
│   │   ├── authService.js
│   │   ├── storageService.js
│   │   └── insightsService.js
│   ├── components/
│   │   ├── charts.js
│   │   ├── modal.js
│   │   └── toast.js
│   └── pages/
│       ├── dashboard.js
│       ├── transactions.js
│       ├── budgets.js
│       ├── categories.js
│       ├── reports.js
│       └── settings.js
└── tests/
    ├── finance.test.js
    ├── validators.test.js
    └── formatters.test.js
```

### 3.2 Exact Data Schemas

#### Transaction
```js
/**
 * @typedef {Object} Transaction
 * @property {string} id          - UUID or unique string (e.g. crypto.randomUUID())
 * @property {string} title       - Short description (1–80 chars)
 * @property {number} amount      - Positive number in INR (> 0)
 * @property {'income'|'expense'} type
 * @property {string} category    - Category name (matches Category.name)
 * @property {string} date        - ISO date string 'YYYY-MM-DD'
 * @property {string} notes       - Optional notes (default '')
 * @property {string} createdAt   - ISO timestamp
 * @property {string} updatedAt   - ISO timestamp
 */
```

#### Category
```js
/**
 * @typedef {Object} Category
 * @property {string} id          - Unique slug/UUID (e.g. 'cat_food')
 * @property {string} name        - Display name (unique, e.g. 'Food')
 * @property {'expense'|'income'|'both'} type
 * @property {string} color       - Hex color (e.g. '#f97316')
 * @property {string} icon        - Emoji or short icon token (e.g. '🍔')
 * @property {boolean} isDefault  - true for built-in categories
 */
```
**Default Categories (Seeded):**
- **Expense (8):** `Food`, `Travel`, `Shopping`, `Education`, `Entertainment`, `Bills`, `Health`, `Other`
- **Income (3):** `Salary`, `Allowance`, `Freelance` (plus `Other` can support `'both'` or income fallback)

#### Budget
```js
/**
 * @typedef {Object} Budget
 * @property {string} id          - Unique ID (e.g. 'bgt_2026-12_Food')
 * @property {string} month       - 'YYYY-MM'
 * @property {string} category    - Category name or 'Overall'
 * @property {number} limit       - Monthly limit in INR (> 0)
 */
```
*Note:* If an explicit `'Overall'` budget record exists for `month`, use its `limit`; otherwise, compute the effective overall budget as the sum of all category budgets for that `month`.

#### Profile / Settings
```js
/**
 * @typedef {Object} Settings
 * @property {string} name                - User display name (default: 'Suryansh Dixit')
 * @property {string} email               - User email (default: '')
 * @property {'INR'} currency             - Fixed 'INR'
 * @property {number} monthlySavingsGoal  - Target monthly savings in INR (default: 5000)
 * @property {string} aiEndpoint          - Optional AI insights API URL (default: '')
 * @property {string} n8nWebhookUrl       - Optional n8n webhook URL (default: '')
 * @property {'demo'|'supabase'} mode     - Active persistence mode (default: 'demo')
 */
```

#### LocalStorage Keys (`demo` mode & local cache)
- `rupeeos_transactions` → `Transaction[]`
- `rupeeos_categories` → `Category[]`
- `rupeeos_budgets` → `Budget[]`
- `rupeeos_settings` → `Settings`
- `rupeeos_seeded` → `'1'` (tracks initial sample data seeding)

---

### 3.3 Module Public Contracts

#### `src/utils/formatters.js`
- `formatINR(amount, options?)` → `string` (e.g., `₹12,500.00`, `en-IN` locale)
- `formatCompactINR(amount)` → `string` (e.g., `₹1.2L`, `₹15K`)
- `formatDate(isoDate)` → `string` (e.g., `21 Dec 2026`)
- `formatMonthLabel(yyyyMm)` → `string` (e.g., `December 2026`)
- `getCurrentMonth()` → `string` (`'YYYY-MM'`)
- `getTodayISO()` → `string` (`'YYYY-MM-DD'`)
- `escapeHtml(str)` → `string` (safe HTML escaping for DOM rendering)

#### `src/utils/validators.js`
- `validateTransaction(input)` → `{ valid: boolean, errors: Record<string, string> }`
- `validateBudget(input)` → `{ valid: boolean, errors: Record<string, string> }`
- `validateCategory(input, existingCategories?)` → `{ valid: boolean, errors: Record<string, string> }`
- `validateSettings(input)` → `{ valid: boolean, errors: Record<string, string> }`
- `parseAndValidateCSV(csvText, validCategories)` → `{ rows: Transaction[], errors: Array<{ row: number, message: string }> }`

#### `src/utils/finance.js`
- `calculateTotals(transactions)` → `{ income: number, expense: number, balance: number, savingsRate: number }`
- `filterTransactions(transactions, filters)` → `Transaction[]` (`filters`: `{ search?, type?, category?, month?, startDate?, endDate?, sortBy? }`)
- `groupByCategory(transactions, type = 'expense')` → `Array<{ category: string, total: number, count: number, percentage: number }>`
- `getMonthlyTrend(transactions, monthsCount = 6)` → `Array<{ month: string, label: string, income: number, expense: number, savings: number }>`
- `getDailyTrend(transactions, month)` → `Array<{ date: string, day: string, expense: number, income: number }>`
- `evaluateBudgets(budgets, transactions, month)` → `Array<{ id: string, category: string, limit: number, spent: number, remaining: number, percentage: number, status: 'safe'|'warning'|'exceeded' }>`
- `transactionsToCSV(transactions)` → `string`

#### `src/services/supabaseClient.js`
- `isSupabaseConfigured()` → `boolean` (checks `import.meta.env.VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`)
- `getSupabaseClient()` → `SupabaseClient | null`

#### `src/services/authService.js`
- `getSession()` → `Promise<{ user: object | null, error: Error | null }>`
- `signIn(email, password)` → `Promise<{ user: object | null, error: Error | null }>`
- `signUp(email, password, name)` → `Promise<{ user: object | null, error: Error | null }>`
- `signOut()` → `Promise<{ error: Error | null }>`
- `onAuthStateChange(callback)` → `unsubscribe()`

#### `src/services/storageService.js`
Unified async facade over `localStorage` (`demo` mode) and Supabase (`supabase` mode):
- `initStorage()` → `Promise<void>` (seeds demo data on first run)
- `getSettings()` / `saveSettings(partial)` → `Promise<Settings>`
- `getTransactions()` / `saveTransaction(tx)` / `deleteTransaction(id)` / `importTransactions(txList)`
- `getCategories()` / `saveCategory(cat)` / `deleteCategory(id)`
- `getBudgets(month?)` / `saveBudget(budget)` / `deleteBudget(id)`
- `resetDemoData()` → `Promise<void>`
- `clearAllLocalData()` → `Promise<void>`

#### `src/services/insightsService.js`
- `generateLocalInsights(transactions, budgets, settings, month)` → `Array<{ id: string, severity: 'info'|'warning'|'success'|'danger', title: string, message: string }>`
- `fetchRemoteInsights(summaryPayload, aiEndpoint)` → `Promise<{ insights: string[], error?: string }>`
- `triggerN8nWebhook(eventPayload, webhookUrl)` → `Promise<{ ok: boolean, error?: string }>`

#### `src/components/charts.js`
Wraps `Chart.js` with clean lifecycle management (destroys previous chart instance on canvas before re-rendering):
- `renderCategoryDoughnut(canvas, categoryData, categories)` → `Chart`
- `renderMonthlyBarChart(canvas, monthlyTrend)` → `Chart`
- `renderDailyLineChart(canvas, dailyTrend)` → `Chart`
- `destroyChart(canvasId)` → `void`

#### `src/components/modal.js` & `src/components/toast.js`
- `openModal({ title, contentHtml, onMount?, size? })` / `closeModal()`
- `showToast(message, type = 'info', duration = 3000)` (`'success' | 'error' | 'warning' | 'info'`)

#### `src/pages/*.js` & `src/main.js`
- Each page module exports: `render(container, appContext)` where `appContext = { state, navigate, refresh }`.
- `src/main.js` manages hash routing (`#dashboard`, `#transactions`, `#budgets`, `#categories`, `#reports`, `#settings`), global header/sidebar shell, active mode badge (`Demo Mode` vs `Supabase Sync`), and quick "+ Add Transaction" modal trigger.

---

### 3.4 Supabase Database Contract (`supabase/schema.sql`)
Tables mirror the exact JS schemas (using `snake_case` columns mapped cleanly in `storageService.js`):
- `profiles`: `id (uuid PK refs auth.users)`, `name`, `email`, `currency`, `monthly_savings_goal`, `ai_endpoint`, `n8n_webhook_url`, `updated_at`
- `categories`: `id (text PK)`, `user_id (uuid refs auth.users)`, `name`, `type`, `color`, `icon`, `is_default`
- `transactions`: `id (uuid PK)`, `user_id (uuid refs auth.users)`, `title`, `amount (numeric)`, `type`, `category`, `date (date)`, `notes`, `created_at`, `updated_at`
- `budgets`: `id (text PK)`, `user_id (uuid refs auth.users)`, `month (text)`, `category (text)`, `limit_amount (numeric)`
- **RLS:** Enabled on all 4 tables with policies restricting `SELECT`, `INSERT`, `UPDATE`, `DELETE` to `auth.uid() = user_id`.

---

## 4. Implementation Priorities

| Priority | Scope | Deliverables |
| :--- | :--- | :--- |
| **P0 — Core MVP** | App shell, design system, data contracts, demo mode, core tracking | `package.json`, `vite.config.js`, `index.html`, `tokens.css`, `main.css`, `utils/*`, `storageService.js` (LocalStorage + seed data), `modal.js`, `toast.js`, `charts.js`, `dashboard.js`, `transactions.js`, `budgets.js`, `main.js` |
| **P1 — Full Mini-Project** | Complete feature set + Cloud backend | `categories.js`, `reports.js` (CSV import/export), `settings.js`, `supabase/schema.sql`, `supabaseClient.js`, `authService.js`, Supabase sync in `storageService.js`, `README.md` |
| **P2 — Polish & QA** | Insights, automation, automated tests | `insightsService.js` (local rules + optional AI/n8n hooks), `tests/*.test.js` (Vitest/Node test runner for `finance`, `validators`, `formatters`), final responsive & accessibility QA |
