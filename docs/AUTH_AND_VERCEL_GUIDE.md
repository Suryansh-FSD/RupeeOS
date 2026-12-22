# RupeeOS — Supabase Central Auth & Vercel Hobby Deployment Guide

**Supabase Project:** `RupeeOS` (`sfvlwvzdvfvsyrgbgzyd`)  
**Auth Provider:** Supabase Authentication (Sole Provider — Email/Password, Email Verification, Google OAuth, Password Reset)

---

## 1. Vercel Hobby Environment Variables

In **Vercel Dashboard → Project → Settings → Environment Variables** (for Production & Preview), configure ONLY public client variables:

| Variable | Value | Scope |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | `https://sfvlwvzdvfvsyrgbgzyd.supabase.co` | Production, Preview, Development |
| `VITE_SUPABASE_ANON_KEY` | `<your-supabase-publishable-or-anon-key>` | Production, Preview, Development |

**NEVER** add `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or OAuth Client Secrets as `VITE_*` variables. Server-side secrets belong exclusively in `supabase secrets set ...`.

---

## 2. Supabase Authentication Redirect URLs (No Broad Wildcards)

In **Supabase Dashboard → Authentication → URL Configuration**:

1. **Site URL:**
   - Set to your Vercel production domain (e.g. `https://rupee-os.vercel.app`)
2. **Additional Redirect URLs** (add explicit origins only):
   - `http://localhost:5173` (Local Vite dev)
   - `http://localhost:4173` (Local Vite preview)
   - `https://rupee-os.vercel.app` (Vercel production domain)
   - `https://rupee-os-*.vercel.app` (Scoped Vercel preview deployments for this project only — never use `*` or `https://*.vercel.app`)

---

## 3. Google OAuth Configuration

1. Create OAuth 2.0 credentials in **Google Cloud Console → APIs & Services → Credentials**:
   - **Authorized JavaScript origins:** `http://localhost:5173`, `https://rupee-os.vercel.app`
   - **Authorized redirect URI:** `https://sfvlwvzdvfvsyrgbgzyd.supabase.co/auth/v1/callback`
2. Enable **Google** in **Supabase Dashboard → Authentication → Providers → Google** and paste the Google Client ID and Client Secret (kept server-side in Supabase, never in RupeeOS frontend code).

---

## 4. Auth & Authorization Checklist

- **Session Persistence & Refresh:** Configured in `src/services/supabaseClient.js` (`persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: true`).
- **Password Recovery:** Handled in `src/main.js` via `onAuthStateChange` (`PASSWORD_RECOVERY` event) + `updatePassword()` in `src/services/authService.js`.
- **RLS Enforcement:** Enabled on `profiles`, `categories`, `transactions`, `budgets` (`TO authenticated` using `(select auth.uid())`), plus private `receipts` Storage bucket folder isolation.
- **Edge Functions:** `ai-insights` and `receipt-ocr` verify JWTs via `supabase.auth.getUser(token)` and never trust frontend-supplied user IDs.
