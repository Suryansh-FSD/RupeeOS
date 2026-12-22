/**
 * Pure financial calculation, filtering, aggregation, and CSV export utilities for RupeeOS.
 */

import { formatMonthLabel, getCurrentMonth } from './formatters.js';

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/**
 * Rounds a numeric value to 2 decimal places (paise precision) and normalizes -0 to 0.
 * Prevents IEEE-754 floating-point drift (e.g. 100.1 + 200.2 = 300.30000000000004).
 * @param {number} value
 * @returns {number}
 */
function roundPaise(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  const rounded = Math.round((num + Number.EPSILON * Math.sign(num)) * 100) / 100;
  return rounded === 0 ? 0 : rounded;
}

/**
 * Returns a finite number or 0 for safe sorting/comparisons.
 * @param {unknown} value
 * @returns {number}
 */
function toFiniteNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Computes total income, total expenses, available balance, and savings rate (%).
 * @param {Array<object>} transactions
 * @returns {{ income: number, expense: number, balance: number, savingsRate: number }}
 */
export function calculateTotals(transactions) {
  if (!Array.isArray(transactions) || transactions.length === 0) {
    return { income: 0, expense: 0, balance: 0, savingsRate: 0 };
  }

  let income = 0;
  let expense = 0;

  for (const tx of transactions) {
    if (!tx || typeof tx !== 'object') continue;
    const amount = Number(tx.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    if (tx.type === 'income') {
      income += amount;
    } else if (tx.type === 'expense') {
      expense += amount;
    }
  }

  const finalIncome = roundPaise(income);
  const finalExpense = roundPaise(expense);
  const balance = roundPaise(finalIncome - finalExpense);
  const rawRate =
    finalIncome > 0
      ? Math.round(((finalIncome - finalExpense) / finalIncome) * 1000) / 10
      : 0;
  const savingsRate = rawRate === 0 ? 0 : rawRate;

  return { income: finalIncome, expense: finalExpense, balance, savingsRate };
}

/**
 * Filters and sorts transactions without mutating the input array.
 * @param {Array<object>} transactions
 * @param {{
 *   search?: string,
 *   type?: 'all'|'income'|'expense',
 *   category?: string,
 *   month?: string,
 *   startDate?: string,
 *   endDate?: string,
 *   sortBy?: 'date-desc'|'date-asc'|'amount-desc'|'amount-asc'
 * }} [filters={}]
 * @returns {Array<object>}
 */
export function filterTransactions(transactions, filters = {}) {
  if (!Array.isArray(transactions) || transactions.length === 0) {
    return [];
  }

  const safeFilters = filters && typeof filters === 'object' ? filters : {};
  const search =
    typeof safeFilters.search === 'string'
      ? safeFilters.search.trim().toLowerCase()
      : '';
  const type = safeFilters.type && safeFilters.type !== 'all' ? safeFilters.type : '';
  const category =
    safeFilters.category && safeFilters.category !== 'all'
      ? safeFilters.category.trim().toLowerCase()
      : '';
  const month = typeof safeFilters.month === 'string' ? safeFilters.month.trim() : '';
  const startDate =
    typeof safeFilters.startDate === 'string' ? safeFilters.startDate.trim() : '';
  const endDate =
    typeof safeFilters.endDate === 'string' ? safeFilters.endDate.trim() : '';
  const sortBy = safeFilters.sortBy || 'date-desc';

  const filtered = transactions.filter((tx) => {
    if (!tx || typeof tx !== 'object') return false;

    if (type && tx.type !== type) {
      return false;
    }

    if (category && String(tx.category || '').trim().toLowerCase() !== category) {
      return false;
    }

    const txDate = typeof tx.date === 'string' ? tx.date.trim().slice(0, 10) : '';
    if (month && !txDate.startsWith(month)) {
      return false;
    }
    if ((startDate || endDate) && !txDate) {
      return false;
    }
    if (startDate && txDate < startDate) {
      return false;
    }
    if (endDate && txDate > endDate) {
      return false;
    }

    if (search) {
      const haystack = [tx.title, tx.notes, tx.category]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(search)) {
        return false;
      }
    }

    return true;
  });

  return filtered.sort((a, b) => {
    if (sortBy === 'date-asc') {
      const dateCmp = String(a.date || '').localeCompare(String(b.date || ''));
      if (dateCmp !== 0) return dateCmp;
      return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    }
    if (sortBy === 'amount-desc') {
      return toFiniteNumber(b.amount) - toFiniteNumber(a.amount);
    }
    if (sortBy === 'amount-asc') {
      return toFiniteNumber(a.amount) - toFiniteNumber(b.amount);
    }

    // Default: 'date-desc'
    const dateCmp = String(b.date || '').localeCompare(String(a.date || ''));
    if (dateCmp !== 0) return dateCmp;
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
}

/**
 * Groups transactions by category for a given type ('expense' | 'income' | 'all').
 * @param {Array<object>} transactions
 * @param {'expense'|'income'|'all'} [type='expense']
 * @returns {Array<{ category: string, total: number, count: number, percentage: number }>}
 */
export function groupByCategory(transactions, type = 'expense') {
  if (!Array.isArray(transactions) || transactions.length === 0) {
    return [];
  }

  const map = new Map();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (!tx || typeof tx !== 'object') continue;
    if (type !== 'all' && tx.type !== type) continue;

    const amount = Number(tx.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const category =
      typeof tx.category === 'string' && tx.category.trim()
        ? tx.category.trim()
        : 'Other';

    const entry = map.get(category) || { category, total: 0, count: 0 };
    entry.total += amount;
    entry.count += 1;
    map.set(category, entry);
    grandTotal += amount;
  }

  const roundedGrandTotal = roundPaise(grandTotal);

  return Array.from(map.values())
    .map((entry) => {
      const total = roundPaise(entry.total);
      return {
        category: entry.category,
        total,
        count: entry.count,
        percentage:
          roundedGrandTotal > 0
            ? Math.round((total / roundedGrandTotal) * 1000) / 10
            : 0
      };
    })
    .sort((a, b) => b.total - a.total);
}

/**
 * Returns chronological monthly income, expense, and savings trend.
 * @param {Array<object>} transactions
 * @param {number} [monthsCount=6]
 * @param {string} [endMonth=getCurrentMonth()]
 * @returns {Array<{ month: string, label: string, income: number, expense: number, savings: number }>}
 */
export function getMonthlyTrend(
  transactions,
  monthsCount = 6,
  endMonth = getCurrentMonth()
) {
  const count = Math.max(1, Math.min(36, Math.floor(Number(monthsCount) || 6)));
  const match = MONTH_RE.exec(String(endMonth || '').trim());
  const baseDate = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1))
    : new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), 1));

  const months = [];
  const bucketMap = new Map();

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const d = new Date(
      Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth() - offset, 1)
    );
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const monthKey = `${yyyy}-${mm}`;
    const entry = {
      month: monthKey,
      label: formatMonthLabel(monthKey),
      income: 0,
      expense: 0,
      savings: 0
    };
    months.push(entry);
    bucketMap.set(monthKey, entry);
  }

  if (Array.isArray(transactions)) {
    for (const tx of transactions) {
      if (!tx || typeof tx !== 'object' || typeof tx.date !== 'string') continue;
      const monthKey = tx.date.slice(0, 7);
      const bucket = bucketMap.get(monthKey);
      if (!bucket) continue;

      const amount = Number(tx.amount);
      if (!Number.isFinite(amount) || amount <= 0) continue;

      if (tx.type === 'income') {
        bucket.income += amount;
      } else if (tx.type === 'expense') {
        bucket.expense += amount;
      }
    }
  }

  for (const entry of months) {
    entry.income = roundPaise(entry.income);
    entry.expense = roundPaise(entry.expense);
    entry.savings = roundPaise(entry.income - entry.expense);
  }

  return months;
}

