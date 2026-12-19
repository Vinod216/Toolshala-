import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const source = readFileSync(new URL('script.js', root), 'utf8');
const data = readFileSync(new URL('data/content.js', root), 'utf8');
const links = (html) => [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(([, href]) => href);

function renderCatalog(origin) {
  const selectors = { toolsGrid: { innerHTML: '' }, featuredToolsGrid: { innerHTML: '' } };
  const footer = { innerHTML: '' };
  const form = { replacement: null, closest: () => footer, replaceWith(node) { this.replacement = node; }, querySelector: () => null };
  const add = () => {};
  const window = { location: new URL('tools.html', origin), addEventListener: add, history: { replaceState: add } };
  const document = {
    readyState: 'loading',
    currentScript: { src: new URL('script.js', origin).href, hasAttribute: () => false },
    body: { appendChild: add, getAttribute: () => null },
    head: { appendChild: add },
    addEventListener(name, handler) { if (name === 'DOMContentLoaded') this.start = handler; },
    createElement: () => ({ setAttribute: add }),
    getElementById: (id) => selectors[id] || null,
    querySelector: () => null,
    querySelectorAll(selector) {
      if (selector === 'footer:not([data-compact])') return [footer];
      if (selector === 'form[data-newsletter-form], footer form[data-demo-submit]') return [form];
      return [];
    }
  };
  const ctx = vm.createContext({ document, window, URL, URLSearchParams, console });
  vm.runInContext(data, ctx);
  vm.runInContext(source, ctx);
  document.start();
  return { ...selectors, footer, form };
}

for (const origin of ['https://example.github.io/Toolshala-/', 'https://toolshala.in/']) {
  test(`all 58 cards, 8 featured CTAs and Tools footer resolve on ${origin}`, () => {
    const { toolsGrid, featuredToolsGrid, footer, form } = renderCatalog(origin);
    assert.equal(toolsGrid.innerHTML.match(/<article\b/g).length, 58);
    assert.equal(featuredToolsGrid.innerHTML.match(/<article\b/g).length, 8);
    const base = new URL(origin);
    for (const href of [...links(toolsGrid.innerHTML), ...links(featuredToolsGrid.innerHTML), ...links(footer.innerHTML)]) {
      const resolved = new URL(href, new URL('tools.html', origin));
      if (resolved.origin !== base.origin) continue;
      assert.ok(resolved.pathname.startsWith(base.pathname), href);
      const path = resolved.pathname.slice(base.pathname.length) || 'index.html';
      assert.doesNotMatch(path, /^Toolshala-\//, href);
      assert.ok(existsSync(new URL(path, root)), href);
    }
    if (base.hostname.endsWith('.github.io')) {
      assert.equal(form.replacement?.href, 'https://toolshala.in/#footer-newsletter-email');
    } else {
      assert.equal(form.replacement, null);
    }
  });
}
