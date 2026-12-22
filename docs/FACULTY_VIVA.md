# RupeeOS — Faculty & Viva Question Bank (25 Q&As)

**Project:** RupeeOS — Personal Expense Tracker (`₹`)  
**Student:** Suryansh Dixit  
**Institution:** ABES Engineering College, Ghaziabad (B.Tech CSE-DS Web Development Mini Project)  

This document contains **25 expected faculty and viva questions** with beginner-friendly, technically accurate answers grounded directly in the RupeeOS codebase.

---

### Q1. (HTML) How is the HTML structured in a Single-Page Application (SPA) like RupeeOS?
**Answer:**  
In an SPA, the browser loads a single HTML file—[`index.html`](../index.html)—which contains the `<head>` metadata, Google Fonts (`Plus Jakarta Sans` and `JetBrains Mono`), stylesheets (`src/styles/tokens.css` and `src/styles/main.css`), an empty `<div id="app"></div>` mount point, and `<script type="module" src="/src/main.js"></script>`.  
Instead of reloading new `.html` pages on every click, `src/main.js` dynamically renders semantic HTML5 landmarks inside `#app`: `<aside>` for the desktop sidebar, `<header>` for the sticky top bar, `<main id="main-content">` for the active page, and `<nav class="bottom-nav">` for mobile navigation.

---

### Q2. (HTML) What accessibility features are built into RupeeOS's HTML?
**Answer:**  
RupeeOS includes:
1. **Skip-to-content link:** `<a href="#main-content" class="skip-link">Skip to main content</a>` in `src/main.js` for keyboard users.
2. **Semantic landmarks & ARIA labels:** `<aside aria-label="Primary navigation">`, `<main>`, `<header>`, and `aria-hidden="true"` on decorative emoji icons so screen readers don't read redundant symbols.
3. **Native `<dialog>` modals:** `src/components/modal.js` uses the HTML5 `<dialog>` element (`showModal()`), which provides built-in `Escape` key closing and focus trapping.
4. **WCAG AA contrast:** `--text-muted` in `src/styles/tokens.css` was tuned to `#525B68` to pass WCAG AA contrast on `--bg-subtle` (`#F3F4F6`).

---

### Q3. (CSS) How do CSS Design Tokens (`tokens.css`) help maintain the UI?
**Answer:**  
[`src/styles/tokens.css`](../src/styles/tokens.css) defines reusable CSS Custom Properties (variables) inside `:root`—such as `--bg-canvas: #F7F7F5`, `--color-primary: #0F766E`, `--color-income: #15803D`, and `--text-primary: #111827`.  
[`src/styles/main.css`](../src/styles/main.css) references these tokens everywhere instead of hardcoding hex colors. If we ever want to adjust the brand accent or contrast, changing one token updates all 6 pages consistently.

---

### Q4. (CSS) How does RupeeOS achieve responsiveness on both desktop and mobile screens?
**Answer:**  
`src/styles/main.css` combines **CSS Grid**, **Flexbox**, **Media Queries**, and **Container Queries (`@container`)**:
- On **desktop**, `.app-shell` displays a fixed left `.sidebar` alongside the main content area.
- On **mobile**, the sidebar hides and `.bottom-nav` appears at the bottom of the screen.
- For **data tables** (like Transactions), `@container (width < 600px)` transforms table rows into stacked 2-column mobile cards so users never have to scroll horizontally.

---

### Q5. (JavaScript) Why did you use Vanilla JavaScript (ES Modules) instead of React or Angular?
**Answer:**  
For a B.Tech Web Development Mini Project, Vanilla JavaScript with native **ES Modules** (`"type": "module"` in `package.json`) shows a clear understanding of how the browser actually works—DOM updates, event listeners, hash routing, and async state—without framework abstraction hiding the fundamentals.  
The codebase stays clean by separating responsibilities into `src/utils/` (pure logic), `src/services/` (data & auth), `src/components/` (reusable UI), and `src/pages/` (6 views).

---

### Q6. (JavaScript) Why does `src/utils/finance.js` use `roundPaise()` for financial calculations?
**Answer:**  
JavaScript uses IEEE-754 binary floating-point numbers, where `0.1 + 0.2` evaluates to `0.30000000000000004`. Over dozens of transactions, those tiny errors can cause ₹0.01 discrepancies or `-0` displays.  
`src/utils/finance.js` wraps arithmetic in `roundPaise(value)` (`Math.round(num * 100) / 100`), and `src/utils/formatters.js` normalizes `-0` to `0` before formatting with `Intl.NumberFormat('en-IN')`.

