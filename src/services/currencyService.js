/**
 * Live INR reference exchange rates service using the public Frankfurter (ECB) API.
 */

const FRANKFURTER_URL = 'https://api.frankfurter.app/latest?from=INR&to=USD,EUR,GBP';
const DEFAULT_TIMEOUT_MS = 6000;

/**
 * Fetches live INR reference rates (USD, EUR, GBP) with a 6s AbortController timeout.
 * @param {number} [timeoutMs=6000]
 * @returns {Promise<{ base: string, date: string, rates: { USD: number, EUR: number, GBP: number } | null, error: string | null }>}
 */
export async function fetchINRReferenceRates(timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(FRANKFURTER_URL, {
      method: 'GET',
      headers: {
        Accept: 'application/json'
      },
      signal: controller.signal
    });

    if (!response.ok) {
      return {
        base: 'INR',
        date: '',
        rates: null,
        error: `Currency API responded with HTTP ${response.status}.`
      };
    }

    const data = await response.json();
    const rawRates = data?.rates;
    if (
      !rawRates ||
      typeof rawRates !== 'object' ||
      !Number.isFinite(Number(rawRates.USD)) ||
      !Number.isFinite(Number(rawRates.EUR)) ||
      !Number.isFinite(Number(rawRates.GBP))
    ) {
      return {
        base: 'INR',
        date: typeof data?.date === 'string' ? data.date : '',
        rates: null,
        error: 'Unexpected response format from Frankfurter currency API.'
      };
    }

    return {
      base: typeof data.base === 'string' && data.base ? data.base : 'INR',
      date: typeof data.date === 'string' ? data.date : '',
      rates: {
        USD: Number(rawRates.USD),
        EUR: Number(rawRates.EUR),
        GBP: Number(rawRates.GBP)
      },
      error: null
    };
  } catch (err) {
    const message =
      err?.name === 'AbortError'
        ? 'Currency rate request timed out after 6 seconds.'
        : err?.message || 'Failed to fetch live INR reference rates.';
    return {
      base: 'INR',
      date: '',
      rates: null,
      error: message
    };
  } finally {
    clearTimeout(timer);
  }
}
