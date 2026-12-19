import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

test('CTET links to the two approved affiliate books without replacing free mocks', () => {
  const path = new URL('../mock-test/teaching-exams/ctet.html', import.meta.url);
  const html = fs.readFileSync(path, 'utf8');
  const section = html.match(/<section\b[^>]*id="ctet-paper-1-books"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  const links = [...section.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>/g)];
  assert.equal(links.length, 2);
  assert.ok(section.indexOf('As an Amazon Associate I earn from qualifying purchases.') < links[0].index);
  for (const [i, [anchor, href]] of links.entries()) {
    const url = new URL(href.replaceAll('&amp;', '&'));
    assert.equal(url.origin, 'https://www.amazon.in');
    assert.match(url.pathname, new RegExp('/dp/' + ['9378161766', '9374677776'][i] + '$'));
    assert.equal(url.searchParams.get('tag'), 'toolshala-21');
    assert.equal(url.searchParams.get('linkId'), ['9aa574205f104335eeca465a2208a32e', '3c3c5cdf342b838e9fb0bfbb91d14e57'][i]);
    assert.match(anchor, /\brel="sponsored"/);
  }
  for (let n = 1; n <= 10; n++) assert.ok(html.includes(`href="./ctet-mock-test-${n}.html"`));
});
