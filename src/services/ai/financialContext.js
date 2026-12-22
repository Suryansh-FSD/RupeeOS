/**
 * Shared Deterministic Financial Context Engine for Ruppee Agent.
 * All financial calculations are performed deterministically in application code.
 * AI providers interpret and explain verified figures — never invent numbers.
 */

import {
  calculateTotals,
  evaluateBudgets,
  filterTransactions,
  getMonthlyTrend,
  groupByCategory
} from '../../utils/finance.js';
import {
  formatINR,
  formatMonthLabel,
  getCurrentMonth
} from '../../utils/formatters.js';
import { generateLocalInsights } from '../insightsService.js';

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function getPreviousMonth(month) {
  const match = MONTH_RE.exec(String(month || '').trim());
  if (!match) return '';
  const year = Number(match[1]);
  const mon = Number(match[2]);
  const d = new Date(Date.UTC(year, mon - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * Builds a verified, PII-minimized financial context snapshot for Ruppee Agent.
 * Never includes emails, auth tokens, or other users' data.
 *
 * @param {{
 *   transactions?: Array<object>,
 *   categories?: Array<object>,
 *   budgets?: Array<object>,
 *   settings?: object,
 *   month?: string
 * }} state
 * @returns {object}
 */
export function buildFinancialContext(state = {}) {
  const transactions = Array.isArray(state.transactions) ? state.transactions : [];
  const categories = Array.isArray(state.categories) ? state.categories : [];
  const budgets = Array.isArray(state.budgets) ? state.budgets : [];
  const settings = state.settings && typeof state.settings === 'object' ? state.settings : {};

  const currentMonth = MONTH_RE.test(String(state.month || '').trim())
    ? String(state.month).trim()
    : getCurrentMonth();
  const prevMonth = getPreviousMonth(currentMonth);
  const currentMonthLabel = formatMonthLabel(currentMonth) || currentMonth;
  const prevMonthLabel = prevMonth ? formatMonthLabel(prevMonth) || prevMonth : '';

  const allTimeTotals = calculateTotals(transactions);
  const currentMonthTx = filterTransactions(transactions, { month: currentMonth });
  const currentMonthTotals = calculateTotals(currentMonthTx);

  const prevMonthTx = prevMonth ? filterTransactions(transactions, { month: prevMonth }) : [];
  const prevMonthTotals = calculateTotals(prevMonthTx);

  const expenseBreakdown = groupByCategory(currentMonthTx, 'expense');
  const incomeBreakdown = groupByCategory(currentMonthTx, 'income');
  const evaluatedBudgets = evaluateBudgets(budgets, transactions, currentMonth);
  const monthlyTrend = getMonthlyTrend(transactions, 6, currentMonth);
  const insights = generateLocalInsights(transactions, budgets, settings, currentMonth);

  const expenseDelta = currentMonthTotals.expense - prevMonthTotals.expense;
  const expenseDeltaPct =
    prevMonthTotals.expense > 0
      ? Math.round((expenseDelta / prevMonthTotals.expense) * 1000) / 10
      : null;

  const incomeDelta = currentMonthTotals.income - prevMonthTotals.income;
  const savingsGoal = Number(settings.monthlySavingsGoal) || 0;
  const goalGap = savingsGoal > 0 ? savingsGoal - currentMonthTotals.balance : 0;

  // Sanitized recent transactions (no user_id, no receiptPath, capped at 30)
  const sanitizedTransactions = filterTransactions(transactions, { sortBy: 'date-desc' })
    .slice(0, 30)
    .map((tx) => ({
      id: tx.id,
      title: String(tx.title || '').slice(0, 80),
      amount: Number(tx.amount) || 0,
      type: tx.type === 'income' ? 'income' : 'expense',
      category: String(tx.category || 'Other'),
      date: String(tx.date || '')
    }));

  const categoryNames = categories.map((c) => ({
    name: c.name,
    type: c.type
  }));

  return {
    currency: 'INR',
    currentMonth,
    currentMonthLabel,
    prevMonth,
    prevMonthLabel,
    transactionCount: transactions.length,
    currentMonthTransactionCount: currentMonthTx.length,
    allTimeTotals,
    currentMonthTotals,
    prevMonthTotals,
    monthOverMonth: {
      expenseDelta,
      expenseDeltaPct,
      incomeDelta
    },
    savingsGoal,
    goalGap,
    expenseBreakdown,
    incomeBreakdown,
    budgets: evaluatedBudgets.map((b) => ({
      category: b.category,
      limit: b.limit,
      spent: b.spent,
      remaining: Math.max(0, b.limit - b.spent),
      percentage: b.percentage,
      status: b.status
    })),
    monthlyTrend,
    insights,
    categories: categoryNames,
    recentTransactions: sanitizedTransactions,
    formattedSummary: {
      netBalance: formatINR(allTimeTotals.balance),
      monthIncome: formatINR(currentMonthTotals.income),
      monthExpense: formatINR(currentMonthTotals.expense),
      monthSavings: formatINR(currentMonthTotals.balance)
    }
  };
}
