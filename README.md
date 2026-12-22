# RupeeOS — Personal Expense Tracker

> **B.Tech CSE-DS Web Development Mini Project**  
> **Institution:** ABES Engineering College, Ghaziabad  
> **Student:** Suryansh Dixit  
> **Tech Stack:** HTML5, CSS3, Vanilla JavaScript (ES Modules), Vite, Chart.js, Supabase (PostgreSQL + Auth)

---

## 1. Project Overview & Problem Statement

### Problem Statement
College students and young professionals in India frequently manage multiple small daily expenses across UPI, cash, mess/canteen bills, metro travel, and books. Existing expense apps are often bloated with ads, require mandatory sign-ups before letting you try them, or use US-centric currency formatting (`$`) instead of Indian Rupees (`₹` with `en-IN` lakh/crore grouping).

### Solution: RupeeOS
**RupeeOS** is a clean, fast, responsive **Personal Expense Tracker** designed specifically around Indian Rupee (`₹`) budgeting and daily student/young-professional workflows.

It features a **Dual Persistence Architecture**:
- **Demo Mode (`localStorage`) — Zero Setup:** Opens immediately with pre-seeded, realistic Indian student transactions (hostel/rent, food/mess, metro travel, books, freelance income) so anyone can test all features without creating an account or configuring a database.
- **Cloud Sync Mode (Supabase PostgreSQL + Auth):** When optional Supabase credentials are provided, users can sign up, sign in, and sync their transactions, categories, budgets, and settings securely to a cloud PostgreSQL database protected by Row-Level Security (RLS).

---

## 2. Key Features

- **Interactive Financial Dashboard:**
  - Real-time KPI cards: **Total Balance**, **Monthly Income**, **Monthly Expense**, and **Savings Rate (%)**.
  - Active budget threshold alerts right on the dashboard.
  - Interactive **Chart.js** visualizations: Category Breakdown (Doughnut), Monthly Income vs. Expense (Bar), and Daily Spending Trend (Line).
- **Full Transaction Management (CRUD):**
  - Add, edit, and delete `income` and `expense` transactions via an accessible modal form.
  - Live search by title/notes, filter by type (`all` | `income` | `expense`), category, and month/date range, plus sorting by date or amount.
- **Monthly Budget Planning & Threshold Alerts:**
  - Set monthly spending limits (`YYYY-MM`) per category and an `'Overall'` monthly budget (automatically falls back to the sum of category limits if `'Overall'` is not set).
  - Color-coded progress bars:
    - **Safe (`< 80%`):** Green
    - **Warning (`80% – 99.9%`):** Amber
    - **Exceeded (`>= 100%`):** Red
- **Custom Category Management:**
  - Pre-loaded with 8 default expense categories (`Food`, `Travel`, `Shopping`, `Education`, `Entertainment`, `Bills`, `Health`, `Other`) and 3 income categories (`Salary`, `Allowance`, `Freelance`).
  - Create, edit, and delete custom categories with custom emoji icons and hex colors (deleting a custom category safely reassigns existing transactions to `'Other'`).
- **Reports, CSV Import/Export & Smart Insights:**
  - Export transactions to RFC-4180 compliant `.csv` files for Excel or Google Sheets.
  - Import bank/UPI `.csv` statements with header validation, row-level error reporting, and duplicate prevention.
  - Rule-based local financial insights (top spending category, savings goal progress, budget burn-rate warnings) with optional hooks for a Gemini AI backend or n8n automation webhook.
- **Indian Rupee (`₹`) Localization & Security:**
  - Proper `en-IN` number formatting (e.g., `₹1,24,500.00`) via `Intl.NumberFormat('en-IN')`.
  - XSS protection (`escapeHtml` on all user-provided text before DOM insertion).

---

## 3. Tech Stack (Explained Simply)

