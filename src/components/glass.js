import { escapeHtml } from '../utils/formatters.js';

/**
 * RupeeOS Reusable Monochrome Liquid Glass Component Helpers
 * Built on MIT-licensed Uiverse.io patterns adapted to our monochrome design system.
 */

/**
 * Renders a GlassButton HTML string.
 * Source pattern: https://uiverse.io/0x-Sarthak/hungry-penguin-30 (MIT)
 * @param {{ label: string, variant?: 'primary' | 'glass', size?: 'sm' | 'md' | 'lg', id?: string, type?: 'button' | 'submit', iconHtml?: string, attrs?: string }} opts
 * @returns {string}
 */
export function GlassButton({
  label,
  variant = 'glass',
  size = 'md',
  id = '',
  type = 'button',
  iconHtml = '',
  attrs = ''
}) {
  const variantClass = variant === 'primary' ? 'glass-btn--primary' : '';
  const sizeClass = size === 'sm' ? 'glass-btn--sm' : size === 'lg' ? 'glass-btn--lg' : '';
  const idAttr = id ? `id="${escapeHtml(id)}"` : '';
  return `<button type="${type}" ${idAttr} class="glass-btn ${variantClass} ${sizeClass}" ${attrs}><span>${escapeHtml(label)}</span>${iconHtml}</button>`;
}

/**
 * Renders a GlassCard HTML wrapper.
 * Source pattern: https://uiverse.io/05akalan57/thin-sloth-31 (MIT)
 * @param {{ contentHtml: string, interactive?: boolean, elevated?: boolean, className?: string, id?: string }} opts
 * @returns {string}
 */
export function GlassCard({
  contentHtml,
  interactive = false,
  elevated = false,
  className = '',
  id = ''
}) {
  const classes = [
    'glass-card',
    interactive ? 'glass-card--interactive' : '',
    elevated ? 'glass-card--elevated' : '',
    className
  ]
    .filter(Boolean)
    .join(' ');
  const idAttr = id ? `id="${escapeHtml(id)}"` : '';
  return `<div ${idAttr} class="${classes}">${contentHtml}</div>`;
}

/**
 * Renders a GlassSwitch HTML string.
 * Source pattern: https://uiverse.io/3bdel3ziz-T/honest-deer-30 (MIT)
 * @param {{ id: string, checked?: boolean, ariaLabel?: string, name?: string }} opts
 * @returns {string}
 */
export function GlassSwitch({ id, checked = false, ariaLabel = 'Toggle option', name = '' }) {
  const nameAttr = name ? `name="${escapeHtml(name)}"` : '';
  return `
    <label class="glass-switch" for="${escapeHtml(id)}">
      <input id="${escapeHtml(id)}" ${nameAttr} type="checkbox" ${checked ? 'checked' : ''} aria-label="${escapeHtml(ariaLabel)}" />
      <span class="glass-switch__thumb" aria-hidden="true"></span>
    </label>
  `;
}

/**
 * Renders a GlassCheckbox HTML string.
 * Source pattern: https://uiverse.io/010binary/empty-falcon-21 (MIT)
 * @param {{ id: string, label: string, checked?: boolean, name?: string }} opts
 * @returns {string}
 */
export function GlassCheckbox({ id, label, checked = false, name = '' }) {
  const nameAttr = name ? `name="${escapeHtml(name)}"` : '';
  return `
    <label class="glass-checkbox" for="${escapeHtml(id)}">
      <input id="${escapeHtml(id)}" ${nameAttr} type="checkbox" ${checked ? 'checked' : ''} />
      <span class="glass-checkbox__box" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M6 12L10.2426 16.2426L18.727 7.75732" />
        </svg>
      </span>
      <span>${escapeHtml(label)}</span>
    </label>
  `;
}

/**
 * Renders a compact monochrome GlassLoader.
 * Source pattern: https://uiverse.io/A-nshuman/fluffy-fox-90 (MIT)
 * @param {string} [ariaLabel='Loading']
 * @returns {string}
 */
export function GlassLoader(ariaLabel = 'Loading') {
  return `
    <div class="glass-loader" role="status" aria-label="${escapeHtml(ariaLabel)}">
      <div class="glass-loader__block"></div>
      <div class="glass-loader__block"></div>
      <div class="glass-loader__block"></div>
      <div class="glass-loader__block"></div>
    </div>
  `;
}

/**
 * Wraps content with a GlassTooltip.
 * Source pattern: https://uiverse.io/Cksunandh/afraid-snail-51 (MIT)
 * @param {{ text: string, contentHtml: string }} opts
 * @returns {string}
 */
export function GlassTooltip({ text, contentHtml }) {
  return `
    <span class="glass-tooltip-wrap">
      ${contentHtml}
      <span class="glass-tooltip" role="tooltip">${escapeHtml(text)}</span>
    </span>
  `;
}
