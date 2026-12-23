import { escapeHtml } from '../utils/formatters.js';

let activeDialog = null;
let lastFocusedElement = null;

/**
 * Closes and removes the currently open modal dialog if present.
 */
export function closeModal() {
  if (!activeDialog) return;
  const dialog = activeDialog;
  activeDialog = null;

  if (dialog.open) {
    dialog.close();
  }
  dialog.remove();

  if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
    lastFocusedElement.focus();
  }
  lastFocusedElement = null;
}

/**
 * Opens an accessible native <dialog class="rupee-dialog"> modal.
 * @param {{
 *   title: string,
 *   contentHtml: string,
 *   onMount?: (dialog: HTMLDialogElement, close: () => void) => void,
 *   size?: 'md'|'lg'
 * }} options
 * @returns {HTMLDialogElement}
 */
export function openModal({ title, contentHtml, onMount, size = 'md' }) {
  closeModal();
  lastFocusedElement = document.activeElement;

  const dialog = document.createElement('dialog');
  dialog.className = size === 'lg' ? 'rupee-dialog glass-modal rupee-dialog--lg' : 'rupee-dialog glass-modal';
  dialog.setAttribute('aria-labelledby', 'rupee-dialog-title');
  dialog.returnValue = '';

  dialog.innerHTML = `
    <div class="dialog-header">
      <h2 id="rupee-dialog-title" class="dialog-title">${escapeHtml(title)}</h2>
      <button type="button" class="dialog-close" aria-label="Close modal">×</button>
    </div>
    <div class="dialog-body">
      ${contentHtml}
    </div>
  `;

  const closeBtn = dialog.querySelector('.dialog-close');
  closeBtn?.addEventListener('click', () => closeModal());

  // Light-dismiss when clicking the backdrop outside the dialog box
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) {
      closeModal();
    }
  });

  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeModal();
  });

  document.body.appendChild(dialog);
  activeDialog = dialog;
  dialog.showModal();

  if (typeof onMount === 'function') {
    onMount(dialog, closeModal);
  }

  return dialog;
}

/**
 * Opens a confirmation modal dialog and resolves to true (confirmed) or false (cancelled).
 * Places autofocus on the Cancel button when `danger` is true.
 * @param {{
 *   title: string,
 *   message: string,
 *   confirmLabel?: string,
 *   cancelLabel?: string,
 *   danger?: boolean
 * }} options
 * @returns {Promise<boolean>}
 */
export function confirmAction({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = true
}) {
  return new Promise((resolve) => {
    closeModal();
    lastFocusedElement = document.activeElement;

    const dialog = document.createElement('dialog');
    dialog.className = 'rupee-dialog';
    dialog.setAttribute('aria-labelledby', 'rupee-confirm-title');
    dialog.returnValue = '';

    const confirmClass = danger ? 'btn btn-danger' : 'btn btn-primary';

    dialog.innerHTML = `
      <div class="dialog-header">
        <h2 id="rupee-confirm-title" class="dialog-title">${escapeHtml(title)}</h2>
        <button type="button" class="dialog-close" aria-label="Close modal">×</button>
      </div>
      <div class="dialog-body">
        <p style="color: var(--text-secondary); line-height: var(--leading-relaxed);">${escapeHtml(message)}</p>
      </div>
      <div class="dialog-footer">
        <button type="button" class="btn btn-secondary" data-action="cancel" ${danger ? 'autofocus' : ''}>
          ${escapeHtml(cancelLabel)}
        </button>
        <button type="button" class="${confirmClass}" data-action="confirm" ${!danger ? 'autofocus' : ''}>
          ${escapeHtml(confirmLabel)}
        </button>
      </div>
    `;

    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      activeDialog = null;
      if (dialog.open) {
        dialog.close(result ? 'confirm' : 'cancel');
      }
      dialog.remove();
      if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
        lastFocusedElement.focus();
      }
      lastFocusedElement = null;
      resolve(result);
    };

    dialog.querySelector('.dialog-close')?.addEventListener('click', () => finish(false));
    dialog.querySelector('[data-action="cancel"]')?.addEventListener('click', () => finish(false));
    dialog.querySelector('[data-action="confirm"]')?.addEventListener('click', () => finish(true));

    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) {
        finish(false);
      }
    });

    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      finish(false);
    });

    document.body.appendChild(dialog);
    activeDialog = dialog;
    dialog.showModal();
  });
}