| Technology | What It Does in RupeeOS | Why We Chose It (Beginner-Friendly) |
| :--- | :--- | :--- |
| **HTML5 & CSS3** | Builds the semantic page structure, responsive sidebar/bottom navigation, modals, and cards. | Uses modern CSS Grid, Flexbox, and CSS Variables (`tokens.css`) without needing heavy UI frameworks. |
| **Vanilla JavaScript (ES Modules)** | Powers routing, form validation, financial math, state updates, and DOM rendering. | Helps B.Tech students master core JS (`import`/`export`, `async/await`, `Intl`, `localStorage`) without framework magic. |
| **Vite (`vite`)** | Runs the fast local development server (`localhost:5173`) and bundles files for production (`dist/`). | Instant Hot Module Replacement (HMR) and native `.env` variable support (`import.meta.env`). |
| **Chart.js (`chart.js`)** | Draws the Doughnut, Bar, and Line charts on `<canvas>` elements. | Lightweight, responsive, and easy to customize for financial dashboards. |
| **Supabase (`@supabase/supabase-js`)** | Optional cloud backend providing PostgreSQL database + Email/Password Authentication. | Gives us a real SQL database with Row-Level Security (RLS) without writing a separate Express/Node server. |
| **Node.js Test Runner (`node --test`)** | Runs unit tests for financial calculations, validators, and INR formatters. | Built directly into modern Node.js—zero extra testing dependencies required. |

---

## 4. Architecture Diagram

### System & Data-Flow Architecture

```mermaid
flowchart TD
    UI["Browser UI (HTML5 + CSS3 + Pages)"] --> Router["Hash Router (src/main.js)"]
    Router --> Pages["Pages: Dashboard, Transactions, Budgets, Categories, Reports, Settings"]
    Pages --> Utils["Pure Utilities: finance.js, validators.js, formatters.js"]
    Pages --> Components["UI Components: charts.js (Chart.js), modal.js, toast.js"]
    Pages --> Storage["Storage Facade (src/services/storageService.js)"]
    Pages --> Insights["Insights Service (src/services/insightsService.js)"]

    Storage -->|"Demo Mode (Default)"| Local["Browser localStorage (rupeeos_*)"]
    Storage -->|"Cloud Mode (Optional)"| SupaClient["supabaseClient.js + authService.js"]
    SupaClient --> Supabase["Supabase (PostgreSQL + RLS + Auth)"]

    Insights -->|"Built-in"| Rules["Local Rule Engine"]
    Insights -->|"Optional"| AI["VITE_AI_INSIGHTS_ENDPOINT (Gemini Proxy)"]
    Insights -->|"Optional"| N8N["VITE_N8N_WEBHOOK_URL (n8n Automation)"]
```

### Layered Architecture (ASCII Overview)

```text
+-------------------------------------------------------------------+
|  Presentation Layer (src/pages/*.js, src/components/*.js, CSS)    |
+---------------------------------+---------------------------------+
                                  |
+---------------------------------v---------------------------------+
|  Business Logic & Validation (src/utils/finance.js, validators)   |
+---------------------------------+---------------------------------+
                                  |
+---------------------------------v---------------------------------+
|  Service Facade (storageService.js, authService.js, insights)     |
+----------------+----------------------------------+---------------+
                 |                                  |
   +-------------v------------+       +-------------v-------------+
   |  Demo Mode: localStorage |       |  Cloud Mode: Supabase     |
   |  (Zero-config fallback)  |       |  (PostgreSQL + Auth + RLS)|
   +--------------------------+       +---------------------------+
```

---

## 5. Project Folder Structure