/**
 * Returns day-by-day expense and income totals for a given 'YYYY-MM' month.
 * @param {Array<object>} transactions
 * @param {string} [month=getCurrentMonth()]
 * @returns {Array<{ date: string, day: string, expense: number, income: number }>}
 */
export function getDailyTrend(transactions, month = getCurrentMonth()) {
  const match = MONTH_RE.exec(String(month || '').trim());
  if (!match) {
    return [];
  }

  const year = Number(match[1]);
  const monthNum = Number(match[2]);
  const daysInMonth = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
  const monthPrefix = `${match[1]}-${match[2]}`;

  const days = [];
  const dayMap = new Map();

  for (let d = 1; d <= daysInMonth; d += 1) {
    const dayStr = String(d).padStart(2, '0');
    const dateKey = `${monthPrefix}-${dayStr}`;
    const entry = {
      date: dateKey,
      day: dayStr,
      expense: 0,
      income: 0
    };
    days.push(entry);
    dayMap.set(dateKey, entry);
  }

  if (Array.isArray(transactions)) {
    for (const tx of transactions) {
      if (!tx || typeof tx !== 'object' || typeof tx.date !== 'string') continue;
      const bucket = dayMap.get(tx.date.slice(0, 10));
      if (!bucket) continue;

      const amount = Number(tx.amount);
      if (!Number.isFinite(amount) || amount <= 0) continue;

      if (tx.type === 'expense') {
        bucket.expense += amount;
      } else if (tx.type === 'income') {
        bucket.income += amount;
      }
    }
  }

  for (const entry of days) {
    entry.expense = roundPaise(entry.expense);
    entry.income = roundPaise(entry.income);
  }

  return days;
}

