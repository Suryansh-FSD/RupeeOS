import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDefaultRedirectUrl,
  resendVerificationEmail,
  resetPassword,
  signInWithGoogle,
  updatePassword
} from '../src/services/authService.js';
import {
  getAAProviderStatus,
  initiateAAConsent
} from '../src/services/bankIntegrationService.js';
import { fetchINRReferenceRates } from '../src/services/currencyService.js';
import { runIntegrationHealthCheck } from '../src/services/healthService.js';
import { fetchRemoteInsights } from '../src/services/insightsService.js';
import { extractReceiptDetails } from '../src/services/ocrService.js';

test('signInWithGoogle fails gracefully when Supabase is unconfigured', async () => {
  const res = await signInWithGoogle('http://localhost:5173');
  assert.equal(res.url, null);
  assert.ok(res.error instanceof Error);
  assert.match(res.error.message, /not configured/i);
});

test('getDefaultRedirectUrl returns empty string in Node and window.location.origin in browser', () => {
  assert.equal(getDefaultRedirectUrl(), '');

  const originalWindow = globalThis.window;
  globalThis.window = { location: { origin: 'https://rupeeos.app' } };
  try {
    assert.equal(getDefaultRedirectUrl(), 'https://rupeeos.app');
  } finally {
    if (originalWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  }
});

test('resetPassword validates email and fails gracefully in Demo Mode', async () => {
  const emptyRes = await resetPassword('');
  assert.ok(emptyRes.error instanceof Error);
  assert.match(emptyRes.error.message, /valid email/i);

  const invalidRes = await resetPassword('not-an-email');
  assert.ok(invalidRes.error instanceof Error);
  assert.match(invalidRes.error.message, /valid email/i);

  const demoRes = await resetPassword('user@example.com');
  assert.ok(demoRes.error instanceof Error);
  assert.match(demoRes.error.message, /not configured/i);
});

test('updatePassword validates password length and fails gracefully in Demo Mode', async () => {
  const shortRes = await updatePassword('12345');
  assert.equal(shortRes.user, null);
  assert.ok(shortRes.error instanceof Error);
  assert.match(shortRes.error.message, /at least 6 characters/i);

  const nonStringRes = await updatePassword(null);
  assert.equal(nonStringRes.user, null);
  assert.ok(nonStringRes.error instanceof Error);
  assert.match(nonStringRes.error.message, /at least 6 characters/i);

  const demoRes = await updatePassword('strongpass');
  assert.equal(demoRes.user, null);
  assert.ok(demoRes.error instanceof Error);
  assert.match(demoRes.error.message, /not configured/i);
});

test('resendVerificationEmail validates email and fails gracefully in Demo Mode', async () => {
  const emptyRes = await resendVerificationEmail('   ');
  assert.ok(emptyRes.error instanceof Error);
  assert.match(emptyRes.error.message, /valid email/i);

  const invalidRes = await resendVerificationEmail('invalid@');
  assert.ok(invalidRes.error instanceof Error);
  assert.match(invalidRes.error.message, /valid email/i);

  const demoRes = await resendVerificationEmail('user@example.com');
  assert.ok(demoRes.error instanceof Error);
  assert.match(demoRes.error.message, /not configured/i);
});

test('fetchINRReferenceRates returns parsed rates on valid API response', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.match(String(url), /api\.frankfurter\.app\/latest\?from=INR&to=USD,EUR,GBP/);
    return new Response(
      JSON.stringify({
        amount: 1,
        base: 'INR',
        date: '2026-12-21',
        rates: { USD: 0.0118, EUR: 0.0112, GBP: 0.0094 }
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  try {
    const res = await fetchINRReferenceRates(2000);
    assert.equal(res.base, 'INR');
    assert.equal(res.date, '2026-12-21');
    assert.deepEqual(res.rates, { USD: 0.0118, EUR: 0.0112, GBP: 0.0094 });
    assert.equal(res.error, null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('fetchINRReferenceRates handles HTTP errors gracefully without fabricating rates', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('Server error', { status: 503 });

  try {
    const res = await fetchINRReferenceRates(2000);
    assert.equal(res.rates, null);
    assert.match(res.error, /503/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('bankIntegrationService honestly reports awaiting_onboarding without fake connections', async () => {
  const status = getAAProviderStatus();
  assert.equal(status.configured, false);
  assert.equal(status.status, 'awaiting_onboarding');
  assert.ok(Array.isArray(status.providers) && status.providers.length === 3);
  assert.ok(status.providers.some((p) => p.name === 'Setu AA'));
  assert.ok(status.providers.some((p) => p.name === 'Finvu'));
  assert.ok(status.providers.some((p) => p.name === 'OneMoney'));

  const consent = await initiateAAConsent({ providerId: 'setu' });
  assert.equal(consent.ok, false);
  assert.equal(consent.configured, false);
  assert.equal(consent.status, 'awaiting_onboarding');
  assert.equal(consent.consentHandle, null);
});

test('fetchRemoteInsights returns answer and insights from custom endpoint', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        insights: ['Food spend is up 12% this month.'],
        answer: 'You spent ₹6,000 on Food.',
        model: 'gemini-2.5-flash'
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  try {
    const res = await fetchRemoteInsights({ month: '2026-12' }, 'https://example.com/ai');
    assert.deepEqual(res.insights, ['Food spend is up 12% this month.']);
    assert.equal(res.answer, 'You spent ₹6,000 on Food.');
    assert.equal(res.model, 'gemini-2.5-flash');
    assert.equal(res.error, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('runIntegrationHealthCheck returns structured status and stage for all 10 services', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        base: 'INR',
        date: '2026-12-21',
        rates: { USD: 0.0118, EUR: 0.0112, GBP: 0.0094 }
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  try {
    const report = await runIntegrationHealthCheck();
    assert.ok(report.checkedAt);
    assert.equal(report.services.length, 10);

    const ids = report.services.map((s) => s.id);
    assert.deepEqual(ids, [
      'supabaseAuth',
      'supabaseDatabase',
      'supabaseStorage',
      'supabaseRealtime',
      'aiEdgeFunction',
      'ocrEdgeFunction',
      'currencyApi',
      'n8nWebhook',
      'bankAA',
      'localStorage'
    ]);

    const validStages = new Set(['configured', 'reachable', 'authenticated', 'operational']);
    for (const svc of report.services) {
      assert.ok(validStages.has(svc.stage), `Unexpected stage for ${svc.id}: ${svc.stage}`);
    }

    const currency = report.services.find((s) => s.id === 'currencyApi');
    assert.equal(currency?.status, 'operational');
    assert.equal(currency?.stage, 'operational');

    const bankAA = report.services.find((s) => s.id === 'bankAA');
    assert.equal(bankAA?.status, 'awaiting_credentials');
    assert.equal(bankAA?.stage, 'configured');

    const ocr = report.services.find((s) => s.id === 'ocrEdgeFunction');
    assert.equal(ocr?.status, 'awaiting_credentials');
    assert.equal(ocr?.stage, 'configured');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('extractReceiptDetails fails gracefully in Demo Mode without fabricating OCR', async () => {
  const res = await extractReceiptDetails('user-1/receipt.jpg');
  assert.equal(res.extraction, null);
  assert.match(res.error, /Demo Mode|Supabase/i);
});

test('extractReceiptDetails rejects empty and path-traversal receiptPath', async () => {
  const emptyRes = await extractReceiptDetails('');
  assert.equal(emptyRes.extraction, null);
  assert.match(emptyRes.error, /required/i);

  const traversalRes = await extractReceiptDetails('../other-user/receipt.jpg');
  assert.equal(traversalRes.extraction, null);
  assert.match(traversalRes.error, /Invalid receipt path/i);
});

test('extractReceiptDetails handles unauthenticated session, missing GEMINI_API_KEY, and network errors', async () => {
  const unauthClient = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null })
    }
  };
  const unauthRes = await extractReceiptDetails('user-1/receipt.jpg', { client: unauthClient });
  assert.equal(unauthRes.extraction, null);
  assert.match(unauthRes.error, /Sign in/i);

  const missingKeyClient = {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'user-1' } } }, error: null })
    },
    functions: {
      invoke: async () => ({
        data: null,
        error: {
          message: 'Edge Function returned a non-2xx status code',
          context: {
            status: 503,
            json: async () => ({
              error: 'GEMINI_API_KEY is not configured in Supabase Edge Function secrets.'
            })
          }
        }
      })
    }
  };
  const missingKeyRes = await extractReceiptDetails('user-1/receipt.jpg', {
    client: missingKeyClient
  });
  assert.equal(missingKeyRes.extraction, null);
  assert.match(missingKeyRes.error, /GEMINI_API_KEY/);

  const networkErrClient = {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'user-1' } } }, error: null })
    },
    functions: {
      invoke: async () => {
        throw new Error('Network connection failed');
      }
    }
  };
  const networkRes = await extractReceiptDetails('user-1/receipt.jpg', {
    client: networkErrClient
  });
  assert.equal(networkRes.extraction, null);
  assert.match(networkRes.error, /Network connection failed/);
});

test('extractReceiptDetails returns structured extraction on valid Edge Function response', async () => {
  const expectedExtraction = {
    merchant: 'Swiggy Instamart',
    date: '2026-12-21',
    amount: 485.5,
    currency: 'INR',
    tax: 23.12,
    lineItems: [{ description: 'Groceries', quantity: 1, amount: 462.38 }],
    confidence: 0.94
  };

  let invokedFn = '';
  let invokedBody = null;
  const okClient = {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'user-1' } } }, error: null })
    },
    functions: {
      invoke: async (fn, opts) => {
        invokedFn = fn;
        invokedBody = opts?.body;
        return {
          data: {
            extraction: expectedExtraction,
            model: 'gemini-2.5-flash'
          },
          error: null
        };
      }
    }
  };

  const res = await extractReceiptDetails('user-1/receipt-123.png', { client: okClient });
  assert.equal(invokedFn, 'receipt-ocr');
  assert.deepEqual(invokedBody, { receiptPath: 'user-1/receipt-123.png' });
  assert.equal(res.error, null);
  assert.equal(res.model, 'gemini-2.5-flash');
  assert.deepEqual(res.extraction, expectedExtraction);
});
