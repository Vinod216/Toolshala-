import { generateWithFallback } from '../../lib/ai-provider-fallback.js';

const MAX_PROMPT_CHARS = 12000;
const MAX_REQUEST_BYTES = Math.floor(2.1 * 1024 * 1024);
const MAX_VISION_IMAGE_BYTES = Math.floor(1.35 * 1024 * 1024);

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
const OCR_SYSTEM_PROMPT = 'You are a strict OCR engine. Return only visibly present text, preserving line breaks. Do not summarize, translate, or describe the image.';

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

    let image = null;
    if (body.image !== undefined) {
      const base64 = String(body.image?.base64 || '');
      const mimeType = String(body.image?.mimeType || '');
      if (!base64 || base64.length % 4 !== 0 || !/^(?:image\/jpeg|image\/png|image\/webp)$/.test(mimeType) || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
        return jsonResponse(400, { error: 'Invalid image payload.', code: 'invalid_image' });
      }
      const imageBytes = Buffer.from(base64, 'base64');
      if (!imageBytes.length) {
        return jsonResponse(400, { error: 'Invalid image payload.', code: 'invalid_image' });
      }
      if (imageBytes.length > MAX_VISION_IMAGE_BYTES) {
        return jsonResponse(413, { error: 'Image payload is too large.', code: 'image_too_large' });
      }
      image = { base64, mimeType };
    }

    const result = await generateWithFallback({
      prompt,
      systemPrompt: image ? OCR_SYSTEM_PROMPT : SYSTEM_PROMPT,
      image,
      mode: image ? 'vision' : 'text'
    });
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