---

### Q7. (DOM) How does RupeeOS switch between the 6 pages without reloading the browser?
**Answer:**  
`src/main.js` implements a **hash-based router** (`#dashboard`, `#transactions`, `#budgets`, `#categories`, `#reports`, `#settings`).  
When the URL hash changes, `getRouteFromHash()` looks up the matching page module in `ROUTE_MAP`, calls `destroyAllCharts()`, and invokes that page's `render()` function to update `<main id="main-content">` via DOM manipulation (`innerHTML` with escaped values).

---

### Q8. (Events) How are user interactions and Events handled in RupeeOS?
**Answer:**  
RupeeOS uses standard `addEventListener` bindings:
- **Global routing & auth events:** `window.addEventListener('hashchange', ...)` and `onAuthStateChange(...)` in `src/main.js`.
- **Page-level & delegated events:** Each page attaches `click`, `input`, `change`, and `submit` listeners after rendering. For dynamic lists (like edit/delete buttons on transaction rows), **event delegation** on the parent container checks `event.target.closest('[data-action]')` so individual listeners don't need to be attached to every row.

---

### Q9. (CRUD) How are Create, Read, Update, and Delete (CRUD) operations implemented?
**Answer:**  
All CRUD operations go through [`src/services/storageService.js`](../src/services/storageService.js), which acts as a single data-access facade:
- **Create / Update:** `saveTransaction()`, `saveCategory()`, `saveBudget()`, `saveSettings()`
- **Read:** `getTransactions()`, `getCategories()`, `getBudgets()`, `getSettings()`
- **Delete:** `deleteTransaction()`, `deleteCategory()`, `deleteBudget()`  
Because pages only call `storageService.js`, switching between Demo Mode (`localStorage`) and Cloud Mode (`Supabase`) requires zero changes to the UI pages.

---

### Q10. (CRUD) What happens when a user renames or deletes a Category?
**Answer:**  
- **Rename (`saveCategory`):** If a category's name changes from `oldName` to `newName`, `storageService.js` **cascades** the rename to all matching `transactions` and `budgets` so no records become orphaned. It also generates unique IDs to avoid slug collisions.
- **Delete (`deleteCategory`):** Default categories (`isDefault: true`) are protected from deletion. When a custom category is deleted, any transactions using it are safely reassigned to `'Other'` instead of being lost.

---

### Q11. (LocalStorage) How does Demo Mode work without a backend server?
**Answer:**  
On startup, `initStorage()` in `src/services/storageService.js` checks the `rupeeos_seeded` flag in `localStorage`. On a first visit, it seeds 11 default categories, realistic Indian Rupee sample transactions, and current-month budgets into `localStorage` keys (`rupeeos_transactions`, `rupeeos_categories`, `rupeeos_budgets`, `rupeeos_settings`).  
All `get*`/`save*`/`delete*` calls read and write JSON strings to `localStorage` (wrapped in `try/catch` to handle quota errors).

---

### Q12. (LocalStorage) What are the limitations of `localStorage` compared to PostgreSQL?
**Answer:**  
1. **Browser-local only:** Data stored in `localStorage` stays on that single browser/device and cannot sync across devices.
2. **Storage limit:** Typically capped at ~5 MB per origin.
3. **No relational constraints or multi-user security:** `localStorage` has no SQL `CHECK` constraints, indexes, or Row-Level Security—which is why RupeeOS pairs it with optional Supabase PostgreSQL for real multi-user persistence.

---

### Q13. (Supabase) What is Supabase, and how does `supabaseClient.js` connect to it?
**Answer:**  
**Supabase** is an open-source Backend-as-a-Service (BaaS) built on top of PostgreSQL and GoTrue Authentication.  
[`src/services/supabaseClient.js`](../src/services/supabaseClient.js) reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from `import.meta.env`. If both are valid (and not `.env.example` placeholder strings), `getSupabaseClient()` creates a singleton client using `createClient()` from `@supabase/supabase-js`; otherwise it returns `null` and RupeeOS runs in Demo Mode.

