/**
 * Groq Provider Specification & Request Adapter for Ruppee Agent.
 * Verified live models per https://console.groq.com/docs/models & /openai/v1/models
 * Note: API keys are NEVER stored or read in client-side code.
 */

export const GROQ_MODELS = [
  {
    id: 'openai/gpt-oss-120b',
    label: 'GPT-OSS 120B (Groq)',
    tier: 'balanced',
    supportsTools: true,
    description: 'High-capability 120B model on Groq for conversational responses and fallback.'
  },
  {
    id: 'openai/gpt-oss-20b',
    label: 'GPT-OSS 20B (Groq)',
    tier: 'fast',
    supportsTools: true,
    description: 'Ultra-fast lightweight model on Groq for quick balance and spending lookups.'
  }
];

export const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';

export function isSupportedGroqModel(modelId) {
  return GROQ_MODELS.some((m) => m.id === modelId);
}

export function resolveGroqModel(modelId) {
  return isSupportedGroqModel(modelId) ? modelId : DEFAULT_GROQ_MODEL;
}

export function buildGroqRequestMeta({ model, context, history, question }) {
  return {
    provider: 'groq',
    model: resolveGroqModel(model),
    context,
    history,
    question
  };
}
