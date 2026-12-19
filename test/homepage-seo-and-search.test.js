import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = name => fs.readFileSync(new URL(name, root), 'utf8');

test('homepage uses a single canonical, descriptive H1, crawlable FAQ and project-relative links', () => {
  const html = read('index.html');
  assert.equal([...html.matchAll(/<h1\b/g)].length, 1);
  assert.match(html, /<h1[^>]*>Free Mock Tests/);
  assert.deepEqual([...html.matchAll(/rel="canonical" href="([^"]+)"/g)].map(m => m[1]), ['https://toolshala.in/']);
  assert.match(html, /href="#main-content">Skip to content/);
  assert.match(html, /aria-controls="mobile-menu-panel" aria-expanded="false"/);
  const faq = html.match(/<section class="home-faq"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.equal([...faq.matchAll(/<details>\s*<summary>[^<]+<\/summary>\s*<p>/g)].length, 5);
  assert.match(html, /<footer[\s\S]*href="#faq">FAQs<\/a>/);
  for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const target = match[1];
    if (/^(?:https?:|#)/.test(target)) continue;
    assert.doesNotMatch(target, /^\//);
    assert.ok(fs.existsSync(new URL(target, root)), target);
  }
  const data = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/g)].map(m => JSON.parse(m[1]));
  assert.deepEqual(data.map(x => x['@type']).sort(), ['Organization', 'WebSite']);
  assert.equal(data.find(x => x['@type'] === 'WebSite').publisher['@id'], data.find(x => x['@type'] === 'Organization')['@id']);
});

for (const base of ['https://toolshala.in/', 'https://example.github.io/Toolshala-/']) {
  test(`homepage search loads the directory and preserves links at ${base}`, async t => {
    const element = () => ({ events: {}, hidden: true, children: [], append(n) { this.children.push(n); }, replaceChildren() { this.children = []; }, addEventListener(k, f) { this.events[k] = f; } });
    const input = element(), box = element(), button = element(), panel = element(), list = element(), status = element();
    panel.querySelector = s => s === 'ul' ? list : status;
    const nodes = { '.lookup': box, '#home-search': input, '#clear-search': button, '#home-results': panel };
    const first = new URL('mock-test/teaching-exams/ctet.html', base);
    t.mock.method(globalThis, 'fetch', async url => {
      assert.equal(url.href, new URL('search-index.json', base).href);
      return { ok: true, json: async () => [['/mock-test/central-govt-exams/ssc-cgl.html', 'SSC CGL']] };
    });
    globalThis.document = {
      activeElement: input, ...element(), querySelector: q => nodes[q], createElement: element,
      querySelectorAll: () => [{ pathname: first.pathname, hash: '', textContent: 'CTET', dataset: { keywords: 'सीटेट' } }]
    };
    t.after(() => { delete globalThis.document; });
    const moduleSource = read('home.js').replace('import.meta.url', JSON.stringify(new URL('home.js', base).href));
    await import('data:text/javascript,' + encodeURIComponent(moduleSource));
    input.value = 'CTET';
    input.events.input();
    assert.equal(list.children[0].children[0].href, first.href);
    input.value = 'SSC CGL';
    input.events.focus();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(list.children[0].children[0].href, new URL('mock-test/central-govt-exams/ssc-cgl.html', base).href);
    assert.equal(fetch.mock.callCount(), 1);
  });
}
