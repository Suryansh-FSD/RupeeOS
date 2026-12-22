import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

interface RequestPayload {
  receiptPath?: string;
  probe?: boolean;
  [key: string]: unknown;
}

interface LineItem {
  description: string;
  quantity: number | null;
  amount: number | null;
}

interface ReceiptExtraction {
  merchant: string | null;
  date: string | null;
  amount: number | null;
  currency: string;
  tax: number | null;
  lineItems: LineItem[];
  confidence: number | null;
}

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  pdf: 'application/pdf'
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json'
    }
  });
}

function inferMimeType(receiptPath: string, blobType: string): string {
  const normalizedBlobType = blobType.trim().toLowerCase();
  if (
    normalizedBlobType &&
    normalizedBlobType !== 'application/octet-stream' &&
    (normalizedBlobType.startsWith('image/') || normalizedBlobType === 'application/pdf')
  ) {
    return normalizedBlobType;
  }

  const ext = receiptPath.split('.').pop()?.toLowerCase() ?? '';
  return MIME_BY_EXTENSION[ext] ?? 'image/jpeg';
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 8192;
  let binary = '';

  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }

  return btoa(binary);
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value.replace(/[₹,\s]/g, ''));
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

function normalizeConfidence(value: unknown): number | null {
  const num = toFiniteNumber(value);
  if (num === null) return null;
  const scaled = num > 1 && num <= 100 ? num / 100 : num;
  return Math.max(0, Math.min(1, Math.round(scaled * 1000) / 1000));
}

function normalizeExtraction(raw: Record<string, unknown>): ReceiptExtraction {
  const merchant =
    typeof raw.merchant === 'string' && raw.merchant.trim() ? raw.merchant.trim() : null;
  const date =
    typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date.trim())
      ? raw.date.trim()
      : null;
  const amount = toFiniteNumber(raw.amount);
  const currency =
    typeof raw.currency === 'string' && raw.currency.trim()
      ? raw.currency.trim().toUpperCase()
      : 'INR';
  const tax = toFiniteNumber(raw.tax);

  const lineItems: LineItem[] = Array.isArray(raw.lineItems)
    ? raw.lineItems
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          description:
            typeof item.description === 'string' && item.description.trim()
              ? item.description.trim()
              : 'Item',
          quantity: toFiniteNumber(item.quantity),
          amount: toFiniteNumber(item.amount)
        }))
        .slice(0, 50)
    : [];

  const confidence = normalizeConfidence(raw.confidence);

  return {
    merchant,
    date,
    amount,
    currency,
    tax,
    lineItems,
    confidence
  };
}

function buildOcrPrompt(): string {
  return [
    'Extract structured receipt/invoice details from the attached image or PDF.',
    'Default currency is INR if ₹ or Rs. is shown or currency is omitted on an Indian receipt.',
    'Return strictly valid JSON matching this schema:',
    '{',
    '  "merchant": string | null,',
    '  "date": "YYYY-MM-DD" | null,',
    '  "amount": number | null,',
    '  "currency": string,',
    '  "tax": number | null,',
    '  "lineItems": [{ "description": string, "quantity": number | null, "amount": number | null }],',
    '  "confidence": number (0 to 1)',
    '}',
    'If a field cannot be determined reliably from the document, use null (or [] for lineItems).'
  ].join('\n');
}

function validateReceiptPath(receiptPath: unknown, userId: string): { valid: boolean; path?: string; error?: string; status?: number } {
  if (typeof receiptPath !== 'string' || !receiptPath.trim()) {
    return { valid: false, error: 'receiptPath is required.', status: 400 };
  }

  const trimmed = receiptPath.trim();
  if (
    trimmed.includes('..') ||
    trimmed.includes('\\') ||
    trimmed.startsWith('/') ||
    trimmed.includes('\0')
  ) {
    return { valid: false, error: 'Invalid receiptPath: path traversal is not allowed.', status: 400 };
  }

  const prefix = `${userId}/`;
  if (!trimmed.startsWith(prefix) || trimmed.length <= prefix.length) {
    return {
      valid: false,
      error: 'Forbidden: receiptPath must reside inside your own user folder.',
      status: 403
    };
  }

  return { valid: true, path: trimmed };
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
    global: {
      headers: {
        Authorization: `Bearer ${token}`
      }
    },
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

  let payload: RequestPayload = {};
  try {
    const parsedBody = await req.json();
    if (parsedBody && typeof parsedBody === 'object') {
      payload = parsedBody as RequestPayload;
    }
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const geminiApiKey = Deno.env.get('GEMINI_API_KEY')?.trim() ?? '';
  if (!geminiApiKey) {
    return jsonResponse(
      {
        error: 'GEMINI_API_KEY is not configured in Supabase Edge Function secrets.',
        configured: false
      },
      503
    );
  }

  if (payload.probe === true) {
    return jsonResponse({
      ok: true,
      configured: Boolean(geminiApiKey),
      model: GEMINI_MODEL
    });
  }

  const pathCheck = validateReceiptPath(payload.receiptPath, user.id);
  if (!pathCheck.valid || !pathCheck.path) {
    return jsonResponse({ error: pathCheck.error }, pathCheck.status ?? 400);
  }

  const { data: fileBlob, error: downloadError } = await supabase.storage
    .from('receipts')
    .download(pathCheck.path);

  if (downloadError || !fileBlob) {
    return jsonResponse(
      {
        error: downloadError?.message || 'Unable to download receipt from storage.'
      },
      404
    );
  }

  try {
    const mimeType = inferMimeType(pathCheck.path, fileBlob.type || '');
    const base64Data = arrayBufferToBase64(await fileBlob.arrayBuffer());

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
            parts: [
              { text: buildOcrPrompt() },
              {
                inlineData: {
                  mimeType,
                  data: base64Data
                }
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!geminiResponse.ok) {
      const errText = await geminiResponse.text().catch(() => '');
      return jsonResponse(
        {
          error: `Gemini API responded with HTTP ${geminiResponse.status}${errText ? `: ${errText.slice(0, 200)}` : ''}`
        },
        502
      );
    }

    const geminiJson = await geminiResponse.json();
    const rawText: string =
      geminiJson?.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part?.text ?? '')
        .join('\n') ?? '';

    if (!rawText.trim()) {
      return jsonResponse({ error: 'Gemini API returned an empty OCR response.' }, 502);
    }

    let parsedExtraction: Record<string, unknown>;
    try {
      const parsed = JSON.parse(rawText.trim());
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return jsonResponse({ error: 'Gemini API returned malformed OCR JSON.' }, 502);
      }
      parsedExtraction = parsed as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: 'Failed to parse Gemini OCR JSON response.' }, 502);
    }

    const extraction = normalizeExtraction(parsedExtraction);
    return jsonResponse(
      {
        extraction,
        model: GEMINI_MODEL
      },
      200
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return jsonResponse({ error: `Failed to process receipt OCR: ${message}` }, 502);
  }
});
