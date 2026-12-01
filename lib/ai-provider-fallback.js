const PROVIDER_TIMEOUT_MS = 12_000;

const getEnv = (name, fallback = '') => String(process.env[name] || '').trim() || fallback;

const getProviderConfig = (mode) => {
  const isVision = mode === 'vision';
  return [
    {
      name: 'gemini',
      apiKey: getEnv('GEMINI_API_KEY'),
      model: getEnv('GEMINI_MODEL', 'gemini-2.5-flash'),
      endpoint: (apiKey, model) =>
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`
    },
    {
      name: 'cloudflare',
      apiKey: getEnv('CLOUDFLARE_API_TOKEN'),
      accountId: getEnv('CLOUDFLARE_ACCOUNT_ID'),
      model: getEnv('CLOUDFLARE_MODEL', '@cf/meta/llama-3.1-8b-instruct'),
      endpoint: (_apiKey, model, accountId) =>
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`
    },
    {
      name: 'nvidia',
      apiKey: getEnv('NVIDIA_API_KEY'),
      model: getEnv('NVIDIA_MODEL', isVision
        ? 'nvidia/nemotron-3.5-super-vl-120b-a12b'
        : 'nvidia/nemotron-3.5-bolt-e4b'),
      endpoint: () => 'https://integrate.api.nvidia.com/v1/chat/completions'
    }
  ];
};

const getProviderRequest = (provider, { prompt, systemPrompt, image, jsonMode }) => {
  if (provider.name === 'gemini') {
    const parts = [{ text: prompt }];
    if (image) {
      parts.push({
        inlineData: {
          mimeType: image.mimeType,
          data: image.base64
        }
      });
    }
    return {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.7,
          ...(jsonMode ? { responseMimeType: 'application/json' } : {})
        }
      })
    };
  }

  if (provider.name === 'cloudflare') {
    const userMessage = { role: 'user', content: prompt };
    if (image) userMessage.images = [image.base64];
    return {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: systemPrompt },
          userMessage
        ],
        max_tokens: 4096,
        temperature: 0.7
      })
    };
  }

  const userContent = image
    ? [
      { type: 'text', text: prompt },
      { type: 'image_url', image_url: { url: `data:${image.mimeType};base64,${image.base64}` } }
    ]
    : prompt;
  return {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${provider.apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: provider.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ],
      temperature: 0.7,
      max_tokens: 4096,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {})
    })
  };
};

const extractProviderText = (provider, payload) => {
  if (provider.name === 'gemini') {
    return (payload?.candidates?.[0]?.content?.parts || [])
      .map((part) => part?.text || '')
      .join('')
      .trim();
  }

  if (provider.name === 'cloudflare') {
    const response = payload?.result?.response ?? payload?.result?.output_text ?? payload?.result;
    return typeof response === 'string' ? response.trim() : '';
  }

  const content = payload?.choices?.[0]?.message?.content || payload?.choices?.[0]?.text || '';
  if (Array.isArray(content)) {
    return content.map((part) => part?.text || '').join('').trim();
  }
  return String(content).trim();
};

export const generateWithFallback = async ({ prompt, systemPrompt, image = null, jsonMode = false, mode = 'text' }) => {
  const providers = getProviderConfig(mode);
  let configuredProviderCount = 0;

  for (const provider of providers) {
    const isConfigured = provider.name === 'cloudflare'
      ? Boolean(provider.accountId && provider.apiKey)
      : Boolean(provider.apiKey);

    if (!isConfigured) {
      console.error('[ai-provider] Provider skipped because required environment variables are missing.', {
        provider: provider.name,
        requiredEnv: provider.name === 'cloudflare'
          ? ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN']
          : [provider.name === 'gemini' ? 'GEMINI_API_KEY' : 'NVIDIA_API_KEY']
      });
      continue;
    }

    configuredProviderCount += 1;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
    try {
      const request = getProviderRequest(provider, { prompt, systemPrompt, image, jsonMode });
      const response = await fetch(provider.endpoint(provider.apiKey, provider.model, provider.accountId), {
        ...request,
        signal: controller.signal
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(
          payload?.error?.message
          || payload?.errors?.[0]?.message
          || `${provider.name} returned HTTP ${response.status}.`
        );
        error.providerStatus = response.status;
        throw error;
      }

      const text = extractProviderText(provider, payload);
      if (!text) throw new Error(`${provider.name} returned an empty response.`);
      return { text, provider: provider.name };
    } catch (error) {
      const timedOut = error?.name === 'AbortError';
      console.error('[ai-provider] Provider request failed; trying the next provider.', {
        provider: provider.name,
        model: provider.model,
        status: error?.providerStatus,
        timedOut,
        message: error?.message || 'Unknown provider error.'
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  const error = new Error(configuredProviderCount
    ? 'All configured AI providers are unavailable.'
    : 'No AI providers are configured.');
  error.statusCode = configuredProviderCount ? 503 : 500;
  error.code = configuredProviderCount ? 'provider_unavailable' : 'provider_config_missing';
  throw error;
};
