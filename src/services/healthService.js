/**
 * Live integration health check service for RupeeOS.
 * Performs actual runtime probes against each integration and reports both
 * `status` and `stage` to clearly distinguish configured, reachable,
 * authenticated, and operational states.
 */

import { getAAProviderStatus } from './bankIntegrationService.js';
import { fetchINRReferenceRates } from './currencyService.js';
import { getSettings } from './storageService.js';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient.js';

function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function readSupabaseUrlAndKey() {
  const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
  const url = typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : '';
  const anonKey =
    typeof env.VITE_SUPABASE_ANON_KEY === 'string' ? env.VITE_SUPABASE_ANON_KEY.trim() : '';
  return { url, anonKey };
}

async function hasActiveSupabaseSession(client) {
  try {
    const { data, error } = await client.auth.getSession();
    return !error && Boolean(data?.session?.user);
  } catch {
    return false;
  }
}

async function checkSupabaseAuth() {
  const start = nowMs();
  const id = 'supabaseAuth';
  const name = 'Supabase Auth';

  if (!isSupabaseConfigured()) {
    return {
      id,
      name,
      status: 'awaiting_credentials',
      stage: 'configured',
      detail: 'Supabase URL or Anon Key not configured (Demo Mode active).',
      latencyMs: Math.round(nowMs() - start)
    };
  }

  const client = getSupabaseClient();
  const { url, anonKey } = readSupabaseUrlAndKey();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const [sessionRes, healthRes] = await Promise.all([
      client.auth.getSession(),
      fetch(`${url.replace(/\/$/, '')}/auth/v1/health`, {
        method: 'GET',
        headers: { apikey: anonKey },
        signal: controller.signal
      })
    ]);

    if (!healthRes.ok) {
      return {
        id,
        name,
        status: 'error',
        stage: 'configured',
        detail: `Auth health endpoint returned HTTP ${healthRes.status}.`,
        latencyMs: Math.round(nowMs() - start)
      };
    }

    if (sessionRes.error) {
      return {
        id,
        name,
        status: 'error',
        stage: 'reachable',
        detail: sessionRes.error.message || 'Failed to read Supabase session.',
        latencyMs: Math.round(nowMs() - start)
      };
    }

    const hasSession = Boolean(sessionRes.data?.session?.user);
    return {
      id,
      name,
      status: hasSession ? 'operational' : 'reachable',
      stage: hasSession ? 'operational' : 'reachable',
      detail: hasSession
        ? 'Auth endpoint healthy (authenticated session active).'
        : 'Auth endpoint reachable (no user signed in).',
      latencyMs: Math.round(nowMs() - start)
    };
  } catch (err) {
    return {
      id,
      name,
      status: 'error',
      stage: 'configured',
      detail:
        err?.name === 'AbortError'
          ? 'Supabase Auth health check timed out.'
          : err?.message || 'Failed to reach Supabase Auth.',
      latencyMs: Math.round(nowMs() - start)
    };
  } finally {
    clearTimeout(timer);
  }
}

async function checkSupabaseDatabase() {
  const start = nowMs();
  const id = 'supabaseDatabase';
  const name = 'Supabase Postgres';

  if (!isSupabaseConfigured()) {
    return {
      id,
      name,
      status: 'awaiting_credentials',
      stage: 'configured',
      detail: 'Supabase URL or Anon Key not configured (Demo Mode active).',
      latencyMs: Math.round(nowMs() - start)
    };
  }

  const client = getSupabaseClient();
  try {
    const [{ error }, authenticated] = await Promise.all([
      client.from('profiles').select('id').limit(1),
      hasActiveSupabaseSession(client)
    ]);

    if (error) {
      return {
        id,
        name,
        status: 'error',
        stage: 'configured',
        detail: error.message || 'Database query failed.',
        latencyMs: Math.round(nowMs() - start)
      };
    }

    return {
      id,
      name,
      status: authenticated ? 'operational' : 'reachable',
      stage: authenticated ? 'operational' : 'reachable',
      detail: authenticated
        ? 'Postgres query (public.profiles) succeeded with authenticated session.'
        : 'Postgres endpoint reachable (public.profiles query succeeded; sign in for user-scoped RLS).',
      latencyMs: Math.round(nowMs() - start)
    };
  } catch (err) {
    return {
      id,
      name,
      status: 'error',
      stage: 'configured',
      detail: err?.message || 'Failed to query Supabase Postgres.',
      latencyMs: Math.round(nowMs() - start)
    };
  }
}

