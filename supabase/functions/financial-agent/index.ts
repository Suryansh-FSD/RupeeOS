import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-rupeeos-demo',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const MAX_BODY_BYTES = 65536; // 64 KB request-size limit
const PROVIDER_TIMEOUT_MS = 25000;
const RATE_LIMIT_WINDOW_MS = 60000;
const RATE_LIMIT_MAX_REQUESTS = 20;

const SUPPORTED_GEMINI_MODELS = new Set(['gemini-3.8-flash', 'gemini-3.5-flash-lite']);
const SUPPORTED_GROQ_MODELS = new Set(['openai/gpt-oss-120b', 'openai/gpt-oss-20b']);

const userRateBuckets = new Map<string, number[]>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json'
    }
  });
}

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const timestamps = (userRateBuckets.get(userId) ?? []).filter((t) => t > windowStart);
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    userRateBuckets.set(userId, timestamps);
    return false;
  }
  timestamps.push(now);
  userRateBuckets.set(userId, timestamps);
  return true;
}

function buildSystemInstruction(context: Record<string, unknown>): string {
  return [
    'You are Ruppee Agent, the built-in personal financial intelligence assistant for RupeeOS (currency: INR / ₹).',
    'Rules:',
    '1. Only cite verified numbers present in the Financial Context JSON below. Never invent transactions, balances, or totals.',
    '2. Clearly distinguish between verified figures, estimates, and recommendations.',
    '3. Keep responses concise, structured, and actionable for Indian personal finance.',
    '4. Never promise guaranteed investment returns or give regulated tax/legal advice.',
    '5. If the user explicitly asks to add, update, delete a transaction, or create a budget, include a "toolCall" object in your JSON response; otherwise set "toolCall" to null.',
    '6. Return strictly valid JSON matching: { "answer": string, "chartType": "doughnut" | "bar" | null, "toolCall": { "name": string, "args": object } | null }.',
    '',
    'Verified Financial Context JSON:',
    JSON.stringify(context)
  ].join('\n');
}

function parseAgentJson(rawText: string): {
  answer: string;
  chartType: 'doughnut' | 'bar' | null;
  toolCall: { name: string; args: Record<string, unknown> } | null;
} {
  const trimmed = rawText.trim();
  try {
    const parsed = JSON.parse(trimmed);
    const answer = typeof parsed?.answer === 'string' ? parsed.answer.trim() : trimmed;
    const chartType = parsed?.chartType === 'doughnut' || parsed?.chartType === 'bar' ? parsed.chartType : null;
    const toolCall =
      parsed?.toolCall && typeof parsed.toolCall.name === 'string'
        ? {
            name: parsed.toolCall.name,
            args: parsed.toolCall.args && typeof parsed.toolCall.args === 'object' ? parsed.toolCall.args : {}
          }
        : null;
    return { answer, chartType, toolCall };
  } catch {
    return { answer: trimmed, chartType: null, toolCall: null };
  }
}

