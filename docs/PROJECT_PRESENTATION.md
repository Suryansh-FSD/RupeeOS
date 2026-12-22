# RupeeOS — Personal Expense Tracker (Project Presentation)

**Course:** B.Tech CSE-DS — Web Development Mini Project  
**Institution:** ABES Engineering College, Ghaziabad  
**Student:** Suryansh Dixit  
**Project Title:** RupeeOS — Take Control of Every Rupee  

> **How to use this document:** Each numbered section is formatted as a **slide-ready module** with concise bullet points, speaker notes, and architecture/database tables ready to copy directly into PowerPoint, Google Slides, or Canva.

---

## Slide 1: Project Title

**RupeeOS — Personal Expense Tracker (`₹`)**  
*Take Control of Every Rupee*

- **Domain:** Personal Finance & FinTech Web Application (INR-First)
- **Architecture:** Single-Page Application (SPA) with Dual Persistence (`localStorage` Demo Mode + Optional Supabase PostgreSQL Cloud Sync)
- **Presented By:** Suryansh Dixit (B.Tech CSE-DS)
- **Institution:** ABES Engineering College, Ghaziabad

**Speaker Note:**  
"Good morning everyone. I am Suryansh Dixit from B.Tech CSE-DS, ABES Engineering College, Ghaziabad. Today I am presenting **RupeeOS**, a personal expense tracker designed specifically for Indian Rupee (`₹`) workflows."

---

## Slide 2: Problem Statement

College students and young earners face four everyday challenges when managing personal finances:

1. **Scattered Tracking:** Expenses are noted in WhatsApp messages, paper notes, or complex spreadsheets with no unified monthly view.
2. **Foreign-Currency Bias:** Many open-source trackers default to USD (`$`) and Western comma grouping (`100,000`) instead of Indian numbering (`₹1,00,000.00`).
3. **High Setup Friction:** Cloud-only apps fail to work when a user has no backend configured or wants to try the app offline immediately.
4. **Lack of Proactive Alerts:** Users only realize they overspent at the end of the month because there are no real-time category budget thresholds.

---

## Slide 3: Objectives

1. **INR-First Expense & Income Tracking:** Format all currency values in Indian Rupees (`en-IN` locale) and eliminate floating-point paise drift.
2. **Zero-Friction Dual Persistence:** Run immediately out of the box in **Demo Mode** (`localStorage` with seeded realistic data) while supporting **Cloud Sync** via Supabase PostgreSQL.
3. **Proactive Budget Planning:** Provide monthly overall and per-category budgets with visual progress bars and `>= 80%` warning / `>= 100%` exceeded alerts.
4. **Interactive Visual Analytics:** Render Doughnut, Bar, and Line charts using Chart.js with proper canvas lifecycle cleanup across routes.
5. **Data Portability & Safety:** Support RFC-4180 CSV import/export, JSON backup/restore, strict input validation, XSS escaping, and CSV formula-injection neutralization.
6. **Clean Engineering Standards:** Build with modular Vanilla JavaScript (ES Modules), zero heavy framework lock-in, and automated unit tests.

---

## Slide 4: Proposed Solution

**RupeeOS** is a lightweight, responsive Single-Page Application (SPA) structured into 6 focused views:

| Route | Page Module | Purpose |
|---|---|---|
| `#dashboard` | `src/pages/dashboard.js` | KPI summary cards, active budget alerts, Category Doughnut & Monthly Trend charts, recent transactions |
| `#transactions` | `src/pages/transactions.js` | Full CRUD ledger, keyword search, type/category/month filters, sorting, and CSV export |
| `#budgets` | `src/pages/budgets.js` | Monthly (`YYYY-MM`) category & `OVERALL` budget limits with Safe / Warning / Exceeded progress bars |
| `#categories` | `src/pages/categories.js` | 11 default categories (8 expense + 3 income) + custom category CRUD with color & emoji icon |
| `#reports` | `src/pages/reports.js` | Daily spending trend chart, category breakdown, RFC-4180 CSV import/export, JSON backup, & Insights |
| `#settings` | `src/pages/settings.js` | Profile & savings goal, Demo vs. Supabase Auth & sync, optional AI/n8n hooks, demo reset |

