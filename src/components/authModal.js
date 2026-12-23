import '../styles/auth.css';
import { escapeHtml } from '../utils/formatters.js';
import { saveSettings } from '../services/storageService.js';
import { isSupabaseConfigured } from '../services/supabaseClient.js';
import {
  resendVerificationEmail,
  resetPassword,
  signIn,
  signInWithGoogle,
  signUp,
  updatePassword
} from '../services/authService.js';
import { showToast } from './toast.js';

const ARROW_RIGHT_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`;

const GOOGLE_LOGO_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/>
  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/>
  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/>
</svg>`;

function isValidEmail(email) {
  return Boolean(email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
}

function attachCardReflection(cardEl) {
  if (!cardEl) return () => {};
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const canHover = window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches;
  if (prefersReduced || !canHover) return () => {};

  let rafId = null;
  const onMove = (e) => {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      const rect = cardEl.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      cardEl.style.setProperty('--auth-mx', `${x.toFixed(1)}%`);
      cardEl.style.setProperty('--auth-my', `${y.toFixed(1)}%`);
    });
  };
  cardEl.addEventListener('mousemove', onMove, { passive: true });
  return () => cardEl.removeEventListener('mousemove', onMove);
}

/**
 * Mounts the RupeeOS Liquid Glass Authentication panel into a container.
 * Supports Sign In (two-step email -> password), Sign Up, Forgot Password,
 * Resend Verification, and Google OAuth.
 *
 * @param {HTMLElement} container
 * @param {{
 *   initialTab?: 'signin' | 'signup' | 'forgot',
 *   onAuthenticated?: () => Promise<void> | void,
 *   onDemoMode?: () => Promise<void> | void,
 *   onClose?: () => void
 * }} [options]
 * @returns {() => void} cleanup function
 */
