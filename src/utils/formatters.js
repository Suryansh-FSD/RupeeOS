/**
 * Formatting utilities for RupeeOS (en-IN locale, INR currency, ISO dates, HTML escaping).
 */

const inrFormatterCache = new Map();

/**
 * Formats a numeric amount in Indian Rupees (INR) using `en-IN` locale grouping.
 * @param {number|string} amount
 * @param {Intl.NumberFormatOptions} [options={}]
 * @returns {string}
 */
export function formatINR(amount, options = {}) {
  const numeric = Number(amount);
  const finite = Number.isFinite(numeric) ? numeric : 0;
  const safeAmount = finite === 0 ? 0 : finite;
  const safeOptions = options && typeof options === 'object' ? options : {};
  const key = JSON.stringify(safeOptions);

  let formatter = inrFormatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      ...safeOptions
    });
    inrFormatterCache.set(key, formatter);
  }

  return formatter.format(safeAmount);
}

/**
 * Formats an amount in compact Indian notation (e.g., ₹1.2L, ₹15K, ₹850).
 * @param {number|string} amount
 * @returns {string}
 */
export function formatCompactINR(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) {
    return '₹0';
  }

  const abs = Math.abs(numeric);
  if (abs < 0.5) {
    return '₹0';
  }

  const sign = numeric < 0 ? '-' : '';

  const trimDecimal = (val) => {
    const rounded = Math.round(val * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  };

  if (abs >= 1e7) {
    return `${sign}₹${trimDecimal(abs / 1e7)}Cr`;
  }
  if (abs >= 1e5) {
    return `${sign}₹${trimDecimal(abs / 1e5)}L`;
  }
  if (abs >= 1e3) {
    return `${sign}₹${trimDecimal(abs / 1e3)}K`;
  }

  return `${sign}₹${Math.round(abs)}`;
}

/**
 * Formats an ISO date string ('YYYY-MM-DD' or full ISO timestamp) into 'DD Mon YYYY'.
 * Uses UTC components to prevent local timezone day-shift.
 * @param {string} isoDate
 * @returns {string}
 */
export function formatDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') {
    return '';
  }

  const datePart = isoDate.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) {
    return '';
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return '';
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(utcDate);
}

/**
 * Formats a 'YYYY-MM' month string into 'Month YYYY' (e.g., 'December 2026').
 * @param {string} yyyyMm
 * @returns {string}
 */
export function formatMonthLabel(yyyyMm) {
  if (!yyyyMm || typeof yyyyMm !== 'string') {
    return '';
  }

  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(yyyyMm.trim());
  if (!match) {
    return '';
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const utcDate = new Date(Date.UTC(year, month - 1, 1));

  return new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(utcDate);
}

/**
 * Returns the current local month as 'YYYY-MM'.
 * @param {Date} [now=new Date()]
 * @returns {string}
 */
export function getCurrentMonth(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Returns the current local date as 'YYYY-MM-DD'.
 * @param {Date} [now=new Date()]
 * @returns {string}
 */
export function getTodayISO(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

/**
 * Escapes HTML special characters to prevent XSS when rendering user input.
 * @param {unknown} str
 * @returns {string}
 */
export function escapeHtml(str) {
  if (str === null || str === undefined) {
    return '';
  }
  return String(str).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}
