/**
 * Controlled Financial Tool Registry for Ruppee Agent.
 * - Read tools execute deterministically on the user's verified local/cloud state.
 * - Write tools NEVER execute automatically: they validate parameters and return a
 *   pending confirmation proposal that the user must explicitly approve.
 */

import {
  calculateTotals,
  evaluateBudgets,
  filterTransactions,
  groupByCategory
} from '../../utils/finance.js';
import {
  formatINR,
  formatMonthLabel,
  getCurrentMonth,
  getTodayISO
} from '../../utils/formatters.js';
import { validateBudget, validateTransaction } from '../../utils/validators.js';
import {
  deleteTransaction,
  saveBudget,
  saveTransaction
} from '../storageService.js';
import { getPreviousMonth } from './financialContext.js';

export const READ_TOOLS = [
  'get_financial_summary',
  'get_transactions',
  'get_category_breakdown',
  'compare_months',
  'get_budget_status',
  'suggest_budget',
  'search_transactions'
];

export const WRITE_TOOLS = [
  'create_transaction',
  'update_transaction',
  'delete_transaction',
  'create_budget'
];

export const ALL_TOOLS = [...READ_TOOLS, ...WRITE_TOOLS];

/**
 * Tool schemas exposed to Gemini / Groq function calling.
 */
export const TOOL_DECLARATIONS = [
  {
    name: 'get_financial_summary',
    description: 'Get verified income, expenses, net balance, and savings rate for a month or all-time.',
    parameters: {
      type: 'object',
      properties: {
        month: { type: 'string', description: 'Optional YYYY-MM month filter' }
      }
    }
  },
  {
    name: 'get_transactions',
    description: 'List recent or filtered transactions for the user.',
    parameters: {
      type: 'object',
      properties: {
        month: { type: 'string' },
        type: { type: 'string', enum: ['all', 'income', 'expense'] },
        category: { type: 'string' },
        limit: { type: 'number' }
      }
    }
  },
  {
    name: 'get_category_breakdown',
    description: 'Get spending or income breakdown grouped by category with INR totals and percentages.',
    parameters: {
      type: 'object',
      properties: {
        month: { type: 'string' },
        type: { type: 'string', enum: ['expense', 'income'] }
      }
    }
  },
  {
    name: 'compare_months',
    description: 'Compare income, expenses, and savings between two YYYY-MM months.',
    parameters: {
      type: 'object',
      properties: {
        monthA: { type: 'string' },
        monthB: { type: 'string' }
      }
    }
  },
  {
    name: 'get_budget_status',
    description: 'Evaluate monthly category budgets, spent amounts, remaining amounts, and warning/exceeded states.',
    parameters: {
      type: 'object',
      properties: {
        month: { type: 'string' }
      }
    }
  },
  {
    name: 'suggest_budget',
    description: 'Calculate a realistic monthly budget recommendation for a category based on historical spending.',
    parameters: {
      type: 'object',
      properties: {
        category: { type: 'string' }
      },
      required: ['category']
    }
  },
  {
    name: 'search_transactions',
    description: 'Search transactions by keyword in title, category, or notes.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        limit: { type: 'number' }
      },
      required: ['query']
    }
  },
  {
    name: 'create_transaction',
    description: 'Propose creating a new income or expense transaction (requires user confirmation).',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        amount: { type: 'number' },
        type: { type: 'string', enum: ['income', 'expense'] },
        category: { type: 'string' },
        date: { type: 'string', description: 'YYYY-MM-DD' },
        notes: { type: 'string' }
      },
      required: ['title', 'amount', 'type', 'category']
    }
  },
  {
    name: 'update_transaction',
    description: 'Propose updating an existing transaction by ID (requires user confirmation).',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        amount: { type: 'number' },
        type: { type: 'string', enum: ['income', 'expense'] },
        category: { type: 'string' },
        date: { type: 'string' },
        notes: { type: 'string' }
      },
      required: ['id']
    }
  },
  {
    name: 'delete_transaction',
    description: 'Propose deleting a transaction by ID (requires user confirmation).',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string' }
      },
      required: ['id']
    }
  },
  {
    name: 'create_budget',
    description: 'Propose setting or updating a monthly category budget limit (requires user confirmation).',
    parameters: {
      type: 'object',
      properties: {
        month: { type: 'string', description: 'YYYY-MM' },
        category: { type: 'string' },
        limit: { type: 'number' }
      },
      required: ['category', 'limit']
    }
  }
];

