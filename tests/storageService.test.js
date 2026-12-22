import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CATEGORIES,
  STORAGE_KEYS,
  clearAllLocalData,
  deleteBudget,
  deleteCategory,
  deleteTransaction,
  deleteTransactionReceipt,
  getBudgets,
  getCategories,
  getReceiptSignedUrl,
  getSettings,
  getTransactions,
  importBackupJSON,
  importTransactions,
  initStorage,
  resetDemoData,
  saveBudget,
  saveCategory,
  saveTransaction,
  subscribeToRealtimeChanges,
  uploadTransactionReceipt
} from '../src/services/storageService.js';

function createMockLocalStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    }
  };
}

beforeEach(() => {
  globalThis.localStorage = createMockLocalStorage();
});

test('initStorage seeds demo data once and respects rupeeos_seeded flag', async () => {
  assert.equal(globalThis.localStorage.getItem(STORAGE_KEYS.SEEDED), null);

  await initStorage();

  assert.equal(globalThis.localStorage.getItem(STORAGE_KEYS.SEEDED), '1');
  const seededTx = await getTransactions();
  const seededCats = await getCategories();
  const seededBudgets = await getBudgets();
  const seededSettings = await getSettings();

  assert.equal(seededTx.length, 18);
  assert.equal(seededCats.length, DEFAULT_CATEGORIES.length);
  assert.ok(seededBudgets.length >= 6);
  assert.equal(seededSettings.currency, 'INR');

  // Modify transactions and call initStorage() again — should NOT overwrite
  await deleteTransaction(seededTx[0].id);
  const afterDeleteCount = (await getTransactions()).length;
  assert.equal(afterDeleteCount, 17);

  await initStorage();
  assert.equal((await getTransactions()).length, 17);
});

test('Transaction CRUD: saveTransaction, getTransactions, and deleteTransaction', async () => {
  await clearAllLocalData();
  globalThis.localStorage.setItem(STORAGE_KEYS.SEEDED, '1');

  const created1 = await saveTransaction({
    title: 'Metro Card Recharge',
    amount: 500,
    type: 'expense',
    category: 'Travel',
    date: '2026-12-10',
    notes: 'DMRC'
  });

  const created2 = await saveTransaction({
    title: 'Freelance UI',
    amount: 4500,
    type: 'income',
    category: 'Freelance',
    date: '2026-12-20',
    notes: 'Milestone'
  });

  assert.ok(created1.id);
  assert.equal(created1.amount, 500);
  assert.equal(created2.type, 'income');

  // Sorted by date descending
  let list = await getTransactions();
  assert.equal(list.length, 2);
  assert.equal(list[0].id, created2.id);
  assert.equal(list[1].id, created1.id);

  // Update existing transaction
  const updated = await saveTransaction({
    ...created1,
    title: 'Metro Card Top-Up',
    amount: 750
  });
  assert.equal(updated.id, created1.id);
  assert.equal(updated.title, 'Metro Card Top-Up');
  assert.equal(updated.amount, 750);

  list = await getTransactions();
  assert.equal(list.length, 2);
  assert.equal(list.find((t) => t.id === created1.id).amount, 750);

  // Delete transaction
  await deleteTransaction(created1.id);
  list = await getTransactions();
  assert.equal(list.length, 1);
  assert.equal(list[0].id, created2.id);
});

test('deleteCategory reassigns orphaned transactions to Other and protects default categories', async () => {
  await initStorage();

  // Default category protection
  await assert.rejects(
    () => deleteCategory('cat_food'),
    /Default categories cannot be deleted/
  );

  // Create custom category and assign 2 transactions to it
  const custom = await saveCategory({
    name: 'Hostel',
    type: 'expense',
    color: '#8b5cf6',
    icon: '🛏️'
  });

  const tx1 = await saveTransaction({
    title: 'Hostel Rent',
    amount: 6000,
    type: 'expense',
    category: 'Hostel',
    date: '2026-12-01'
  });
  const tx2 = await saveTransaction({
    title: 'Hostel Laundry',
    amount: 300,
    type: 'expense',
    category: 'Hostel',
    date: '2026-12-05'
  });

  const result = await deleteCategory(custom.id);
  assert.equal(result.deleted, true);
  assert.equal(result.reassignedCount, 2);

  const categories = await getCategories();
  assert.equal(categories.some((c) => c.id === custom.id), false);

  const transactions = await getTransactions();
  assert.equal(transactions.find((t) => t.id === tx1.id).category, 'Other');
  assert.equal(transactions.find((t) => t.id === tx2.id).category, 'Other');
});

