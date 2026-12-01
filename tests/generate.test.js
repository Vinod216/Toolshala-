import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { handler } from '../netlify/functions/generate.js';

const originalFetch = globalThis.fetch;
const originalGeminiApiKey = process.env.GEMINI_API_KEY;

after(() => {
  globalThis.fetch = originalFetch;
  if (originalGeminiApiKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalGeminiApiKey;
});

test('generate sends vision requests through the configured provider fallback', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  let requestBody;
  globalThis.fetch = async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return {
      ok: true,
      status: 200,
      json: async () => ({ candidates: [{ content: { parts: [{ text: 'Extracted text' }] } }] })
    };
  };

  const response = await handler({
    httpMethod: 'POST',
    body: JSON.stringify({
      prompt: 'Transcribe visible text.',
      image: { base64: Buffer.from('image bytes').toString('base64'), mimeType: 'image/jpeg' }
    })
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(JSON.parse(response.body), { text: 'Extracted text' });
  assert.match(requestBody.systemInstruction.parts[0].text, /strict OCR engine/i);
  assert.deepEqual(requestBody.contents[0].parts[1].inlineData, {
    mimeType: 'image/jpeg',
    data: Buffer.from('image bytes').toString('base64')
  });
});

test('generate rejects unsupported vision image payloads', async () => {
  const response = await handler({
    httpMethod: 'POST',
    body: JSON.stringify({
      prompt: 'Transcribe visible text.',
      image: { base64: 'aGVsbG8=', mimeType: 'image/gif' }
    })
  });

  assert.equal(response.statusCode, 400);
  assert.equal(JSON.parse(response.body).code, 'invalid_image');
});
