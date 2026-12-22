import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient.js';

export const STORAGE_KEYS = {
  TRANSACTIONS: 'rupeeos_transactions',
  CATEGORIES: 'rupeeos_categories',
  BUDGETS: 'rupeeos_budgets',
  SETTINGS: 'rupeeos_settings',
  SEEDED: 'rupeeos_seeded'
};

const DEFAULT_SETTINGS = {
  name: 'Suryansh Dixit',
  email: '',
  currency: 'INR',
  monthlySavingsGoal: 5000,
  aiEndpoint: '',
  n8nWebhookUrl: '',
  mode: 'demo',
  aiConfig: {
    primaryProvider: 'gemini',
    geminiModel: 'gemini-3.8-flash',
    groqEnabled: false,
    groqModel: 'openai/gpt-oss-120b',
    fallbackEnabled: true,
    routingMode: 'gemini-primary'
  }
};

export const DEFAULT_CATEGORIES = [
  // 8 Expense categories
  { id: 'cat_food', name: 'Food', type: 'expense', color: '#f97316', icon: '🍔', isDefault: true },
  { id: 'cat_travel', name: 'Travel', type: 'expense', color: '#0ea5e9', icon: '🚇', isDefault: true },
  { id: 'cat_shopping', name: 'Shopping', type: 'expense', color: '#ec4899', icon: '🛍️', isDefault: true },
  { id: 'cat_education', name: 'Education', type: 'expense', color: '#6366f1', icon: '📚', isDefault: true },
  { id: 'cat_entertainment', name: 'Entertainment', type: 'expense', color: '#a855f7', icon: '🎬', isDefault: true },
  { id: 'cat_bills', name: 'Bills', type: 'expense', color: '#ef4444', icon: '⚡', isDefault: true },
  { id: 'cat_health', name: 'Health', type: 'expense', color: '#10b981', icon: '💊', isDefault: true },
  { id: 'cat_other', name: 'Other', type: 'expense', color: '#64748b', icon: '📦', isDefault: true },
  // 3 Income categories
  { id: 'cat_salary', name: 'Salary', type: 'income', color: '#16a34a', icon: '💼', isDefault: true },
  { id: 'cat_allowance', name: 'Allowance', type: 'income', color: '#14b8a6', icon: '🏠', isDefault: true },
  { id: 'cat_freelance', name: 'Freelance', type: 'income', color: '#eab308', icon: '💻', isDefault: true }
];

const HEX_COLOR_RE = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;