---

### Q14. (PostgreSQL) Describe the 4 database tables in `supabase/schema.sql`.
**Answer:**  
[`supabase/schema.sql`](../supabase/schema.sql) defines 4 relational tables in the `public` schema, all linked to `auth.users(id)` with `ON DELETE CASCADE`:
1. **`profiles`:** Stores `id` (PK), `name`, `email`, `currency` (`'INR'`), `monthly_savings_goal`, `ai_endpoint`, and `n8n_webhook_url`.
2. **`categories`:** Stores `(user_id, id)` composite PK, `name` (`UNIQUE(user_id, name)`), `type` (`'expense' | 'income' | 'both'`), `color`, `icon`, `is_default`.
3. **`transactions`:** Stores `id` (UUID), `user_id`, `title`, `amount` (`numeric(12,2)`), `type` (`'income' | 'expense'`), `category`, `date`, `notes`.
4. **`budgets`:** Stores `(user_id, id)` composite PK, `user_id`, `month` (`YYYY-MM`), `category`, `limit_amount`, with `UNIQUE(user_id, month, category)`.

---

### Q15. (PostgreSQL) What triggers and constraints are used in `supabase/schema.sql`?
**Answer:**  
- **Triggers:**
  - `trg_*_updated_at` on all 4 tables calls `set_updated_at()` before every `UPDATE` to keep `updated_at` accurate.
  - `on_auth_user_created` on `auth.users` calls `handle_new_user()` after signup to automatically insert a `profiles` row.
- **`CHECK` Constraints:** Enforce data integrity at the DB level—e.g., `currency = 'INR'`, `amount > 0`, `limit_amount > 0`, `color ~ '^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$'`, `month ~ '^\d{4}-(0[1-9]|1[0-2])$'`, and `http://` or `https://` URLs for endpoints.

---

### Q16. (Authentication) How does user authentication work in RupeeOS?
**Answer:**  
[`src/services/authService.js`](../src/services/authService.js) wraps Supabase Auth:
- `signUp(email, password, name)` registers a user and passes `name` in `options.data` so the `handle_new_user()` trigger populates their profile.
- `signIn(email, password)` uses `signInWithPassword()` and receives a signed JWT session.
- `getSession()` checks if a user is currently logged in, and `onAuthStateChange()` listens for login/logout events so `src/main.js` automatically reloads `appState` and re-renders the UI.

---

### Q17. (RLS) What is Row-Level Security (RLS) and how does RupeeOS use it?
**Answer:**  
**Row-Level Security (RLS)** is a PostgreSQL feature that filters database rows per user at the database engine level, even when queries come from a browser client using the public `anon` key.  
In `supabase/schema.sql`, `ENABLE ROW LEVEL SECURITY` is turned on for all 4 tables, with 16 policies (4 per table: `SELECT`, `INSERT`, `UPDATE`, `DELETE`):
- `profiles`: `auth.uid() = id`
- `categories`, `transactions`, `budgets`: `auth.uid() = user_id`  
This guarantees User A can never read, modify, or delete User B's financial records.

---

### Q18. (Chart.js) How are charts rendered and cleaned up in RupeeOS?
**Answer:**  
[`src/components/charts.js`](../src/components/charts.js) uses **Chart.js v4.4.8** (`chart.js/auto`) to render Category Doughnut, Monthly Income vs. Expense Bar, and Daily Spending Trend Line charts, formatted with Indian Rupee tooltips (`formatINR` / `formatCompactINR`).  
Every chart instance is stored in a `chartRegistry` `Map`. Before switching routes in `src/main.js`, `destroyAllCharts()` destroys active Chart.js instances so Chart.js never throws `"Canvas is already in use"` errors or leaks memory.

---

### Q19. (Vite) What is Vite, and why did you configure `manualChunks` in `vite.config.js`?
**Answer:**  
**Vite** (`^6.2.0`) is a modern frontend build tool that provides instant Hot Module Replacement (HMR) during `npm run dev` and bundles ES Modules for production via Rollup (`npm run build`).  
In [`vite.config.js`](../vite.config.js), `build.rollupOptions.output.manualChunks` splits large third-party libraries into separate vendor chunks (`vendor-charts` for `chart.js` and `vendor-supabase` for `@supabase/supabase-js`). This avoids Vite's >500 kB chunk warning and improves browser caching because vendor code changes less often than app code (`index.js`).

