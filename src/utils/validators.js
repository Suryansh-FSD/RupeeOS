/**
 * Strict validation utilities and RFC-4180 CSV parser for RupeeOS.
 */

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const HEX_COLOR_RE = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;
const VALID_TX_TYPES = new Set(['income', 'expense']);
const VALID_CATEGORY_TYPES = new Set(['expense', 'income', 'both']);

/**
 * Checks whether a string is a valid calendar date in 'YYYY-MM-DD' format.
 * @param {unknown} dateStr
 * @returns {boolean}
 */
export function isValidISODate(dateStr) {
  if (typeof dateStr !== 'string') {
    return false;
  }
  const match = ISO_DATE_RE.exec(dateStr.trim());
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

/**
 * Parses a numeric input strictly (rejects booleans, arrays, objects, empty strings).
 * @param {unknown} raw
 * @returns {number}
 */
function parseStrictNumber(raw) {
  if (typeof raw === 'number') {
    return raw;
  }
  if (typeof raw === 'string' && raw.trim() !== '') {
    return Number(raw);
  }
  return NaN;
}

/**
 * Checks whether a string is a valid http/https URL.
 * @param {string} value
 * @returns {boolean}
 */
function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validates a transaction input object.
 * @param {Record<string, unknown>} input
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateTransaction(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Invalid transaction payload.' } };
  }

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (title.length < 1 || title.length > 80) {
    errors.title = 'Title must be between 1 and 80 characters.';
  }

  const amount = parseStrictNumber(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    errors.amount = 'Amount must be a positive number greater than 0.';
  }

  if (!VALID_TX_TYPES.has(input.type)) {
    errors.type = "Type must be either 'income' or 'expense'.";
  }

  const category = typeof input.category === 'string' ? input.category.trim() : '';
  if (!category) {
    errors.category = 'Category is required.';
  }

  const dateStr = typeof input.date === 'string' ? input.date.trim() : '';
  if (!isValidISODate(dateStr)) {
    errors.date = 'Date must be a valid YYYY-MM-DD calendar date.';
  }

  if (input.notes !== undefined && input.notes !== null) {
    if (typeof input.notes !== 'string') {
      errors.notes = 'Notes must be text.';
    } else if (input.notes.trim().length > 300) {
      errors.notes = 'Notes must be 300 characters or fewer.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  };
}

/**
 * Validates a monthly budget input object.
 * @param {Record<string, unknown>} input
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateBudget(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Invalid budget payload.' } };
  }

  const month = typeof input.month === 'string' ? input.month.trim() : '';
  if (!MONTH_RE.test(month)) {
    errors.month = 'Month must be in YYYY-MM format.';
  }

  const category = typeof input.category === 'string' ? input.category.trim() : '';
  if (!category) {
    errors.category = 'Category is required.';
  }

  const limit = parseStrictNumber(input.limit);
  if (!Number.isFinite(limit) || limit <= 0) {
    errors.limit = 'Budget limit must be a positive number greater than 0.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  };
}

/**
 * Validates a category input object against existing categories.
 * @param {Record<string, unknown>} input
 * @param {Array<{ id?: string, name: string }>} [existingCategories=[]]
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateCategory(input, existingCategories = []) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Invalid category payload.' } };
  }

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 1 || name.length > 30) {
    errors.name = 'Category name must be between 1 and 30 characters.';
  } else if (Array.isArray(existingCategories)) {
    const normalized = name.toLowerCase();
    const duplicate = existingCategories.some((cat) => {
      if (!cat || typeof cat.name !== 'string') return false;
      if (input.id !== undefined && input.id !== null && cat.id === input.id) {
        return false;
      }
      return cat.name.trim().toLowerCase() === normalized;
    });
    if (duplicate) {
      errors.name = `Category "${name}" already exists.`;
    }
  }

  if (!VALID_CATEGORY_TYPES.has(input.type)) {
    errors.type = "Type must be 'expense', 'income', or 'both'.";
  }

  const color = typeof input.color === 'string' ? input.color.trim() : '';
  if (!HEX_COLOR_RE.test(color)) {
    errors.color = 'Color must be a valid hex code (e.g. #f97316).';
  }

  const icon = typeof input.icon === 'string' ? input.icon.trim() : '';
  if (icon.length < 1 || icon.length > 16) {
    errors.icon = 'Icon is required (1–16 characters).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  };
}

/**
 * Validates user profile & integration settings.
 * @param {Record<string, unknown>} input
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateSettings(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Invalid settings payload.' } };
  }

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 1 || name.length > 80) {
    errors.name = 'Name must be between 1 and 80 characters.';
  }

  const goal = parseStrictNumber(input.monthlySavingsGoal);
  if (!Number.isFinite(goal) || goal < 0) {
    errors.monthlySavingsGoal = 'Monthly savings goal must be 0 or greater.';
  }

  if (input.aiEndpoint !== undefined && input.aiEndpoint !== null) {
    const aiEndpoint = String(input.aiEndpoint).trim();
    if (aiEndpoint && !isValidHttpUrl(aiEndpoint)) {
      errors.aiEndpoint = 'AI endpoint must be a valid http:// or https:// URL.';
    }
  }

  if (input.n8nWebhookUrl !== undefined && input.n8nWebhookUrl !== null) {
    const webhookUrl = String(input.n8nWebhookUrl).trim();
    if (webhookUrl && !isValidHttpUrl(webhookUrl)) {
      errors.n8nWebhookUrl = 'n8n webhook URL must be a valid http:// or https:// URL.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  };
}

/**
 * Parses an RFC-4180 CSV string into a 2D array of fields.
 * Supports quoted fields, escaped quotes (""), embedded commas/newlines, and CRLF/LF.
 * @param {string} text
 * @returns {string[][]}
 */
export function parseCSVMatrix(text) {
  if (typeof text !== 'string') {
    return [];
  }

  const clean = text.replace(/^\uFEFF/, '');
  if (!clean.trim()) {
    return [];
  }

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];

    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') {
        i += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ''));
}

