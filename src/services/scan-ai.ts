import type { ScanProvider, ScannedRow } from '../core/types';

export type ScanFailureCode = 'no_key' | 'auth' | 'rate' | 'network' | 'bad_response' | 'empty';

export type { ScanProvider };

export class ScanError extends Error {
  code: ScanFailureCode;

  constructor(code: ScanFailureCode, message: string) {
    super(message);
    this.name = 'ScanError';
    this.code = code;
  }
}

export interface ScanCall {
  provider: ScanProvider;
  apiKey: string;
  model: string;
  imageBase64: string;
  mimeType: string;
  prompt: string;
}

export interface ProviderRequest {
  url: string;
  headers: Record<string, string>;
  body: unknown;
}

export const GEMINI_DEFAULT_MODEL = 'gemini-2.5-flash';
export const DEEPSEEK_DEFAULT_MODEL = 'deepseek-flash';
export const OPENROUTER_DEFAULT_MODEL = 'nvidia/nemotron-3.5-super-vl:free';

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    transactions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          date: { type: 'STRING' },
          time: { type: 'STRING' },
          amount: { type: 'INTEGER' },
          direction: { type: 'STRING', enum: ['income', 'expense'] },
          title: { type: 'STRING' },
          order_id: { type: 'STRING' },
          confidence: { type: 'NUMBER' },
        },
        required: ['amount', 'direction', 'title'],
      },
    },
  },
  required: ['transactions'],
} as const;

function geminiRequest(call: ScanCall, withSchema: boolean): ProviderRequest {
  return {
    url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      call.model,
    )}:generateContent`,
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': call.apiKey,
    },
    body: {
      contents: [
        {
          role: 'user',
          parts: [
            { text: call.prompt },
            { inline_data: { mime_type: call.mimeType, data: call.imageBase64 } },
          ],
        },
      ],
      generationConfig: withSchema
        ? {
            temperature: 0.1,
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
          }
        : { temperature: 0.1 },
    },
  };
}

interface OpenAiCompatibleOptions {
  url: string;
  extraHeaders?: Record<string, string>;
}

/** DeepSeek and OpenRouter both speak the OpenAI chat-completions dialect. */
function openAiCompatibleRequest(
  call: ScanCall,
  withJsonMode: boolean,
  options: OpenAiCompatibleOptions,
): ProviderRequest {
  return {
    url: options.url,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${call.apiKey}`,
      ...(options.extraHeaders ?? {}),
    },
    body: {
      model: call.model,
      stream: false,
      temperature: 0,
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: call.prompt },
            {
              type: 'image_url',
              image_url: {
                url: `data:${call.mimeType};base64,${call.imageBase64}`,
                detail: 'high',
              },
            },
          ],
        },
      ],
      ...(withJsonMode ? { response_format: { type: 'json_object' } } : {}),
    },
  };
}

function deepseekRequest(call: ScanCall, withJsonMode: boolean): ProviderRequest {
  return openAiCompatibleRequest(call, withJsonMode, {
    url: 'https://api.deepseek.com/chat/completions',
  });
}

function openrouterRequest(call: ScanCall, withJsonMode: boolean): ProviderRequest {
  return openAiCompatibleRequest(call, withJsonMode, {
    url: 'https://openrouter.ai/api/v1/chat/completions',
    extraHeaders: { 'X-Title': 'Untung Ojol' },
  });
}

/**
 * Pure request builder for every supported provider, so the wire format can be tested
 * without network access. `strict: false` is the retry shape used when a provider
 * rejects structured-output options after an API change.
 */
export function buildProviderRequest(call: ScanCall, strict = true): ProviderRequest {
  if (call.provider === 'deepseek') return deepseekRequest(call, strict);
  if (call.provider === 'openrouter') return openrouterRequest(call, strict);
  return geminiRequest(call, strict);
}

export function extractResponseText(provider: ScanProvider, payload: unknown): string {
  if (provider !== 'gemini') {
    const choices = (payload as { choices?: { message?: { content?: unknown } }[] }).choices;
    const content = choices?.[0]?.message?.content;
    if (typeof content === 'string') return content.trim();
    if (Array.isArray(content)) {
      return content
        .map((part) =>
          typeof part === 'string'
            ? part
            : ((part as { text?: string }).text ?? ''),
        )
        .join('')
        .trim();
    }
    return '';
  }

  const candidates = (
    payload as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
  ).candidates;
  const parts = candidates?.[0]?.content?.parts ?? [];
  return parts.map((part) => part.text ?? '').join('').trim();
}

