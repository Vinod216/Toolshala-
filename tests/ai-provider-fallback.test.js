import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { generateWithFallback } from '../lib/ai-provider-fallback.js';
import { handler as generateHandler } from '../netlify/functions/generate.js';
import { handler as netlifyCaptionHandler } from '../netlify/functions/generate-instagram-caption.js';

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;

const jsonResponse = (status, payload) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => payload
});

beforeEach(() => {
  process.env = { ...originalEnv };
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_MODEL;
  delete process.env.CLOUDFLARE_ACCOUNT_ID;
  delete process.env.CLOUDFLARE_API_TOKEN;
  delete process.env.CLOUDFLARE_MODEL;
  delete process.env.NVIDIA_API_KEY;
  delete process.env.NVIDIA_MODEL;
});

afterEach(() => {
  process.env = { ...originalEnv };
  globalThis.fetch = originalFetch;
});

test('text generation returns the stable { text } response from Gemini', async () => {
  process.env.GEMINI_API_KEY = 'gemini-test-key';
  globalThis.fetch = async (url, options) => {
    assert.match(url, /models\/gemini-2\.5-flash:generateContent\?key=gemini-test-key$/);
    assert.equal(JSON.parse(options.body).contents[0].parts[0].text, 'Write a short greeting.');
    return jsonResponse(200, {
      candidates: [{ content: { parts: [{ text: 'Hello there.' }] } }]
    });
  };

  const response = await generateHandler({
    httpMethod: 'POST',
    body: JSON.stringify({ prompt: 'Write a short greeting.' })
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(JSON.parse(response.body), { text: 'Hello there.' });
});

test('Netlify caption handler returns five captions in the established response shape', async () => {
  process.env.GEMINI_API_KEY = 'gemini-test-key';
  const captions = Array.from({ length: 5 }, (_, index) => ({
    text: `Caption ${index + 1}`,
    style: 'Catchy',
    bestPick: index === 0,
    hashtags: []
  }));
  globalThis.fetch = async () => jsonResponse(200, {
    candidates: [{
      content: {
        parts: [{
          text: JSON.stringify({ visualAnalysis: 'Text-based captions.', captions })
        }]
      }
    }]
  });

  const response = await netlifyCaptionHandler({
    httpMethod: 'POST',
    body: JSON.stringify({ topic: 'Travel', contentType: 'Post', tone: 'Casual' })
  });

  assert.equal(response.statusCode, 200);
  const body = JSON.parse(response.body);
  assert.equal(body.visualAnalysis, 'Text-based captions.');
  assert.equal(body.captions.length, 5);
});

test('vision generation falls through Gemini and Cloudflare to NVIDIA in order', async () => {
  process.env.GEMINI_API_KEY = 'gemini-test-key';
  process.env.CLOUDFLARE_ACCOUNT_ID = 'cf-account';
  process.env.CLOUDFLARE_API_TOKEN = 'cf-test-token';
  process.env.NVIDIA_API_KEY = 'nvidia-test-key';
  const calls = [];

  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    if (calls.length === 1) {
      assert.match(url, /models\/gemini-2\.5-flash:generateContent/);
      const payload = JSON.parse(options.body);
      assert.equal(payload.contents[0].parts[1].inlineData.mimeType, 'image/png');
      assert.equal(payload.contents[0].parts[1].inlineData.data, 'YQ==');
      return jsonResponse(429, { error: { message: 'Rate limited.' } });
    }

    if (calls.length === 2) {
      assert.equal(url, 'https://api.cloudflare.com/client/v4/accounts/cf-account/ai/run/@cf/meta/llama-3.1-8b-instruct');
      assert.equal(options.headers.Authorization, 'Bearer cf-test-token');
      assert.deepEqual(JSON.parse(options.body).messages[1].images, ['YQ==']);
      return jsonResponse(503, { errors: [{ message: 'Unavailable.' }] });
    }

    assert.equal(url, 'https://integrate.api.nvidia.com/v1/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer nvidia-test-key');
    const payload = JSON.parse(options.body);
    assert.equal(payload.model, 'nvidia/nemotron-3.5-super-vl-120b-a12b');
    assert.equal(payload.messages[1].content[1].image_url.url, 'data:image/png;base64,YQ==');
    return jsonResponse(200, {
      choices: [{ message: { content: '{"visualAnalysis":"A sample image.","captions":[]}' } }]
    });
  };

  const result = await generateWithFallback({
    prompt: 'Describe the image.',
    systemPrompt: 'Analyze images.',
    image: { mimeType: 'image/png', base64: 'YQ==' },
    jsonMode: true,
    mode: 'vision'
  });

  assert.equal(result.provider, 'nvidia');
  assert.match(result.text, /visualAnalysis/);
  assert.equal(calls.length, 3);
});
