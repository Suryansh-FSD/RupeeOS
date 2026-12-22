/**
 * Conversation Memory Service for Ruppee Agent.
 * Persists provider-agnostic conversation threads, message history, and pending
 * action confirmations in browser storage (isolated per user/mode).
 */

const STORAGE_KEY = 'rupeeos_ai_conversations';
const MAX_CONVERSATIONS = 15;
const MAX_MESSAGES_PER_CONVERSATION = 40;

const memoryFallback = new Map();

function getBackend() {
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return {
    getItem: (k) => (memoryFallback.has(k) ? memoryFallback.get(k) : null),
    setItem: (k, v) => memoryFallback.set(k, String(v)),
    removeItem: (k) => memoryFallback.delete(k)
  };
}

function generateId(prefix = 'conv') {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function readAll() {
  try {
    const raw = getBackend().getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(list) {
  try {
    getBackend().setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_CONVERSATIONS)));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function listConversations(scopeId = 'demo') {
  return readAll().filter((c) => (c.scopeId || 'demo') === scopeId);
}

export function createConversation(scopeId = 'demo', title = 'New Conversation') {
  const conv = {
    id: generateId('conv'),
    scopeId,
    title: String(title || 'New Conversation').slice(0, 60),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messages: []
  };
  const all = [conv, ...readAll()].slice(0, MAX_CONVERSATIONS);
  writeAll(all);
  return conv;
}

export function getConversation(conversationId, scopeId = 'demo') {
  const list = listConversations(scopeId);
  return list.find((c) => c.id === conversationId) || null;
}

export function appendMessage(conversationId, message, scopeId = 'demo') {
  const all = readAll();
  const idx = all.findIndex((c) => c.id === conversationId && (c.scopeId || 'demo') === scopeId);
  if (idx === -1) return null;

  const entry = {
    id: message.id || generateId('msg'),
    role: message.role === 'user' ? 'user' : 'assistant',
    content: String(message.content || ''),
    timestamp: message.timestamp || new Date().toISOString(),
    provider: message.provider || null,
    model: message.model || null,
    fallbackUsed: Boolean(message.fallbackUsed),
    latencyMs: message.latencyMs ?? null,
    chart: message.chart || null,
    pendingAction: message.pendingAction || null,
    actionStatus: message.actionStatus || null
  };

  const conv = { ...all[idx] };
  const nextMessages = [...(conv.messages || []), entry].slice(-MAX_MESSAGES_PER_CONVERSATION);
  conv.messages = nextMessages;
  conv.updatedAt = new Date().toISOString();

  if (conv.title === 'New Conversation' && entry.role === 'user' && entry.content.trim()) {
    conv.title = entry.content.trim().slice(0, 42);
  }

  all[idx] = conv;
  writeAll(all);
  return conv;
}

export function updateMessageActionStatus(conversationId, messageId, status, resultText = '') {
  const all = readAll();
  const idx = all.findIndex((c) => c.id === conversationId);
  if (idx === -1) return null;

  const conv = { ...all[idx] };
  conv.messages = (conv.messages || []).map((m) => {
    if (m.id !== messageId) return m;
    return {
      ...m,
      actionStatus: status,
      actionResultText: resultText
    };
  });
  conv.updatedAt = new Date().toISOString();
  all[idx] = conv;
  writeAll(all);
  return conv;
}

export function deleteConversation(conversationId, scopeId = 'demo') {
  const next = readAll().filter(
    (c) => !(c.id === conversationId && (c.scopeId || 'demo') === scopeId)
  );
  writeAll(next);
  return next;
}

export function clearConversations(scopeId = 'demo') {
  const next = readAll().filter((c) => (c.scopeId || 'demo') !== scopeId);
  writeAll(next);
}

/**
 * Formats recent messages into a minimal provider-agnostic history array
 * so switching between Gemini and Groq preserves continuity.
 */
export function toProviderHistory(messages = [], maxTurns = 8) {
  return (Array.isArray(messages) ? messages : [])
    .slice(-maxTurns)
    .map((m) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: String(m.content || '').slice(0, 1200)
    }));
}