/**
 * Evaluates monthly budgets against actual expenses for the specified month.
 * Status thresholds: 'safe' (< 80%), 'warning' (80-99.9%), 'exceeded' (>= 100%).
 * @param {Array<object>} budgets
 * @param {Array<object>} transactions
 * @param {string} [month=getCurrentMonth()]
 * @returns {Array<{
 *   id: string,
 *   category: string,
 *   limit: number,
 *   spent: number,
 *   remaining: number,
 *   percentage: number,
 *   status: 'safe'|'warning'|'exceeded'
 * }>}
 */
export function evaluateBudgets(budgets, transactions, month = getCurrentMonth()) {
  if (!Array.isArray(budgets) || budgets.length === 0) {
    return [];
  }

  const normalizedMonth = typeof month === 'string' ? month.trim() : '';
  if (!MONTH_RE.test(normalizedMonth)) {
    return [];
  }

  const monthBudgets = budgets.filter(
    (b) =>
      b &&
      typeof b === 'object' &&
      b.month === normalizedMonth &&
      Number.isFinite(Number(b.limit)) &&
      Number(b.limit) > 0
  );
  if (monthBudgets.length === 0) {
    return [];
  }

  const categorySpend = new Map();
  let totalMonthExpense = 0;

  if (Array.isArray(transactions)) {
    for (const tx of transactions) {
      if (
        !tx ||
        typeof tx !== 'object' ||
        tx.type !== 'expense' ||
        typeof tx.date !== 'string' ||
        !tx.date.trim().startsWith(normalizedMonth)
      ) {
        continue;
      }

      const amount = Number(tx.amount);
      if (!Number.isFinite(amount) || amount <= 0) continue;

      totalMonthExpense += amount;
      const catKey = String(tx.category || 'Other').trim().toLowerCase();
      categorySpend.set(catKey, (categorySpend.get(catKey) || 0) + amount);
    }
  }

  const roundedTotalExpense = roundPaise(totalMonthExpense);

  const buildEntry = (id, category, limit, spent) => {
    const safeLimit = roundPaise(limit);
    const safeSpent = roundPaise(spent);
    const remaining = roundPaise(safeLimit - safeSpent);
    const percentage =
      safeLimit > 0 ? Math.round((safeSpent / safeLimit) * 1000) / 10 : 0;
    let status = 'safe';
    if (percentage >= 100) {
      status = 'exceeded';
    } else if (percentage >= 80) {
      status = 'warning';
    }

    return {
      id,
      category,
      limit: safeLimit,
      spent: safeSpent,
      remaining,
      percentage,
      status
    };
  };

  let overallEntry = null;
  const categoryEntries = [];
  let categoryLimitSum = 0;

  for (const b of monthBudgets) {
    const category = String(b.category || '').trim();
    const limit = Number(b.limit);
    if (!category || !Number.isFinite(limit) || limit <= 0) continue;

    if (category.toLowerCase() === 'overall') {
      overallEntry = buildEntry(
        b.id || `bgt_${normalizedMonth}_Overall`,
        'Overall',
        limit,
        roundedTotalExpense
      );
    } else {
      categoryLimitSum += limit;
      const spent = categorySpend.get(category.toLowerCase()) || 0;
      categoryEntries.push(
        buildEntry(b.id || `bgt_${normalizedMonth}_${category}`, category, limit, spent)
      );
    }
  }

  categoryEntries.sort((a, b) => b.percentage - a.percentage);

  if (!overallEntry && categoryEntries.length > 0 && categoryLimitSum > 0) {
    overallEntry = buildEntry(
      `bgt_${normalizedMonth}_Overall`,
      'Overall',
      roundPaise(categoryLimitSum),
      roundedTotalExpense
    );
  }

  return overallEntry ? [overallEntry, ...categoryEntries] : categoryEntries;
}

/**
 * Escapes a single CSV field according to RFC-4180 and neutralizes CSV formula injection
 * by prefixing values starting with =, +, -, @, \t, or \r with a single quote (').
 * @param {unknown} value
 * @returns {string}
 */
function escapeCSVField(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serializes transactions into an RFC-4180 compliant CSV string.
 * @param {Array<object>} transactions
 * @returns {string}
 */
export function transactionsToCSV(transactions) {
  const header = 'title,amount,type,category,date,notes';
  if (!Array.isArray(transactions) || transactions.length === 0) {
    return header;
  }

  const lines = [header];
  for (const tx of transactions) {
    if (!tx || typeof tx !== 'object') continue;
    lines.push(
      [
        escapeCSVField(tx.title ?? ''),
        escapeCSVField(tx.amount ?? ''),
        escapeCSVField(tx.type ?? ''),
        escapeCSVField(tx.category ?? ''),
        escapeCSVField(tx.date ?? ''),
        escapeCSVField(tx.notes ?? '')
      ].join(',')
    );
  }

  return lines.join('\r\n');
}