---

## Slide 5: Technology Stack

| Layer | Technology | Version / Details |
|---|---|---|
| **Markup** | Semantic HTML5 | `index.html` + dynamic landmark rendering (`<aside>`, `<header>`, `<main>`, `<nav>`) |
| **Styling** | CSS3 + Design Tokens | `src/styles/tokens.css`, `src/styles/main.css` (CSS Variables, Flexbox, Grid, `@container` queries) |
| **Language** | Vanilla JavaScript (ES Modules) | Modular architecture (`utils/`, `services/`, `components/`, `pages/`) |
| **Build Tool** | Vite | `vite` `^6.2.0` (`vite.config.js` with Rollup `manualChunks`) |
| **Data Visualization** | Chart.js | `chart.js` `^4.4.8` (`src/components/charts.js`) |
| **Backend / Cloud DB** | Supabase (PostgreSQL + Auth) | `@supabase/supabase-js` `^2.49.1` + `supabase/schema.sql` with RLS |
| **Offline Storage** | Browser `localStorage` | Pre-seeded Demo Mode fallback (`rupeeos_*` keys) |
| **Testing** | Node.js Built-in Test Runner | `node --test tests/*.test.js` (38/38 unit tests passing) |

---

## Slide 6: Architecture

RupeeOS follows a **layered client-side SPA architecture** where UI pages never talk directly to `localStorage` or Supabase—everything flows through `storageService.js` and `authService.js`:

```text
+-------------------------------------------------------------------+
|                        Browser UI (SPA)                           |
|   index.html + src/main.js (Hash Router & App State Manager)      |
|                                                                   |
|   Pages (src/pages/):                                             |
|   dashboard | transactions | budgets | categories | reports | settings
|                                                                   |
|   Components (src/components/):                                   |
|   charts.js (Chart.js) | modal.js (<dialog>) | toast.js           |
+---------------------------------+---------------------------------+
                                  |
          +-----------------------+-----------------------+
          v                                               v
+---------------------------+               +---------------------------+
|   Pure Utilities (utils/) |               |    Services (services/)   |
| - formatters.js (en-IN)   |               | - storageService.js       |
| - validators.js (strict)  |               | - authService.js          |
| - finance.js (paise math) |               | - insightsService.js      |
+---------------------------+               | - supabaseClient.js       |
                                            +-------------+-------------+
                                                          |
                              +---------------------------+---------------------------+
                              v                                                       v
               +-----------------------------+                         +-----------------------------+
               |  Demo Mode (localStorage)   |                         |  Cloud Mode (Supabase)      |
               |  - rupeeos_transactions     |                         |  - Supabase Auth (JWT)      |
               |  - rupeeos_categories       |                         |  - PostgreSQL (4 tables)    |
               |  - rupeeos_budgets          |                         |  - Row-Level Security (RLS) |
               |  - rupeeos_settings         |                         |  - Optional AI / n8n hooks  |
               |  - rupeeos_seeded           |                         +-----------------------------+
               +-----------------------------+
```

---

## Slide 7: Major Features

1. **Full Transaction CRUD:** Add, edit, and delete income/expense entries with instant KPI and chart updates.
2. **Advanced Filtering & Sorting:** Search by title/notes, filter by type (`all`, `income`, `expense`), category, month, or date range, and sort by date or amount.
3. **Smart Budget Monitoring:** Per-category and `OVERALL` monthly budgets with color-coded status thresholds:
   - **Safe:** `< 80%` used
   - **Warning:** `80% – 99.9%` used
   - **Exceeded:** `>= 100%` used
