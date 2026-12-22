# Ruppee Agent — Test & Verification Report

## 1. Automated Unit & Security Tests (`npm test`)

- **Command**: `npm test` (`node --test tests/*.test.js`)
- **Result**: **PASS** — 63/63 tests passed (`tests/ruppeeAgent.test.js` + all existing RupeeOS suites).
- **Mocked / Unit-Verified Scenarios**:
  - Gemini & Groq model validation and rejection of unverified model strings (**PASS**).
  - Provider Router default Gemini selection and lightweight Groq routing (**PASS**).
  - Provider Router disabled-fallback enforcement (never silently switches when `fallbackEnabled: false`) (**PASS**).
  - Provider Router safe fallback to Groq with honest `provider: 'groq'` and `fallbackUsed: true` attribution (**PASS**).
  - Financial Context PII stripping (`email` excluded) and verified INR calculations (**PASS**).
  - Tool Registry read execution and strict rejection of invalid/unapproved write operations (**PASS**).
  - Conversation Memory user isolation (`user_a` vs `user_b`) and provider-agnostic history (**PASS**).
  - Deterministic Local Financial Engine natural-language queries and write-confirmation proposals (**PASS**).

## 2. Production Build (`npm run build`)

- **Command**: `npm run build`
- **Result**: **PASS** — Vite 6.4.6 transformed 83 modules in 639ms.

## 3. Live Provider & Edge Function Status

| Component | Status | Details |
|---|---|---|
| Local Deterministic Engine (`Demo Mode`) | **PASS** | Verified in unit tests and headless Chrome (`http://localhost:5173/#assistant`) |
| `financial-agent` Edge Function | **LIVE DEPLOYED** | Deployed to `https://sfvlwvzdvfvsyrgbgzyd.supabase.co/functions/v1/financial-agent`; unauthenticated `POST` verified returning `401` |
| Live Gemini & Groq API Keys | **LIVE VERIFIED** | `gemini-3.8-flash` (`HTTP 200 OK`) and Groq `openai/gpt-oss-120b` / `openai/gpt-oss-20b` (`HTTP 200 OK`) verified and stored as Supabase server-side secrets (`GEMINI_API_KEY`, `GROQ_API_KEY`) |
