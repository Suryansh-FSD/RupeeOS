import { escapeHtml } from '../utils/formatters.js';

const TOAST_ICONS = {
  success: '✓',
  error: '✕',
  warning: '⚠',
  info: 'ℹ'
};

/**
 * Ensures a single accessible toast container exists in the DOM.
 * @returns {HTMLDivElement}
 */
function getToastContainer() {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'true');
    document.body.appendChild(container);
  }
  return container;
}

/**
 * Displays a dismissible toast notification.
 * @param {string} message
 * @param {'info'|'success'|'warning'|'error'} [type='info']
 * @param {number} [duration=3000]
 */
export function showToast(message, type = 'info', duration = 3000) {
  const validType = TOAST_ICONS[type] ? type : 'info';
  const container = getToastContainer();

  const toast = document.createElement('div');
  toast.className = `toast toast-${validType}`;
  toast.setAttribute('role', validType === 'error' ? 'alert' : 'status');

  toast.innerHTML = `
    <div class="cluster" style="gap: 0.5rem; align-items: flex-start; flex: 1; min-width: 0;">
      <span aria-hidden="true" style="font-weight: 700;">${TOAST_ICONS[validType]}</span>
      <span style="word-break: break-word;">${escapeHtml(message)}</span>
    </div>
    <button
      type="button"
      class="btn-ghost btn-sm"
      aria-label="Dismiss notification"
      style="min-block-size: 24px; padding: 0 6px; line-height: 1;"
    >×</button>
  `;

  let timerId = null;
  const dismiss = () => {
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (toast.parentNode) {
      toast.remove();
    }
  };

  const closeBtn = toast.querySelector('button');
  closeBtn?.addEventListener('click', dismiss);

  container.appendChild(toast);

  if (Number(duration) > 0) {
    timerId = setTimeout(dismiss, Number(duration));
  }
}
