/**
 * Google Gemini Provider Specification & Request Adapter for Ruppee Agent.
 * Verified current models per https://ai.google.dev/gemini-api/docs/models
 * Note: API keys are NEVER stored or read in client-side code.
 */

export const GEMINI_MODELS = [
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash',
    tier: 'primary',
    supportsTools: true,
    description: 'Primary reasoning engine for complex financial analysis and tool selection.'
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    tier: 'fast',
    supportsTools: true,
    description: 'Low-latency Gemini model for quick financial summaries.'
  }
];

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

export function isSupportedGeminiModel(modelId) {
  return GEMINI_MODELS.some((m) => m.id === modelId);
}

export function resolveGeminiModel(modelId) {
  return isSupportedGeminiModel(modelId) ? modelId : DEFAULT_GEMINI_MODEL;
}

export function buildGeminiRequestMeta({ model, context, history, question }) {
  return {
    provider: 'gemini',
    model: resolveGeminiModel(model),
    context,
    history,
    question
  };
}
