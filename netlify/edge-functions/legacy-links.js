// Static redirects forward the full query by default. Remove the routing ID,
// keeping campaign parameters intact. The build also emits static fallbacks.
import legacy from '../legacy-targets.js';

export const config = {
  path: ['/guide', '/guide.html', '/tool', '/tool.html', '/mock-test/exam', '/mock-test/exam.html']
};

export default function redirectLegacy(request) {
  const url = new URL(request.url);
  const page = url.pathname.replace(/\/$/, '').replace(/\.html$/, '');
  const route = legacy[page];
  if (!route) return;
  const value = url.searchParams.get(route.param);
  if (!value || !Object.hasOwn(route.targets, value)) return;
  url.searchParams.delete(route.param);
  return new Response(null, {
    status: 301,
    headers: { Location: route.targets[value] + url.search }
  });
}