async function checkSupabaseStorage() {
  const start = nowMs();
  const id = 'supabaseStorage';
  const name = 'Supabase Storage (receipts)';

  if (!isSupabaseConfigured()) {
    return {
      id,
      name,
      status: 'awaiting_credentials',
      stage: 'configured',
      detail: 'Supabase URL or Anon Key not configured (Demo Mode active).',
      latencyMs: Math.round(nowMs() - start)
    };
  }

  const client = getSupabaseClient();
  try {
    const [{ error }, authenticated] = await Promise.all([
      client.storage.from('receipts').list('', { limit: 1 }),
      hasActiveSupabaseSession(client)
    ]);

    if (error) {
      return {
        id,
        name,
        status: 'error',
        stage: 'configured',
        detail: error.message || 'Unable to access "receipts" storage bucket.',
        latencyMs: Math.round(nowMs() - start)
      };
    }

    return {
      id,
      name,
      status: authenticated ? 'operational' : 'reachable',
      stage: authenticated ? 'operational' : 'reachable',
      detail: authenticated
        ? 'Storage bucket "receipts" operational (authenticated).'
        : 'Storage bucket "receipts" reachable (sign in for user-folder uploads).',
      latencyMs: Math.round(nowMs() - start)
    };
  } catch (err) {
    return {
      id,
      name,
      status: 'error',
      stage: 'configured',
      detail: err?.message || 'Failed to reach Supabase Storage.',
      latencyMs: Math.round(nowMs() - start)
    };
  }
}

async function checkSupabaseRealtime() {
  const start = nowMs();
  const id = 'supabaseRealtime';
  const name = 'Supabase Realtime';

  if (!isSupabaseConfigured()) {
    return {
      id,
      name,
      status: 'awaiting_credentials',
      stage: 'configured',
      detail: 'Supabase URL or Anon Key not configured (Demo Mode active).',
      latencyMs: Math.round(nowMs() - start)
    };
  }

  const client = getSupabaseClient();
  const authenticated = await hasActiveSupabaseSession(client);
  const channel = client.channel(`rupeeos-health-${Date.now()}`);

  return await new Promise((resolve) => {
    let settled = false;
    const finish = async (status, stage, detail) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        await client.removeChannel(channel);
      } catch {
        // Ignore cleanup errors.
      }
      resolve({
        id,
        name,
        status,
        stage,
        detail,
        latencyMs: Math.round(nowMs() - start)
      });
    };

    const timer = setTimeout(() => {
      void finish('error', 'configured', 'Realtime subscription timed out after 4 seconds.');
    }, 4000);

    try {
      channel.subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          void finish(
            authenticated ? 'operational' : 'reachable',
            authenticated ? 'operational' : 'reachable',
            authenticated
              ? 'Realtime WebSocket channel subscribed (authenticated).'
              : 'Realtime WebSocket channel reachable (unauthenticated).'
          );
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          void finish(
            'error',
            'configured',
            err?.message || `Realtime channel status: ${status}.`
          );
        }
      });
    } catch (err) {
      void finish(
        'error',
        'configured',
        err?.message || 'Failed to subscribe to Realtime channel.'
      );
    }
  });
}