export function mountAuthPanel(container, options = {}) {
  const supabaseReady = isSupabaseConfigured();
  const redirectOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'http://localhost:5173';

  let mode = options.initialTab === 'signup' ? 'signup' : options.initialTab === 'forgot' ? 'forgot' : 'signin';
  let step = 'email'; // 'email' | 'credentials'
  let capturedEmail = '';
  let feedback = null; // { type: 'error' | 'success' | 'info', message: string } | null
  let cleanupReflection = () => {};

  const renderPanel = () => {
    cleanupReflection();

    const heading =
      mode === 'signup'
        ? 'Create account'
        : mode === 'forgot'
          ? 'Reset password'
          : 'Welcome back';

    const subtitle =
      mode === 'signup'
        ? 'Create your RupeeOS account'
        : mode === 'forgot'
          ? 'Enter your email for a recovery link'
          : 'Sign in to your account';

    const feedbackHtml = feedback
      ? `<div class="auth-feedback auth-feedback--${feedback.type} is-visible" role="status">${escapeHtml(feedback.message)}</div>`
      : `<div class="auth-feedback" aria-live="polite"></div>`;

    const demoBannerHtml = !supabaseReady
      ? `
        <div class="auth-feedback auth-feedback--info is-visible" style="margin-top: 0; margin-bottom: 1rem;">
          Local Demo Mode is active.
          ${
            typeof options.onDemoMode === 'function'
              ? `<button type="button" class="auth-accent-link" id="auth-demo-launch" style="margin-left: 0.25rem;">Launch Demo Dashboard →</button>`
              : ''
          }
        </div>
      `
      : '';

    let formHtml = '';
    if (mode === 'forgot') {
      formHtml = `
        <form id="auth-forgot-form" novalidate>
          <div class="auth-field-wrap">
            <div class="auth-field-stack">
              <label for="auth-forgot-email" class="auth-float-label">Email</label>
              <input
                id="auth-forgot-email"
                name="email"
                type="email"
                class="auth-pill-input"
                placeholder="you@example.com"
                value="${escapeHtml(capturedEmail)}"
                autocomplete="email"
                required
              />
            </div>
            <button type="submit" class="auth-arrow-btn" id="auth-forgot-submit" aria-label="Send password reset link">
              ${ARROW_RIGHT_SVG}
            </button>
          </div>
          <div class="auth-aux-row">
            <button type="button" class="auth-text-btn" id="auth-back-to-signin">← Back to sign in</button>
          </div>
          ${feedbackHtml}
        </form>
      `;
    } else if (step === 'email') {
      formHtml = `
        <form id="auth-email-step-form" novalidate>
          <div class="auth-field-wrap">
            <div class="auth-field-stack">
              <label for="auth-email-input" class="auth-float-label">Email</label>
              <input
                id="auth-email-input"
                name="email"
                type="email"
                class="auth-pill-input"
                placeholder="you@example.com"
                value="${escapeHtml(capturedEmail)}"
                autocomplete="email"
                required
              />
            </div>
            <button type="submit" class="auth-arrow-btn" id="auth-email-next" aria-label="Continue with email">
              ${ARROW_RIGHT_SVG}
            </button>
          </div>
          <div class="auth-aux-row">
            <button type="button" class="auth-text-btn" id="auth-goto-forgot">Forgot password?</button>
            <button type="button" class="auth-text-btn" id="auth-resend-inline">Resend verification</button>
          </div>
          ${feedbackHtml}
        </form>
      `;
    } else {
      formHtml = `
        <form id="auth-credentials-form" novalidate>
          <div class="auth-email-chip">
            <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(capturedEmail)}</span>
            <button type="button" class="auth-chip-change" id="auth-change-email">Change</button>
          </div>

          ${
            mode === 'signup'
              ? `
                <div class="auth-field-wrap" style="margin-bottom: 0.75rem;">
                  <div class="auth-field-stack">
                    <label for="auth-name-input" class="auth-float-label">Full Name</label>
                    <input
                      id="auth-name-input"
                      name="name"
                      type="text"
                      class="auth-pill-input"
                      placeholder="Suryansh Dixit"
                      maxlength="80"
                      autocomplete="name"
                    />
                  </div>
                </div>
              `
              : ''
          }

          <div class="auth-field-wrap">
            <div class="auth-field-stack">
              <label for="auth-password-input" class="auth-float-label">Password</label>
              <input
                id="auth-password-input"
                name="password"
                type="password"
                class="auth-pill-input"
                placeholder="Minimum 6 characters"
                minlength="6"
                autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}"
                required
              />
            </div>
            <button
              type="submit"
              class="auth-arrow-btn"
              id="auth-credentials-submit"
              aria-label="${mode === 'signup' ? 'Create account' : 'Sign in'}"
            >
              ${ARROW_RIGHT_SVG}
            </button>
          </div>

          <div class="auth-aux-row">
            <button type="button" class="auth-text-btn" id="auth-goto-forgot">Forgot password?</button>
            <button type="button" class="auth-text-btn" id="auth-resend-inline">Resend verification</button>
          </div>
          ${feedbackHtml}
        </form>
      `;
    }

    const footerHtml =
      mode === 'signup'
        ? `Already have an account? <button type="button" class="auth-accent-link" id="auth-switch-mode">Sign in</button>`
        : `Don't have an account? <button type="button" class="auth-accent-link" id="auth-switch-mode">Sign up</button>`;

    container.innerHTML = `
      <div class="auth-glass-card" id="auth-glass-card">
        <div class="auth-card-inner">
          <div class="auth-header">
            <h2 class="auth-title">${escapeHtml(heading)}</h2>
            <p class="auth-subtitle">${escapeHtml(subtitle)}</p>
          </div>

          ${demoBannerHtml}
          ${formHtml}

          <div class="auth-divider">OR</div>

          <button type="button" class="auth-social-btn" id="auth-google-btn">
            <span class="auth-social-left">
              ${GOOGLE_LOGO_SVG}
              <span id="auth-google-label">Continue with Google</span>
            </span>
            <span class="auth-social-arrow" aria-hidden="true">${ARROW_RIGHT_SVG}</span>
          </button>

          <div class="auth-footer">${footerHtml}</div>
        </div>
      </div>
    `;

    const cardEl = container.querySelector('#auth-glass-card');
    cleanupReflection = attachCardReflection(cardEl);

    // Demo launch
    container.querySelector('#auth-demo-launch')?.addEventListener('click', async () => {
      if (typeof options.onClose === 'function') options.onClose();
      if (typeof options.onDemoMode === 'function') await options.onDemoMode();
    });

    // Switch mode (Sign in <-> Sign up)
    container.querySelector('#auth-switch-mode')?.addEventListener('click', () => {
      mode = mode === 'signup' ? 'signin' : 'signup';
      feedback = null;
      renderPanel();
    });

    // Forgot password view
    container.querySelector('#auth-goto-forgot')?.addEventListener('click', () => {
      const emailInput = container.querySelector('#auth-email-input');
      if (emailInput && emailInput.value.trim()) {
        capturedEmail = emailInput.value.trim();
      }
      mode = 'forgot';
      feedback = null;
      renderPanel();
    });

    container.querySelector('#auth-back-to-signin')?.addEventListener('click', () => {
      mode = 'signin';
      step = 'email';
      feedback = null;
      renderPanel();
    });

    // Change email in step 2
    container.querySelector('#auth-change-email')?.addEventListener('click', () => {
      step = 'email';
      feedback = null;
      renderPanel();
      requestAnimationFrame(() => container.querySelector('#auth-email-input')?.focus());
    });

    // Step 1: Email submit -> step 2
    container.querySelector('#auth-email-step-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const emailVal = String(container.querySelector('#auth-email-input')?.value || '').trim();
      if (!isValidEmail(emailVal)) {
        feedback = { type: 'error', message: 'Please enter a valid email address.' };
        renderPanel();
        requestAnimationFrame(() => container.querySelector('#auth-email-input')?.focus());
        return;
      }
      capturedEmail = emailVal;
      step = 'credentials';
      feedback = null;
      renderPanel();
      requestAnimationFrame(() => {
        const nextField = container.querySelector('#auth-name-input') || container.querySelector('#auth-password-input');
        nextField?.focus();
      });
    });

    // Step 2: Password submit -> Supabase signIn / signUp
    container.querySelector('#auth-credentials-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const password = String(fd.get('password') || '');
      const name = String(fd.get('name') || '').trim();
      const submitBtn = container.querySelector('#auth-credentials-submit');

      if (!password || password.length < 6) {
        feedback = { type: 'error', message: 'Password must be at least 6 characters.' };
        renderPanel();
        return;
      }

      if (submitBtn) submitBtn.disabled = true;

      const res =
        mode === 'signup'
          ? await signUp(capturedEmail, password, name)
          : await signIn(capturedEmail, password);

      if (res.error) {
        feedback = { type: 'error', message: res.error.message || 'Authentication failed.' };
        renderPanel();
        return;
      }

      await saveSettings({ mode: 'supabase', email: capturedEmail });
      if (typeof options.onClose === 'function') options.onClose();
      showToast(
        mode === 'signup'
          ? 'Account created! Check email if confirmation is enabled.'
          : 'Signed in to Supabase Sync',
        'success'
      );
      if (typeof options.onAuthenticated === 'function') {
        await options.onAuthenticated();
      }
    });

    // Forgot password submit
    container.querySelector('#auth-forgot-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const emailVal = String(container.querySelector('#auth-forgot-email')?.value || '').trim();
      if (!isValidEmail(emailVal)) {
        feedback = { type: 'error', message: 'Please enter a valid email address.' };
        renderPanel();
        return;
      }
      capturedEmail = emailVal;
      const submitBtn = container.querySelector('#auth-forgot-submit');
      if (submitBtn) submitBtn.disabled = true;

      const res = await resetPassword(emailVal, redirectOrigin);
      if (res.error) {
        feedback = { type: 'error', message: res.error.message || 'Failed to send reset link.' };
        renderPanel();
        return;
      }

      feedback = {
        type: 'success',
        message: 'Password reset email sent! Check your inbox for the recovery link.'
      };
      showToast('Password reset email sent', 'success');
      renderPanel();
    });

    // Resend verification email
    container.querySelector('#auth-resend-inline')?.addEventListener('click', async () => {
      const emailInput = container.querySelector('#auth-email-input');
      const emailVal = emailInput ? emailInput.value.trim() : capturedEmail;
      if (!isValidEmail(emailVal)) {
        feedback = { type: 'error', message: 'Enter your email address first to resend verification.' };
        renderPanel();
        return;
      }
      capturedEmail = emailVal;
      const res = await resendVerificationEmail(emailVal, redirectOrigin);
      if (res.error) {
        feedback = { type: 'error', message: res.error.message || 'Failed to resend verification email.' };
        renderPanel();
        return;
      }
      feedback = {
        type: 'success',
        message: 'Verification email resent! Check your inbox to confirm your account.'
      };
      showToast('Verification email sent', 'success');
      renderPanel();
    });

    // Google OAuth
    container.querySelector('#auth-google-btn')?.addEventListener('click', async () => {
      const googleBtn = container.querySelector('#auth-google-btn');
      const googleLabel = container.querySelector('#auth-google-label');
      if (googleBtn) googleBtn.disabled = true;
      if (googleLabel) googleLabel.textContent = 'Redirecting to Google...';

      const res = await signInWithGoogle(redirectOrigin);
      if (res.error) {
        const rawMsg = res.error.message || 'Google sign-in failed.';
        const isProviderDisabled = /provider is not enabled|unsupported provider/i.test(rawMsg);
        feedback = {
          type: 'error',
          message: isProviderDisabled
            ? 'Google OAuth is not enabled in Supabase Dashboard yet. Enable Google under Authentication → Providers, or sign in with email and password.'
            : rawMsg
        };
        renderPanel();
        return;
      }

      if (res.url && typeof window !== 'undefined') {
        window.location.assign(res.url);
      }
    });
  };

  renderPanel();
  return () => cleanupReflection();
}

