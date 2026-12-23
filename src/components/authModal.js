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
import { openModal } from './modal.js';
import { showToast } from './toast.js';

/**
 * Opens the shared Supabase Sign In / Create Account modal.
 * Used by both the Landing Page and Settings page.
 *
 * @param {(() => Promise<void> | void) | {
 *   initialTab?: 'signin' | 'signup',
 *   onAuthenticated?: () => Promise<void> | void,
 *   onDemoMode?: () => Promise<void> | void
 * }} [optionsOrCallback]
 */
export function openAuthModal(optionsOrCallback) {
  const options =
    typeof optionsOrCallback === 'function'
      ? { onAuthenticated: optionsOrCallback }
      : optionsOrCallback || {};

  const initialTab = options.initialTab === 'signup' ? 'signup' : 'signin';
  const onAuthenticated = options.onAuthenticated;
  const onDemoMode = options.onDemoMode;
  const supabaseReady = isSupabaseConfigured();

  let mode = initialTab;
  const redirectOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'http://localhost:5173';

  const demoNoticeHtml = !supabaseReady
    ? `
      <div class="alert-banner alert-banner--info" style="margin: 0;">
        <div>
          <strong>Local Demo Mode Active</strong> — Supabase environment variables are not configured.
          You can explore the full RupeeOS dashboard locally right away.
        </div>
      </div>
      ${
        typeof onDemoMode === 'function'
          ? `<button type="button" class="btn btn-primary" id="auth-demo-continue-btn" style="width: 100%; justify-content: center;">
               Launch Demo Dashboard
             </button>`
          : ''
      }
    `
    : '';

  const contentHtml = `
    <div class="stack">
      ${demoNoticeHtml}

      <button type="button" class="btn btn-secondary" id="auth-google-btn" style="width: 100%; justify-content: center;">
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/>
          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/>
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/>
        </svg>
        <span>Continue with Google</span>
      </button>

      <p class="form-hint" style="margin: 0; font-size: var(--text-xs); color: var(--text-muted);">
        Google OAuth redirect URL: whitelist <code>${escapeHtml(redirectOrigin)}</code> in
        <strong>Supabase Dashboard → Authentication → URL Configuration</strong>.
      </p>

      <div style="display: flex; align-items: center; gap: var(--space-3); color: var(--text-muted); font-size: var(--text-xs);">
        <span style="flex: 1; height: 1px; background: var(--border-hairline);"></span>
        <span>or continue with email</span>
        <span style="flex: 1; height: 1px; background: var(--border-hairline);"></span>
      </div>

      <div class="cluster">
        <button type="button" class="btn btn-sm ${initialTab === 'signin' ? 'btn-primary' : 'btn-secondary'}" id="auth-tab-signin">Sign In</button>
        <button type="button" class="btn btn-sm ${initialTab === 'signup' ? 'btn-primary' : 'btn-secondary'}" id="auth-tab-signup">Create Account</button>
      </div>

      <form id="auth-form" class="form-grid" novalidate>
        <div class="form-group" id="auth-name-group" style="display: ${initialTab === 'signup' ? 'flex' : 'none'};">
          <label for="auth-name">Full Name</label>
          <input id="auth-name" name="name" type="text" maxlength="80" placeholder="e.g. Suryansh Dixit" />
        </div>

        <div class="form-group">
          <label for="auth-email">Email</label>
          <input id="auth-email" name="email" type="email" placeholder="you@example.com" required />
        </div>

        <div class="form-group">
          <label for="auth-password">Password</label>
          <input id="auth-password" name="password" type="password" minlength="6" placeholder="Minimum 6 characters" required />
        </div>

        <div style="display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); flex-wrap: wrap;">
          <button type="button" class="btn btn-sm btn-ghost" id="auth-forgot-btn">Forgot password?</button>
          <button type="button" class="btn btn-sm btn-ghost" id="auth-resend-btn">Resend verification</button>
        </div>

        <div id="auth-error-banner" class="alert-banner alert-banner--danger" style="display: none;"></div>

        <div class="dialog-footer" style="margin: 0 calc(var(--space-5) * -1) calc(var(--space-5) * -1);">
          <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
          <button type="submit" class="btn btn-primary" id="auth-submit-btn">
            ${initialTab === 'signup' ? 'Create Account' : 'Sign In'}
          </button>
        </div>
      </form>
    </div>
  `;

  openModal({
    title: 'RupeeOS Account',
    contentHtml,
    onMount(dialog, close) {
      const tabSignin = dialog.querySelector('#auth-tab-signin');
      const tabSignup = dialog.querySelector('#auth-tab-signup');
      const nameGroup = dialog.querySelector('#auth-name-group');
      const submitBtn = dialog.querySelector('#auth-submit-btn');
      const googleBtn = dialog.querySelector('#auth-google-btn');
      const forgotBtn = dialog.querySelector('#auth-forgot-btn');
      const resendBtn = dialog.querySelector('#auth-resend-btn');
      const emailInput = dialog.querySelector('#auth-email');
      const errorBanner = dialog.querySelector('#auth-error-banner');
      const form = dialog.querySelector('#auth-form');
      const demoContinueBtn = dialog.querySelector('#auth-demo-continue-btn');

      demoContinueBtn?.addEventListener('click', async () => {
        close();
        if (typeof onDemoMode === 'function') {
          await onDemoMode();
        }
      });

      const showAuthBanner = (message, isSuccess = false) => {
        errorBanner.className = isSuccess
          ? 'alert-banner alert-banner--success'
          : 'alert-banner alert-banner--danger';
        errorBanner.textContent = message;
        errorBanner.style.display = 'flex';
      };

      const hideAuthBanner = () => {
        errorBanner.style.display = 'none';
      };

      const getValidatedEmail = () => {
        const email = String(emailInput?.value || '').trim();
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          showAuthBanner('Please enter a valid email address first.');
          emailInput?.focus();
          return null;
        }
        return email;
      };

      dialog.querySelector('[data-action="cancel"]')?.addEventListener('click', close);

      googleBtn?.addEventListener('click', async () => {
        hideAuthBanner();
        googleBtn.disabled = true;
        const labelSpan = googleBtn.querySelector('span');
        if (labelSpan) labelSpan.textContent = 'Redirecting to Google...';

        const redirectTo =
          typeof window !== 'undefined' && window.location?.origin
            ? window.location.origin
            : undefined;
        const res = await signInWithGoogle(redirectTo);

        if (res.error) {
          googleBtn.disabled = false;
          if (labelSpan) labelSpan.textContent = 'Continue with Google';
          const rawMsg = res.error.message || 'Google sign-in failed.';
          const isProviderDisabled = /provider is not enabled|unsupported provider/i.test(rawMsg);
          showAuthBanner(
            isProviderDisabled
              ? 'Google OAuth is not enabled in Supabase Dashboard yet. Enable Google under Authentication → Providers, or sign in with email and password.'
              : rawMsg
          );
          return;
        }

        if (res.url && typeof window !== 'undefined') {
          window.location.assign(res.url);
        }
      });

      forgotBtn?.addEventListener('click', async () => {
        hideAuthBanner();
        const email = getValidatedEmail();
        if (!email) return;

        forgotBtn.disabled = true;
        forgotBtn.textContent = 'Sending...';
        const redirectTo =
          typeof window !== 'undefined' && window.location?.origin
            ? window.location.origin
            : redirectOrigin;

        const res = await resetPassword(email, redirectTo);
        forgotBtn.disabled = false;
        forgotBtn.textContent = 'Forgot password?';

        if (res.error) {
          showAuthBanner(res.error.message || 'Failed to send password reset email.');
          return;
        }

        showAuthBanner(
          'Password reset email sent! Check your inbox for the recovery link.',
          true
        );
        showToast('Password reset email sent', 'success');
      });

      resendBtn?.addEventListener('click', async () => {
        hideAuthBanner();
        const email = getValidatedEmail();
        if (!email) return;

        resendBtn.disabled = true;
        resendBtn.textContent = 'Sending...';
        const redirectTo =
          typeof window !== 'undefined' && window.location?.origin
            ? window.location.origin
            : redirectOrigin;

        const res = await resendVerificationEmail(email, redirectTo);
        resendBtn.disabled = false;
        resendBtn.textContent = 'Resend verification';

        if (res.error) {
          showAuthBanner(res.error.message || 'Failed to resend verification email.');
          return;
        }

        showAuthBanner(
          'Verification email resent! Check your inbox to confirm your account.',
          true
        );
        showToast('Verification email sent', 'success');
      });

      const switchTab = (nextMode) => {
        mode = nextMode;
        const isSignup = mode === 'signup';
        nameGroup.style.display = isSignup ? 'flex' : 'none';
        submitBtn.textContent = isSignup ? 'Create Account' : 'Sign In';
        tabSignin.className = `btn btn-sm ${!isSignup ? 'btn-primary' : 'btn-secondary'}`;
        tabSignup.className = `btn btn-sm ${isSignup ? 'btn-primary' : 'btn-secondary'}`;
        hideAuthBanner();
      };

      tabSignin?.addEventListener('click', () => switchTab('signin'));
      tabSignup?.addEventListener('click', () => switchTab('signup'));

      form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        hideAuthBanner();

        const fd = new FormData(form);
        const email = String(fd.get('email') || '').trim();
        const password = String(fd.get('password') || '');
        const name = String(fd.get('name') || '').trim();

        submitBtn.disabled = true;
        submitBtn.textContent = mode === 'signup' ? 'Creating...' : 'Signing in...';

        const res =
          mode === 'signup'
            ? await signUp(email, password, name)
            : await signIn(email, password);

        if (res.error) {
          submitBtn.disabled = false;
          submitBtn.textContent = mode === 'signup' ? 'Create Account' : 'Sign In';
          showAuthBanner(res.error.message);
          return;
        }

        await saveSettings({ mode: 'supabase', email });
        close();
        showToast(
          mode === 'signup'
            ? 'Account created! Check email if confirmation is enabled.'
            : 'Signed in to Supabase Sync',
          'success'
        );
        if (typeof onAuthenticated === 'function') {
          await onAuthenticated();
        }
      });
    }
  });
}

