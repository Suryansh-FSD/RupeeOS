# RupeeOS — End-to-End Test Report

**Test Environment:** Local Vite Dev Server (`http://localhost:5173/`) + Headless Google Chrome (`playwright-core`, isolated in `/tmp/pw-runner`)  
**Date:** 2026-12-22  

---

## 1. 14-Step Clean-State User Journey (`PASS`)

| Step | Action | Expected | Observed | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Clear All Data → Fresh clean state | `₹0.00` balance & empty state | `₹0.00` + custom SVG empty state | `PASS` |
| 2 | Add ₹5,000 income (`Audit Income`, `Salary`) | Added | Added & persisted | `PASS` |
| 3 | Add ₹250 food expense (`Audit Food`, `Food`) | Added | Added & persisted | `PASS` |
| 4 | Edit `Audit Food` to ₹300 | Updated to ₹300 | Row updated to `₹300.00` | `PASS` |
| 5 | Add ₹500 transport (`Audit Transport`, `Travel`) | Added | Added & persisted | `PASS` |
| 6 | Create ₹2,000 monthly `Food` budget | Saved | Saved | `PASS` |
| 7 | Verify Dashboard KPIs | Income `₹5,000`, Expenses `₹800`, Balance `₹4,200` | `["₹4,200.00", "₹5,000.00", "₹800.00", "₹4,200.00"]` | `PASS` |
| 8 | Verify Category totals | Food `₹300`, Travel `₹500` | `Food: ₹300.00`, `Travel: ₹500.00` | `PASS` |
| 9 | Verify Budget progress | Spent `₹300`, Remaining `₹1,700` (15%) | `₹300.00`, `₹1,700.00`, `15%` | `PASS` |
| 10 | Verify Reports | Income `₹5,000`, Expenses `₹800`, Savings `₹4,200`, 3 charts | Exact match + 3 canvases | `PASS` |
| 11 | Export transactions as CSV | Valid CSV with all 3 rows | `rupeeos-transactions-2026-12-22.csv` downloaded with all 3 rows | `PASS` |
| 12–13 | Reload page & confirm persistence | All 3 transactions survive reload | `persistedAll3: true` | `PASS` |
| 14 | Restore clean demo state | Original seeded demo data restored | Reset Demo Data confirmed | `PASS` |

---

## 2. Multi-Viewport Responsive Checks (`PASS`)
All 8 viewport checks verified `document.documentElement.scrollWidth <= window.innerWidth` (`overflow: false`):
- `desktop-1440-dashboard` & `desktop-1440-transactions`: `1440 / 1440`, `overflow: false`
- `laptop-1024-dashboard` & `laptop-1024-transactions`: `1024 / 1024`, `overflow: false`
- `tablet-768-dashboard` & `tablet-768-transactions`: `768 / 768`, `overflow: false`
- `mobile-390-dashboard` & `mobile-390-transactions`: `390 / 390`, `overflow: false`

## 3. Console, Network & Accessibility (`PASS`)
- `consoleErrors`: `0`
- `pageErrors`: `0`
- `failedRequests`: `0`
- `prefers-reduced-motion: reduce`: `true`

## 4. Unit Tests & Build (`PASS`)
- `npm test` (`node --test tests/*.test.js`): **41/41 passed** (`0 fail`, `0 skipped`, `132.78 ms`)
- `npm run build` (`vite build`): **Passed** (`71` modules transformed in `592 ms`)