/**
 * Opens the RupeeOS Liquid Glass Sign In / Create Account modal.
 * @param {(() => Promise<void> | void) | {
 *   initialTab?: 'signin' | 'signup' | 'forgot',
 *   onAuthenticated?: () => Promise<void> | void,
 *   onDemoMode?: () => Promise<void> | void
 * }} [optionsOrCallback]
 */
export function openAuthModal(optionsOrCallback) {
  const options =
    typeof optionsOrCallback === 'function'
      ? { onAuthenticated: optionsOrCallback }
      : optionsOrCallback || {};

  const dialog = document.createElement('dialog');
  dialog.className = 'rupee-dialog rupee-dialog--auth';
  dialog.setAttribute('aria-label', 'RupeeOS Authentication');

  const mountTarget = document.createElement('div');
  dialog.appendChild(mountTarget);
  document.body.appendChild(dialog);

  let cleanupPanel = () => {};
  const close = () => {
    cleanupPanel();
    if (dialog.open) dialog.close();
    dialog.remove();
  };

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });

  cleanupPanel = mountAuthPanel(mountTarget, {
    ...options,
    onClose: close
  });

  dialog.showModal();
}

/**
 * Opens a Liquid Glass Password Recovery dialog when Supabase emits PASSWORD_RECOVERY.
 * @param {() => Promise<void> | void} [onComplete]
 */