function sanitizeHexColor(value, fallback = '#64748b') {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

function sanitizeHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

// In-memory fallback for non-browser environments (e.g. Node.js unit tests without mocked localStorage)
const memoryStore = new Map();

function getStorageBackend() {
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return {
    getItem: (key) => (memoryStore.has(key) ? memoryStore.get(key) : null),
    setItem: (key, value) => {
      memoryStore.set(key, String(value));
    },
    removeItem: (key) => {
      memoryStore.delete(key);
    }
  };
}

function generateId() {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  // RFC-4122 v4 fallback
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function readJSON(key, fallback) {
  try {
    const raw = getStorageBackend().getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    getStorageBackend().setItem(key, JSON.stringify(value));
  } catch (err) {
    const isQuotaError =
      err?.name === 'QuotaExceededError' ||
      err?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err?.code === 22 ||
      err?.code === 1014;
    if (isQuotaError) {
      throw new Error(
        'Local storage quota exceeded. Please export a backup and clear old data to free up space.'
      );
    }
    throw new Error(`Unable to save data to local storage: ${err?.message || 'Storage unavailable'}`);
  }
}

function getMonthOffsetInfo(monthsAgo) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return {
    yyyyMm: `${year}-${month}`,
    dateForDay: (day) => `${year}-${month}-${String(Math.min(Math.max(day, 1), 28)).padStart(2, '0')}`
  };
}

/**
 * Build 18 realistic Indian student/young-professional transactions spanning the last 3 months.
 * @returns {Array<object>}
 */
function createSeedTransactions() {
  const m0 = getMonthOffsetInfo(0); // Current month
  const m1 = getMonthOffsetInfo(1); // Last month
  const m2 = getMonthOffsetInfo(2); // 2 months ago
  const nowIso = new Date().toISOString();

  const rawSeeds = [
    // Current month (8 transactions)
    { title: 'Monthly Family Allowance', amount: 12000, type: 'income', category: 'Allowance', date: m0.dateForDay(1), notes: 'UPI transfer from home' },
    { title: 'Freelance React UI Fix', amount: 6500, type: 'income', category: 'Freelance', date: m0.dateForDay(6), notes: 'Client milestone payout' },
    { title: 'Hostel Mess & Tiffin', amount: 3400, type: 'expense', category: 'Food', date: m0.dateForDay(3), notes: 'Monthly mess subscription' },
    { title: 'Delhi Metro Card Recharge', amount: 800, type: 'expense', category: 'Travel', date: m0.dateForDay(4), notes: 'DMRC smart card top-up' },
    { title: 'Jio Fiber & Mobile Recharge', amount: 1199, type: 'expense', category: 'Bills', date: m0.dateForDay(5), notes: 'Monthly broadband + 5G plan' },
    { title: 'DSA & System Design Book', amount: 749, type: 'expense', category: 'Education', date: m0.dateForDay(8), notes: 'Campus bookstore purchase' },
    { title: 'Chai, Samosa & Swiggy Order', amount: 620, type: 'expense', category: 'Food', date: m0.dateForDay(11), notes: 'Late night coding snacks' },
    { title: 'Weekend Movie & Popcorn', amount: 540, type: 'expense', category: 'Entertainment', date: m0.dateForDay(14), notes: 'PVR Ghaziabad with friends' },

    // Last month (5 transactions)
    { title: 'Monthly Family Allowance', amount: 12000, type: 'income', category: 'Allowance', date: m1.dateForDay(1), notes: 'Monthly allowance' },
    { title: 'Internship Stipend', amount: 8000, type: 'income', category: 'Salary', date: m1.dateForDay(5), notes: 'Part-time web dev stipend' },
    { title: 'Hostel Mess & Groceries', amount: 3650, type: 'expense', category: 'Food', date: m1.dateForDay(7), notes: 'Mess fee + fruits' },
    { title: 'Auto & Rapido Commute', amount: 950, type: 'expense', category: 'Travel', date: m1.dateForDay(12), notes: 'College & metro feeder rides' },
    { title: 'Pharmacy & Vitamin Supplements', amount: 680, type: 'expense', category: 'Health', date: m1.dateForDay(18), notes: 'Apollo Pharmacy' },

    // 2 months ago (5 transactions)
    { title: 'Monthly Family Allowance', amount: 11500, type: 'income', category: 'Allowance', date: m2.dateForDay(2), notes: 'Monthly support' },
    { title: 'Freelance Landing Page', amount: 5500, type: 'income', category: 'Freelance', date: m2.dateForDay(10), notes: 'Local startup landing page' },
    { title: 'College Exam & Lab Manual', amount: 1450, type: 'expense', category: 'Education', date: m2.dateForDay(9), notes: 'Semester stationery & printouts' },
    { title: 'Myntra Winter Hoodie', amount: 1899, type: 'expense', category: 'Shopping', date: m2.dateForDay(15), notes: 'End of season sale' },
    { title: 'Electricity & Room Wi-Fi Share', amount: 1350, type: 'expense', category: 'Bills', date: m2.dateForDay(20), notes: 'Split with roommate' }
  ];

  return rawSeeds.map((item) => ({
    id: generateId(),
    title: item.title,
    amount: item.amount,
    type: item.type,
    category: item.category,
    date: item.date,
    notes: item.notes,
    receiptPath: '',
    createdAt: nowIso,
    updatedAt: nowIso
  }));
}

/**
 * Build default budgets for the current month.
 * @returns {Array<object>}
 */
function createSeedBudgets() {
  const { yyyyMm } = getMonthOffsetInfo(0);
  const defaults = [
    { category: 'Food', limit: 4500 },
    { category: 'Travel', limit: 2000 },
    { category: 'Bills', limit: 2500 },
    { category: 'Education', limit: 2000 },
    { category: 'Shopping', limit: 2500 },
    { category: 'Entertainment', limit: 1500 },
    { category: 'Overall', limit: 16000 }
  ];

  return defaults.map((b) => ({
    id: `bgt_${yyyyMm}_${b.category}`,
    month: yyyyMm,
    category: b.category,
    limit: b.limit
  }));
}

/**
 * Determine whether active persistence should use Supabase cloud sync.
 * @returns {Promise<{ useSupabase: boolean, client: import('@supabase/supabase-js').SupabaseClient | null, userId: string | null }>}
 */
async function resolvePersistenceContext() {
  const settings = readJSON(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
  if (settings?.mode !== 'supabase' || !isSupabaseConfigured()) {
    return { useSupabase: false, client: null, userId: null };
  }

  const client = getSupabaseClient();
  if (!client) {
    return { useSupabase: false, client: null, userId: null };
  }

  try {
    const { data, error } = await client.auth.getSession();
    const userId = !error && data?.session?.user?.id ? data.session.user.id : null;
    if (!userId) {
      return { useSupabase: false, client: null, userId: null };
    }
    return { useSupabase: true, client, userId };
  } catch {
    return { useSupabase: false, client: null, userId: null };
  }
}

// ============================================================================
// Row Mappers (Supabase snake_case <-> JS camelCase)
// ============================================================================
function mapTransactionFromDB(row) {
  return {
    id: row.id,
    title: row.title,
    amount: Number(row.amount),
    type: row.type,
    category: row.category,
    date: row.date,
    notes: row.notes || '',
    receiptPath: row.receipt_path || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapTransactionToDB(tx, userId) {
  return {
    id: tx.id,
    user_id: userId,
    title: tx.title,
    amount: Number(tx.amount),
    type: tx.type,
    category: tx.category,
    date: tx.date,
    notes: tx.notes || '',
    receipt_path: tx.receiptPath ? String(tx.receiptPath) : ''
  };
}

function mapCategoryFromDB(row) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    color: sanitizeHexColor(row.color),
    icon: row.icon,
    isDefault: Boolean(row.is_default)
  };
}

function mapCategoryToDB(cat, userId) {
  return {
    id: cat.id,
    user_id: userId,
    name: cat.name,
    type: cat.type,
    color: sanitizeHexColor(cat.color),
    icon: cat.icon || '📦',
    is_default: Boolean(cat.isDefault)
  };
}

function mapBudgetFromDB(row) {
  return {
    id: row.id,
    month: row.month,
    category: row.category,
    limit: Number(row.limit_amount)
  };
}

function mapBudgetToDB(budget, userId) {
  return {
    id: budget.id,
    user_id: userId,
    month: budget.month,
    category: budget.category,
    limit_amount: Number(budget.limit)
  };
}

// ============================================================================
// Initialization & Demo Reset
// ============================================================================

/**
 * Initialize storage on first run by seeding demo data if not already seeded.
 * @returns {Promise<void>}
 */
export async function initStorage() {
  const storage = getStorageBackend();
  const isSeeded = storage.getItem(STORAGE_KEYS.SEEDED) === '1';

  if (!isSeeded) {
    await resetDemoData();
    return;
  }

  // Ensure settings & categories exist even if partially cleared
  if (!readJSON(STORAGE_KEYS.SETTINGS, null)) {
    writeJSON(STORAGE_KEYS.SETTINGS, { ...DEFAULT_SETTINGS });
  }
  if (!readJSON(STORAGE_KEYS.CATEGORIES, null)) {
    writeJSON(STORAGE_KEYS.CATEGORIES, DEFAULT_CATEGORIES.map((c) => ({ ...c })));
  }
}

/**
 * Reset LocalStorage to fresh realistic demo data.
 * @returns {Promise<void>}
 */
export async function resetDemoData() {
  const storage = getStorageBackend();
  writeJSON(STORAGE_KEYS.CATEGORIES, DEFAULT_CATEGORIES.map((c) => ({ ...c })));
  writeJSON(STORAGE_KEYS.TRANSACTIONS, createSeedTransactions());
  writeJSON(STORAGE_KEYS.BUDGETS, createSeedBudgets());

  const existingSettings = readJSON(STORAGE_KEYS.SETTINGS, null);
  writeJSON(STORAGE_KEYS.SETTINGS, {
    ...DEFAULT_SETTINGS,
    ...(existingSettings ? { mode: existingSettings.mode || 'demo' } : {})
  });
  storage.setItem(STORAGE_KEYS.SEEDED, '1');
}

/**
 * Clear all RupeeOS keys from LocalStorage.
 * @returns {Promise<void>}
 */
export async function clearAllLocalData() {
  const storage = getStorageBackend();
  Object.values(STORAGE_KEYS).forEach((key) => storage.removeItem(key));
}

// ============================================================================
// Settings / Profile
// ============================================================================

/**
 * Get user settings/profile.
 * @returns {Promise<object>}
 */
export async function getSettings() {
  const localSettings = {
    ...DEFAULT_SETTINGS,
    ...readJSON(STORAGE_KEYS.SETTINGS, {})
  };

  const { useSupabase, client, userId } = await resolvePersistenceContext();
  if (!useSupabase) {
    return localSettings;
  }

  try {
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error || !data) {
      return localSettings;
    }

    return {
      ...localSettings,
      name: data.name ?? localSettings.name,
      email: data.email ?? localSettings.email,
      currency: 'INR',
      monthlySavingsGoal: Number(data.monthly_savings_goal ?? localSettings.monthlySavingsGoal),
      aiEndpoint: data.ai_endpoint ?? '',
      n8nWebhookUrl: data.n8n_webhook_url ?? '',
      mode: localSettings.mode
    };
  } catch {
    return localSettings;
  }
}

/**
 * Update and persist user settings/profile.
 * @param {Partial<typeof DEFAULT_SETTINGS>} partial
 * @returns {Promise<object>}
 */
export async function saveSettings(partial) {
  const current = readJSON(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
  const merged = {
    ...DEFAULT_SETTINGS,
    ...current,
    ...partial,
    currency: 'INR',
    monthlySavingsGoal: Number(partial?.monthlySavingsGoal ?? current.monthlySavingsGoal ?? 5000)
  };
  const updated = {
    ...merged,
    aiEndpoint: sanitizeHttpUrl(merged.aiEndpoint),
    n8nWebhookUrl: sanitizeHttpUrl(merged.n8nWebhookUrl)
  };
  writeJSON(STORAGE_KEYS.SETTINGS, updated);

  const { useSupabase, client, userId } = await resolvePersistenceContext();
  if (useSupabase) {
    const { error } = await client.from('profiles').upsert({
      id: userId,
      name: updated.name,
      email: updated.email,
      currency: 'INR',
      monthly_savings_goal: updated.monthlySavingsGoal,
      ai_endpoint: updated.aiEndpoint,
      n8n_webhook_url: updated.n8nWebhookUrl
    });
    if (error) {
      throw new Error(`Failed to sync profile to Supabase: ${error.message}`);
    }
  }

  return updated;
}

// ============================================================================
// Transactions CRUD & Bulk Import
// ============================================================================

/**
 * Retrieve all transactions sorted by date descending.
 * @returns {Promise<Array<object>>}
 */
export async function getTransactions() {
  const { useSupabase, client, userId } = await resolvePersistenceContext();

  if (useSupabase) {
    const { data, error } = await client
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to load transactions: ${error.message}`);
    }
    return (data || []).map(mapTransactionFromDB);
  }

  const list = readJSON(STORAGE_KEYS.TRANSACTIONS, []);
  return [...list].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

/**
 * Create or update a transaction.
 * @param {object} tx
 * @returns {Promise<object>}
 */
export async function saveTransaction(tx) {
  const nowIso = new Date().toISOString();
  const record = {
    id: tx.id || generateId(),
    title: String(tx.title || '').trim(),
    amount: Number(tx.amount),
    type: tx.type === 'income' ? 'income' : 'expense',
    category: String(tx.category || 'Other').trim(),
    date: String(tx.date),
    notes: String(tx.notes || '').trim(),
    receiptPath: String(tx.receiptPath || ''),
    createdAt: tx.createdAt || nowIso,
    updatedAt: nowIso
  };

  const { useSupabase, client, userId } = await resolvePersistenceContext();
  if (useSupabase) {
    const { data, error } = await client
      .from('transactions')
      .upsert(mapTransactionToDB(record, userId), { onConflict: 'id' })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to save transaction: ${error.message}`);
    }
    return mapTransactionFromDB(data);
  }

  const list = readJSON(STORAGE_KEYS.TRANSACTIONS, []);
  const idx = list.findIndex((item) => item.id === record.id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...record, createdAt: list[idx].createdAt || record.createdAt };
  } else {
    list.unshift(record);
  }
  writeJSON(STORAGE_KEYS.TRANSACTIONS, list);
  return record;
}

