import { generateWithFallback } from '../lib/ai-provider-fallback.js';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

const clean = (value = '') => String(value).trim();

const parseImagePayload = (imageBase64 = '') => {
  const value = clean(imageBase64);
  const match = value.match(/^data:([^;]+);base64,(.+)$/i);
  if (match) return { mimeType: match[1].toLowerCase(), base64: match[2] };
  return { mimeType: '', base64: value };
};

const parseModelJson = (rawContent = '') => {
  try {
    return JSON.parse(rawContent);
  } catch {
    return null;
  }
};

const buildUserContent = ({ topic, contentType, tone, keywords, image }) => {
  return [
    'Generate Instagram caption options in structured JSON.',
    `Topic/Text Input: ${topic}`,
    `Content Type: ${contentType}`,
    `Tone: ${tone}`,
    `Optional Keywords: ${keywords || 'Not provided'}`,
    image ? 'Uploaded Image: Analyze the attached image before writing captions.' : 'Uploaded Image: Not provided. Use only the text inputs.',
    'Rules:',
    '- Always return visualAnalysis as 1-3 concise sentences. If no image is provided, briefly say that captions are based on text inputs only.',
    '- When an image is provided, infer mood, objects, setting, style, vibe, composition, colors, and likely context. Do not claim identities, private attributes, or unsupported facts.',
    '- Return exactly 5 caption options.',
    '- Caption styles must be diverse in this order: catchy, minimal, playful, aesthetic, CTA-style.',
    '- Keep captions short, natural, engaging, Instagram-friendly, and matched to the requested tone/content type.',
    '- Reflect the image analysis in the captions when image context is available.',
    '- Include optional hashtag suggestions (0-5 per caption).',
    '- Exactly one caption must have bestPick=true; all others false.'
  ].join('\n');
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const body = req.body || {};
  const topic = clean(body.topic);
  const contentType = clean(body.contentType);
  const tone = clean(body.tone);
  const keywords = clean(body.keywords);
  const { mimeType: dataUrlMimeType, base64 } = parseImagePayload(body.imageBase64 || body.imageData || '');
  const mimeType = clean(body.mimeType || dataUrlMimeType).toLowerCase();
  let image = null;

  if (!topic || !contentType || !tone) {
    return res.status(400).json({
      error: 'topic, contentType, and tone are required.'
    });
  }

  if (base64 || mimeType) {
    if (!base64) return res.status(400).json({ error: 'Image data is required when uploading an image.' });
    if (!ALLOWED_MIME_TYPES.has(mimeType)) return res.status(400).json({ error: 'Unsupported image type. Please upload a JPEG, PNG, or WEBP image.' });

    const normalizedBase64 = base64.replace(/\s/g, '');
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(normalizedBase64) || normalizedBase64.length % 4 !== 0) {
      return res.status(400).json({ error: 'Invalid image data. Please upload the image again.' });
    }
    if (Buffer.from(normalizedBase64, 'base64').length > MAX_IMAGE_BYTES) {
      return res.status(413).json({ error: 'Image is too large. Please upload an image up to 4 MB.' });
    }
    image = { mimeType, base64: normalizedBase64 };
  }

  try {
    const generation = await generateWithFallback({
      prompt: buildUserContent({ topic, contentType, tone, keywords, image }),
      systemPrompt: [
        'You are a social media caption strategist for creators, students, and personal brands.',
        'You can analyze images for social-media context when one is provided.',
        'Generate natural, engaging, platform-ready Instagram captions in clean English.',
        'Mix lengths and styles across options and include emojis only when they fit naturally.',
        'Return exactly valid JSON matching the requested schema.'
      ].join(' '),
      image,
      jsonMode: true,
      mode: image ? 'vision' : 'text'
    });
    const parsed = parseModelJson(generation.text);

    if (!parsed || !Array.isArray(parsed?.captions) || parsed.captions.length !== 5) {
      return res.status(502).json({ error: 'Model response was not valid structured JSON.' });
    }

    const normalized = parsed.captions
      .map((entry, index) => ({
        text: clean(entry?.text),
        style: clean(entry?.style) || ['Catchy', 'Minimal', 'Playful', 'Aesthetic', 'CTA-style'][index] || 'General',
        bestPick: Boolean(entry?.bestPick),
        hashtags: Array.isArray(entry?.hashtags)
          ? entry.hashtags.map((tag) => clean(tag)).filter(Boolean).slice(0, 5)
          : []
      }))
      .filter((entry) => entry.text);

    if (normalized.length !== 5) {
      return res.status(502).json({ error: 'Caption response was incomplete.' });
    }

    const hasBestPick = normalized.some((entry) => entry.bestPick);
    if (!hasBestPick) {
      normalized[0].bestPick = true;
    }

    return res.status(200).json({ visualAnalysis: clean(parsed.visualAnalysis), captions: normalized });
  } catch (error) {
    if (error?.code === 'provider_config_missing') {
      return res.status(500).json({ error: 'Instagram Caption Generator is not configured.' });
    }
    return res.status(error?.statusCode || 503).json({
      error: 'Unable to generate captions at the moment. Please try again.'
    });
  }
}
