# Ruppee Agent — AI Provider Configuration

## 1. Verified Supported Models

Models were selected from official provider documentation:

- **Google Gemini (Primary Provider)** — `https://ai.google.dev/gemini-api/docs/models`
  - `gemini-3.8-flash` (Default Primary): Complex financial reasoning, spending analysis, budget recommendations, and tool selection.
  - `gemini-3.5-flash-lite` (Fast Tier): Low-latency summaries.
- **Groq (Optional Secondary / Fallback)** — `https://console.groq.com/docs/models`
  - `openai/gpt-oss-120b` (Default Secondary): High-capability 120B model on Groq for conversational responses and fallback.
  - `openai/gpt-oss-20b` (Ultra-Fast Tier): Lightweight balance and spending lookups.

## 2. Server-Side Secrets Setup (Supabase Edge Function)

Store provider keys strictly as Supabase Edge Function secrets (never in `VITE_*` variables or frontend code):

```bash
npx supabase secrets set GEMINI_API_KEY="your-gemini-key"
npx supabase secrets set GROQ_API_KEY="your-groq-key"
npx supabase functions deploy financial-agent
```

## 3. User-Configurable Policy (Settings Page)

In **Settings → Ruppee Agent — AI Provider Configuration**, users can configure:
- **Primary Gemini Model**: `gemini-3.8-flash` or `gemini-3.5-flash-lite`
- **Secondary Groq Model**: `llama-3.3-70b-versatile` or `llama-3.1-8b-instant`
- **Enable Groq secondary provider**: On/Off (off by default)
- **Allow safe fallback on provider failure**: On/Off (on by default)
- **Routing Policy**: `Gemini Primary (Recommended)` or `Fast Groq for Lightweight Queries`
- **Check Provider Status**: Probes `financial-agent` (`{ probe: true }`) to verify which server-side secrets are configured without exposing keys.