/**
 * Delete a transaction by ID.
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteTransaction(id) {
  const { useSupabase, client, userId } = await resolvePersistenceContext();
  if (useSupabase) {
    const { error } = await client
      .from('transactions')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) {
      throw new Error(`Failed to delete transaction: ${error.message}`);
    }
    return;
  }

  const list = readJSON(STORAGE_KEYS.TRANSACTIONS, []);
  const filtered = list.filter((item) => item.id !== id);
  writeJSON(STORAGE_KEYS.TRANSACTIONS, filtered);
}

/**
 * Bulk-import validated transactions while skipping duplicates (same date + amount + title + type).
 * @param {Array<object>} txList
 * @returns {Promise<{ added: number, skipped: number, transactions: Array<object> }>}
 */
export async function importTransactions(txList) {
  if (!Array.isArray(txList) || txList.length === 0) {
    return { added: 0, skipped: 0, transactions: [] };
  }

  const existing = await getTransactions();
  const signature = (t) =>
    `${t.date}|${Number(t.amount).toFixed(2)}|${String(t.title).trim().toLowerCase()}|${t.type}`;

  const existingKeys = new Set(existing.map(signature));
  const nowIso = new Date().toISOString();
  const toInsert = [];
  let skipped = 0;

  for (const raw of txList) {
    const candidate = {
      id: raw.id || generateId(),
      title: String(raw.title || '').trim(),
      amount: Number(raw.amount),
      type: raw.type === 'income' ? 'income' : 'expense',
      category: String(raw.category || 'Other').trim(),
      date: String(raw.date),
      notes: String(raw.notes || '').trim(),
      receiptPath: String(raw.receiptPath || ''),
      createdAt: raw.createdAt || nowIso,
      updatedAt: nowIso
    };
    const key = signature(candidate);
    if (existingKeys.has(key)) {
      skipped += 1;
    } else {
      existingKeys.add(key);
      toInsert.push(candidate);
    }
  }

  if (toInsert.length === 0) {
    return { added: 0, skipped, transactions: [] };
  }

  const { useSupabase, client, userId } = await resolvePersistenceContext();
  if (useSupabase) {
    const payload = toInsert.map((tx) => mapTransactionToDB(tx, userId));
    const { data, error } = await client.from('transactions').insert(payload).select();
    if (error) {
      throw new Error(`Failed to import transactions: ${error.message}`);
    }
    return {
      added: data.length,
      skipped,
      transactions: data.map(mapTransactionFromDB)
    };
  }

  const merged = [...toInsert, ...existing];
  writeJSON(STORAGE_KEYS.TRANSACTIONS, merged);
  return { added: toInsert.length, skipped, transactions: toInsert };
}

