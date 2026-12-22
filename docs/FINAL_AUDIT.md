# RupeeOS — Codebase Audit Report (Stage 1)

**Workspace:** `/Users/suryanshdixit/Desktop/Rupee OS`  
**Baseline Checks:**
- `npm test`: 27/27 tests passing (`node --test tests/*.test.js`)
- `npm run build`: Succeeded (`vite build` — 68 modules transformed, 1 chunk size warning at `569.58 kB`)

---

## Summary of Findings

| Severity | Count | Key Areas |
| :--- | :---: | :--- |
| **High** | 2 | Category rename orphaning transactions/budgets; Supabase `budgets` `onConflict` mismatch |
| **Medium** | 8 | CSV formula injection, unvalidated JSON backup import, `.env` placeholder check bug, category ID collision, missing `try/catch` in `settings.js`, `writeJSON` quota handling, chart instance leaks on navigation, WCAG AA contrast on `--text-muted` |
| **Low** | 10 | Unused exports (`exportBackupJSON`, `importBackupJSON`, `getDemoUserProfile`), duplicate helpers (`MONTH_RE`, URL validation, form error handlers, AI insights UI), accessibility focus/labels, font mismatch in `charts.js`, docs drift, Vite chunk size warning |

---

## 1. Security Vulnerabilities

### [MEDIUM] 1.1 CSV Formula Injection in `transactionsToCSV`
- **File:** `src/utils/finance.js:410-445`
- **Details:** `escapeCSVField` only quotes fields containing `,`, `"`, `\r`, or `\n`. If a transaction's `title` or `notes` begins with `=`, `+`, `-`, `@`, `\t`, or `\r` (e.g., `=HYPERLINK(...)` or `+cmd|...`), spreadsheet applications (Excel, Google Sheets, LibreOffice Calc) will evaluate the cell as a formula when the exported `.csv` is opened.
- **Recommended Fix:** Neutralize formula-triggering prefixes in `escapeCSVField` (e.g., prefix with a leading `'` or `\t` when `/^[=+\-@\t\r]/` matches, and ensure round-trip tests account for it).

### [MEDIUM] 1.2 Unvalidated JSON Backup Restoration in `importBackupJSON`
- **File:** `src/services/storageService.js:837-863`
- **Details:** `importBackupJSON(jsonString)` only checks `Array.isArray(parsed.transactions)` before writing `categories`, `transactions`, `budgets`, and `settings` directly to `localStorage`. It does not validate individual transaction amounts/dates/types, category hex colors, budget limits, or `aiEndpoint`/`n8nWebhookUrl` URL protocols (`javascript:` or `ftp:` could be injected into settings). It also silently ignores `mode === 'supabase'` and never syncs restored data to Supabase.
- **Recommended Fix:** Run `validateTransaction`, `validateCategory`, `validateBudget`, and `validateSettings` on imported records, reject malformed entries, and either sync to Supabase when authenticated or document that backup restore targets local storage.

### [LOW/MEDIUM] 1.3 Incomplete Placeholder Check in `isSupabaseConfigured`
- **File:** `src/services/supabaseClient.js:23` vs `.env.example:20-21`
- **Details:** `isSupabaseConfigured()` checks `anonKey.includes('your-anon-key')`, whereas `.env.example` sets `VITE_SUPABASE_ANON_KEY=your-supabase-anon-public-key` (which does **not** contain `'your-anon-key'`). If a user copies `.env.example` and only updates `VITE_SUPABASE_URL`, `isSupabaseConfigured()` will treat the placeholder key as valid and attempt network auth calls.
- **Recommended Fix:** Check `anonKey.includes('your-supabase-anon') || anonKey.includes('your-anon-key')` (or align `.env.example` and `supabaseClient.js`).

### [LOW] 1.4 Unvalidated `cat.color` Interpolated into Inline `style`
- **File:** `src/pages/categories.js:209`
- **Details:** `background-color: ${escapeHtml(cat.color)}20; border: 1px solid ${escapeHtml(cat.color)}40;` assumes `cat.color` is always a valid hex color. While `validateCategory` enforces `HEX_COLOR_RE` in the UI, `storageService.saveCategory` (`src/services/storageService.js:666-672`) and `importBackupJSON` do not enforce it, allowing arbitrary CSS property injection in `style="..."` if storage is modified or imported.
- **Recommended Fix:** Validate `cat.color` against `/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/` before interpolating into `style`, falling back to `#64748b`.

---

## 2. Bugs, Logic Gaps & Missing Error Handling

### [HIGH] 2.1 Renaming a Custom Category Orphans Existing Transactions and Budgets
- **File:** `src/pages/categories.js:126-143`, `src/services/storageService.js:658-694`
- **Details:** Transactions (`tx.category`) and budgets (`budget.category`) reference categories by **display name** rather than `category.id`. When a user edits a custom category and changes its `name`, `saveCategory` updates only the category record. Existing transactions and budgets keep the old category name, causing them to disappear from category totals in `categories.js` and lose icons/colors across `transactions.js` and `budgets.js`.
- **Recommended Fix:** When `saveCategory` updates an existing category whose `name` changed, cascade the rename to all matching `transactions` and `budgets` in both `localStorage` and Supabase.