function generateId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Parses and validates an RFC-4180 CSV of transactions.
 * Expected headers: title, amount, type, category, date, notes (notes optional).
 * @param {string} csvText
 * @param {Array<string|{ name: string }>} [validCategories=[]]
 * @returns {{ rows: Array<object>, errors: Array<{ row: number, message: string }> }}
 */
export function parseAndValidateCSV(csvText, validCategories = []) {
  const errors = [];
  const rows = [];

  if (typeof csvText !== 'string' || !csvText.trim()) {
    return {
      rows,
      errors: [{ row: 1, message: 'CSV content is empty.' }]
    };
  }

  const matrix = parseCSVMatrix(csvText);
  if (matrix.length === 0) {
    return {
      rows,
      errors: [{ row: 1, message: 'CSV content is empty.' }]
    };
  }

  const headerRow = matrix[0].map((h) => h.trim().toLowerCase());
  const requiredHeaders = ['title', 'amount', 'type', 'category', 'date'];
  const missingHeaders = requiredHeaders.filter((h) => !headerRow.includes(h));

  if (missingHeaders.length > 0) {
    return {
      rows,
      errors: [
        {
          row: 1,
          message: `Missing required CSV header(s): ${missingHeaders.join(', ')}.`
        }
      ]
    };
  }

  const colIndex = {
    title: headerRow.indexOf('title'),
    amount: headerRow.indexOf('amount'),
    type: headerRow.indexOf('type'),
    category: headerRow.indexOf('category'),
    date: headerRow.indexOf('date'),
    notes: headerRow.indexOf('notes')
  };

  const categoryMap = new Map();
  if (Array.isArray(validCategories)) {
    for (const item of validCategories) {
      const name = typeof item === 'string' ? item : item?.name;
      if (typeof name === 'string' && name.trim()) {
        categoryMap.set(name.trim().toLowerCase(), name.trim());
      }
    }
  }

  const nowIso = new Date().toISOString();

  for (let i = 1; i < matrix.length; i += 1) {
    const rawRow = matrix[i];
    const rowNumber = i + 1;

    const rawCategory = (rawRow[colIndex.category] ?? '').trim();
    const canonicalCategory =
      categoryMap.size > 0
        ? categoryMap.get(rawCategory.toLowerCase()) || ''
        : rawCategory;

    const candidate = {
      title: (rawRow[colIndex.title] ?? '').trim(),
      amount: (rawRow[colIndex.amount] ?? '').trim(),
      type: (rawRow[colIndex.type] ?? '').trim().toLowerCase(),
      category: canonicalCategory || rawCategory,
      date: (rawRow[colIndex.date] ?? '').trim(),
      notes: colIndex.notes >= 0 ? (rawRow[colIndex.notes] ?? '').trim() : ''
    };

    const validation = validateTransaction(candidate);
    if (!validation.valid) {
      const message = Object.values(validation.errors).join(' ');
      errors.push({ row: rowNumber, message });
      continue;
    }

    if (categoryMap.size > 0 && !categoryMap.has(rawCategory.toLowerCase())) {
      errors.push({
        row: rowNumber,
        message: `Unknown category "${rawCategory}".`
      });
      continue;
    }

    rows.push({
      id: generateId(),
      title: candidate.title,
      amount: Number(candidate.amount),
      type: candidate.type,
      category: canonicalCategory || rawCategory,
      date: candidate.date,
      notes: candidate.notes,
      createdAt: nowIso,
      updatedAt: nowIso
    });
  }

  return { rows, errors };
}