test('importTransactions prevents duplicate entries and imports unique ones', async () => {
  await clearAllLocalData();
  globalThis.localStorage.setItem(STORAGE_KEYS.SEEDED, '1');

  await saveTransaction({
    title: 'Chai & Samosa',
    amount: 60,
    type: 'expense',
    category: 'Food',
    date: '2026-12-15'
  });

  const res = await importTransactions([
    // Exact duplicate (case-insensitive title)
    {
      title: '  chai & samosa ',
      amount: 60,
      type: 'expense',
      category: 'Food',
      date: '2026-12-15'
    },
    // Unique transaction
    {
      title: 'Bookstore Purchase',
      amount: 420,
      type: 'expense',
      category: 'Education',
      date: '2026-12-16'
    },
    // Duplicate within the same import batch
    {
      title: 'Bookstore Purchase',
      amount: 420,
      type: 'expense',
      category: 'Education',
      date: '2026-12-16'
    }
  ]);

  assert.equal(res.added, 1);
  assert.equal(res.skipped, 2);

  const all = await getTransactions();
  assert.equal(all.length, 2);
});

test('Budgets CRUD: saveBudget, getBudgets, and deleteBudget', async () => {
  await clearAllLocalData();
  globalThis.localStorage.setItem(STORAGE_KEYS.SEEDED, '1');

  const b1 = await saveBudget({ month: '2026-12', category: 'Food', limit: 4000 });
  const b2 = await saveBudget({ month: '2026-11', category: 'Travel', limit: 1500 });

  assert.equal(b1.id, 'bgt_2026-12_Food');
  assert.equal(b2.limit, 1500);

  const allBudgets = await getBudgets();
  assert.equal(allBudgets.length, 2);

  const decBudgets = await getBudgets('2026-12');
  assert.equal(decBudgets.length, 1);
  assert.equal(decBudgets[0].category, 'Food');

  // Upsert same month+category updates existing limit
  await saveBudget({ month: '2026-12', category: 'Food', limit: 5500 });
  const updatedDec = await getBudgets('2026-12');
  assert.equal(updatedDec.length, 1);
  assert.equal(updatedDec[0].limit, 5500);

  await deleteBudget(b1.id);
  assert.equal((await getBudgets('2026-12')).length, 0);
  assert.equal((await getBudgets()).length, 1);
});

test('resetDemoData restores default data and clearAllLocalData removes all keys', async () => {
  await clearAllLocalData();
  await saveTransaction({
    title: 'Custom Entry',
    amount: 999,
    type: 'expense',
    category: 'Other',
    date: '2026-12-21'
  });

  await resetDemoData();
  const txAfterReset = await getTransactions();
  assert.equal(txAfterReset.length, 18);
  assert.equal(txAfterReset.some((t) => t.title === 'Custom Entry'), false);
  assert.equal(globalThis.localStorage.getItem(STORAGE_KEYS.SEEDED), '1');

  await clearAllLocalData();
  for (const key of Object.values(STORAGE_KEYS)) {
    assert.equal(globalThis.localStorage.getItem(key), null);
  }
  assert.equal((await getTransactions()).length, 0);
  assert.equal((await getBudgets()).length, 0);
});

test('saveCategory cascades rename to existing transactions and budgets and avoids slug collisions', async () => {
  await clearAllLocalData();
  globalThis.localStorage.setItem(STORAGE_KEYS.SEEDED, '1');

  const custom = await saveCategory({
    name: 'Hostel',
    type: 'expense',
    color: '#8b5cf6',
    icon: '🛏️'
  });

  // Creating another category with the same slug without an id must not collide
  const duplicateSlugCat = await saveCategory({
    name: 'Hostel!',
    type: 'expense',
    color: '#6366f1',
    icon: '🏠'
  });
  assert.notEqual(duplicateSlugCat.id, custom.id);
  assert.ok(duplicateSlugCat.id.startsWith(`${custom.id}_`));

  const tx1 = await saveTransaction({
    title: 'Hostel Rent',
    amount: 6500,
    type: 'expense',
    category: 'Hostel',
    date: '2026-12-01'
  });
  const txOther = await saveTransaction({
    title: 'Lunch',
    amount: 150,
    type: 'expense',
    category: 'Food',
    date: '2026-12-02'
  });

  const b1 = await saveBudget({ month: '2026-12', category: 'Hostel', limit: 7000 });
  const bOther = await saveBudget({ month: '2026-12', category: 'Food', limit: 4000 });

  // Rename custom category from 'Hostel' -> 'PG & Stay'
  const renamed = await saveCategory({
    ...custom,
    name: 'PG & Stay'
  });
  assert.equal(renamed.name, 'PG & Stay');

  const transactions = await getTransactions();
  assert.equal(transactions.find((t) => t.id === tx1.id).category, 'PG & Stay');
  assert.equal(transactions.find((t) => t.id === txOther.id).category, 'Food');

  const budgets = await getBudgets('2026-12');
  assert.equal(budgets.find((b) => b.id === b1.id).category, 'PG & Stay');
  assert.equal(budgets.find((b) => b.id === bOther.id).category, 'Food');
});