4. **Cascading Category Management:** Rename a category and automatically cascade the rename to all linked transactions and budgets; deleting a custom category safely reassigns orphaned transactions to `'Other'`.
5. **Interactive Charts:** Category Expense Doughnut, Monthly Income vs. Expense Bar, and Daily Spending Trend Line charts.
6. **CSV Import/Export & JSON Backup:** RFC-4180 CSV parser with row-by-row validation preview and duplicate detection, plus full JSON backup/restore.
7. **Rule-Based & Optional Remote Insights:** Local deterministic financial insights (`insightsService.js`) plus optional backend AI endpoint and n8n webhook integration.

---

## Slide 8: Database Structure (`supabase/schema.sql`)

When running in Supabase Cloud Mode, RupeeOS uses **4 PostgreSQL tables** with foreign keys to `auth.users(id)` (`ON DELETE CASCADE`), `updated_at` triggers (`set_updated_at()`), and **16 Row-Level Security (RLS) policies**:

| Table | Primary Key | Key Columns & Constraints | Indexes |
|---|---|---|---|
| **`public.profiles`** | `id` (`uuid`, FK → `auth.users`) | `name`, `email`, `currency` (`CHECK (currency = 'INR')`), `monthly_savings_goal` (`>= 0`), `ai_endpoint`, `n8n_webhook_url` | PK index on `id` |
| **`public.categories`** | `(user_id, id)` | `name` (`1–40 chars`, `UNIQUE(user_id, name)`), `type` (`'expense' \| 'income' \| 'both'`), `color` (`#RGB`/`#RRGGBB`), `icon`, `is_default` | `idx_categories_user_id` |
| **`public.transactions`** | `id` (`uuid`, `gen_random_uuid()`) | `user_id`, `title` (`1–80 chars`), `amount` (`numeric(12,2) > 0`), `type` (`'income' \| 'expense'`), `category`, `date`, `notes` (`<= 300 chars`) | `idx_transactions_user_date`, `_category`, `_type` |
| **`public.budgets`** | `(user_id, id)` | `user_id`, `month` (`YYYY-MM` regex), `category`, `limit_amount` (`> 0`), `UNIQUE(user_id, month, category)` | `idx_budgets_user_month` |

### Row-Level Security (RLS)
- `ENABLE ROW LEVEL SECURITY` is active on all 4 tables (`profiles`, `categories`, `transactions`, `budgets`).
- Each table enforces 4 policies (`SELECT`, `INSERT`, `UPDATE`, `DELETE`):
  - `profiles`: `auth.uid() = id`
  - `categories`, `transactions`, `budgets`: `auth.uid() = user_id`
- A database trigger (`on_auth_user_created` → `handle_new_user()`) automatically provisions a `profiles` row on user signup.

---

## Slide 9: Implementation Details

- **Paise-Level Financial Precision (`src/utils/finance.js`):**  
  JavaScript IEEE-754 floating-point math can produce `0.1 + 0.2 = 0.30000000000000004`. RupeeOS applies `roundPaise()` (`Math.round(num * 100) / 100`) across totals, trends, and budget calculations, and normalizes `-0` to `0` in `src/utils/formatters.js`.
- **Chart Memory Management (`src/components/charts.js` & `src/main.js`):**  
  Charts are tracked in a `chartRegistry` `Map`. On every hash route transition, `destroyAllCharts()` is called before rendering the next page to prevent `"Canvas is already in use"` errors and memory leaks.
- **Security Hardening:**
  - **XSS Prevention:** All user-controlled text is escaped with `escapeHtml()` before DOM insertion.
  - **CSV Formula Injection:** `transactionsToCSV()` prefixes values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'`.
  - **Input & CSS Sanitization:** `parseStrictNumber()` rejects booleans/arrays/objects; `sanitizeHexColor()` and `sanitizeHttpUrl()` block invalid CSS colors and `javascript:` URLs.
  - **Secret Safety:** Placeholder detection in `supabaseClient.js` prevents accidental use of `.env.example` dummy values; `.env` is gitignored.

---

## Slide 10: Testing Methodology

RupeeOS uses Node.js's built-in test runner (`node --test tests/*.test.js`) with **zero external test-framework dependencies**:

