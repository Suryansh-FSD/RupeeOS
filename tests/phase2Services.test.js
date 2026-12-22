import test from 'node:test';
import assert from 'node:assert/strict';
import { signInWithGoogle } from '../src/services/authService.js';
import {
  getAAProviderStatus,
  initiateAAConsent
} from '../src/services/bankIntegrationService.js';
import { fetchINRReferenceRates } from '../src/services/currencyService.js';
import { runIntegrationHealthCheck } from '../src/services/healthService.js';
import { fetchRemoteInsights } from '../src/services/insightsService.js';

test('signInWithGoogle fails gracefully when Supabase is unconfigured', async () => {
  const res = await signInWithGoogle('http://localhost:5173');
  assert.equal(res.url, null);
  assert.ok(res.error instanceof Error);
  assert.match(res.error.message, /not configured/i);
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

test('runIntegrationHealthCheck returns structured status for all 9 services', async () => {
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
    assert.equal(report.services.length, 9);

    const ids = report.services.map((s) => s.id);
    assert.deepEqual(ids, [
      'supabaseAuth',
      'supabaseDatabase',
      'supabaseStorage',
      'supabaseRealtime',
      'aiEdgeFunction',
      'currencyApi',
      'n8nWebhook',
      'bankAA',
      'localStorage'
    ]);

    const currency = report.services.find((s) => s.id === 'currencyApi');
    assert.equal(currency?.status, 'connected');

    const bankAA = report.services.find((s) => s.id === 'bankAA');
    assert.equal(bankAA?.status, 'awaiting_credentials');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