test('receiptPath persistence in demo mode and receipt/realtime helpers degrade gracefully when unconfigured', async () => {
  await clearAllLocalData();
  globalThis.localStorage.setItem(STORAGE_KEYS.SEEDED, '1');

  const txWithoutReceipt = await saveTransaction({
    title: 'Coffee',
    amount: 120,
    type: 'expense',
    category: 'Food',
    date: '2026-12-21'
  });
  assert.equal(txWithoutReceipt.receiptPath, '');

  const txWithReceipt = await saveTransaction({
    title: 'Bookstore',
    amount: 450,
    type: 'expense',
    category: 'Education',
    date: '2026-12-21',
    receiptPath: 'user-1/tx-1-receipt.pdf'
  });
  assert.equal(txWithReceipt.receiptPath, 'user-1/tx-1-receipt.pdf');

  // Upload validation checks
  const missingFile = await uploadTransactionReceipt(null, 'tx-1');
  assert.equal(missingFile.path, null);
  assert.ok(missingFile.error instanceof Error);

  const oversizedFile = await uploadTransactionReceipt(
    { name: 'big.png', size: 6 * 1024 * 1024, type: 'image/png' },
    'tx-1'
  );
  assert.equal(oversizedFile.path, null);
  assert.match(oversizedFile.error.message, /5 MB/i);

  const badMime = await uploadTransactionReceipt(
    { name: 'script.js', size: 1024, type: 'application/javascript' },
    'tx-1'
  );
  assert.equal(badMime.path, null);
  assert.match(badMime.error.message, /Unsupported receipt file type/i);

  const validWhenUnconfigured = await uploadTransactionReceipt(
    { name: 'bill.pdf', size: 2048, type: 'application/pdf' },
    'tx-1'
  );
  assert.equal(validWhenUnconfigured.path, null);
  assert.match(validWhenUnconfigured.error.message, /not configured/i);

  const signed = await getReceiptSignedUrl('user-1/tx-1-receipt.pdf');
  assert.equal(signed.url, null);
  assert.ok(signed.error instanceof Error);

  const delRes = await deleteTransactionReceipt('user-1/tx-1-receipt.pdf');
  assert.equal(delRes.error, null);

  const unsubscribe = subscribeToRealtimeChanges(() => {});
  assert.equal(typeof unsubscribe, 'function');
  assert.doesNotThrow(() => unsubscribe());
});

test('importBackupJSON validates malformed payloads, whitelists settings, and getReceiptSignedUrl blocks path traversal', async () => {
  await clearAllLocalData();

  await assert.rejects(() => importBackupJSON(''), /Invalid RupeeOS backup JSON format/);
  await assert.rejects(() => importBackupJSON('{bad json'), /Invalid RupeeOS backup JSON format/);
  await assert.rejects(() => importBackupJSON('[]'), /Invalid RupeeOS backup JSON format/);
  await assert.rejects(() => importBackupJSON(null), /Invalid RupeeOS backup JSON format/);

  const summary = await importBackupJSON(
    JSON.stringify({
      settings: {
        name: 'Test User',
        aiEndpoint: 'javascript:alert(1)',
        n8nWebhookUrl: 'https://n8n.example.com/hook',
        unexpectedKey: 'should-not-persist'
      },
      transactions: [
        {
          title: 'Valid Tx',
          amount: 250,
          type: 'expense',
          category: 'Food',
          date: '2026-12-20',
          receiptPath: 'u/r.pdf'
        },
        {
          title: '',
          amount: -10,
          type: 'expense',
          date: '2026-12-20'
        }
      ]
    })
  );

  assert.equal(summary.transactions, 1);
  const settings = await getSettings();
  assert.equal(settings.name, 'Test User');
  assert.equal(settings.aiEndpoint, '');
  assert.equal(settings.n8nWebhookUrl, 'https://n8n.example.com/hook');
  assert.equal(settings.unexpectedKey, undefined);

  const traversalRes = await getReceiptSignedUrl('../secret.pdf');
  assert.equal(traversalRes.url, null);
  assert.match(traversalRes.error.message, /Invalid receipt path/i);

  const leadingSlashRes = await getReceiptSignedUrl('/etc/passwd');
  assert.equal(leadingSlashRes.url, null);
  assert.match(leadingSlashRes.error.message, /Invalid receipt path/i);

  const blankPathRes = await getReceiptSignedUrl('   ');
  assert.equal(blankPathRes.url, null);
  assert.match(blankPathRes.error.message, /Receipt path is required/i);
});