| Test File | Scope Covered |
|---|---|
| `tests/finance.test.js` | Totals, filtering, sorting, category grouping, monthly/daily trends, budget thresholds, paise precision, CSV round-trip & formula injection |
| `tests/formatters.test.js` | `formatINR`, `formatCompactINR`, timezone-safe `formatDate`, `formatMonthLabel`, `getCurrentMonth`, `getTodayISO`, `escapeHtml` |
| `tests/insightsService.test.js` | Deterministic rule-based insights, empty-input handling, graceful failure when remote AI/n8n endpoints are unconfigured |
| `tests/storageService.test.js` | Demo seeding (`rupeeos_seeded`), Transaction & Budget CRUD, category rename cascading, slug collision avoidance, duplicate-safe CSV import, demo reset |
| `tests/validators.test.js` | Strict transaction, budget, category, settings, and RFC-4180 CSV validation (rejecting booleans, `Infinity`, invalid leap-year dates) |

**Command:** `npm test`

---

## Slide 11: Results

1. **Automated Unit Tests:**
   - **38 / 38 tests passing** (`0` failed, `0` skipped) via `npm test`.
2. **Production Bundle (`npm run build` via Vite 6.2.0):**
   - **68 modules** transformed cleanly with **zero warnings or errors**, split into 5 optimized assets in `dist/`:
     - `dist/index.html` — `1.11 kB` (gzip: `0.56 kB`)
     - `dist/assets/index-D2QXUyyU.css` — `25.35 kB` (gzip: `5.34 kB`)
     - `dist/assets/index-fmK3hKJv.js` — `121.12 kB` (gzip: `30.59 kB`)
     - `dist/assets/vendor-charts-DGxt85Dl.js` — `221.16 kB` (gzip: `75.69 kB`)
     - `dist/assets/vendor-supabase-RwNhIWQW.js` — `229.41 kB` (gzip: `60.54 kB`)
3. **Accessibility & Responsive Polish:**
   - WCAG AA contrast verified (`--text-muted: #525B68` on `--bg-subtle: #F3F4F6`), mobile bottom navigation bar, and `@container` responsive table cards.

---

## Slide 12: Limitations

1. **No Direct Bank/UPI Auto-Fetch:** Transactions are entered manually or imported via CSV; live bank/UPI APIs require RBI Account Aggregator licensing.
2. **Single Currency (`INR`):** Designed specifically for Indian Rupees (`₹`), with `CHECK (currency = 'INR')` enforced in `supabase/schema.sql`.
3. **Client-Side LocalStorage Capacity:** In Demo Mode, data resides in the user's browser `localStorage` (~5 MB limit) and is not shared across devices unless Supabase Cloud Sync is enabled.
4. **Optional External Integrations:** AI Insights and n8n webhook triggers require user-configured backend endpoints; by default, the app uses its deterministic rule-based local engine.

---

## Slide 13: Future Scope

1. **Recurring Transactions & Subscriptions:** Auto-generate monthly rent, SIP, or OTT subscription entries.
2. **Receipt OCR Scanning:** Upload or photograph bills to pre-fill transaction amount, merchant, and date.
3. **Automated UPI / SMS Parser:** Mobile companion or email parser to ingest bank/UPI transaction alerts automatically.
4. **Multi-Account / Wallet Support:** Separate tracking for Cash, Savings Account, UPI Lite, and Credit Cards.
5. **PWA (Progressive Web App):** Add a Service Worker and Web App Manifest for installable offline mobile usage.

---

## Slide 14: Conclusion

**RupeeOS** demonstrates that a production-quality, secure, and visually polished financial web application can be built using **core web fundamentals**—Semantic HTML5, Modern CSS3, and modular Vanilla JavaScript—paired with **Chart.js**, **Vite**, and **Supabase PostgreSQL**.

- Works **instantly offline** in Demo Mode for zero-friction evaluation.
- Scales to **multi-user cloud persistence** with PostgreSQL Row-Level Security.
- Verified with **38/38 passing unit tests** and a clean, chunk-split production build.

**Thank You! Open for Questions.**