// ============================================================================
// Categories CRUD
// ============================================================================

/**
 * Retrieve all categories.
 * @returns {Promise<Array<object>>}
 */
export async function getCategories() {
  const { useSupabase, client, userId } = await resolvePersistenceContext();
  if (useSupabase) {
    const { data, error } = await client
      .from('categories')
      .select('*')
      .eq('user_id', userId)
      .order('is_default', { ascending: false })
      .order('name', { ascending: true });

    if (error) {
      throw new Error(`Failed to load categories: ${error.message}`);
    }

    if (!data || data.length === 0) {
      // Seed default categories for newly created Supabase user
      const seedRows = DEFAULT_CATEGORIES.map((c) => mapCategoryToDB(c, userId));
      await client.from('categories').upsert(seedRows, { onConflict: 'user_id,id' });
      return DEFAULT_CATEGORIES.map((c) => ({ ...c }));
    }

    return data.map(mapCategoryFromDB);
  }

  const list = readJSON(STORAGE_KEYS.CATEGORIES, null);
  if (!Array.isArray(list) || list.length === 0) {
    const defaults = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
    writeJSON(STORAGE_KEYS.CATEGORIES, defaults);
    return defaults;
  }
  return list;
}

/**
 * Create or update a category.
 * @param {object} cat
 * @returns {Promise<object>}
 */
