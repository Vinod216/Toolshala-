import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';
const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const source = read('tools-engine.js');
const engine = source.replace('  initToolDetailPage();', '  window.check = { initToolDetailPage, renderOutput, setupPhotoToTextTool, resolveToolSiteLink, generateResult };');

class El {
  nodes = new Map(); children = []; events = {}; classes = new Set(); dataset = {}; textContent = ''; value = '';
  classList = { add: (k) => this.classes.add(k), remove: (k) => this.classes.delete(k), toggle: (k, f) => f ? this.classes.add(k) : this.classes.delete(k) };
  querySelector(k) { if (!this.nodes.has(k)) this.nodes.set(k, new El()); return this.nodes.get(k); }
  appendChild(n) { this.children.push(n); }
  replaceChildren(...nodes) { this.children = nodes; }
  replaceWith(n) { this.replacement = n; }
  addEventListener(k, f) { this.events[k] = f; }
  setAttribute() {}
  removeAttribute() {}
  closest() { return null; }
}
const flat = (e) => [e, ...e.children.flatMap(flat)];
function page(address, id, result) {
  const location = new URL(address);
  const root = new El();
  const body = new El();
  if (id) body.dataset.toolId = id;
  const base = location.hostname.endsWith('.github.io') ? '/Toolshala-/' : '/';
  const document = {
    body, head: new El(), currentScript: { src: location.origin + base + 'tools-engine.js' },
    createElement: () => new El(), querySelector: (k) => k === '[data-tool-detail]' ? root : new El()
  };
  const requests = [];
  let printed = 0;
  const ctx = createContext({
    location, document, URL, URLSearchParams, navigator: {}, addEventListener() {},
    print() { printed++; },
    fetch: async (...args) => {
      requests.push(args);
      assert.ok(result, 'No network call expected');
      return { ok: true, json: async () => result };
    }
  });
  ctx.window = ctx;
  for (const file of ['data/content.js', 'data/tool-definitions.js', 'toolshala-ai-provider.js']) runInContext(read(file), ctx);
  runInContext(engine, ctx);
  return { ctx, root, requests, printed: () => printed };
}

test('nested and legacy GitHub tools hand off without collecting or transferring input', () => {
  for (const [path, id] of [
    ['tools/study-timetable-generator.html?private=example', 'study-timetable-generator'],
    ['tool.html?tool=study-timetable-generator', undefined]
  ]) {
    const { ctx, root, requests } = page('https://vinod216.github.io/Toolshala-/' + path, id);
    ctx.check.initToolDetailPage();
    const link = root.querySelector('[data-tool-submit]').replacement;
    assert.equal(link.href, 'https://toolshala.in/tools/study-timetable-generator.html');
    assert.equal(link.referrerPolicy, 'no-referrer');
    const form = root.querySelector('[data-tool-form]');
    assert.ok(form.classes.has('hidden'));
    assert.equal(form.children.length, 0);
    let prevented = false;
    form.events.submit({ preventDefault() { prevented = true; } });
    assert.ok(prevented);
    assert.equal(requests.length, 0);
    assert.match(root.querySelector('[data-tool-related-links]').innerHTML, /href="\/Toolshala-\/tools\//);
    assert.equal(ctx.check.resolveToolSiteLink('./text-to-speech.html'), '/Toolshala-/text-to-speech.html');
    assert.equal(ctx.check.resolveToolSiteLink('/Toolshala-/tools/photo-to-text.html'), '/Toolshala-/tools/photo-to-text.html');
  }
});

test('production plain-text output keeps applicable actions and site-root CTAs', async () => {
  const { ctx, requests, printed } = page('https://toolshala.in/tools/study-timetable-generator.html', 'study-timetable-generator', { text: '# Timetable' });
  assert.equal(ctx.check.resolveToolSiteLink('./text-to-speech.html'), '/text-to-speech.html');
  const result = await ctx.check.generateResult('study-timetable-generator', { subjects: 'Mock only' });
  assert.equal(requests.length, 1);
  assert.equal(requests[0][0], '/api/generate');
  const outputNode = new El();
  ctx.check.renderOutput({ outputNode, result, tool: { id: 'study-timetable-generator' } });
  flat(outputNode).find((e) => e.textContent === 'Print Plan').events.click();
  assert.equal(printed(), 1);
  assert.ok(flat(outputNode).find((e) => e.textContent === 'Download All'));
  for (const [id, label, href] of [
    ['ai-career-path-suggestor', 'Explore Career Guides', '/career.html'],
    ['scholarship-recommendation-tool', 'Browse Scholarships', '/opportunities.html']
  ]) {
    const ctaOutput = new El();
    ctx.check.renderOutput({ outputNode: ctaOutput, result, tool: { id } });
    assert.equal(flat(ctaOutput).find((e) => e.textContent === label).href, href);
  }
});
