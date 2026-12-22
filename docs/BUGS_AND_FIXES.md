# RupeeOS — Bugs Discovered & Fixes Made

**Audit Date:** 2026-12-22

| # | Severity | File | Issue Discovered | Fix Applied | Verification |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | High | `.env.example` | Contained a real Supabase URL and anon JWT instead of placeholder values | Replaced with `https://your-project-id.supabase.co` and `your-anon-key-here` | Verified `.env.example` clean |
| 2 | Medium | `src/utils/finance.js` | `filterTransactions` included dateless transactions (`date === ''`) when only `endDate` was provided (`'' > endDate` was `false`) | Added `if ((startDate || endDate) && !txDate) return false;` | Added unit test in `tests/finance.test.js`; 41/41 pass |
| 3 | Medium | `src/services/storageService.js` | `importBackupJSON` threw raw `SyntaxError` on malformed JSON, allowed array `settings`, spread arbitrary keys, and allowed 500-char `receiptPath` (DB limit is 260) | Normalized invalid JSON error, rejected array `settings`, whitelisted allowed settings keys, capped `receiptPath` (260) and `category` (40) | Added unit test in `tests/storageService.test.js`; 41/41 pass |
| 4 | Medium | `src/services/storageService.js` | `getSettings()` did not catch thrown network errors from Supabase `profiles` query | Wrapped Supabase query in `try/catch` to fall back cleanly to `localSettings` | Verified in code & `npm test` |
| 5 | Medium | `src/services/storageService.js` | `getReceiptSignedUrl` did not reject blank paths or `..` path traversal, and `uploadTransactionReceipt` allowed leading dots in filenames | Added blank/traversal validation in `getReceiptSignedUrl`, checked `data?.signedUrl`, and stripped leading dots in `uploadTransactionReceipt` | Added unit test in `tests/storageService.test.js`; 41/41 pass |
| 6 | Low | `src/services/storageService.js` | `mapTransactionToDB` previously sent `receipt_path: null` while DB column is `NOT NULL DEFAULT ''` | Changed fallback to `''` | Verified in `storageService.js` & migration SQL |