async function callGemini({
  apiKey,
  model,
  systemInstruction,
  history,
  question
}: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  history: Array<{ role: string; content: string }>;
  question: string;
}) {
  const safeModel = SUPPORTED_GEMINI_MODELS.has(model) ? model : 'gemini-3.8-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${safeModel}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = [
    ...history.slice(-8).map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: String(m.content || '').slice(0, 1200) }]
    })),
    {
      role: 'user',
      parts: [{ text: question }]
    }
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: 'LOW' }
        }
      })
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const parsed = parseAgentJson(rawText);

    return {
      ...parsed,
      provider: 'gemini',
      model: safeModel,
      tokenUsage: data?.usageMetadata ?? null
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callGroq({
  apiKey,
  model,
  systemInstruction,
  history,
  question
}: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  history: Array<{ role: string; content: string }>;
  question: string;
}) {
  const safeModel = SUPPORTED_GROQ_MODELS.has(model) ? model : 'openai/gpt-oss-120b';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);

  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: safeModel,
        response_format: { type: 'json_object' },
        temperature: 0.2,
        max_tokens: 1024,
        messages: [
          { role: 'system', content: systemInstruction },
          ...history.slice(-8).map((m) => ({
            role: m.role === 'user' ? 'user' : 'assistant',
            content: String(m.content || '').slice(0, 1200)
          })),
          { role: 'user', content: question }
        ]
      })
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Groq HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const rawText = data?.choices?.[0]?.message?.content ?? '';
    const parsed = parseAgentJson(rawText);

    return {
      ...parsed,
      provider: 'groq',
      model: safeModel,
      tokenUsage: data?.usage ?? null
    };
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use POST.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: 'Missing Supabase server configuration.' }, 500);
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const isDemoRequest = req.headers.get('x-rupeeos-demo') === '1';
  const apiKeyHeader = req.headers.get('apikey')?.trim() ?? '';

  let rateKey = '';

  if (isDemoRequest && apiKeyHeader.length >= 20 && (!token || token === apiKeyHeader || token === supabaseAnonKey || token.startsWith('sb_publishable_'))) {
    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'demo';
    rateKey = `demo:${clientIp}`;
  } else if (token && token !== supabaseAnonKey && !token.startsWith('sb_publishable_')) {
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const {
      data: { user },
      error: authError
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return jsonResponse({ error: 'Unauthorized: Invalid or expired JWT.' }, 401);
    }
    rateKey = `user:${user.id}`;
  } else {
    return jsonResponse({ error: 'Missing Authorization Bearer token.' }, 401);
  }

  if (!checkRateLimit(rateKey)) {
    return jsonResponse({ error: 'Rate limit exceeded. Please wait a minute and retry.' }, 429);
  }

  const rawBody = await req.text();
  if (new TextEncoder().encode(rawBody).length > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Request payload exceeds 64 KB limit.' }, 413);
  }

  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(rawBody || '{}');
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const geminiKey = Deno.env.get('GEMINI_API_KEY')?.trim() ?? '';
  const groqKey = Deno.env.get('GROQ_API_KEY')?.trim() ?? '';

  if (body.probe === true) {
    return jsonResponse({
      status: 'ready',
      providers: {
        gemini: { configured: Boolean(geminiKey), defaultModel: 'gemini-3.8-flash' },
        groq: { configured: Boolean(groqKey), defaultModel: 'openai/gpt-oss-120b' }
      }
    });
  }

  const question = typeof body.question === 'string' ? body.question.trim() : '';
  if (!question) {
    return jsonResponse({ error: 'Question is required.' }, 400);
  }

  const context =
    body.context && typeof body.context === 'object' ? (body.context as Record<string, unknown>) : {};
  const history = Array.isArray(body.history)
    ? (body.history as Array<{ role: string; content: string }>)
    : [];
  const policy =
    body.policy && typeof body.policy === 'object' ? (body.policy as Record<string, unknown>) : {};

  const groqEnabled = Boolean(policy.groqEnabled) && Boolean(groqKey);
  const fallbackEnabled = policy.fallbackEnabled !== false;
  const routingMode =
    policy.routingMode === 'fast-groq-lightweight' && groqEnabled ? 'fast-groq-lightweight' : 'gemini-primary';

  const geminiModel = typeof policy.geminiModel === 'string' ? policy.geminiModel : 'gemini-3.8-flash';
  const groqModel = typeof policy.groqModel === 'string' ? policy.groqModel : 'openai/gpt-oss-120b';
  const isLightweight = question.length <= 90 && !/analy|compar|budget|plan|suggest|health|why/i.test(question);

  const primary: 'gemini' | 'groq' =
    routingMode === 'fast-groq-lightweight' && isLightweight && groqEnabled ? 'groq' : 'gemini';
  const secondary: 'gemini' | 'groq' | null =
    fallbackEnabled && primary === 'gemini' && groqEnabled
      ? 'groq'
      : fallbackEnabled && primary === 'groq' && geminiKey
        ? 'gemini'
        : null;

  const systemInstruction = buildSystemInstruction(context);
  const startedAt = Date.now();

  const runProvider = async (target: 'gemini' | 'groq') => {
    if (target === 'gemini') {
      if (!geminiKey) throw new Error('GEMINI_API_KEY is not configured.');
      return await callGemini({ apiKey: geminiKey, model: geminiModel, systemInstruction, history, question });
    }
    if (!groqKey) throw new Error('GROQ_API_KEY is not configured.');
    return await callGroq({ apiKey: groqKey, model: groqModel, systemInstruction, history, question });
  };

  try {
    const primaryRes = await runProvider(primary);
    return jsonResponse({
      ...primaryRes,
      fallbackUsed: false,
      latencyMs: Date.now() - startedAt
    });
  } catch (primaryErr) {
    if (!secondary) {
      return jsonResponse(
        {
          error: primaryErr instanceof Error ? primaryErr.message : 'Primary AI provider failed.'
        },
        502
      );
    }
    try {
      const fallbackRes = await runProvider(secondary);
      return jsonResponse({
        ...fallbackRes,
        fallbackUsed: true,
        latencyMs: Date.now() - startedAt
      });
    } catch (fallbackErr) {
      return jsonResponse(
        {
          error:
            fallbackErr instanceof Error
              ? fallbackErr.message
              : 'Both primary and fallback AI providers failed.'
        },
        502
      );
    }
  }
});