export async function saveCategory(cat) {
  const existingCategories = await getCategories();
  const name = String(cat.name || '').trim();
  const slug = String(name || 'custom')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

  let id = cat.id;
  if (!id) {
    const baseId = `cat_${slug || generateId().slice(0, 8)}`;
    const hasCollision = existingCategories.some((item) => item.id === baseId);
    id = hasCollision ? `${baseId}_${generateId().slice(0, 6)}` : baseId;
  }

  const existing = existingCategories.find((item) => item.id === id);
  const oldName = existing && existing.name !== name ? existing.name : null;

  const record = {
    id,
    name,
    type: cat.type === 'income' || cat.type === 'both' ? cat.type : 'expense',
    color: sanitizeHexColor(cat.color),
    icon: String(cat.icon || '📦').trim().slice(0, 16) || '📦',
    isDefault: Boolean(cat.isDefault)
  };

  const { useSupabase, client, userId } = await resolvePersistenceContext();
  if (useSupabase) {
    const { data, error } = await client
      .from('categories')
      .upsert(mapCategoryToDB(record, userId), { onConflict: 'user_id,id' })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to save category: ${error.message}`);
    }

    if (oldName && oldName !== record.name) {
      const { error: txError } = await client
        .from('transactions')
        .update({ category: record.name })
        .eq('user_id', userId)
        .eq('category', oldName);

      if (txError) {
        throw new Error(`Failed to cascade category rename to transactions: ${txError.message}`);
      }

      const { error: budgetError } = await client
        .from('budgets')
        .update({ category: record.name })
        .eq('user_id', userId)
        .eq('category', oldName);

      if (budgetError) {
        throw new Error(`Failed to cascade category rename to budgets: ${budgetError.message}`);
      }
    }

    return mapCategoryFromDB(data);
  }

  const list = [...existingCategories];
  const idx = list.findIndex((item) => item.id === record.id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...record };
  } else {
    list.push(record);
  }
  writeJSON(STORAGE_KEYS.CATEGORIES, list);

  if (oldName && oldName !== record.name) {
    const nowIso = new Date().toISOString();
    const transactions = readJSON(STORAGE_KEYS.TRANSACTIONS, []);
    const updatedTransactions = transactions.map((tx) =>
      tx.category === oldName ? { ...tx, category: record.name, updatedAt: nowIso } : tx
    );
    writeJSON(STORAGE_KEYS.TRANSACTIONS, updatedTransactions);

    const budgets = readJSON(STORAGE_KEYS.BUDGETS, []);
    const updatedBudgets = budgets.map((b) =>
      b.category === oldName ? { ...b, category: record.name } : b
    );
    writeJSON(STORAGE_KEYS.BUDGETS, updatedBudgets);
  }

  return record;
}

/**
 * Delete a custom category and safely reassign any orphaned transactions to 'Other'.
 * Protects default categories from deletion.
 * @param {string} id
 * @returns {Promise<{ deleted: boolean, reassignedCount: number }>}
 */
export async function deleteCategory(id) {
  const categories = await getCategories();
  const target = categories.find((c) => c.id === id);

  if (!target) {
    return { deleted: false, reassignedCount: 0 };
  }

  if (target.isDefault) {
    throw new Error('Default categories cannot be deleted.');
  }

  const { useSupabase, client, userId } = await resolvePersistenceContext();
  if (useSupabase) {
    const { data: updatedTx, error: txError } = await client
      .from('transactions')
      .update({ category: 'Other' })
      .eq('user_id', userId)
      .eq('category', target.name)
      .select('id');

    if (txError) {
      throw new Error(`Failed to reassign orphaned transactions: ${txError.message}`);
    }

    const { error: catError } = await client
      .from('categories')
      .delete()
      .eq('user_id', userId)
      .eq('id', id);

    if (catError) {
      throw new Error(`Failed to delete category: ${catError.message}`);
    }

    return { deleted: true, reassignedCount: updatedTx?.length || 0 };
  }

  const transactions = readJSON(STORAGE_KEYS.TRANSACTIONS, []);
  let reassignedCount = 0;
  const updatedTransactions = transactions.map((tx) => {
    if (tx.category === target.name) {
      reassignedCount += 1;
      return { ...tx, category: 'Other', updatedAt: new Date().toISOString() };
    }
    return tx;
  });

  writeJSON(STORAGE_KEYS.TRANSACTIONS, updatedTransactions);
  writeJSON(
    STORAGE_KEYS.CATEGORIES,
    categories.filter((c) => c.id !== id)
  );

  return { deleted: true, reassignedCount };
}

// ============================================================================
// Budgets CRUD
// ============================================================================

/**
 * Retrieve budgets, optionally filtered by month ('YYYY-MM').
 * @param {string} [month]
 * @returns {Promise<Array<object>>}
 */
export async function getBudgets(month) {
  const { useSupabase, client, userId } = await resolvePersistenceContext();
  if (useSupabase) {
    let query = client.from('budgets').select('*').eq('user_id', userId);
    if (month) {
      query = query.eq('month', month);
    }
    const { data, error } = await query;
    if (error) {
      throw new Error(`Failed to load budgets: ${error.message}`);
    }
    return (data || []).map(mapBudgetFromDB);
  }

  const list = readJSON(STORAGE_KEYS.BUDGETS, []);
  if (!month) return list;
  return list.filter((b) => b.month === month);
}

/**
 * Create or update a monthly budget for a category or 'Overall'.
 * @param {object} budget
 * @returns {Promise<object>}
 */
export async function saveBudget(budget) {
  const month = String(budget.month);
  const category = String(budget.category).trim();
  const record = {
    id: budget.id || `bgt_${month}_${category}`,
    month,
    category,
    limit: Number(budget.limit)
  };

  const { useSupabase, client, userId } = await resolvePersistenceContext();
  if (useSupabase) {
    const { data, error } = await client
      .from('budgets')
      .upsert(mapBudgetToDB(record, userId), { onConflict: 'user_id,month,category' })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to save budget: ${error.message}`);
    }
    return mapBudgetFromDB(data);
  }

  const list = readJSON(STORAGE_KEYS.BUDGETS, []);
  const idx = list.findIndex(
    (b) => b.id === record.id || (b.month === record.month && b.category === record.category)
  );
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...record, id: list[idx].id };
  } else {
    list.push(record);
  }
  writeJSON(STORAGE_KEYS.BUDGETS, list);
  return record;
}

