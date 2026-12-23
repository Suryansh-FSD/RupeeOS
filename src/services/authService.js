import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient.js';

const NOT_CONFIGURED_ERROR = () =>
  new Error('Supabase is not configured. RupeeOS is running in LocalStorage Demo Mode.');

/**
 * Retrieve the current authenticated Supabase user session, or null in Demo Mode.
 * @returns {Promise<{ user: object | null, error: Error | null }>}
 */
export async function getSession() {
  const client = getSupabaseClient();
  if (!client) {
    return { user: null, error: null };
  }

  try {
    const { data, error } = await client.auth.getSession();
    if (error) {
      return { user: null, error };
    }
    return { user: data?.session?.user ?? null, error: null };
  } catch (err) {
    return { user: null, error: err instanceof Error ? err : new Error(String(err)) };
  }
}

/**
 * Sign in an existing user with email and password.
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{ user: object | null, error: Error | null }>}
 */
export async function signIn(email, password) {
  const client = getSupabaseClient();
  if (!client) {
    return { user: null, error: NOT_CONFIGURED_ERROR() };
  }

  if (!email || !password) {
    return { user: null, error: new Error('Email and password are required.') };
  }

  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: String(email).trim(),
      password: String(password)
    });
    if (error) {
      return { user: null, error };
    }
    return { user: data?.user ?? null, error: null };
  } catch (err) {
    return { user: null, error: err instanceof Error ? err : new Error(String(err)) };
  }
}

/**
 * Register a new user with email, password, and display name.
 * @param {string} email
 * @param {string} password
 * @param {string} [name]
 * @returns {Promise<{ user: object | null, error: Error | null }>}
 */
export async function signUp(email, password, name = '') {
  const client = getSupabaseClient();
  if (!client) {
    return { user: null, error: NOT_CONFIGURED_ERROR() };
  }

  if (!email || !password) {
    return { user: null, error: new Error('Email and password are required.') };
  }

  try {
    const displayName = typeof name === 'string' && name.trim() ? name.trim() : 'RupeeOS User';
    const { data, error } = await client.auth.signUp({
      email: String(email).trim(),
      password: String(password),
      options: {
        data: { name: displayName }
      }
    });
    if (error) {
      return { user: null, error };
    }
    return { user: data?.user ?? null, error: null };
  } catch (err) {
    return { user: null, error: err instanceof Error ? err : new Error(String(err)) };
  }
}

/**
 * Sign out the current Supabase user.
 * @returns {Promise<{ error: Error | null }>}
 */
export async function signOut() {
  const client = getSupabaseClient();
  if (!client) {
    return { error: null };
  }

  try {
    const { error } = await client.auth.signOut();
    return { error: error ?? null };
  } catch (err) {
    return { error: err instanceof Error ? err : new Error(String(err)) };
  }
}

/**
 * Safely return the browser origin for auth redirects, or '' in non-browser environments.
 * @returns {string}
 */
export function getDefaultRedirectUrl() {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return '';
}

function validateEmailInput(email) {
  const trimmedEmail = typeof email === 'string' ? email.trim() : '';
  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return { trimmedEmail: '', error: new Error('Please enter a valid email address.') };
  }
  return { trimmedEmail, error: null };
}

function resolveRedirectUrl(redirectTo) {
  return typeof redirectTo === 'string' && redirectTo.trim()
    ? redirectTo.trim()
    : getDefaultRedirectUrl();
}

/**
 * Initiate Google OAuth sign-in via Supabase Auth.
 * @param {string} [redirectTo]
 * @returns {Promise<{ url: string | null, error: Error | null }>}
 */
export async function signInWithGoogle(redirectTo) {
  const client = getSupabaseClient();
  if (!client) {
    return { url: null, error: NOT_CONFIGURED_ERROR() };
  }

  const targetRedirect = resolveRedirectUrl(redirectTo) || undefined;

  try {
    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        ...(targetRedirect ? { redirectTo: targetRedirect } : {}),
        queryParams: {
          prompt: 'select_account'
        }
      }
    });
    if (error) {
      return { url: null, error };
    }
    return { url: data?.url ?? null, error: null };
  } catch (err) {
    return { url: null, error: err instanceof Error ? err : new Error(String(err)) };
  }
}

/**
 * Send a password reset email via Supabase Auth.
 * @param {string} email
 * @param {string} [redirectTo]
 * @returns {Promise<{ error: Error | null }>}
 */
export async function resetPassword(email, redirectTo) {
  const { trimmedEmail, error: validationError } = validateEmailInput(email);
  if (validationError) {
    return { error: validationError };
  }

  const client = getSupabaseClient();
  if (!client) {
    return { error: NOT_CONFIGURED_ERROR() };
  }

  try {
    const { error } = await client.auth.resetPasswordForEmail(trimmedEmail, {
      redirectTo: resolveRedirectUrl(redirectTo)
    });
    return { error: error ?? null };
  } catch (err) {
    return { error: err instanceof Error ? err : new Error(String(err)) };
  }
}

/**
 * Update the current authenticated user's password via Supabase Auth.
 * @param {string} newPassword
 * @returns {Promise<{ user: object | null, error: Error | null }>}
 */
export async function updatePassword(newPassword) {
  const password = typeof newPassword === 'string' ? newPassword : '';
  if (password.length < 6) {
    return { user: null, error: new Error('Password must be at least 6 characters.') };
  }

  const client = getSupabaseClient();
  if (!client) {
    return { user: null, error: NOT_CONFIGURED_ERROR() };
  }

  try {
    const { data, error } = await client.auth.updateUser({ password });
    if (error) {
      return { user: null, error };
    }
    return { user: data?.user ?? null, error: null };
  } catch (err) {
    return { user: null, error: err instanceof Error ? err : new Error(String(err)) };
  }
}

/**
 * Resend the signup verification email via Supabase Auth.
 * @param {string} email
 * @param {string} [redirectTo]
 * @returns {Promise<{ error: Error | null }>}
 */
export async function resendVerificationEmail(email, redirectTo) {
  const { trimmedEmail, error: validationError } = validateEmailInput(email);
  if (validationError) {
    return { error: validationError };
  }

  const client = getSupabaseClient();
  if (!client) {
    return { error: NOT_CONFIGURED_ERROR() };
  }

  try {
    const { error } = await client.auth.resend({
      type: 'signup',
      email: trimmedEmail,
      options: {
        emailRedirectTo: resolveRedirectUrl(redirectTo)
      }
    });
    return { error: error ?? null };
  } catch (err) {
    return { error: err instanceof Error ? err : new Error(String(err)) };
  }
}

/**
 * Subscribe to authentication state changes.
 * Returns an unsubscribe function.
 * @param {(event: string, user: object | null, session: object | null) => void} callback
 * @returns {() => void}
 */
export function onAuthStateChange(callback) {
  if (typeof callback !== 'function' || !isSupabaseConfigured()) {
    return () => {};
  }

  const client = getSupabaseClient();
  if (!client) {
    return () => {};
  }

  const { data } = client.auth.onAuthStateChange((event, session) => {
    callback(event, session?.user ?? null, session ?? null);
  });

  return () => {
    data?.subscription?.unsubscribe?.();
  };
}

/**
 * Returns a demo user profile object when running without Supabase auth.
 * @param {string} [name]
 * @returns {{ id: string, name: string, email: string, isDemo: boolean }}
 */
export function getDemoUserProfile(name = 'Suryansh Dixit') {
  return {
    id: 'demo-user',
    name,
    email: 'demo@rupeeos.local',
    isDemo: true
  };
}
