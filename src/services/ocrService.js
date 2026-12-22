/**
 * Receipt OCR service for RupeeOS.
 * Invokes the Supabase Edge Function ('receipt-ocr') to extract structured details
 * from a private receipt image or PDF stored in Supabase Storage.
 * Never fabricates OCR data in Demo Mode or on errors.
 */

import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient.js';

const DEFAULT_OCR_TIMEOUT_MS = 25000;

/**
 * Extracts structured receipt details from a Supabase Storage receipt path.
 *
 * @param {string} receiptPath
 * @param {{ client?: import('@supabase/supabase-js').SupabaseClient | null, timeoutMs?: number }} [options={}]
 * @returns {Promise<{
 *   extraction: {
 *     merchant: string | null,
 *     date: string | null,
 *     amount: number | null,
 *     currency: string,
 *     tax: number | null,
 *     lineItems: Array<{ description: string, quantity: number | null, amount: number | null }>,
 *     confidence: number | null
 *   } | null,
 *   model?: string,
 *   error: string | null
 * }>}
 */
export async function extractReceiptDetails(receiptPath, options = {}) {
  const trimmedPath = typeof receiptPath === 'string' ? receiptPath.trim() : '';
  if (!trimmedPath) {
    return {
      extraction: null,
      error: 'Receipt path is required for OCR extraction.'
    };
  }

  if (
    trimmedPath.includes('..') ||
    trimmedPath.includes('\\') ||
    trimmedPath.startsWith('/') ||
    trimmedPath.includes('\0')
  ) {
    return {
      extraction: null,
      error: 'Invalid receipt path.'
    };
  }

  const injectedClient = options && 'client' in options ? options.client : undefined;
  const client =
    injectedClient !== undefined
      ? injectedClient
      : isSupabaseConfigured()
        ? getSupabaseClient()
        : null;

  if (!client) {
    return {
      extraction: null,
      error: 'Receipt OCR requires Supabase Cloud Sync (unavailable in Demo Mode).'
    };
  }

  try {
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError || !sessionData?.session) {
      return {
        extraction: null,
        error: 'Sign in with Supabase to run Receipt OCR.'
      };
    }
  } catch (err) {
    return {
      extraction: null,
      error: err?.message || 'Unable to verify Supabase session for Receipt OCR.'
    };
  }

  const timeoutMs =
    typeof options?.timeoutMs === 'number' && options.timeoutMs > 0
      ? options.timeoutMs
      : DEFAULT_OCR_TIMEOUT_MS;

  let timer = null;
  try {
    const invokePromise = client.functions.invoke('receipt-ocr', {
      body: { receiptPath: trimmedPath }
    });
    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const err = new Error('Receipt OCR request timed out.');
        err.name = 'AbortError';
        reject(err);
      }, timeoutMs);
    });

    const { data, error } = await Promise.race([invokePromise, timeoutPromise]);

    if (error) {
      let detail = error.message || 'Failed to invoke receipt-ocr Edge Function.';
      try {
        if (error.context && typeof error.context.json === 'function') {
          const errBody = await error.context.json();
          if (typeof errBody?.error === 'string' && errBody.error.trim()) {
            detail = errBody.error.trim();
          }
        }
      } catch {
        // Ignore body parse errors and preserve original error message.
      }

      return {
        extraction: null,
        error: detail
      };
    }

    if (data && typeof data === 'object' && typeof data.error === 'string' && !data.extraction) {
      return {
        extraction: null,
        error: data.error
      };
    }

    if (!data || typeof data !== 'object' || !data.extraction || typeof data.extraction !== 'object') {
      return {
        extraction: null,
        error: 'Unexpected response format from receipt-ocr Edge Function.'
      };
    }

    return {
      extraction: data.extraction,
      model: typeof data.model === 'string' ? data.model : 'gemini-2.5-flash',
      error: null
    };
  } catch (err) {
    const message =
      err?.name === 'AbortError'
        ? 'Receipt OCR request timed out.'
        : err?.message || 'Failed to reach receipt-ocr Edge Function.';
    return {
      extraction: null,
      error: message
    };
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}
