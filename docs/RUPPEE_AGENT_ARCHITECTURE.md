# Ruppee Agent — Multi-Provider AI Architecture

## 1. Overview

**Ruppee Agent** is RupeeOS's unified, context-aware personal financial intelligence assistant. Users interact with a single consistent assistant identity (**Ruppee Agent**), while Google Gemini (primary) and Groq (optional secondary/fallback) operate transparently behind a server-side Provider Router.

```text
RupeeOS Frontend (src/pages/assistant.js)
       ↓
Unified AI Service (src/services/ai/aiService.js)
       ↓ (Supabase JWT in Cloud Mode)
Supabase Edge Function (supabase/functions/financial-agent/index.ts)
       ↓
Server-Side Provider Router
  ├── Primary: Google Gemini (gemini-3.8-flash / gemini-3.5-flash-lite)
  └── Secondary: Groq (llama-3.3-70b-versatile / llama-3.1-8b-instant)
```

In Demo Mode (or when the Edge Function is not deployed), `aiService.js` runs `runLocalFinancialEngine` using the exact same `financialContext.js` and `toolRegistry.js` deterministic calculations.

## 2. Module Responsibilities

| File | Responsibility |
|---|---|
| `src/services/ai/financialContext.js` | Deterministic financial snapshot builder (totals, MoM deltas, category breakdown, budgets, 6-month trend, PII-minimized recent transactions) |
| `src/services/ai/toolRegistry.js` | Controlled registry of 7 read tools + 4 write tools (`create_transaction`, `update_transaction`, `delete_transaction`, `create_budget`) requiring explicit user confirmation |
| `src/services/ai/conversationService.js` | User-scoped conversation memory, provider-agnostic message history, pending action confirmation state, and delete/clear controls |
| `src/services/ai/geminiProvider.js` | Verified Google Gemini model catalog (`gemini-3.8-flash`, `gemini-3.5-flash-lite`) and request metadata builder |
| `src/services/ai/groqProvider.js` | Verified Groq model catalog (`llama-3.3-70b-versatile`, `llama-3.1-8b-instant`) and request metadata builder |
| `src/services/ai/providerRouter.js` | Complexity-based routing, strict fallback enforcement, latency & attribution tracking |
| `src/services/ai/aiService.js` | Unified orchestrator connecting the UI, Edge Function (`financial-agent`), and local deterministic engine |
| `supabase/functions/financial-agent/index.ts` | Authenticated, rate-limited, size-limited Edge Function holding `GEMINI_API_KEY` and `GROQ_API_KEY` server-side |
