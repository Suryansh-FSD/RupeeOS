import { createClient } from '@supabase/supabase-js';

let cachedClient = null;

/**
 * Safely read Vite environment variables in both browser (Vite) and Node.js test contexts.
 * @returns {{ url: string, anonKey: string }}
 */
function readEnvConfig() {
  const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
  const url = typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : '';
  const anonKey =
    typeof env.VITE_SUPABASE_ANON_KEY === 'string' ? env.VITE_SUPABASE_ANON_KEY.trim() : '';
  return { url, anonKey };
}

const PLACEHOLDER_URLS = ['your-project-id', 'your-project.supabase.co', 'your-project'];
const PLACEHOLDER_KEYS = ['your-anon-key-here', 'your-anon-key'];

/**
 * Returns true when valid Supabase URL and Anon Key are provided via environment variables.
 * @returns {boolean}
 */
export function isSupabaseConfigured() {
  const { url, anonKey } = readEnvConfig();
  if (!url || !anonKey) return false;
  if (!/^https?:\/\//i.test(url)) return false;

  const lowerUrl = url.toLowerCase();
  const lowerKey = anonKey.toLowerCase();
  if (PLACEHOLDER_URLS.some((placeholder) => lowerUrl.includes(placeholder))) return false;
  if (PLACEHOLDER_KEYS.some((placeholder) => lowerKey.includes(placeholder))) return false;

  return true;
}

/**
 * Returns a singleton Supabase client if configured, otherwise null (Demo Mode).
 * @returns {import('@supabase/supabase-js').SupabaseClient | null}
 */
export function getSupabaseClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (!cachedClient) {
    const { url, anonKey } = readEnvConfig();
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }

  return cachedClient;
}