/**
 * Delete a budget by ID.
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteBudget(id) {
  const { useSupabase, client, userId } = await resolvePersistenceContext();
  if (useSupabase) {
    const { error } = await client
      .from('budgets')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) {
      throw new Error(`Failed to delete budget: ${error.message}`);
    }
    return;
  }

  const list = readJSON(STORAGE_KEYS.BUDGETS, []);
  writeJSON(
    STORAGE_KEYS.BUDGETS,
    list.filter((b) => b.id !== id)
  );
}

// ============================================================================
// JSON Backup & CSV Export Helpers
// ============================================================================

/**
 * Export all user data as a formatted JSON backup string.
 * @returns {Promise<string>}
 */
export async function exportBackupJSON() {
  const [settings, categories, transactions, budgets] = await Promise.all([
    getSettings(),
    getCategories(),
    getTransactions(),
    getBudgets()
  ]);

  return JSON.stringify(
    {
      app: 'RupeeOS',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      categories,
      transactions,
      budgets
    },
    null,
    2
  );
}

/**
 * Restore local data from a JSON backup string.
 * @param {string} jsonString
 * @returns {Promise<{ transactions: number, categories: number, budgets: number }>}
 */
export async function importBackupJSON(jsonString) {
  if (typeof jsonString !== 'string' || !jsonString.trim()) {
    throw new Error('Invalid RupeeOS backup JSON format.');
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new Error('Invalid RupeeOS backup JSON format.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !Array.isArray(parsed.transactions)) {
    throw new Error('Invalid RupeeOS backup JSON format.');
  }

  const storage = getStorageBackend();
  const categories =
    Array.isArray(parsed.categories) && parsed.categories.length > 0
      ? parsed.categories
          .filter((c) => c && typeof c === 'object' && typeof c.name === 'string' && c.name.trim())
          .map((c) => ({
            id: String(c.id || `cat_${generateId().slice(0, 8)}`),
            name: c.name.trim().slice(0, 30),
            type: c.type === 'income' || c.type === 'both' ? c.type : 'expense',
            color: sanitizeHexColor(c.color),
            icon: String(c.icon || '📦').trim().slice(0, 16) || '📦',
            isDefault: Boolean(c.isDefault)
          }))
      : DEFAULT_CATEGORIES.map((c) => ({ ...c }));

  const safeCategories =
    categories.length > 0 ? categories : DEFAULT_CATEGORIES.map((c) => ({ ...c }));

  const nowIso = new Date().toISOString();
  const transactions = parsed.transactions
    .filter((t) => {
      if (!t || typeof t !== 'object') return false;
      const amt = Number(t.amount);
      return (
        typeof t.title === 'string' &&
        t.title.trim().length > 0 &&
        Number.isFinite(amt) &&
        amt > 0 &&
        (t.type === 'income' || t.type === 'expense') &&
        typeof t.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(t.date.trim())
      );
    })
    .map((t) => ({
      id: String(t.id || generateId()),
      title: t.title.trim().slice(0, 80),
      amount: Number(t.amount),
      type: t.type,
      category: String(t.category || 'Other').trim().slice(0, 40) || 'Other',
      date: t.date.trim(),
      notes: typeof t.notes === 'string' ? t.notes.trim().slice(0, 300) : '',
      receiptPath: typeof t.receiptPath === 'string' ? t.receiptPath.trim().slice(0, 260) : '',
      createdAt: typeof t.createdAt === 'string' && t.createdAt ? t.createdAt : nowIso,
      updatedAt: typeof t.updatedAt === 'string' && t.updatedAt ? t.updatedAt : nowIso
    }));

  const budgets = Array.isArray(parsed.budgets)
    ? parsed.budgets
        .filter((b) => {
          if (!b || typeof b !== 'object') return false;
          const lim = Number(b.limit);
          return (
            typeof b.month === 'string' &&
            /^\d{4}-(0[1-9]|1[0-2])$/.test(b.month.trim()) &&
            typeof b.category === 'string' &&
            b.category.trim().length > 0 &&
            Number.isFinite(lim) &&
            lim > 0
          );
        })
        .map((b) => ({
          id: String(b.id || `bgt_${b.month.trim()}_${b.category.trim()}`),
          month: b.month.trim(),
          category: b.category.trim(),
          limit: Number(b.limit)
        }))
    : [];

  const rawSettings =
    parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)
      ? parsed.settings
      : {};
  const settings = {
    name:
      typeof rawSettings.name === 'string' && rawSettings.name.trim()
        ? rawSettings.name.trim().slice(0, 80)
        : DEFAULT_SETTINGS.name,
    email:
      typeof rawSettings.email === 'string'
        ? rawSettings.email.trim().slice(0, 120)
        : DEFAULT_SETTINGS.email,
    currency: 'INR',
    monthlySavingsGoal: Math.max(
      0,
      Number.isFinite(Number(rawSettings.monthlySavingsGoal))
        ? Number(rawSettings.monthlySavingsGoal)
        : DEFAULT_SETTINGS.monthlySavingsGoal
    ),
    aiEndpoint: sanitizeHttpUrl(rawSettings.aiEndpoint),
    n8nWebhookUrl: sanitizeHttpUrl(rawSettings.n8nWebhookUrl),
    mode: rawSettings.mode === 'supabase' ? 'supabase' : 'demo'
  };

  writeJSON(STORAGE_KEYS.CATEGORIES, safeCategories);
  writeJSON(STORAGE_KEYS.TRANSACTIONS, transactions);
  writeJSON(STORAGE_KEYS.BUDGETS, budgets);
  writeJSON(STORAGE_KEYS.SETTINGS, settings);
  storage.setItem(STORAGE_KEYS.SEEDED, '1');

  return {
    transactions: transactions.length,
    categories: safeCategories.length,
    budgets: budgets.length
  };
}