```text
Rupee OS/
├── index.html                  # App shell, sidebar/bottom-nav layout, modal & toast roots
├── package.json                # Dependencies (chart.js, @supabase/supabase-js) & npm scripts
├── vite.config.js              # Vite dev server (port 5173) and build config (dist/)
├── .env.example                # Documented template for optional environment variables
├── .gitignore                  # Ignores node_modules/, dist/, .env, .DS_Store, *.log
├── README.md                   # Project documentation (this file)
├── docs/
│   └── ARCHITECTURE.md         # Detailed technical specification & data contracts
├── supabase/
│   └── schema.sql              # PostgreSQL tables & Row-Level Security (RLS) policies
├── src/
│   ├── main.js                 # App entry point, hash router (#dashboard, etc.), global CTA
│   ├── styles/
│   │   ├── tokens.css          # Design tokens (colors, spacing, typography, radii)
│   │   └── main.css            # Responsive layout, cards, tables, modals, print/mobile styles
│   ├── utils/
│   │   ├── formatters.js       # en-IN currency (₹), compact INR, dates, escapeHtml()
│   │   ├── validators.js       # Form validation & CSV parser/validator
│   │   └── finance.js          # KPI totals, filtering, category grouping, budget evaluation
│   ├── services/
│   │   ├── supabaseClient.js   # Initializes Supabase client if VITE_SUPABASE_* vars exist
│   │   ├── authService.js      # Sign up, sign in, sign out, session listener
│   │   ├── storageService.js   # Unified async CRUD over localStorage or Supabase
│   │   └── insightsService.js  # Local rule-based insights + optional AI/n8n hooks
│   ├── components/
│   │   ├── charts.js           # Chart.js wrappers with safe canvas cleanup
│   │   ├── modal.js            # Accessible modal dialog component
│   │   └── toast.js            # Non-blocking toast notification system
│   └── pages/
│       ├── dashboard.js        # KPIs, budget alerts, charts, recent transactions
│       ├── transactions.js     # Search, filter, sort, add/edit/delete transactions
│       ├── budgets.js          # Monthly category & overall budget limits + progress bars
│       ├── categories.js       # View, create, edit, delete custom categories
│       ├── reports.js          # Date-range analytics, insights, CSV import & export
│       └── settings.js         # Profile, savings goal, Demo/Supabase mode, data reset
└── tests/
    ├── finance.test.js         # Unit tests for totals, filters, budgets, CSV export
    ├── validators.test.js      # Unit tests for transaction/budget/category/CSV validation
    └── formatters.test.js      # Unit tests for ₹ formatting, dates, HTML escaping
```

---

## 6. Installation & Running Locally

### Prerequisites
- **Node.js** (v18 or higher recommended) — check with `node -v`
- **npm** (comes with Node.js) — check with `npm -v`

### Step-by-Step Setup

1. **Clone or open the project folder:**
   ```bash
   cd "Rupee OS"
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server (Demo Mode works immediately!):**
   ```bash
   npm run dev
   ```
   Open the URL shown in your terminal (by default `http://localhost:5173`).

4. **Run automated unit tests:**
   ```bash
   npm test
   ```
   This runs Node's built-in test runner (`node --test tests/*.test.js`) to verify financial math, validators, and INR formatters.

5. **Build for production & preview the bundle:**
   ```bash
   npm run build
   npm run preview
   ```
   The production-ready static files are generated inside the `dist/` folder.

---

## 7. Environment Variables & Optional Integrations

**Important:** RupeeOS runs in **Demo Mode (`localStorage`)** out of the box without any `.env` file. You only need environment variables if you want to connect Supabase Cloud Sync or optional AI/n8n integrations.

To configure environment variables:
```bash
cp .env.example .env
```
Then edit `.env` and restart `npm run dev`.

| Variable | Required? | Purpose |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Optional | Your Supabase project URL (from **Project Settings → API**). Enables Cloud Sync mode. |
| `VITE_SUPABASE_ANON_KEY` | Optional | Your Supabase public `anon` key. Safe for frontend use because RLS protects user data. |
| `VITE_AI_INSIGHTS_ENDPOINT` | Optional | URL of a secure backend proxy (e.g., Supabase Edge Function or Express server) that calls Gemini API and returns JSON insights. **Never put raw Gemini API keys in `VITE_*` variables.** |
| `VITE_N8N_WEBHOOK_URL` | Optional | Webhook URL for an **n8n** workflow to receive JSON payloads (e.g., sending Telegram/Email alerts when a monthly budget is exceeded). |

---

## 8. Supabase PostgreSQL Database Setup

If you want to demonstrate **Cloud Sync & Authentication** using Supabase:

