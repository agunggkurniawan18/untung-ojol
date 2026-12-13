import { describe, expect, it } from 'vitest';

import {
  buildProviderRequest,
  buildPrompt,
  DEEPSEEK_DEFAULT_MODEL,
  extractResponseText,
  type ScanCall,
} from './scan-ai';

const baseCall: ScanCall = {
  provider: 'gemini',
  apiKey: 'kunci',
  model: 'gemini-2.5-flash',
  imageBase64: 'AAAA',
  mimeType: 'image/jpeg',
  prompt: 'baca ini',
};

describe('buildProviderRequest — gemini', () => {
  const request = buildProviderRequest(baseCall, true);

  it('posts to the model endpoint with the key in a header', () => {
    expect(request.url).toContain('/models/gemini-2.5-flash:generateContent');
    expect(request.headers['x-goog-api-key']).toBe('kunci');
  });

  it('carries the image inline and asks for schema-bound JSON', () => {
    const body = request.body as {
      contents: { parts: Record<string, unknown>[] }[];
      generationConfig: { responseMimeType: string; responseSchema?: unknown };
    };
    expect(body.contents[0].parts[1]).toEqual({
      inline_data: { mime_type: 'image/jpeg', data: 'AAAA' },
    });
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.generationConfig.responseSchema).toBeTruthy();
  });

  it('drops the schema on the retry shape', () => {
    const retry = buildProviderRequest(baseCall, false);
    const body = retry.body as { generationConfig: { responseSchema?: unknown } };
    expect(body.generationConfig.responseSchema).toBeUndefined();
  });
});

describe('buildProviderRequest — deepseek', () => {
  const call: ScanCall = { ...baseCall, provider: 'deepseek', model: DEEPSEEK_DEFAULT_MODEL };
  const request = buildProviderRequest(call, true);

  it('uses the OpenAI-compatible chat completions endpoint with a bearer token', () => {
    expect(request.url).toBe('https://api.deepseek.com/chat/completions');
    expect(request.headers.Authorization).toBe('Bearer kunci');
  });

  it('sends a base64 data URL as an image_url block', () => {
    const body = request.body as {
      model: string;
      messages: { content: Record<string, unknown>[] }[];
    };
    expect(body.model).toBe('deepseek-flash');
    expect(body.messages[0].content[0]).toEqual({ type: 'text', text: 'baca ini' });
    expect(body.messages[0].content[1]).toEqual({
      type: 'image_url',
      image_url: { url: 'data:image/jpeg;base64,AAAA', detail: 'high' },
    });
  });

  it('asks for a JSON object and can retry without it', () => {
    expect((request.body as { response_format?: unknown }).response_format).toEqual({
      type: 'json_object',
    });
    expect(
      (buildProviderRequest(call, false).body as { response_format?: unknown }).response_format,
    ).toBeUndefined();
  });
});

describe('buildProviderRequest — openrouter (free models)', () => {
  const call: ScanCall = {
    ...baseCall,
    provider: 'openrouter',
    model: 'nvidia/nemotron-3.5-super-vl:free',
  };
  const request = buildProviderRequest(call, true);

  it('uses the OpenRouter chat completions endpoint', () => {
    expect(request.url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(request.headers.Authorization).toBe('Bearer kunci');
    expect(request.headers['X-Title']).toBe('Untung Ojol');
  });

  it('keeps the model id verbatim, including the :free suffix', () => {
    const body = request.body as { model: string; messages: { content: unknown[] }[] };
    expect(body.model).toBe('nvidia/nemotron-3.5-super-vl:free');
    expect(body.messages[0].content[1]).toEqual({
      type: 'image_url',
      image_url: { url: 'data:image/jpeg;base64,AAAA', detail: 'high' },
    });
  });

  it('asks for a json object like the other OpenAI-compatible provider', () => {
    expect((request.body as { response_format?: unknown }).response_format).toEqual({
      type: 'json_object',
    });
  });

  it('reads OpenRouter responses through the same choices shape', () => {
    expect(
      extractResponseText('openrouter', { choices: [{ message: { content: '{"x":1}' } }] }),
    ).toBe('{"x":1}');
  });
});

describe('extractResponseText', () => {
  it('reads gemini candidates', () => {
    const payload = { candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }] };
    expect(extractResponseText('gemini', payload)).toBe('{"a":1}');
  });

  it('reads deepseek choices, including part arrays', () => {
    expect(
      extractResponseText('deepseek', { choices: [{ message: { content: ' {"b":2} ' } }] }),
    ).toBe('{"b":2}');
    expect(
      extractResponseText('deepseek', {
        choices: [{ message: { content: [{ text: '{"c"' }, { text: ':3}' }] } }],
      }),
    ).toBe('{"c":3}');
  });

  it('returns an empty string when the provider refuses', () => {
    expect(extractResponseText('deepseek', { choices: [] })).toBe('');
    expect(extractResponseText('gemini', {})).toBe('');
  });
});

describe('buildPrompt', () => {
  const prompt = buildPrompt({
    today: '2026-03-11',
    tzOffsetMinutes: 420,
    categoryNames: ['Bensin', 'Order Gojek'],
    source: 'screenshot',
  });

  it('states the day, the zone and the allowed categories', () => {
    expect(prompt).toContain('2026-03-11');
    expect(prompt).toContain('UTC+07:00');
    expect(prompt).toContain('Bensin');
  });

  it('contains the word JSON and the exact shape, which json_object mode requires', () => {
    expect(prompt).toContain('JSON');
    expect(prompt).toContain('"transactions"');
  });
});
