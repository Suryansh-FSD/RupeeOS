import { escapeHtml } from '../utils/formatters.js';

/**
 * RupeeOS Reusable Monochrome Liquid Glass Component System (13 Components)
 * Adapted from MIT-licensed Uiverse.io implementations.
 */

/**
 * 1. GlassButton — https://uiverse.io/0x-Sarthak/hungry-penguin-30 (MIT)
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
 * 2. GlassIconButton — https://uiverse.io/0x-Sarthak/hungry-penguin-30 (MIT)
 */
export function GlassIconButton({ id = '', ariaLabel, iconHtml, attrs = '' }) {
  const idAttr = id ? `id="${escapeHtml(id)}"` : '';
  return `<button type="button" ${idAttr} class="glass-icon-btn" aria-label="${escapeHtml(ariaLabel)}" ${attrs}>${iconHtml}</button>`;
}

/**
 * 3. GlassCard — https://uiverse.io/05akalan57/thin-sloth-31 (MIT)
 */
export function GlassCard({ contentHtml, interactive = false, panel = false, className = '', id = '' }) {
  const classes = [
    'glass-card',
    interactive ? 'glass-card--interactive' : '',
    panel ? 'glass-card--panel' : '',
    className
  ]
    .filter(Boolean)
    .join(' ');
  const idAttr = id ? `id="${escapeHtml(id)}"` : '';
  return `<div ${idAttr} class="${classes}">${contentHtml}</div>`;
}

/**
 * 4. GlassInput — https://uiverse.io/Satwinder04/ancient-sloth-30 (MIT)
 */
export function GlassInput({ id, name = '', type = 'text', placeholder = '', value = '', attrs = '' }) {
  const nameAttr = name ? `name="${escapeHtml(name)}"` : '';
  return `
    <div class="glass-input-wrap">
      <input id="${escapeHtml(id)}" ${nameAttr} type="${escapeHtml(type)}" class="glass-input" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}" ${attrs} />
      <span class="glass-input-highlight" aria-hidden="true"></span>
    </div>
  `;
}

/**
 * 5. GlassSearch — https://uiverse.io/1osm/pretty-frog-15 (MIT)
 */
export function GlassSearch({ id, placeholder = 'Search...', iconHtml = '', value = '' }) {
  return `
    <div class="glass-search">
      ${iconHtml}
      <input id="${escapeHtml(id)}" type="search" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}" autocomplete="off" />
    </div>
  `;
}

/**
 * 6. GlassSwitch — https://uiverse.io/3bdel3ziz-T/honest-deer-30 (MIT)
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
 * 7. GlassCheckbox — https://uiverse.io/010binary/empty-falcon-21 (MIT)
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
 * 8. GlassDropdown
 */
export function GlassDropdown({ id, name = '', options = [], selected = '' }) {
  const nameAttr = name ? `name="${escapeHtml(name)}"` : '';
  const optionsHtml = options
    .map((o) => {
      const val = typeof o === 'string' ? o : o.value;
      const lbl = typeof o === 'string' ? o : o.label;
      return `<option value="${escapeHtml(val)}" ${val === selected ? 'selected' : ''}>${escapeHtml(lbl)}</option>`;
    })
    .join('');
  return `<select id="${escapeHtml(id)}" ${nameAttr} class="glass-select">${optionsHtml}</select>`;
}

/**
 * 9. GlassTooltip — https://uiverse.io/Cksunandh/afraid-snail-51 (MIT)
 */
export function GlassTooltip({ text, contentHtml }) {
  return `
    <span class="glass-tooltip-wrap">
      ${contentHtml}
      <span class="glass-tooltip" role="tooltip">${escapeHtml(text)}</span>
    </span>
  `;
}

/**
 * 10. GlassModal — accessible wrapper class helper
 */
export const GLASS_MODAL_CLASS = 'rupee-dialog glass-modal';

/**
 * 11. GlassLoader — https://uiverse.io/A-nshuman/fluffy-fox-90 (MIT)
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
 * 12. GlassNavItem — https://uiverse.io/3bdel3ziz-T/curly-duck-62 (MIT)
 */
export function GlassNavItem({ routeId, label, iconHtml, active = false }) {
  return `
    <a href="#${escapeHtml(routeId)}" class="glass-nav-item ${active ? 'active' : ''}" data-route="${escapeHtml(routeId)}">
      <span class="nav-icon" aria-hidden="true">${iconHtml}</span>
      <span class="nav-label">${escapeHtml(label)}</span>
    </a>
  `;
}

/**
 * 13. GlassTabs — https://uiverse.io/3bdel3ziz-T/curly-duck-62 (MIT)
 */
export function GlassTabs({ tabs = [], activeId = '', ariaLabel = 'View tabs' }) {
  const buttonsHtml = tabs
    .map(
      (t) => `
        <button type="button" class="glass-tab ${t.id === activeId ? 'is-active' : ''}" role="tab" aria-selected="${t.id === activeId ? 'true' : 'false'}" data-tab="${escapeHtml(t.id)}">
          ${escapeHtml(t.label)}
        </button>
      `
    )
    .join('');
  return `<div class="glass-tabs" role="tablist" aria-label="${escapeHtml(ariaLabel)}">${buttonsHtml}</div>`;
}