export function openPasswordRecoveryModal(onComplete) {
  const dialog = document.createElement('dialog');
  dialog.className = 'rupee-dialog rupee-dialog--auth';
  dialog.setAttribute('aria-label', 'Reset Password');

  dialog.innerHTML = `
    <div class="auth-glass-card">
      <div class="auth-card-inner">
        <div class="auth-header">
          <h2 class="auth-title">Set new password</h2>
          <p class="auth-subtitle">Enter a new password for your RupeeOS account</p>
        </div>
        <form id="recovery-password-form" novalidate>
          <div class="auth-field-wrap">
            <div class="auth-field-stack">
              <label for="recovery-new-password" class="auth-float-label">New Password</label>
              <input
                id="recovery-new-password"
                name="password"
                type="password"
                class="auth-pill-input"
                minlength="6"
                placeholder="Minimum 6 characters"
                autocomplete="new-password"
                required
              />
            </div>
            <button type="submit" class="auth-arrow-btn" id="recovery-submit-btn" aria-label="Update password">
              ${ARROW_RIGHT_SVG}
            </button>
          </div>
          <div id="recovery-error-banner" class="auth-feedback auth-feedback--error" role="status"></div>
          <div class="auth-aux-row">
            <button type="button" class="auth-text-btn" data-action="cancel">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.body.appendChild(dialog);
  const close = () => {
    if (dialog.open) dialog.close();
    dialog.remove();
  };

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });
  dialog.querySelector('[data-action="cancel"]')?.addEventListener('click', close);

  const form = dialog.querySelector('#recovery-password-form');
  const errorBanner = dialog.querySelector('#recovery-error-banner');
  const submitBtn = dialog.querySelector('#recovery-submit-btn');

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBanner?.classList.remove('is-visible');

    const fd = new FormData(form);
    const newPassword = String(fd.get('password') || '');
    if (submitBtn) submitBtn.disabled = true;

    const res = await updatePassword(newPassword);
    if (res.error) {
      if (submitBtn) submitBtn.disabled = false;
      if (errorBanner) {
        errorBanner.textContent = res.error.message || 'Failed to update password.';
        errorBanner.classList.add('is-visible');
      }
      return;
    }

    close();
    showToast('Password updated successfully', 'success');
    if (typeof onComplete === 'function') {
      await onComplete();
    }
  });

  dialog.showModal();
}