### [HIGH] 2.2 Supabase `saveBudget` `onConflict` Mismatch with `schema.sql`
- **File:** `src/services/storageService.js:779-782`, `supabase/schema.sql:145-146`
- **Details:** `supabase/schema.sql` defines both `PRIMARY KEY (user_id, id)` and `UNIQUE (user_id, month, category)` on `public.budgets`. However, `saveBudget` calls `.upsert(..., { onConflict: 'user_id,id' })`. If a budget is saved with a different `id` for an already-existing `(user_id, month, category)` pair, PostgreSQL will throw a unique constraint violation instead of updating the row (unlike `localStorage`, which matches by `b.id === record.id || (b.month === record.month && b.category === record.category)`).
- **Recommended Fix:** Use `{ onConflict: 'user_id,month,category' }` in `saveBudget` (or look up the existing record's `id` first).

### [MEDIUM] 2.3 Category ID Slug Collision on Creation
- **File:** `src/services/storageService.js:659-666`
- **Details:** `saveCategory` generates `id: cat.id || 'cat_' + slug`, where `slug` strips non-alphanumeric characters to `_`. Creating `"Food & Drink"` and `"Food - Drink"` both produce `cat_food_drink`, causing the second category to silently overwrite the first.
- **Recommended Fix:** If `!cat.id` and `cat_${slug}` already exists in `list`, append a short unique suffix (e.g., `_${generateId().slice(0, 6)}`).

### [MEDIUM] 2.4 Missing `try/catch` in Async Action Handlers in `settings.js`
- **File:** `src/pages/settings.js:390-405`, `436-439`, `450-462`
- **Details:** The click handlers for `#set-toggle-mode-btn`, `#set-signout-btn`, `#set-reset-demo-btn`, and `#set-clear-all-btn` await `saveSettings()`, `resetDemoData()`, and `clearAllLocalData()` without `try/catch`. In Supabase mode or restricted `localStorage` environments, failures result in unhandled promise rejections with no error toast.
- **Recommended Fix:** Wrap each async handler body in `try { ... } catch (err) { showToast(err?.message || 'Operation failed', 'error'); }`.

### [MEDIUM] 2.5 Unhandled `QuotaExceededError` in `writeJSON`
- **File:** `src/services/storageService.js:77-79`
- **Details:** `writeJSON` calls `getStorageBackend().setItem(key, JSON.stringify(value))` without error handling. If browser storage is full or disabled, an uncaught `DOMException` is thrown.
- **Recommended Fix:** Wrap `setItem` in `try/catch` and throw a clear, user-friendly `Error` if persistence fails.

### [MEDIUM] 2.6 Chart.js Instances Retained in `chartRegistry` Across Route Changes
- **File:** `src/components/charts.js:5`, `src/main.js:187-197`
- **Details:** Navigating away from `#dashboard` or `#reports` replaces `#main-content` via `innerHTML`, detaching `<canvas>` elements without calling `destroyChart()`. `chartRegistry` holds references to detached `Chart` instances (and their `ResizeObserver`s) until that route is visited again.
- **Recommended Fix:** Export `destroyAllCharts()` from `src/components/charts.js` and invoke it in `renderActivePage()` in `src/main.js` before rendering the next route.

### [LOW] 2.7 Full DOM Re-render on Every Search Keystroke
- **File:** `src/pages/transactions.js:633-643`
- **Details:** `#tx-search-input` calls `render(container, appContext)` on every `input` event, destroying and rebuilding the entire page and manually restoring `selectionStart`. This breaks IME composition and drops `selectionEnd` / `selectionDirection`.
- **Recommended Fix:** Update only the table body (`<tbody>`) and summary bar on search input, or debounce and preserve full selection state.

### [LOW] 2.8 `settings.js` Bypasses `storageService` for Clearing Local Data
- **File:** `src/pages/settings.js:450-457`
- **Details:** `#set-clear-all-btn` directly calls `localStorage.setItem(STORAGE_KEYS.SEEDED, '1')`, `STORAGE_KEYS.TRANSACTIONS`, etc., coupling the UI layer directly to `localStorage`.
- **Recommended Fix:** Add a `clearUserDataKeepCategories()` (or `clearTransactionsAndBudgets()`) helper in `src/services/storageService.js`.

---

## 3. Duplicate Code & Unused Exports

### [LOW] 3.1 Unused Exports (Dead Code)
- `src/services/storageService.js:809`: `exportBackupJSON()` is never imported; `src/pages/settings.js:419-424` reimplements JSON backup inline (and omits the `app: 'RupeeOS'` and `version: 1` metadata fields).
- `src/services/storageService.js:837`: `importBackupJSON()` is never imported or wired into the Settings UI.
- `src/services/authService.js:140`: `getDemoUserProfile()` is never imported anywhere.
- `src/styles/main.css:1049`: `.user-invalid-fallback` and `.user-valid-fallback` selectors are never used in JS.

### [LOW] 3.2 Duplicate Logic Across Modules
- **`MONTH_RE` regex:** Duplicated in `src/utils/finance.js:7`, `src/utils/validators.js:6`, and `src/services/insightsService.js:17`.
- **HTTP URL validation:** `isValidHttpUrl` (`src/utils/validators.js:39-47`) and `validateHttpUrl` (`src/services/insightsService.js:39-51`) duplicate the same `new URL(...)` + `http:/https:` check.
- **Form error clearing/display:** `clearErrors` / `showErrors` with `[aria-invalid]` and `.field-error` is duplicated in `src/pages/transactions.js:194-211`, `src/pages/budgets.js:97-115`, `src/pages/categories.js:104-122`, and `src/pages/settings.js:330-350`.
- **Insights rendering & AI fetch handler:** Duplicated between `src/pages/dashboard.js:158-174, 306-343` and `src/pages/reports.js:84-100, 272-309`.

---

## 4. Accessibility Issues

### [MEDIUM] 4.1 `--text-muted` Contrast Below WCAG AA on `--bg-subtle`
- **File:** `src/styles/tokens.css:22`, `src/styles/main.css:768, 932`
- **Details:** `--text-muted` (`#6B7280`) on `--bg-subtle` (`#F3F4F6`) has a contrast ratio of ~4.37:1, which falls slightly below the WCAG 2.1 AA minimum of 4.5:1 for small text (`--text-xs: 0.75rem`, `--text-sm: 0.875rem`).
- **Recommended Fix:** Darken `--text-muted` slightly (e.g., `#596270` or `#4B5563` for small labels on `--bg-subtle`).

### [LOW] 4.2 Hidden File Input Inside `<label class="btn">` Lacks Visible Focus Indicator
- **File:** `src/pages/transactions.js:285-288`
- **Details:** `<label class="btn btn-secondary btn-sm">Choose CSV File <input id="csv-file-input" type="file" class="visually-hidden" /></label>` hides the `<input>` visually, so keyboard Tab focus onto `#csv-file-input` does not show a focus ring on the enclosing `.btn` label.
- **Recommended Fix:** Add `.btn:has(:focus-visible)` outline styling in `src/styles/main.css`.

### [LOW] 4.3 Emoji-Only Quick-Pick Buttons Lack Accessible Labels
- **File:** `src/pages/categories.js:76-78`
- **Details:** Quick-pick emoji buttons (`data-pick-emoji`) render only the raw emoji character without `aria-label` (e.g., `aria-label="Select icon 🍔"`), making them unclear for screen reader users.

### [LOW] 4.4 Chart `<canvas>` Elements Missing `role="img"`
- **File:** `src/pages/dashboard.js:228, 240`, `src/pages/reports.js:158, 172, 209`
- **Details:** `<canvas>` elements have `aria-label` but lack `role="img"`, which some screen readers require to treat `<canvas>` as an accessible graphic.

---

## 5. Inconsistent Naming, Documentation Drift & Build Notes

### [LOW] 5.1 Font Family Mismatch in `charts.js`
- **File:** `src/components/charts.js:18` vs `index.html:12` & `src/styles/tokens.css:73`
- **Details:** `charts.js` sets `FONT_FAMILY = "'Inter', system-ui, ..."`, whereas the app loads and uses `'Plus Jakarta Sans'`.

### [LOW] 5.2 Documentation Drift (`README.md` and `docs/ARCHITECTURE.md`)
- `README.md:148-151` and `docs/ARCHITECTURE.md:107-110` list only 3 test files (`finance.test.js`, `validators.test.js`, `formatters.test.js`), omitting `insightsService.test.js` and `storageService.test.js`.
- `docs/ARCHITECTURE.md:208` omits the 3rd parameter `endMonth` on `getMonthlyTrend(transactions, monthsCount = 6, endMonth = getCurrentMonth())`.
- `docs/ARCHITECTURE.md:240` lists `destroyChart(canvasId)` (actual parameter is `canvasIdOrEl`) and omits `confirmAction` in the `modal.js` contract (`docs/ARCHITECTURE.md:244`).

### [LOW] 5.3 Vite Production Bundle Chunk Size Warning
- **File:** `vite.config.js`
- **Details:** `npm run build` produces a single JS bundle (`569.58 kB` minified / `165.80 kB` gzip) and warns about exceeding `500 kB`.
- **Recommended Fix:** Configure `build.rollupOptions.output.manualChunks` in `vite.config.js` to split `chart.js` and `@supabase/supabase-js` into separate vendor chunks.