export function isWriteTool(toolName) {
  return WRITE_TOOLS.includes(toolName);
}

/**
 * Executes a read-only tool against the user's verified state.
 */
export function executeReadTool(toolName, args = {}, state = {}) {
  const transactions = Array.isArray(state.transactions) ? state.transactions : [];
  const budgets = Array.isArray(state.budgets) ? state.budgets : [];
  const currentMonth = getCurrentMonth();

  switch (toolName) {
    case 'get_financial_summary': {
      const month = args.month || currentMonth;
      const monthTx = filterTransactions(transactions, { month });
      return {
        month,
        monthTotals: calculateTotals(monthTx),
        allTimeTotals: calculateTotals(transactions)
      };
    }

    case 'get_transactions': {
      const limit = Math.min(Math.max(Number(args.limit) || 10, 1), 50);
      const list = filterTransactions(transactions, {
        month: args.month || '',
        type: args.type || 'all',
        category: args.category || 'all',
        sortBy: 'date-desc'
      }).slice(0, limit);
      return { count: list.length, transactions: list };
    }

    case 'get_category_breakdown': {
      const month = args.month || currentMonth;
      const type = args.type === 'income' ? 'income' : 'expense';
      const monthTx = filterTransactions(transactions, { month });
      return {
        month,
        type,
        breakdown: groupByCategory(monthTx, type)
      };
    }

    case 'compare_months': {
      const monthB = args.monthB || currentMonth;
      const monthA = args.monthA || getPreviousMonth(monthB);
      const totalsA = calculateTotals(filterTransactions(transactions, { month: monthA }));
      const totalsB = calculateTotals(filterTransactions(transactions, { month: monthB }));
      return {
        monthA,
        monthALabel: formatMonthLabel(monthA),
        totalsA,
        monthB,
        monthBLabel: formatMonthLabel(monthB),
        totalsB,
        expenseDiff: totalsB.expense - totalsA.expense,
        incomeDiff: totalsB.income - totalsA.income
      };
    }

    case 'get_budget_status': {
      const month = args.month || currentMonth;
      return {
        month,
        budgets: evaluateBudgets(budgets, transactions, month)
      };
    }

    case 'suggest_budget': {
      const category = String(args.category || '').trim();
      const matching = filterTransactions(transactions, {
        category,
        type: 'expense'
      });
      if (matching.length === 0) {
        return {
          category,
          hasHistory: false,
          suggestedLimit: null,
          rationale: `No historical expenses found for ${category}.`
        };
      }
      const byMonth = new Map();
      for (const tx of matching) {
        const m = String(tx.date || '').slice(0, 7);
        if (m) byMonth.set(m, (byMonth.get(m) || 0) + Number(tx.amount || 0));
      }
      const monthlyValues = Array.from(byMonth.values());
      const avg = monthlyValues.reduce((s, v) => s + v, 0) / Math.max(1, monthlyValues.length);
      // Round up to nearest ₹100 with a modest 5% buffer
      const suggestedLimit = Math.max(500, Math.ceil((avg * 1.05) / 100) * 100);
      return {
        category,
        hasHistory: true,
        monthsAnalyzed: monthlyValues.length,
        averageMonthlySpend: Math.round(avg),
        suggestedLimit,
        rationale: `Based on ${monthlyValues.length} month(s) averaging ${formatINR(Math.round(avg))}/month.`
      };
    }

    case 'search_transactions': {
      const query = String(args.query || '').trim();
      const limit = Math.min(Math.max(Number(args.limit) || 10, 1), 50);
      const matches = filterTransactions(transactions, {
        search: query,
        sortBy: 'date-desc'
      }).slice(0, limit);
      return { query, count: matches.length, transactions: matches };
    }

    default:
      throw new Error(`Unknown or disallowed read tool: ${toolName}`);
  }
}

/**
 * Validates a write tool proposal and returns a safe confirmation payload.
 * Does NOT mutate storage.
 */