async function probeSupabaseEdgeFunction({
  id,
  name,
  functionName,
  notConfiguredDetail,
  unauthenticatedDetail
}) {
  const start = nowMs();

  if (!isSupabaseConfigured()) {
    return {
      id,
      name,
      status: 'awaiting_credentials',
      stage: 'configured',
      detail: notConfiguredDetail,
      latencyMs: Math.round(nowMs() - start)
    };
  }

  const client = getSupabaseClient();
  try {
    const { data: sessionData } = await client.auth.getSession();
    if (!sessionData?.session) {
      return {
        id,
        name,
        status: 'awaiting_credentials',
        stage: 'configured',
        detail: unauthenticatedDetail,
        latencyMs: Math.round(nowMs() - start)
      };
    }

    const { data, error } = await client.functions.invoke(functionName, {
      body: { probe: true }
    });

    if (error) {
      let detail = error.message || `${functionName} Edge Function probe failed.`;
      const statusCode = error?.context?.status;
      try {
        if (error.context && typeof error.context.json === 'function') {
          const body = await error.context.json();
          if (typeof body?.error === 'string' && body.error.trim()) {
            detail = body.error.trim();
          }
        }
      } catch {
        // Ignore parse error.
      }
      const isMissingKey =
        statusCode === 503 || detail.toUpperCase().includes('GEMINI_API_KEY');
      return {
        id,
        name,
        status: isMissingKey ? 'awaiting_credentials' : 'error',
        stage: 'authenticated',
        detail,
        latencyMs: Math.round(nowMs() - start)
      };
    }

    return {
      id,
      name,
      status: 'operational',
      stage: 'operational',
      detail: `Edge Function ready (${data?.model || 'gemini-2.5-flash'}).`,
      latencyMs: Math.round(nowMs() - start)
    };
  } catch (err) {
    return {
      id,
      name,
      status: 'error',
      stage: 'authenticated',
      detail: err?.message || `Failed to probe ${functionName} Edge Function.`,
      latencyMs: Math.round(nowMs() - start)
    };
  }
}

async function checkAiEdgeFunction(settings) {
  const start = nowMs();
  const id = 'aiEdgeFunction';
  const name = 'AI Insights (Gemini / Edge Function)';
  const customEndpoint =
    typeof settings?.aiEndpoint === 'string' ? settings.aiEndpoint.trim() : '';

  if (customEndpoint) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(customEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ probe: true }),
        signal: controller.signal
      });
      if (res.ok) {
        return {
          id,
          name,
          status: 'operational',
          stage: 'operational',
          detail: 'Custom AI insights endpoint responded OK.',
          latencyMs: Math.round(nowMs() - start)
        };
      }
      return {
        id,
        name,
        status: res.status === 503 ? 'awaiting_credentials' : 'error',
        stage: res.status === 503 ? 'reachable' : 'configured',
        detail: `Custom AI endpoint responded with HTTP ${res.status}.`,
        latencyMs: Math.round(nowMs() - start)
      };
    } catch (err) {
      return {
        id,
        name,
        status: 'error',
        stage: 'configured',
        detail:
          err?.name === 'AbortError'
            ? 'Custom AI endpoint probe timed out.'
            : err?.message || 'Failed to reach custom AI endpoint.',
        latencyMs: Math.round(nowMs() - start)
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return probeSupabaseEdgeFunction({
    id,
    name,
    functionName: 'ai-insights',
    notConfiguredDetail: 'Configure Supabase or a custom AI endpoint in Settings.',
    unauthenticatedDetail: 'Sign in with Supabase to invoke the ai-insights Edge Function.'
  });
}

async function checkOcrEdgeFunction() {
  return probeSupabaseEdgeFunction({
    id: 'ocrEdgeFunction',
    name: 'Receipt OCR (Gemini / Edge Function)',
    functionName: 'receipt-ocr',
    notConfiguredDetail: 'Configure Supabase in Settings to enable Receipt OCR.',
    unauthenticatedDetail: 'Sign in with Supabase to invoke the receipt-ocr Edge Function.'
  });
}

async function checkCurrencyApi() {
  const start = nowMs();
  const id = 'currencyApi';
  const name = 'Currency Rates (Frankfurter)';

  const res = await fetchINRReferenceRates(6000);
  if (!res.error && res.rates) {
    return {
      id,
      name,
      status: 'operational',
      stage: 'operational',
      detail: `Live rates loaded (1 INR = $${res.rates.USD} USD, ${res.date}).`,
      latencyMs: Math.round(nowMs() - start)
    };
  }

  return {
    id,
    name,
    status: 'error',
    stage: 'configured',
    detail: res.error || 'Currency API unreachable.',
    latencyMs: Math.round(nowMs() - start)
  };
}

function checkN8nWebhook(settings) {
  const start = nowMs();
  const id = 'n8nWebhook';
  const name = 'n8n Webhook';
  const rawUrl =
    typeof settings?.n8nWebhookUrl === 'string' ? settings.n8nWebhookUrl.trim() : '';

  if (!rawUrl) {
    return {
      id,
      name,
      status: 'awaiting_credentials',
      stage: 'configured',
      detail: 'No n8n webhook URL configured in Settings.',
      latencyMs: Math.round(nowMs() - start)
    };
  }

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return {
        id,
        name,
        status: 'configured',
        stage: 'configured',
        detail: `Configured (${parsed.origin}) — not triggered during health check.`,
        latencyMs: Math.round(nowMs() - start)
      };
    }
  } catch {
    // Fall through to error.
  }

  return {
    id,
    name,
    status: 'error',
    stage: 'configured',
    detail: 'Configured n8n webhook URL is invalid.',
    latencyMs: Math.round(nowMs() - start)
  };
}

