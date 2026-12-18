import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const root = new URL('../mock-test/teaching-exams/', import.meta.url);
const origin = 'https://toolshala.in/mock-test/teaching-exams/';

test('BSTC and PTET expose practice links in the source HTML and preferred canonical URLs', () => {
  for (const [track, pilot] of [['bstc', 'bstc-mock-test-1'], ['ptet', 'ptet-mock-test-10']]) {
    const hub = fs.readFileSync(new URL(track + '.html', root), 'utf8');
    const grid = hub.match(/<div id="teaching-exam-mocks"[^>]*>([\s\S]*?)<\/div>/)[1];
    const links = [...grid.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(([, href]) => href);
    assert.deepEqual(links, Array.from({ length: 10 }, (_, n) =>
      `/mock-test/teaching-exams/${track}-mock-test-${n + 1}.html`));
    for (const href of links) {
      assert.ok(fs.existsSync(new URL(href.split('/').pop(), root)), href);
    }
    for (const name of [track, pilot]) {
      const html = fs.readFileSync(new URL(name + '.html', root), 'utf8');
      const canonicals = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(([, url]) => url);
      assert.deepEqual(canonicals, [`${origin}${name}.html`]);
    }
  }
});
