import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const shared = read('script.js');
const categories = read('data/mock-test-categories.js');
const rootPath = new URL('../', import.meta.url);
const renderers = Object.fromEntries(['teaching-exams', 'rajasthan-govt-exams'].map((category) =>
  [category, read(`mock-test/${category}/question-content-renderer.js`)]));
const pagesOrigin = 'https://example.github.io/Toolshala-/';
const appOrigin = 'https://toolshala.in/';
const sourcePaths = ['mock-test.html',
  ...readdirSync(new URL('mock-test/', rootPath), { recursive: true })
    .filter((file) => file.endsWith('.html')).map((file) => `mock-test/${file}`)];

function renderFooter(file, origin, { locationPath = file, content = read(file) } = {}) {
  const events = [];
  const footers = [...content.matchAll(/<footer\b([^>]*)>/gi)].map((match) => ({
    tagName: 'FOOTER',
    compact: match[1].includes('data-compact'),
    innerHTML: ''
  }));
  const bodyAttributes = Object.fromEntries([...content.match(/<body\b([^>]*)>/i)[1]
    .matchAll(/([\w-]+)="([^"]*)"/g)].map((match) => [match[1], match[2]]));
  const scripts = [...content.matchAll(/<script\b[^>]*\bsrc="([^"]*)"/g)].map(([, src]) => ({
    src: new URL(src, new URL(locationPath, origin)).href,
    hasAttribute: () => false
  }));
  const location = new URL(locationPath, origin);
  const isRegularScaffold = scripts.some((script) => script.src === new URL('script.js', origin).href);
  const appendedScripts = [];
  const yearNodes = [{ textContent: '' }];
  const classList = { add() {}, remove() {}, toggle() {} };
  const nav = { classList, innerHTML: 'original header', querySelector: () => null };
  const element = (tag) => ({
    tagName: tag.toUpperCase(),
    attrs: {},
    classList,
    innerHTML: '',
    setAttribute(name, value) { this.attrs[name] = value; },
    hasAttribute(name) { return name in this.attrs; },
    appendChild() {}
  });
  const document = {
    scripts,
    readState: 'loading',
    get readyState() { return this.readState; },
    head: { appendChild(node) {
      if (node.tagName !== 'SCRIPT') return;
      scripts.push(node);
      appendedScripts.push(node);
      document.currentScript = node;
      vm.runInContext(shared, context);
    } },
    body: {
      getAttribute: (name) => bodyAttributes[name] ?? null,
      appendChild(node) { if (node.tagName === 'FOOTER') footers.push(node); }
    },
    createElement: element,
    addEventListener(name, callback) { if (name === 'DOMContentLoaded') events.push(callback); },
    getElementById: () => null,
    querySelector(selector) {
      if (selector === 'footer') return footers[0] ?? null;
      if (selector === '.top-nav') return nav;
      return null;
    },
    querySelectorAll(selector) {
      if (selector === 'footer:not([data-compact])') return footers.filter((footer) => !footer.compact);
      if (selector === '[data-year]') return yearNodes;
      return [];
    }
  };
  const context = vm.createContext({ document, window: { location, addEventListener() {} },
    URL, URLSearchParams, console, setTimeout, clearTimeout });
  for (const script of scripts.slice()) {
    const path = new URL(script.src).pathname;
    document.currentScript = script;
    if (path.endsWith('/data/mock-test-categories.js')) vm.runInContext(categories, context);
    if (path.endsWith('/question-content-renderer.js')) vm.runInContext(renderers[file.split('/')[1]], context);
    if (script.src === new URL('script.js', origin).href) vm.runInContext(shared, context);
  }
  document.currentScript = null;
  document.readState = 'interactive';
  events.slice().forEach((handler) => handler());
  return { html: footers.map((footer) => footer.innerHTML).join(''), count: footers.length,
    year: yearNodes[0].textContent, nav: nav.innerHTML, isRegularScaffold, appendedScripts };
}

test('all mock-test entry points render one footer with valid internal paths on both hosts', () => {
  assert.ok(sourcePaths.length >= 357);
  for (const origin of [pagesOrigin, appOrigin]) {
    const base = new URL(origin);
    for (const file of sourcePaths) {
      const { html, count, year } = renderFooter(file, origin);
      assert.equal(count, 1, file);
      assert.match(html, /Quick Links/, file);
      assert.equal(year, String(new Date().getFullYear()), file);
      const internal = [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)]
        .map(([, href]) => new URL(href, new URL(file, origin)))
        .filter((url) => url.origin === base.origin);
      assert.ok(internal.length >= 10, file);
      for (const link of internal) {
        assert.ok(link.pathname.startsWith(base.pathname), `${file}: ${link.href}`);
        const target = link.pathname.slice(base.pathname.length) || 'index.html';
        assert.doesNotMatch(target, /^Toolshala-\//, `${file}: ${link.href}`);
        assert.ok(existsSync(new URL(target, rootPath)), `${file}: missing destination ${link.href}`);
      }
    }
  }
});

test('syllabus and paper footers use their actual category even without category data', () => {
  assert.match(renderFooter('mock-test/rajasthan-govt-exams/lab-assistant-syllabus.html', pagesOrigin).html,
    /Rajasthan (?:Govt )?Exam(?:s)? Links/);
  assert.doesNotMatch(renderFooter('mock-test/rajasthan-govt-exams/lab-assistant-syllabus.html', pagesOrigin).html,
    /Teaching Exam Links/);
  assert.match(renderFooter('mock-test/teaching-exams/ctet-syllabus.html', pagesOrigin).html,
    /Teaching Exam Links/);
});

test('numbered runners keep their own header and load only the shared footer, including pretty URLs', () => {
  for (const file of ['mock-test/rajasthan-govt-exams/vdo-mock-test-1.html',
    'mock-test/teaching-exams/reet-mock-test-1.html']) {
    const result = renderFooter(file, appOrigin, { locationPath: file.replace(/\.html$/, '') });
    assert.equal(result.nav, 'original header');
    assert.equal(result.isRegularScaffold, false);
    assert.equal(result.appendedScripts.length, 1);
    assert.equal(result.appendedScripts[0].src, new URL('script.js', appOrigin).href);
    assert.ok(result.appendedScripts[0].hasAttribute('data-toolshala-footer-only'));
    assert.match(result.html, /<form[^>]*data-newsletter-form/);
  }
  const result = renderFooter('mock-test/teaching-exams/reet-practice-cdp.html', pagesOrigin);
  assert.equal(result.appendedScripts.length, 0);
  assert.match(result.html, /https:\/\/toolshala\.in\/#footer-newsletter-email/);
  assert.doesNotMatch(result.html, /<form[^>]*data-newsletter-form/);
});
