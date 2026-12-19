// The platform's site-wide microphone denial stays in force everywhere else.
// Modify the downstream Response rather than stacking overlapping header rules.
export default async (request, context) => {
  const response = await context.next();
  const isHtmlDocument = response.status === 200
    && /^text\/html\b/i.test(response.headers.get('Content-Type') || '');
  // A 304 for the same document updates cached headers without sending HTML.
  if (!['/transcription-tool', '/transcription-tool.html'].includes(new URL(request.url).pathname)
      || !['GET', 'HEAD'].includes(request.method)
      || (!isHtmlDocument && response.status !== 304)) {
    return response;
  }

  const headers = new Headers(response.headers);
  headers.set('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};