---

### Q20. (API Integration) How does `insightsService.js` handle AI and n8n integrations?
**Answer:**  
[`src/services/insightsService.js`](../src/services/insightsService.js) provides two layers:
1. **Local Rule-Based Engine (`generateLocalInsights`):** Works 100% offline by analyzing top spending categories, savings rate vs. `monthlySavingsGoal`, and budget burn-rate warnings.
2. **Optional Remote Hooks (`fetchRemoteInsights`, `triggerN8nWebhook`):** If the user configures an `http://` or `https://` URL in Settings or `.env` (`VITE_AI_INSIGHTS_ENDPOINT` / `VITE_N8N_WEBHOOK_URL`), RupeeOS sends a `POST` JSON payload via `fetch()`. If unconfigured or offline, it fails gracefully without crashing the app.

---

### Q21. (Security — XSS) How does RupeeOS prevent Cross-Site Scripting (XSS)?
**Answer:**  
Because RupeeOS renders dynamic HTML templates from user-entered strings (like transaction `title`, `notes`, or `category` names), an attacker could try entering `<script>alert(1)</script>` or `<img onerror=...>`.  
Every user-controlled string is passed through `escapeHtml()` in `src/utils/formatters.js`, which converts `&`, `<`, `>`, `"`, and `'` into safe HTML entities (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`) before insertion into the DOM.

---

### Q22. (Security — CSV Injection) What is CSV Formula Injection and how do you stop it?
**Answer:**  
**CSV Formula Injection** (Spreadsheet Injection) happens when a malicious transaction title starts with `=`, `+`, `-`, `@`, `\t`, or `\r` (for example, `=CMD(...)`). If exported to CSV and opened in Excel or Google Sheets, the spreadsheet executes it as a formula.  
In `src/utils/finance.js`, `transactionsToCSV()` escapes fields and prefixes any value starting with those dangerous characters with a single quote (`'`), neutralizing the formula.

---

### Q23. (Security — Secrets) How are API keys and secrets protected in this project?
**Answer:**  
1. **No hardcoded secrets:** `src/`, `supabase/`, and `index.html` contain zero real API keys.
2. **`.env` vs `.env.example`:** `.env.example` documents `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_AI_INSIGHTS_ENDPOINT`, and `VITE_N8N_WEBHOOK_URL`, while `.env` is ignored by Git so real keys are never committed.
3. **Frontend key hygiene:** `VITE_AI_INSIGHTS_ENDPOINT` is designed to point to a secure backend proxy (never a raw Gemini API key in `VITE_*` browser variables), and `supabaseClient.js` explicitly rejects `.env.example` placeholder strings.

---

### Q24. (Validation) How does `src/utils/validators.js` validate user inputs and CSV imports?
**Answer:**  
[`src/utils/validators.js`](../src/utils/validators.js) enforces strict client-side validation before any data reaches storage:
- `parseStrictNumber()` rejects booleans (`true`/`false`), arrays, objects, `NaN`, and `Infinity`.
- `validateTransaction()` checks title length (`1–80`), positive finite amount (`> 0`), valid `type` (`'income' | 'expense'`), and real calendar dates (rejecting invalid leap-year dates like `2025-02-29`).
- `validateCategory()` enforces case-insensitive unique names and valid `#RGB`/`#RRGGBB` hex colors.
- `parseAndValidateCSV()` parses RFC-4180 quoted CSVs, checks required headers, and reports row-level errors before importing.

---

### Q25. (Testing & Build) How did you test RupeeOS and verify the final build?
**Answer:**  
- **Unit Testing:** We wrote 5 test suites in `tests/` (`finance.test.js`, `formatters.test.js`, `insightsService.test.js`, `storageService.test.js`, `validators.test.js`) using Node.js's built-in test runner (`npm test` → `node --test tests/*.test.js`). All **38 / 38 tests pass** with 0 failures.
- **Production Build:** Running `npm run build` (`vite build`) transformed **68 modules** with zero warnings or errors into `dist/` (`index.html`, `index-D2QXUyyU.css`, `index-fmK3hKJv.js`, `vendor-charts-DGxt85Dl.js`, and `vendor-supabase-RwNhIWQW.js`).
