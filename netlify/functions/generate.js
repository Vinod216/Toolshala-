import { generateWithFallback } from '../../lib/ai-provider-fallback.js';

const MAX_PROMPT_CHARS = 12000;
const MAX_REQUEST_BYTES = 64 * 1024;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json'
};

const jsonResponse = (statusCode, body) => ({
  statusCode,
  headers: corsHeaders,
  body: JSON.stringify(body)
});

const isBodyTooLarge = (body = '') => Buffer.byteLength(String(body || ''), 'utf8') > MAX_REQUEST_BYTES;
const SYSTEM_PROMPT = 'You create clean, readable Markdown responses for ToolShala. Use short headings, bold labels, bullets or numbered lists, and concise paragraphs when helpful. Do not return raw HTML, markdown tables, pipe-delimited rows, or raw | separators.';

export const handler = async (event) => {
  try {
    if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: corsHeaders, body: '' };
    if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed. Use POST.', code: 'method_not_allowed' });
    if (isBodyTooLarge(event.body)) return jsonResponse(413, { error: 'Request payload is too large.', code: 'payload_too_large' });

    let body = {};
    try {
      body = JSON.parse(event.body || '{}');
    } catch (error) {
      console.warn('[generate] Invalid JSON body.', { message: error?.message });
      return jsonResponse(400, { error: 'Invalid JSON body.', code: 'invalid_json' });
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return jsonResponse(400, { error: 'Invalid request payload.', code: 'invalid_payload' });
    }

    const prompt = String(body.prompt || '').trim();
    if (!prompt) return jsonResponse(400, { error: 'Missing required field: prompt.', code: 'missing_prompt' });
    if (prompt.length > MAX_PROMPT_CHARS) return jsonResponse(413, { error: `Prompt is too long. Please keep it under ${MAX_PROMPT_CHARS} characters.`, code: 'prompt_too_long' });

    const result = await generateWithFallback({ prompt, systemPrompt: SYSTEM_PROMPT });
    return jsonResponse(200, { text: result.text });
  } catch (error) {
    if (error?.code === 'provider_unavailable' || error?.code === 'provider_config_missing') {
      return jsonResponse(error.statusCode, {
        error: error.code === 'provider_config_missing'
          ? 'AI provider is not configured.'
          : 'AI provider is unavailable right now. Please try again.',
        code: error.code
      });
    }
    console.error('[generate] Unhandled generation error.', { message: error?.message, stack: error?.stack });
    return jsonResponse(500, { error: 'Internal server error while generating output.', code: 'internal_error' });
  }
};
