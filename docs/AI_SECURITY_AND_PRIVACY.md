# Ruppee Agent — Security & Privacy Controls

## 1. Credential Protection

- `GEMINI_API_KEY` and `GROQ_API_KEY` are read exclusively via `Deno.env.get(...)` inside `supabase/functions/financial-agent/index.ts`.
- Neither key is ever present in `src/`, `index.html`, `localStorage`, `.env.example`, or client network payloads.

## 2. Authentication & User Isolation

- `financial-agent` requires a valid Supabase `Authorization: Bearer <jwt>` header and validates the user via `supabase.auth.getUser(token)` (`401 Unauthorized` on missing/invalid JWT).
- Conversation history in `conversationService.js` is scoped by `scopeId` (`user.id` in Supabase Mode, `'demo'` in Demo Mode), preventing cross-user access.
- `financialContext.js` strips PII (`email`, `user_id`, `receiptPath`) and caps recent transaction payloads to 30 sanitized records.

## 3. Request Guardrails & Rate Limiting

- **Method restriction**: `POST` only (`405` otherwise).
- **Payload size limit**: 64 KB maximum (`413 Payload Too Large`).
- **Per-user rate limit**: Sliding window of 20 requests/minute per authenticated user (`429 Too Many Requests`).
- **Provider timeouts**: `18s` `AbortController` timeout per upstream Gemini/Groq call.

## 4. Write Tool Confirmation Gate

- Write tools (`create_transaction`, `update_transaction`, `delete_transaction`, `create_budget`) **cannot** execute automatically.
- `prepareWriteProposal` validates every field via `validateTransaction` / `validateBudget` and verifies ownership of existing transaction IDs.
- The user sees an **Action Confirmation Card** in Ruppee Agent and must explicitly click **Approve & Save** before `executeApprovedWriteTool` invokes RupeeOS's storage services.