function offsetLabel(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

export interface PromptContext {
  today: string;
  tzOffsetMinutes: number;
  categoryNames: string[];
  source: 'screenshot' | 'receipt';
}

export function buildPrompt(context: PromptContext): string {
  const subject =
    context.source === 'receipt'
      ? 'foto struk belanja/bensin/servis dari driver ojek online Indonesia'
      : 'screenshot riwayat transaksi aplikasi ojek online Indonesia (Gojek, Grab, Maxim, inDrive, ShopeeFood)';

  return [
    `Kamu membaca ${subject}.`,
    'Keluarkan setiap transaksi yang terlihat sebagai data terstruktur.',
    '',
    `Hari ini: ${context.today}. Zona waktu pengguna: UTC${offsetLabel(context.tzOffsetMinutes)}.`,
    'Aturan:',
    '- amount: bilangan bulat rupiah tanpa titik/koma (contoh "Rp 12.500" menjadi 12500).',
    '- direction: "income" untuk pendapatan driver (order, tip, bonus, insentif); "expense" untuk pengeluaran atau potongan (bensin, parkir, komisi, biaya layanan, denda, setoran).',
    '- date: format YYYY-MM-DD. Pakai tanggal yang tertulis. Kalau tidak ada tanggal, pakai hari ini.',
    '- time: format HH:mm 24 jam. Kalau tidak ada, kosongkan string.',
    '- title: teks singkat yang tertulis (misal "GoRide", "GoFood", "Pertalite", "Parkir").',
    '- order_id: nomor/ID order bila terlihat, kalau tidak kosongkan string.',
    '- confidence: 0 sampai 1, seberapa yakin kamu dengan baris itu.',
    `- Kategori yang dikenal aplikasi (untuk referensi, jangan dikembalikan): ${context.categoryNames.join(', ')}.`,
    '',
    'Jangan mengarang transaksi. Kalau gambar tidak terbaca atau tidak ada transaksi, kembalikan array kosong.',
    '',
    'Balas HANYA dengan JSON berbentuk:',
    '{"transactions":[{"date":"YYYY-MM-DD","time":"HH:mm","amount":12500,"direction":"income","title":"GoRide","order_id":"","confidence":0.9}]}',
  ].join('\n');
}

function parseRows(text: string): ScannedRow[] {
  const cleaned = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/[[{][\s\S]*[\]}]/);
    if (!match) throw new ScanError('bad_response', 'Jawaban scan tidak bisa dibaca. Coba lagi.');
    try {
      parsed = JSON.parse(match[0]);
    } catch {
      throw new ScanError('bad_response', 'Jawaban scan tidak bisa dibaca. Coba lagi.');
    }
  }

  const rows = Array.isArray(parsed) ? parsed : (parsed as { transactions?: unknown }).transactions;
  if (!Array.isArray(rows)) {
    throw new ScanError('bad_response', 'Jawaban scan tidak sesuai format. Coba lagi.');
  }

  return rows.filter((row): row is ScannedRow => typeof row === 'object' && row !== null);
}

function statusError(provider: ScanProvider, status: number): ScanError | null {
  if (status === 401 || status === 403) {
    return new ScanError('auth', 'API key ditolak. Periksa lagi di Pengaturan.');
  }
  if (status === 429) {
    return new ScanError('rate', 'Kuota scan sedang penuh. Coba lagi beberapa saat.');
  }
  if (!status.toString().startsWith('2')) {
    const name =
      provider === 'deepseek' ? 'DeepSeek' : provider === 'openrouter' ? 'OpenRouter' : 'Gemini';
    return new ScanError('bad_response', `${name} menolak permintaan (${status}).`);
  }
  return null;
}

async function post(request: ProviderRequest): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);
  try {
    return await fetch(request.url, {
      method: 'POST',
      headers: request.headers,
      signal: controller.signal,
      body: JSON.stringify(request.body),
    });
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Sends one image to the chosen vision provider and returns raw rows. Parsing rules live
 * in the pure core; this adapter only talks HTTP and keeps API drift from breaking scanning.
 */
export async function extractTransactions(call: ScanCall): Promise<ScannedRow[]> {
  if (!call.apiKey) {
    throw new ScanError('no_key', 'API key scan belum diisi. Buka Pengaturan untuk mengisinya.');
  }

  let response: Response;
  try {
    response = await post(buildProviderRequest(call, true));
    if (response.status === 400) {
      // Structured-output options may be rejected after an API change; retry once plain.
      response = await post(buildProviderRequest(call, false));
    }
  } catch (error) {
    if (error instanceof ScanError) throw error;
    throw new ScanError('network', 'Tidak ada koneksi. Sambungkan internet lalu coba lagi.');
  }

  const failure = statusError(call.provider, response.status);
  if (failure) throw failure;

  const payload = await response.json().catch(() => null);
  if (!payload) throw new ScanError('bad_response', 'Jawaban scan kosong. Coba lagi.');

  return parseRows(extractResponseText(call.provider, payload));
}
