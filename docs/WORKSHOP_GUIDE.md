# RupeeOS — Workshop & Viva Preparation Guide

**Project:** RupeeOS — Personal Expense Tracker (INR `₹`)  
**Student:** Suryansh Dixit  
**Institution:** ABES Engineering College, Ghaziabad  
**Course:** B.Tech CSE-DS — Web Development Mini Project  

This guide breaks down every technical layer of RupeeOS in beginner-friendly language and gives you ready-to-use scripts for your project introduction, live demonstration, and faculty viva.

---

## Table of Contents

1. [What RupeeOS Does](#1-what-rupeeos-does)
2. [Why RupeeOS Was Developed](#2-why-rupeeos-was-developed)
3. [HTML Structure & Semantic Elements](#3-html-structure--semantic-elements)
4. [CSS Styling & Modern Layout System](#4-css-styling--modern-layout-system)
5. [JavaScript Functionality & Folder Separation](#5-javascript-functionality--folder-separation)
6. [DOM Manipulation & XSS Safety](#6-dom-manipulation--xss-safety)
7. [Event Listeners & User Interaction](#7-event-listeners--user-interaction)
8. [CRUD Operations (Transactions, Budgets, Categories)](#8-crud-operations-transactions-budgets-categories)
9. [LocalStorage & Demo Mode Seeding](#9-localstorage--demo-mode-seeding)
10. [Chart.js Visualizations & Memory Cleanup](#10-chartjs-visualizations--memory-cleanup)
11. [Supabase & PostgreSQL Cloud Backend](#11-supabase-and-postgresql-cloud-backend)
12. [Application Architecture & Data Flow](#12-application-architecture--data-flow)
13. [3-Minute Project Introduction Script](#13-3-minute-project-introduction-script)
14. [5-Minute Live Demo Script (All 6 Pages)](#14-5-minute-live-demo-script-all-6-pages)
15. [Frequently Asked Faculty & Viva Questions (12 Q&As)](#15-frequently-asked-faculty--viva-questions-12-qas)

---

## 1. What RupeeOS Does

**RupeeOS** (*"Take Control of Every Rupee"*) is a Single-Page Application (SPA) built for tracking personal finances in Indian Rupees (`₹`). It allows a user to:

- **Record Income & Expenses:** Add, edit, and delete transactions with title, amount (`₹`), type (`income` or `expense`), category, ISO date, and optional notes.
- **Filter, Search & Sort:** Search transactions by keyword, filter by type, category, or month, and sort by date or amount.
- **Set Monthly Budgets:** Define an overall monthly budget (`OVERALL`) and category-specific limits (e.g., Food, Travel, Shopping) with live progress bars and warning/exceeded alerts (`>= 80%` warning, `> 100%` exceeded).
- **Manage Categories:** View 11 default categories (8 expense + 3 income) and create, edit, or delete custom categories with custom emoji icons and hex colors.
- **Analyze Spending with Charts & Reports:** View interactive Doughnut, Bar, and Line charts, daily spending trends, printable monthly reports, and rule-based or optional AI insights.
- **Import & Export Data:** Import transactions via CSV (with row-by-row validation preview), export filtered transactions to CSV, and download/restore full JSON backups.
- **Work Offline or in the Cloud:** Runs immediately in **Demo Mode** using browser `localStorage`, or syncs to a **Supabase PostgreSQL** database with user authentication.

---

## 2. Why RupeeOS Was Developed

Most college students and young earners track expenses in scattered notes apps or complex spreadsheets, or rely on commercial apps that require bank-account linking and show ads. RupeeOS was built to solve three practical problems:

1. **INR-First Simplicity:** Formats all numbers using the Indian numbering system (`en-IN`, e.g. `₹1,25,000.00` instead of `$125,000.00`).
2. **Zero-Friction Demo + Optional Cloud Sync:** Works offline out-of-the-box in the browser (`localStorage`) without needing a server running, while supporting real PostgreSQL persistence via Supabase when configured.
3. **Clean Web Engineering Fundamentals:** Demonstrates how to build a structured, testable, responsive web app using **Vanilla JavaScript (ES Modules)**, **Semantic HTML5**, **Modern CSS**, **Chart.js**, and **Supabase**—without heavy framework magic hiding how the browser actually works.

---

## 3. HTML Structure & Semantic Elements

RupeeOS uses a minimal entry HTML file ([`index.html`](../index.html)) and renders semantic HTML5 landmarks dynamically inside `<div id="app">`.

### Entry Point (`index.html`)
- Declares `<!doctype html>`, `<html lang="en">`, responsive `<meta name="viewport">`, and SEO `<meta name="description">`.
- Loads Google Fonts (`Plus Jakarta Sans` for UI text and `JetBrains Mono` for aligned currency figures).
- Links `src/styles/tokens.css` and `src/styles/main.css`.
- Loads `src/main.js` as an ES Module (`<script type="module" src="/src/main.js"></script>`).

### Semantic Landmarks & Modern HTML Elements
Instead of using `<div>` for everything, RupeeOS uses meaningful HTML5 tags:
- **`<aside class="sidebar" aria-label="Primary navigation">`**: Left navigation sidebar on desktop.
- **`<header class="app-header">`**: Sticky top bar showing the active page title, `Demo Mode` / `Supabase Sync` badge, and `+ Add Transaction` button.
- **`<main id="main-content" class="page-content" tabindex="-1">`**: The primary content region where each of the 6 pages renders, paired with a `<a href="#main-content" class="skip-link">` for keyboard accessibility.
- **`<nav class="sidebar-nav">` and `<nav class="bottom-nav">`**: Desktop sidebar navigation and mobile bottom tab bar.
- **`<dialog class="rupee-dialog">` (`src/components/modal.js`)**: Uses the **native HTML `<dialog>` element** with `dialog.showModal()` and `dialog.close()`. This automatically gives us a top-layer backdrop (`::backdrop`), Escape-key cancellation (`cancel` event), and focus management without third-party modal libraries.
- **`<search>` (`src/pages/transactions.js`)**: Uses the modern HTML `<search>` landmark element to wrap the transaction search input (`#tx-search-input`) so screen readers recognize it as a search region.

---

## 4. CSS Styling & Modern Layout System

Styling is split into two clean files:

### 1. Design Tokens (`src/styles/tokens.css`)
All colors, font families, type sizes, spacing, border radii, and shadows are defined as **CSS Custom Properties (Variables)** inside `:root`:
- **Surface & Text:** `--bg-canvas: #F7F7F5`, `--bg-surface: #FFFFFF`, `--text-primary: #111827`.
- **Brand & Financial States:** `--color-primary: #0F766E` (Teal), `--color-income: #15803D` (Green), `--color-expense: #DC2626` (Red), `--color-warning: #D97706` (Amber).
- **Typography:** `--font-sans` (`Plus Jakarta Sans`) and `--font-mono` (`JetBrains Mono`).

Using CSS variables means changing one variable updates the entire app consistently.

### 2. Layout & Components (`src/styles/main.css`)
- **CSS Grid:** Used for the overall application shell (`.app-shell` sidebar + main area), KPI summary card grids, form grids (`.form-grid`), and dashboard chart grids.
- **Flexbox:** Used for headers (`.app-header`), navigation items (`.nav-item`), button groups, filter toolbars, and card headers.
- **`@container` Queries (Container Queries):** Inside `.table-wrapper` (`container-type: inline-size;`), RupeeOS uses `@container (width < 600px)` to automatically transform the wide transaction `<table>` into stacked, mobile-friendly cards based on the **table container's width** rather than just the browser window width.

---

## 5. JavaScript Functionality & Folder Separation

RupeeOS uses **native ES Modules (`import` / `export`)** with `"type": "module"` in `package.json`, bundled by Vite. Every responsibility lives in its own folder under `src/`:

| Folder | Purpose | Key Files |
| :--- | :--- | :--- |
| **`src/main.js`** | App bootstrap, hash router (`#dashboard` … `#settings`), global `appState`, and shell chrome | `main.js` |
| **`src/utils/`** | Pure helper functions with zero DOM or network dependencies (easy to unit test) | `finance.js`, `formatters.js`, `validators.js` |
| **`src/services/`** | Data persistence, authentication, and external API/webhook calls | `storageService.js`, `authService.js`, `supabaseClient.js`, `insightsService.js` |
| **`src/components/`** | Reusable UI widgets shared across pages | `charts.js`, `modal.js`, `toast.js` |
| **`src/pages/`** | The 6 route views—each exports `render(container, appContext)` | `dashboard.js`, `transactions.js`, `budgets.js`, `categories.js`, `reports.js`, `settings.js` |

**Why this separation matters:** Pure business logic (`finance.js`, `validators.js`) can be tested directly with Node's built-in test runner (`npm test`) without launching a browser.

---

## 6. DOM Manipulation & XSS Safety

Because RupeeOS does not use React or Vue, pages render HTML using JavaScript template literals assigned to `container.innerHTML`.

### Preventing XSS with `escapeHtml()`
Whenever user-entered text (like a transaction title, category name, or note) is placed inside an HTML string, it is wrapped in `escapeHtml()` from `src/utils/formatters.js`:
- It converts `<`, `>`, `&`, `"`, and `'` into safe HTML entities (`&lt;`, `&gt;`, etc.).
- That ensures if someone enters `<script>alert(1)</script>` as a transaction title, the browser displays it as plain text instead of executing it.

### Querying & Event Delegation
- `document.getElementById(...)` and `container.querySelector(...)` / `querySelectorAll(...)` are used to read form inputs and bind handlers after rendering.
- On the **Transactions** table, instead of attaching separate click listeners to every single Edit and Delete button in a 100-row table, RupeeOS uses **event delegation** (or `data-edit-id` / `data-delete-id` attributes) on the table container to identify which row's button was clicked.

---

## 7. Event Listeners & User Interaction

Key event listeners power the interactivity of RupeeOS:

1. **`window.addEventListener('hashchange', ...)` (`src/main.js`):** Listens for URL hash changes (e.g., `#dashboard` -> `#transactions`) and calls `renderActivePage()` so browser Back/Forward buttons work naturally in the SPA.
2. **Form `submit` events (`transactions.js`, `budgets.js`, `categories.js`, `settings.js`):** Forms use `novalidate` with custom JavaScript validation on `submit` (`e.preventDefault()`). This validates inputs through `validators.js` and shows clear inline/toast errors before saving.
3. **Filter & Search `input` / `change` events (`transactions.js`, `budgets.js`, `reports.js`):** Typing in `#tx-search-input` or changing `#tx-filter-type`, `#tx-filter-category`, `#tx-filter-month`, or `#tx-sort-by` immediately re-filters and re-renders the table.
4. **Dialog `click` & `cancel` events (`modal.js`):** Clicking the backdrop (`e.target === dialog`) or pressing `Escape` (`cancel` event) triggers `closeModal()`, cleans up the `<dialog>`, and restores keyboard focus to the element that opened it.

---

## 8. CRUD Operations (Transactions, Budgets, Categories)

**CRUD** stands for **Create, Read, Update, Delete**. In RupeeOS, all CRUD operations go through `src/services/storageService.js`, which routes them to either `localStorage` (Demo Mode) or Supabase PostgreSQL (Cloud Sync):

| Entity | Create | Read | Update | Delete |
| :--- | :--- | :--- | :--- | :--- |
| **Transactions** | `saveTransaction(tx)` (without `id`) | `getTransactions()` | `saveTransaction(tx)` (with existing `id`) | `deleteTransaction(id)` |
| **Budgets** | `saveBudget(budget)` | `getBudgets(month)` | `saveBudget(budget)` (upserts by month + category) | `deleteBudget(id)` |
| **Categories** | `saveCategory(cat)` | `getCategories()` | `saveCategory(cat)` | `deleteCategory(id)` |

Every delete action uses `confirmAction()` from `modal.js` so users cannot accidentally delete records with a single misclick.

---

## 9. LocalStorage & Demo Mode Seeding

When Supabase is not configured (or the user stays in **Demo Mode**), RupeeOS stores all data in the browser's `localStorage` as JSON strings under 5 prefixed keys (`STORAGE_KEYS` in `src/services/storageService.js`):

- `rupeeos_transactions` — Array of transaction objects
- `rupeeos_categories` — Array of category objects
- `rupeeos_budgets` — Array of budget objects
- `rupeeos_settings` — User profile, mode, savings goal, and optional webhook/AI endpoints
- `rupeeos_seeded` — Flag (`"true"`) indicating initial sample data has been created

### How Seeding Works (`initStorage()`)
1. On first launch, `initStorage()` checks if `rupeeos_seeded` is set.
2. If not, it seeds the 11 `DEFAULT_CATEGORIES` (8 expense + 3 income), realistic sample transactions across recent months, and sample monthly budgets.
3. Because `localStorage` only stores strings, RupeeOS uses `JSON.stringify()` when writing and `JSON.parse()` (wrapped in `try/catch`) when reading.
4. In **Settings**, the user can click **Reset Demo Data** (`resetDemoData()`) at any time to restore a clean demo dataset.

---

## 10. Chart.js Visualizations & Memory Cleanup

RupeeOS uses **Chart.js v4** (`chart.js/auto`) in `src/components/charts.js` to render 4 data-driven visualizations:

1. **Category Doughnut Chart (`renderCategoryDoughnut`):** Shows expense distribution by category (used on Dashboard and Reports).
2. **Monthly Income vs. Expense Bar Chart (`renderMonthlyBarChart`):** Compares monthly income vs. expenses over the last 6 months (used on Dashboard).
3. **Daily Spending Line Chart (`renderDailyLineChart`):** Plots day-by-day spending across the selected month (used on Reports).
4. **Budget Utilisation Bar Chart (`renderBudgetBarChart`):** Compares actual spent vs. budget limit per category (used on Reports).

### Why `destroyChart()` Is Important
In a Single-Page Application, navigating between pages or re-rendering with new filter data replaces the `<canvas>` or draws on the same canvas ID. If you create a new `new Chart(...)` without destroying the old one, Chart.js throws `"Canvas is already in use"` and leaks memory. `charts.js` maintains a `chartRegistry` `Map` and calls `destroyChart(canvasId)` before creating each new chart instance.

---

## 11. Supabase and PostgreSQL Cloud Backend

When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set in `.env`, users can sign up/sign in on the **Settings** page and switch from Demo Mode to **Supabase Sync**.

### PostgreSQL Schema (`supabase/schema.sql`)
Four relational tables are created in the `public` schema:
1. **`profiles`**: Stores user display name, email, currency (`INR`), `monthly_savings_goal`, `ai_endpoint`, and `n8n_webhook_url`. Automatically created on signup via a PostgreSQL trigger (`handle_new_user` on `auth.users`).
2. **`categories`**: Stores custom/default categories with a composite primary key `(user_id, id)` and `UNIQUE (user_id, name)`.
3. **`transactions`**: Stores income/expense entries with `amount numeric(12, 2) CHECK (amount > 0)` and indexes on `(user_id, date DESC)`.
4. **`budgets`**: Stores monthly category/overall limits with `UNIQUE (user_id, month, category)`.

### Foreign Keys & Cascade Delete
Every table has `user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE` (and `profiles.id` references `auth.users(id) ON DELETE CASCADE`), ensuring data integrity and automatic cleanup if an account is deleted.

### Row-Level Security (RLS)
All 4 tables have `ENABLE ROW LEVEL SECURITY` with `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies checking `auth.uid() = user_id` (or `auth.uid() = id` on `profiles`). Even though the Supabase anon key is public in the frontend, PostgreSQL itself guarantees that User A can never read or modify User B's financial data.

---

## 12. Application Architecture & Data Flow

Here is how data flows through RupeeOS when a user adds or updates a record:

```text
User Action (Form Submit / Filter / Click in src/pages/*.js)
        │
        ▼
Input Validation (src/utils/validators.js)
  └─ Checks amount > 0, valid ISO date, non-empty title, valid category
        │
        ▼
Persistence Layer (src/services/storageService.js)
  ├─ Demo Mode     ──► localStorage (JSON stringify / parse)
  └─ Supabase Mode ──► Supabase Client ──► PostgreSQL + RLS
        │
        ▼
State Refresh (loadAppState() in src/main.js)
        │
        ▼
Financial Calculations (src/utils/finance.js)
  └─ calculateTotals(), filterTransactions(), groupByCategory(),
     getMonthlyTrend(), getDailyTrend(), evaluateBudgets()
        │
        ▼
UI & Chart Rendering (src/pages/*.js + src/components/charts.js)
  └─ escapeHtml() safe DOM + destroyChart() + Chart.js canvas render
```

---

## 13. 3-Minute Project Introduction Script

> *Use this script at the start of your workshop presentation or viva before sharing your screen.*

"Good morning/afternoon respected faculty and fellow students. I am **Suryansh Dixit** from **B.Tech CSE-DS** at **ABES Engineering College, Ghaziabad**, and today I am presenting my web development mini-project: **RupeeOS — Take Control of Every Rupee**.

**Problem Statement:**  
Most personal expense trackers are either bloated with ads, require linking bank accounts, or default to US Dollars. On the other hand, spreadsheets lack instant visual feedback and budget alerts. I wanted to build a fast, privacy-friendly, INR-first personal finance application that works offline immediately in the browser and also scales to a real cloud database.

**What RupeeOS Does:**  
RupeeOS is a 6-page Single-Page Application where users can log income and expenses in Indian Rupees (`₹`), search and filter transactions, set monthly overall and category-wise budgets with automatic `80%` warning and `100%` exceeded alerts, manage custom categories, and inspect interactive spending charts and printable reports. It also supports CSV import/export and full JSON backup/restore.

**Tech Stack & Architecture:**  
Instead of hiding behind a heavy framework, I built the frontend using **Semantic HTML5** (including native `<dialog>` modals and the `<search>` landmark), **Modern CSS** with design tokens, Grid, Flexbox, and `@container` queries, and **Vanilla JavaScript (ES Modules)** bundled with **Vite**.  
For data visualization, I integrated **Chart.js** to render Doughnut, Bar, and Line charts driven directly by live transaction data.  
For persistence, RupeeOS uses a dual-mode architecture: **Demo Mode** runs offline using browser `localStorage` with automatic sample data seeding, while **Supabase Sync** connects to a **PostgreSQL** database with **Row-Level Security (RLS)** so each authenticated user's data is isolated at the database level.  
Finally, I structured the codebase into clean layers—`utils/`, `services/`, `components/`, and `pages/`—and wrote unit tests using Node's built-in test runner (`npm test`) to verify all financial calculations and validators.

Now let's walk through a live 5-minute demo of all 6 pages."

---

## 14. 5-Minute Live Demo Script (All 6 Pages)

Keep the browser open at `http://localhost:5173` (run `npm run dev`). Follow these steps in order:

### Minute 1 — Page 1: Dashboard (`#dashboard`)
1. Point out the **Header** (`Demo Mode` badge, page title, `+ Add Transaction` button) and the **Left Sidebar** (6 routes).
2. Show the **KPI Summary Cards** (Total Income, Total Expenses, Net Balance, Savings Rate) formatted in Indian Rupees (`₹` with `en-IN` commas).
3. Hover over the **Category Doughnut Chart** (`#dash-category-chart`) and **Monthly Income vs. Expense Bar Chart** (`#dash-monthly-chart`) to show interactive tooltips.
4. Scroll briefly to show **Budget Health** alerts and **Recent Transactions**.

### Minute 2 — Page 2: Transactions (`#transactions`)
1. Click **Transactions** in the sidebar.
2. Click `+ Add Transaction` (`#tx-add-btn`), fill in Title (e.g., `"College Canteen Lunch"`), Amount (`180`), Type (`Expense`), Category (`Food`), and click **Save**. Show the toast notification and instant table update.
3. Click **Edit** on that row, change the amount to `220`, and save—demonstrating **Update**.
4. Type `"Canteen"` into the `<search>` box (`#tx-search-input`), then test the **Type** (`#tx-filter-type`) and **Month** (`#tx-filter-month`) filters, and click **Clear Filters**.
5. Mention **Import CSV** (with validation preview) and **Export CSV**.
6. Click **Delete** on the test transaction to show the accessible `<dialog>` confirmation modal (`confirmAction`).

### Minute 3 — Page 3: Budgets (`#budgets`) & Page 4: Categories (`#categories`)
1. Click **Budgets** in the sidebar.
2. Point out the **Overall Monthly Budget** card and category progress bars (green = safe, amber = `>= 80%` warning, red = `> 100%` exceeded).
3. Click `+ Set Budget` (`#bgt-add-btn`), select a category and enter a limit, and save to show live recalculation.
4. Click **Categories** in the sidebar.
5. Show the 11 default categories (8 expense + 3 income) and click `+ Add Category` (`#cat-add-btn`) to create a custom category (e.g., `"Hostel"` with an emoji icon and color picker).

### Minute 4 — Page 5: Reports (`#reports`)
1. Click **Reports** in the sidebar.
2. Select the current month (`#rep-month-select`) and show the 3 live charts:
   - **Daily Spending Line Chart** (`#rep-daily-chart`)
   - **Category Doughnut Chart** (`#rep-category-chart`)
   - **Budget Utilisation Bar Chart** (`#rep-budget-chart`)
3. Highlight the **Export Month CSV** and **Print Report** (`window.print()` with `@media print` styles) buttons.

### Minute 5 — Page 6: Settings (`#settings`) & Wrap-up
1. Click **Settings** in the sidebar.
2. Show **Profile & Currency Preferences** (Name, Monthly Savings Goal in `₹`).
3. Show **Storage Mode & Supabase Auth** (explain how Demo Mode uses `localStorage` and how configuring `.env` enables Supabase PostgreSQL sync).
4. Point out **Backup & Data Management** (Export JSON Backup, Import JSON Backup, Reset Demo Data).
5. Conclude: *"That covers all 6 pages of RupeeOS. I am happy to take any questions."*

---

## 15. Frequently Asked Faculty & Viva Questions (12 Q&As)

### Q1. Why did you use Vanilla JavaScript instead of React or Angular?
**Answer:** Using Vanilla JavaScript with ES Modules helped me deeply understand core browser fundamentals—hash-based routing, DOM rendering, event delegation, native `<dialog>` modals, and state management—without framework abstractions. It also keeps the bundle lightweight and fast.

### Q2. How does your Single-Page Application (SPA) switch pages without reloading the browser?
**Answer:** RupeeOS uses **hash-based routing** in `src/main.js`. Clicking a sidebar link updates `window.location.hash` (e.g., `#transactions`). A `hashchange` event listener reads the new hash, looks up the matching page module in `ROUTE_MAP`, and calls `route.module.render(mainContent, appContext)` to update `#main-content` without a full page reload.

### Q3. How do you prevent Cross-Site Scripting (XSS) when using `innerHTML`?
**Answer:** Every dynamic user-supplied value (such as transaction titles, notes, or category names) is passed through `escapeHtml()` in `src/utils/formatters.js` before being interpolated into HTML template strings. This converts characters like `<` and `>` into `&lt;` and `&gt;`, so malicious scripts cannot execute.

### Q4. What is the difference between `localStorage` (Demo Mode) and Supabase (Cloud Mode)?
**Answer:** `localStorage` stores JSON strings locally inside the user's browser—it works offline with zero setup, but data stays on that single device/browser. **Supabase** provides a hosted **PostgreSQL** relational database and authentication API, allowing users to sign in and sync their data securely across devices.

### Q5. How does Row-Level Security (RLS) protect user data in Supabase?
**Answer:** In `supabase/schema.sql`, all 4 tables (`profiles`, `categories`, `transactions`, `budgets`) have `ENABLE ROW LEVEL SECURITY` turned on. Each table has policies using `auth.uid() = user_id`. PostgreSQL checks the logged-in user's JWT token on every query, guaranteeing that one user can never read, edit, or delete another user's rows.

### Q6. Why do you call `destroyChart()` before rendering a Chart.js graph?
**Answer:** Chart.js binds each chart instance to a `<canvas>` element. When a user switches pages or changes a month filter, re-rendering on the same canvas without destroying the previous chart causes a `"Canvas is already in use"` error and leaks memory. `destroyChart()` in `src/components/charts.js` tracks active instances in a `Map` and destroys the old one cleanly first.

### Q7. How do you format currency in Indian Rupees (`₹`)?
**Answer:** `formatINR()` in `src/utils/formatters.js` uses the browser's built-in `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })` API. This automatically formats numbers using the Indian lakh/crore grouping system (for example, `₹1,25,000.00`).

### Q8. What are `@container` queries in CSS, and where did you use them?
**Answer:** While `@media` queries check the entire browser viewport width, `@container` queries check the width of a specific parent container. In `src/styles/main.css`, `.table-wrapper` sets `container-type: inline-size;`, and `@container (width < 600px)` converts the transaction table into stacked cards whenever the table's own container becomes narrower than `600px`.

### Q9. Why did you use the native `<dialog>` element instead of a custom `<div>` modal?
**Answer:** The native HTML `<dialog>` element (`dialog.showModal()`) renders in the browser's top layer above all `z-index` issues, provides a built-in `::backdrop`, handles the `Escape` key via the `cancel` event, and works well with screen readers. In `src/components/modal.js`, we also restore focus to `lastFocusedElement` when the modal closes.

### Q10. How do you ensure invalid financial data (like negative amounts or bad dates) cannot be saved?
**Answer:** All inputs pass through `src/utils/validators.js` (`validateTransaction`, `validateBudget`, `validateCategory`, `validateSettings`) before reaching `storageService.js`. Additionally, in PostgreSQL (`supabase/schema.sql`), `CHECK` constraints enforce `amount > 0` and `limit_amount > 0` at the database level.

### Q11. How did you test your application logic?
**Answer:** Because pure calculation and validation functions live in `src/utils/finance.js`, `src/utils/formatters.js`, `src/utils/validators.js`, and `src/services/`, I wrote automated unit tests in the `tests/` folder (`tests/*.test.js`) using Node.js's built-in `node --test` runner (`npm test`).

### Q12. What are the current limitations and future scope of RupeeOS?
**Answer:** Currently, RupeeOS requires manual transaction entry or CSV import (no direct bank/UPI SMS auto-reading due to browser security sandboxes), and Demo Mode data is tied to one browser unless exported as JSON or synced via Supabase. Future enhancements include recurring transactions/EMIs, multi-month comparison analytics, and automated n8n/AI budget coaching alerts.