/**
 * Opens a modal to set a new password when Supabase emits PASSWORD_RECOVERY.
 * @param {() => Promise<void> | void} [onComplete]
 */
export function openPasswordRecoveryModal(onComplete) {
  const contentHtml = `
    <form id="recovery-password-form" class="form-grid" novalidate>
      <p class="form-hint" style="margin: 0; font-size: var(--text-sm); color: var(--text-secondary);">
        Enter a new password for your RupeeOS account.
      </p>
      <div class="form-group">
        <label for="recovery-new-password">New Password</label>
        <input id="recovery-new-password" name="password" type="password" minlength="6" placeholder="Minimum 6 characters" required />
      </div>
      <div id="recovery-error-banner" class="alert-banner alert-banner--danger" style="display: none;"></div>
      <div class="dialog-footer" style="margin: 0 calc(var(--space-5) * -1) calc(var(--space-5) * -1);">
        <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
        <button type="submit" class="btn btn-primary" id="recovery-submit-btn">Update Password</button>
      </div>
    </form>
  `;

  openModal({
    title: 'Reset Password',
    contentHtml,
    onMount(dialog, close) {
      const form = dialog.querySelector('#recovery-password-form');
      const errorBanner = dialog.querySelector('#recovery-error-banner');
      const submitBtn = dialog.querySelector('#recovery-submit-btn');

      dialog.querySelector('[data-action="cancel"]')?.addEventListener('click', close);

      form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        errorBanner.style.display = 'none';

        const fd = new FormData(form);
        const newPassword = String(fd.get('password') || '');

        submitBtn.disabled = true;
        submitBtn.textContent = 'Updating...';

        const res = await updatePassword(newPassword);
        if (res.error) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Update Password';
          errorBanner.textContent = res.error.message || 'Failed to update password.';
          errorBanner.style.display = 'flex';
          return;
        }

        close();
        showToast('Password updated successfully', 'success');
        if (typeof onComplete === 'function') {
          await onComplete();
        }
      });
    }
  });
}