// ============================================================================
// Private Supabase Storage Receipt Helpers
// ============================================================================

const RECEIPT_BUCKET = 'receipts';
const MAX_RECEIPT_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_RECEIPT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf'
]);

/**
 * Upload a transaction receipt to the private Supabase 'receipts' bucket.
 * @param {File | Blob} file
 * @param {string} txId
 * @returns {Promise<{ path: string | null, error: Error | null }>}
 */
export async function uploadTransactionReceipt(file, txId) {
  if (!file || typeof file !== 'object') {
    return { path: null, error: new Error('No receipt file provided.') };
  }

  const size = Number(file.size);
  if (!Number.isFinite(size) || size <= 0 || size > MAX_RECEIPT_SIZE_BYTES) {
    return { path: null, error: new Error('Receipt file must be 5 MB or smaller.') };
  }

  if (!ALLOWED_RECEIPT_MIME_TYPES.has(file.type)) {
    return {
      path: null,
      error: new Error('Unsupported receipt file type. Allowed: JPEG, PNG, WebP, or PDF.')
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      path: null,
      error: new Error('Supabase is not configured. Receipt uploads require cloud sync.')
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      path: null,
      error: new Error('Supabase client is unavailable.')
    };
  }

  try {
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    const userId = !sessionError ? sessionData?.session?.user?.id : null;
    if (!userId) {
      return {
        path: null,
        error: new Error('Authentication required to upload receipts.')
      };
    }

    const safeTxId = String(txId || generateId()).replace(/[^a-zA-Z0-9_-]/g, '_');
    const rawName =
      typeof file.name === 'string' && file.name.trim() ? file.name.trim() : 'receipt';
    const safeFilename =
      rawName
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .replace(/^\.+/, '')
        .replace(/_{2,}/g, '_')
        .slice(0, 120) || 'receipt';
    const filePath = `${userId}/${safeTxId}-${Date.now()}-${safeFilename}`;

    const { data, error } = await client.storage
      .from(RECEIPT_BUCKET)
      .upload(filePath, file, {
        contentType: file.type,
        upsert: false
      });

    if (error) {
      return { path: null, error };
    }

    return { path: data?.path || filePath, error: null };
  } catch (err) {
    return { path: null, error: err instanceof Error ? err : new Error(String(err)) };
  }
}