export function prepareWriteProposal(toolName, rawArgs = {}, state = {}) {
  const transactions = Array.isArray(state.transactions) ? state.transactions : [];
  const categories = Array.isArray(state.categories) ? state.categories : [];
  const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};

  if (toolName === 'create_transaction') {
    const payload = {
      title: String(args.title || '').trim(),
      amount: Number(args.amount),
      type: args.type === 'income' ? 'income' : 'expense',
      category: String(args.category || 'Other').trim(),
      date: String(args.date || getTodayISO()).trim(),
      notes: String(args.notes || '').trim()
    };
    const validation = validateTransaction(payload, categories);
    if (!validation.valid) {
      return { valid: false, errors: validation.errors };
    }
    return {
      valid: true,
      tool: toolName,
      payload,
      summary: `Add ${payload.type}: "${payload.title}" for ${formatINR(payload.amount)} in ${payload.category} (${payload.date})`
    };
  }

  if (toolName === 'update_transaction') {
    const existing = transactions.find((t) => String(t.id) === String(args.id || ''));
    if (!existing) {
      return { valid: false, errors: { id: 'Transaction not found in your ledger.' } };
    }
    const payload = {
      ...existing,
      ...(args.title !== undefined ? { title: String(args.title).trim() } : {}),
      ...(args.amount !== undefined ? { amount: Number(args.amount) } : {}),
      ...(args.type !== undefined ? { type: args.type === 'income' ? 'income' : 'expense' } : {}),
      ...(args.category !== undefined ? { category: String(args.category).trim() } : {}),
      ...(args.date !== undefined ? { date: String(args.date).trim() } : {}),
      ...(args.notes !== undefined ? { notes: String(args.notes).trim() } : {})
    };
    const validation = validateTransaction(payload, categories);
    if (!validation.valid) {
      return { valid: false, errors: validation.errors };
    }
    return {
      valid: true,
      tool: toolName,
      payload,
      summary: `Update "${existing.title}" → "${payload.title}" (${formatINR(payload.amount)}, ${payload.category})`
    };
  }

  if (toolName === 'delete_transaction') {
    const existing = transactions.find((t) => String(t.id) === String(args.id || ''));
    if (!existing) {
      return { valid: false, errors: { id: 'Transaction not found in your ledger.' } };
    }
    return {
      valid: true,
      tool: toolName,
      payload: { id: existing.id, title: existing.title, amount: existing.amount },
      summary: `Delete transaction "${existing.title}" (${formatINR(existing.amount)} on ${existing.date})`
    };
  }

  if (toolName === 'create_budget') {
    const payload = {
      month: String(args.month || getCurrentMonth()).trim(),
      category: String(args.category || 'Overall').trim(),
      limit: Number(args.limit)
    };
    const validation = validateBudget(payload);
    if (!validation.valid) {
      return { valid: false, errors: validation.errors };
    }
    return {
      valid: true,
      tool: toolName,
      payload,
      summary: `Set ${payload.category} budget for ${formatMonthLabel(payload.month) || payload.month} to ${formatINR(payload.limit)}`
    };
  }

  return { valid: false, errors: { tool: `Unsupported write tool: ${toolName}` } };
}

/**
 * Executes a previously validated & user-approved write proposal via RupeeOS services.
 */
export async function executeApprovedWriteTool(proposal) {
  if (!proposal || !proposal.valid || !isWriteTool(proposal.tool)) {
    throw new Error('Invalid or unapproved tool proposal.');
  }

  switch (proposal.tool) {
    case 'create_transaction':
    case 'update_transaction': {
      const saved = await saveTransaction(proposal.payload);
      return { ok: true, message: `Saved transaction "${saved.title}" (${formatINR(saved.amount)}).`, data: saved };
    }
    case 'delete_transaction': {
      await deleteTransaction(proposal.payload.id);
      return { ok: true, message: `Deleted transaction "${proposal.payload.title}".` };
    }
    case 'create_budget': {
      const saved = await saveBudget(proposal.payload);
      return { ok: true, message: `Saved ${saved.category} budget (${formatINR(saved.limit)}).`, data: saved };
    }
    default:
      throw new Error(`Unsupported write tool: ${proposal.tool}`);
  }
}