function checkBankAA() {
  const start = nowMs();
  const aaStatus = getAAProviderStatus();
  return {
    id: 'bankAA',
    name: 'Bank Sync (RBI Account Aggregator)',
    status: 'awaiting_credentials',
    stage: 'configured',
    detail: aaStatus.message,
    latencyMs: Math.round(nowMs() - start)
  };
}

function checkLocalStorage() {
  const start = nowMs();
  const id = 'localStorage';
  const name = 'Browser LocalStorage';
  const probeKey = '__rupeeos_health_probe__';
  const probeVal = String(Date.now());

  try {
    if (typeof globalThis.localStorage === 'undefined') {
      return {
        id,
        name,
        status: 'disconnected',
        stage: 'configured',
        detail: 'LocalStorage API is not available in this environment.',
        latencyMs: Math.round(nowMs() - start)
      };
    }

    globalThis.localStorage.setItem(probeKey, probeVal);
    const readBack = globalThis.localStorage.getItem(probeKey);
    globalThis.localStorage.removeItem(probeKey);

    if (readBack !== probeVal) {
      return {
        id,
        name,
        status: 'error',
        stage: 'configured',
        detail: 'LocalStorage read/write verification mismatch.',
        latencyMs: Math.round(nowMs() - start)
      };
    }

    return {
      id,
      name,
      status: 'operational',
      stage: 'operational',
      detail: 'LocalStorage read/write verified.',
      latencyMs: Math.round(nowMs() - start)
    };
  } catch (err) {
    return {
      id,
      name,
      status: 'error',
      stage: 'configured',
      detail: err?.message || 'LocalStorage read/write failed.',
      latencyMs: Math.round(nowMs() - start)
    };
  }
}

/**
 * Runs live health probes across all RupeeOS integrations.
 * @returns {Promise<{
 *   checkedAt: string,
 *   services: Array<{
 *     id: string,
 *     name: string,
 *     status: 'operational' | 'authenticated' | 'reachable' | 'configured' | 'awaiting_credentials' | 'disconnected' | 'error',
 *     stage: 'configured' | 'reachable' | 'authenticated' | 'operational',
 *     detail: string,
 *     latencyMs: number
 *   }>
 * }>}
 */
export async function runIntegrationHealthCheck() {
  let settings = {};
  try {
    settings = (await getSettings()) || {};
  } catch {
    settings = {};
  }

  const [
    supabaseAuth,
    supabaseDatabase,
    supabaseStorage,
    supabaseRealtime,
    aiEdgeFunction,
    ocrEdgeFunction,
    currencyApi
  ] = await Promise.all([
    checkSupabaseAuth(),
    checkSupabaseDatabase(),
    checkSupabaseStorage(),
    checkSupabaseRealtime(),
    checkAiEdgeFunction(settings),
    checkOcrEdgeFunction(),
    checkCurrencyApi()
  ]);

  const n8nWebhook = checkN8nWebhook(settings);
  const bankAA = checkBankAA();
  const localStorageStatus = checkLocalStorage();

  return {
    checkedAt: new Date().toISOString(),
    services: [
      supabaseAuth,
      supabaseDatabase,
      supabaseStorage,
      supabaseRealtime,
      aiEdgeFunction,
      ocrEdgeFunction,
      currencyApi,
      n8nWebhook,
      bankAA,
      localStorageStatus
    ]
  };
}
