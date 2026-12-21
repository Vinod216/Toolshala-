import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { test } from 'node:test';
import { build } from '../scripts/prepare-site.mjs';

const controllerSource = fs.readFileSync(new URL('../data/mock-test-controls.js', import.meta.url), 'utf8');

test('Netlify adds controls to every existing timed mock, even without a sitemap entry', t => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'toolshala-mock-controls-'));
  t.after(() => fs.rmSync(output, { recursive: true, force: true }));
  build(output);
  const mockDir = path.join(output, 'mock-test');
  const sitemap = fs.readFileSync(path.join(output, 'sitemap.xml'), 'utf8');
  let papers = 0;
  let unlisted = 0;
  for (const file of fs.readdirSync(mockDir, { recursive: true })) {
    if (!file.endsWith('.html')) continue;
    const html = fs.readFileSync(path.join(mockDir, file), 'utf8');
    if (!/-mock-test-\d+\.html$/.test(file) && !html.includes('id="submit-btn"')) {
      assert.doesNotMatch(html, /id="mock-submit-dialog"/, file);
      continue;
    }
    papers++;
    if (!sitemap.includes('/mock-test/' + file + '</loc>')) unlisted++;
    for (const id of ['pause-mock', 'mark-mock-question', 'mock-submit-dialog']) {
      assert.equal(html.split(`id="${id}"`).length, 2, file);
    }
    assert.match(html, /submitBtn\.addEventListener\('click',mockControls\.requestSubmit\)/, file);
    const [, src] = html.match(/<script src="([^"]+mock-test-controls\.js)"><\/script>/) || [];
    assert.ok(src && fs.existsSync(path.resolve(mockDir, path.dirname(file), src)), file);
    const engine = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
      .find(([, code]) => code.includes('function submitTest'));
    assert.ok(engine, file);
    assert.doesNotThrow(() => new vm.Script(engine[1], { filename: file }));
  }
  assert.ok(papers > 200);
  assert.ok(unlisted > 0);
});

function mockSession() {
  const nodes = new Map();
  const clock = new Map();
  let now = 0;
  let intervalId = 0;
  let submits = 0;
  function element() {
    return {
      textContent: '',
      children: [],
      attributes: new Map(),
      listeners: new Map(),
      dataset: {},
      open: false,
      disabled: false,
      addEventListener(type, fn) { this.listeners.set(type, fn); },
      click() { if (!this.disabled) this.listeners.get('click')?.(); },
      setAttribute(name, value) { this.attributes.set(name, value); },
      append(child) { this.children.push(child); },
      querySelectorAll() { return this.children; },
      showModal() { this.open = true; },
      close() { this.open = false; }
    };
  }
  function node(id) {
    if (!nodes.has(id)) nodes.set(id, element());
    return nodes.get(id);
  }
  const window = {};
  vm.runInNewContext(controllerSource, {
    window, document: { getElementById: node, createElement: element },
    performance: { now: () => now },
    setInterval: fn => (clock.set(++intervalId, fn), intervalId),
    clearInterval: id => clock.delete(id)
  });
  const state = { current: 0, remaining: 3 };
  const controls = window.ToolShalaMockControls({
    state, formatTime: String, submit: () => { if (controls.finish()) submits++; },
    attempted: () => 1, total: () => 4,
    renderPalette() {
      const tile = element();
      tile.dataset.idx = '0';
      tile.textContent = '1';
      node('palette').children = [tile];
      controls.syncPalette();
    }
  });
  return {
    node, state, controls, submits: () => submits,
    advance(ms) { now += ms; for (const fn of clock.values()) fn(); }
  };
}

test('pause preserves fractional time, blocks answer changes and resumes the same countdown', () => {
  const { node, controls, advance, submits } = mockSession();
  controls.start();
  advance(1750);
  node('pause-mock').click();
  assert.equal(node('timer').textContent, 'Time Left: 2 (Paused)');
  assert.equal(node('options').inert, true);
  assert.equal(node('submit-btn').disabled, true);
  advance(60000);
  assert.equal(node('timer').textContent, 'Time Left: 2 (Paused)');
  assert.equal(submits(), 0);
  node('pause-mock').click();
  assert.equal(node('options').inert, false);
  advance(1249);
  assert.equal(submits(), 0);
  advance(1);
  assert.equal(submits(), 1);
});

test('review markers survive navigation, cancel keeps the test open, and confirm submits once', () => {
  const { node, state, controls, submits } = mockSession();
  controls.start();
  node('mark-mock-question').click();
  assert.equal(node('mark-mock-question').attributes.get('aria-pressed'), 'true');
  assert.equal(node('palette').children[0].attributes.get('aria-label'), 'Question 1, marked for review');
  state.current = 1;
  controls.syncQuestion();
  assert.equal(node('mark-mock-question').attributes.get('aria-pressed'), 'false');
  state.current = 0;
  controls.syncQuestion();
  assert.equal(node('mark-mock-question').attributes.get('aria-pressed'), 'true');
  node('mark-mock-question').click();
  assert.equal(node('palette').children[0].children.length, 0);
  node('mark-mock-question').click();
  controls.requestSubmit();
  assert.equal(node('mock-submit-summary').textContent, 'Answered: 1 of 4. Unanswered: 3. Marked for review: 1.');
  node('mock-submit-cancel').click();
  assert.equal(node('mock-submit-dialog').open, false);
  assert.equal(submits(), 0);
  controls.requestSubmit();
  node('mock-submit-confirm').click();
  node('mock-submit-confirm').click();
  assert.equal(submits(), 1);
});

test('time expiry still auto-submits with a confirmation open', () => {
  const { node, controls, advance, submits } = mockSession();
  controls.start();
  controls.requestSubmit();
  assert.equal(node('mock-submit-dialog').open, true);
  advance(3000);
  assert.equal(node('mock-submit-dialog').open, false);
  assert.equal(node('timer').textContent, 'Time Left: 0');
  assert.equal(submits(), 1);
});
