import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

interface RequestPayload {
  month?: string;
  totals?: Record<string, unknown>;
  categories?: Array<Record<string, unknown>>;
  budgets?: Array<Record<string, unknown>>;
  transactions?: Array<Record<string, unknown>>;
  question?: string;
  probe?: boolean;
  [key: string]: unknown;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json'
    }
  });
}

function buildPrompt(payload: RequestPayload): string {
  const question = typeof payload.question === 'string' ? payload.question.trim() : '';
  const transactions = Array.isArray(payload.transactions)
    ? payload.transactions.slice(0, 100)
    : [];

  const contextData = {
    month: payload.month ?? null,
    totals: payload.totals ?? null,
    categories: Array.isArray(payload.categories) ? payload.categories.slice(0, 25) : [],
    budgets: Array.isArray(payload.budgets) ? payload.budgets.slice(0, 25) : [],
    transactions
  };

  return [
    'You are RupeeOS AI, a concise personal finance assistant for Indian users (currency: INR / ₹).',
    'Analyze the user financial summary and optional transactions below.',
    'Rules:',
    '- Provide 3 to 5 crisp, actionable, data-grounded insights in plain English using ₹ formatting.',
    '- Highlight spending anomalies, category spikes, or categorization suggestions if transactions are provided.',
    '- Never promise guaranteed investment returns or give regulated financial/tax advice; keep guidance informational.',
    question
      ? `- Also answer the user question directly and concisely in the "answer" field: "${question}"`
      : '- Leave "answer" as an empty string if no question was asked.',
    '- Return strictly valid JSON matching: { "insights": string[], "answer": string }.',
    '',
    'Financial Context JSON:',
    JSON.stringify(contextData)
  ].join('\n');
}

function parseGeminiOutput(rawText: string): { insights: string[]; answer: string } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { insights: [], answer: '' };
  }

  try {
    const parsed = JSON.parse(trimmed);
    const insights = Array.isArray(parsed?.insights)
      ? parsed.insights
          .map((item: unknown) => (typeof item === 'string' ? item.trim() : ''))
          .filter(Boolean)
      : [];
    const answer = typeof parsed?.answer === 'string' ? parsed.answer.trim() : '';
    return { insights, answer };
  } catch {
    const lines = trimmed
      .split('\n')
      .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
      .filter(Boolean);
    return {
      insights: lines.slice(0, 5),
      answer: ''
    };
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
    return jsonResponse(
      { error: 'Supabase Edge Function environment is missing SUPABASE_URL or SUPABASE_ANON_KEY.' },
      500
    );
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    return jsonResponse({ error: 'Missing Authorization Bearer token.' }, 401);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });

  const {
    data: { user },
    error: authError
  } = await supabase.auth.getUser(token);

  if (authError || !user) {
    return jsonResponse({ error: 'Unauthorized: Invalid or expired Supabase JWT.' }, 401);
  }

  const geminiApiKey = Deno.env.get('GEMINI_API_KEY')?.trim() ?? '';
  if (!geminiApiKey) {
    return jsonResponse(
      { error: 'GEMINI_API_KEY is not configured in Supabase Edge Function secrets.' },
      503
    );
  }

  let payload: RequestPayload = {};
  try {
    const parsedBody = await req.json();
    if (parsedBody && typeof parsedBody === 'object') {
      payload = parsedBody as RequestPayload;
    }
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  if (payload.probe === true) {
    return jsonResponse({
      insights: [],
      model: GEMINI_MODEL,
      status: 'ready'
    });
  }

  const prompt = buildPrompt(payload);

  try {
    const geminiResponse = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiApiKey
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }]
          }
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!geminiResponse.ok) {
      const errText = await geminiResponse.text().catch(() => '');
      return jsonResponse(
        {
          error: `Gemini API responded with HTTP ${geminiResponse.status}${errText ? `: ${errText.slice(0, 200)}` : ''}`,
          insights: []
        },
        502
      );
    }

    const geminiJson = await geminiResponse.json();
    const rawText: string =
      geminiJson?.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part?.text ?? '')
        .join('\n') ?? '';

    const { insights, answer } = parseGeminiOutput(rawText);
    if (insights.length === 0 && !answer) {
      return jsonResponse(
        {
          error: 'Gemini API returned an empty insights response.',
          insights: []
        },
        502
      );
    }

    const responseBody: {
      insights: string[];
      answer?: string;
      model: string;
    } = {
      insights,
      model: GEMINI_MODEL
    };

    if (answer) {
      responseBody.answer = answer;
    }

    return jsonResponse(responseBody, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return jsonResponse(
      {
        error: `Failed to generate AI insights: ${message}`,
        insights: []
      },
      502
    );
  }
});
