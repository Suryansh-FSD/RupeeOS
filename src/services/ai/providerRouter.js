/**
 * Central Provider Router for Ruppee Agent.
 * - Gemini is always the default primary provider.
 * - Groq is optional and configurable for lightweight speed or safe fallback.
 * - Never silently switches providers when fallback is disabled.
 * - Never claims Gemini generated a response when Groq actually generated it.
 */

import { DEFAULT_GEMINI_MODEL, resolveGeminiModel } from './geminiProvider.js';
import { DEFAULT_GROQ_MODEL, resolveGroqModel } from './groqProvider.js';

export const DEFAULT_AI_POLICY = {
  primaryProvider: 'gemini',
  geminiModel: DEFAULT_GEMINI_MODEL,
  groqEnabled: false,
  groqModel: DEFAULT_GROQ_MODEL,
  fallbackEnabled: true,
  routingMode: 'gemini-primary' // 'gemini-primary' | 'fast-groq-lightweight'
};

export function normalizeAiPolicy(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    primaryProvider: src.primaryProvider === 'groq' && src.groqEnabled ? 'groq' : 'gemini',
    geminiModel: resolveGeminiModel(src.geminiModel),
    groqEnabled: Boolean(src.groqEnabled),
    groqModel: resolveGroqModel(src.groqModel),
    fallbackEnabled: src.fallbackEnabled !== false,
    routingMode:
      src.routingMode === 'fast-groq-lightweight' && src.groqEnabled
        ? 'fast-groq-lightweight'
        : 'gemini-primary'
  };
}

/**
 * Classifies whether a user query is lightweight or requires complex reasoning/planning.
 */
export function classifyQueryComplexity(query = '') {
  const q = String(query || '').toLowerCase();
  const complexSignals = [
    'why',
    'analyze',
    'analyse',
    'compare',
    'plan',
    'suggest',
    'budget',
    'reduce',
    'health',
    'create',
    'add ',
    'update',
    'delete',
    'forecast',
    'trend'
  ];
  if (complexSignals.some((kw) => q.includes(kw)) || q.length > 90) {
    return 'complex';
  }
  return 'lightweight';
}

/**
 * Determines the ordered provider execution plan based on policy and complexity.
 * @returns {{ primary: 'gemini'|'groq', secondary: 'gemini'|'groq'|null, complexity: 'complex'|'lightweight' }}
 */
export function selectProviderPlan(query, rawPolicy = {}) {
  const policy = normalizeAiPolicy(rawPolicy);
  const complexity = classifyQueryComplexity(query);

  let primary = policy.primaryProvider;
  if (policy.routingMode === 'fast-groq-lightweight' && policy.groqEnabled && complexity === 'lightweight') {
    primary = 'groq';
  }

  let secondary = null;
  if (policy.fallbackEnabled) {
    if (primary === 'gemini' && policy.groqEnabled) {
      secondary = 'groq';
    } else if (primary === 'groq') {
      secondary = 'gemini';
    }
  }

  return { primary, secondary, complexity, policy };
}

/**
 * Routes a request through the configured provider executors with strict fallback,
 * latency tracking, and honest attribution.
 */
export async function routeProviderRequest({ query, policy: rawPolicy, executors = {} }) {
  const plan = selectProviderPlan(query, rawPolicy);
  const primaryExec = executors[plan.primary];

  if (typeof primaryExec !== 'function') {
    throw new Error(`No executor configured for primary provider: ${plan.primary}`);
  }

  const startPrimary = Date.now();
  try {
    const res = await primaryExec({
      provider: plan.primary,
      model: plan.primary === 'gemini' ? plan.policy.geminiModel : plan.policy.groqModel,
      complexity: plan.complexity
    });

    return {
      ...res,
      provider: plan.primary,
      model: res?.model || (plan.primary === 'gemini' ? plan.policy.geminiModel : plan.policy.groqModel),
      fallbackUsed: false,
      latencyMs: res?.latencyMs ?? Date.now() - startPrimary
    };
  } catch (primaryErr) {
    if (!plan.secondary || typeof executors[plan.secondary] !== 'function') {
      throw primaryErr;
    }

    const startSecondary = Date.now();
    const fallbackRes = await executors[plan.secondary]({
      provider: plan.secondary,
      model: plan.secondary === 'gemini' ? plan.policy.geminiModel : plan.policy.groqModel,
      complexity: plan.complexity,
      isFallback: true,
      primaryError: primaryErr?.message || String(primaryErr)
    });

    return {
      ...fallbackRes,
      provider: plan.secondary,
      model:
        fallbackRes?.model ||
        (plan.secondary === 'gemini' ? plan.policy.geminiModel : plan.policy.groqModel),
      fallbackUsed: true,
      primaryError: primaryErr?.message || String(primaryErr),
      latencyMs: fallbackRes?.latencyMs ?? Date.now() - startSecondary
    };
  }
}