1. Create a free project at [supabase.com](https://supabase.com).
2. In your Supabase Dashboard, go to **SQL Editor → New Query**.
3. Copy and paste the contents of `supabase/schema.sql` and click **Run**.
4. Go to **Project Settings → API**, copy your **Project URL** and **`anon` public key**, and paste them into `.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Restart `npm run dev`, go to **Settings** in RupeeOS, and sign up / sign in to switch from `Demo Mode` to `Supabase Sync`.

### Tables Created & Row-Level Security (RLS)
`supabase/schema.sql` creates four relational tables:
- `profiles` — User display name, email, currency (`INR`), `monthly_savings_goal`, and optional webhook/AI endpoints.
- `categories` — Custom and default categories linked to `user_id`.
- `transactions` — Income and expense records with `amount`, `category`, `date`, and `notes`.
- `budgets` — Monthly (`YYYY-MM`) category and `'Overall'` spending limits.

**What is Row-Level Security (RLS)?**  
In Supabase, the `anon` key is visible in browser JavaScript. RLS ensures security at the database level: every table has policies like `auth.uid() = user_id`, meaning PostgreSQL automatically blocks any user from reading, editing, or deleting another user's financial data—even if someone inspects network requests.

---

## 9. Application Walkthrough & Preview

| Section | Hash Route | What You Can Do |
| :--- | :--- | :--- |
| **Dashboard** | `#dashboard` | View Total Balance, Monthly Income, Monthly Expense, Savings Rate, budget threshold alerts, Category Doughnut chart, Monthly Bar chart, and recent transactions. |
| **Transactions** | `#transactions` | Search by keyword, filter by type/category/month, sort by date or amount, add new records with **"+ Add Transaction"**, edit or delete existing rows. |
| **Budgets** | `#budgets` | Pick any month (`YYYY-MM`), set an `'Overall'` budget and per-category limits, and monitor Safe (`<80%`), Warning (`80–99%`), and Exceeded (`>=100%`) progress bars. |
| **Categories** | `#categories` | Inspect default categories, create custom categories with custom emoji icons and colors, or delete custom categories safely. |
| **Reports** | `#reports` | Filter analytics by date range, view rule-based Smart Insights, **Export CSV** for Excel, or **Import CSV** with row validation. |
| **Settings** | `#settings` | Update profile name & `monthlySavingsGoal`, configure optional AI/n8n URLs, switch between Demo & Supabase modes, or reset demo data. |

---

## 10. Workshop Demonstration Flow (5-Minute Viva Script)

Use this step-by-step script when presenting RupeeOS to faculty or peers:

1. **0:00 – 0:45 | Introduction & Zero-Config Demo Mode**
   - Explain the problem: students need an India-first (`₹`, `en-IN` formatting) expense tracker without forced sign-ups.
   - Open `http://localhost:5173` and point out the **Demo Mode** badge and the pre-seeded realistic student transactions on the **Dashboard** (Balance, Income, Expense, Savings Rate KPIs, and Chart.js graphs).
2. **0:45 – 1:45 | Live Transaction CRUD & Validation**
   - Click **"+ Add Transaction"**, intentionally submit an invalid/empty amount to show `validators.js` inline error handling, then add a real expense (e.g., `Hostel Mess Fee`, `₹3,500`, `Food`).
   - Show the toast confirmation and how the Dashboard KPIs and Doughnut chart update immediately.
3. **1:45 – 2:45 | Monthly Budgets & Threshold Alerts**
   - Open **Budgets**, set a tight limit on `Food` so usage crosses `80%` or `100%`, and highlight the Amber (`Warning`) / Red (`Exceeded`) progress bar and Dashboard alert banner.
4. **2:45 – 3:45 | Categories & CSV Import/Export (Reports)**
   - Visit **Categories** to create a custom category (e.g., `☕ Chai & Snacks`).
   - Visit **Reports**, show the rule-based Smart Insights, and click **Export CSV** to demonstrate portable data export.
5. **3:45 – 5:00 | Architecture, Security & Automated Tests**
   - Briefly show `src/services/storageService.js` (how `demo` and `supabase` share one clean async interface) and `supabase/schema.sql` (RLS policies).
   - Run `npm test` in the terminal to prove all unit tests pass.

---

## 11. Limitations & Future Scope

### Current Limitations
- **Demo Mode is Browser-Local:** Data in `localStorage` stays on the current browser/device unless synced via Supabase.
- **Manual / CSV Entry:** Does not automatically read SMS or live UPI bank APIs (due to Indian banking/RBI API restrictions for personal apps).
- **Single Currency:** Designed specifically for Indian Rupees (`INR` / `₹`).

### Future Scope
- **UPI / Bank SMS & Receipt OCR:** Parse UPI confirmation screenshots or PDF bank statements automatically.
- **Recurring Transactions & Split Expenses:** Auto-log monthly hostel rent/subscriptions and split bills with roommates.
- **PWA (Progressive Web App):** Add a Service Worker and `manifest.json` for offline mobile installation on Android/iOS.
- **Live Gemini AI Insights:** Deploy a lightweight Supabase Edge Function to generate personalized monthly savings recommendations.