/**
 * Create a 1-hour signed URL for a private transaction receipt.
 * @param {string} receiptPath
 * @returns {Promise<{ url: string | null, error: Error | null }>}
 */
export async function getReceiptSignedUrl(receiptPath) {
  if (!receiptPath || typeof receiptPath !== 'string' || !receiptPath.trim()) {
    return { url: null, error: new Error('Receipt path is required.') };
  }

  const normalizedPath = receiptPath.trim();
  if (normalizedPath.startsWith('/') || normalizedPath.includes('..')) {
    return { url: null, error: new Error('Invalid receipt path.') };
  }

  if (!isSupabaseConfigured()) {
    return { url: null, error: new Error('Supabase is not configured.') };
  }

  const client = getSupabaseClient();
  if (!client) {
    return { url: null, error: new Error('Supabase client is unavailable.') };
  }

  try {
    const { data, error } = await client.storage
      .from(RECEIPT_BUCKET)
      .createSignedUrl(normalizedPath, 3600);

    if (error) {
      return { url: null, error };
    }

    if (!data?.signedUrl) {
      return { url: null, error: new Error('Unable to generate signed receipt URL.') };
    }

    return { url: data.signedUrl, error: null };
  } catch (err) {
    return { url: null, error: err instanceof Error ? err : new Error(String(err)) };
  }
}

/**
 * Delete a transaction receipt from the private Supabase 'receipts' bucket.
 * @param {string} receiptPath
 * @returns {Promise<{ error: Error | null }>}
 */
export async function deleteTransactionReceipt(receiptPath) {
  if (!receiptPath || typeof receiptPath !== 'string' || !isSupabaseConfigured()) {
    return { error: null };
  }

  const client = getSupabaseClient();
  if (!client) {
    return { error: null };
  }

  try {
    const { error } = await client.storage.from(RECEIPT_BUCKET).remove([receiptPath]);
    return { error: error || null };
  } catch (err) {
    return { error: err instanceof Error ? err : new Error(String(err)) };
  }
}

// ============================================================================
// Realtime Sync Helper
// ============================================================================

/**
 * Subscribe to Supabase Realtime postgres_changes for the signed-in user's
 * transactions, categories, and budgets. Returns an unsubscribe function
 * (or a no-op in Demo Mode).
 * @param {(payload: object) => void} onChange
 * @returns {() => void}
 */
export function subscribeToRealtimeChanges(onChange) {
  if (typeof onChange !== 'function' || !isSupabaseConfigured()) {
    return () => {};
  }

  const client = getSupabaseClient();
  if (!client) {
    return () => {};
  }

  let isCancelled = false;
  let channel = null;
  let debounceTimer = null;

  const scheduleCallback = (payload) => {
    if (isCancelled) return;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      if (!isCancelled) {
        onChange(payload);
      }
    }, 250);
  };

  client.auth
    .getSession()
    .then(({ data, error }) => {
      if (isCancelled || error) return;
      const userId = data?.session?.user?.id;
      if (!userId) return;

      channel = client
        .channel(`rupeeos-sync-${userId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'transactions',
            filter: `user_id=eq.${userId}`
          },
          scheduleCallback
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'categories',
            filter: `user_id=eq.${userId}`
          },
          scheduleCallback
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'budgets',
            filter: `user_id=eq.${userId}`
          },
          scheduleCallback
        )
        .subscribe();
    })
    .catch(() => {
      // Ignore session lookup errors in Demo Mode
    });

  return () => {
    isCancelled = true;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (channel) {
      client.removeChannel(channel);
      channel = null;
    }
  };
}
