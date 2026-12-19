import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8');
const text = html => html.replace(/<[^>]+>/g, '').replaceAll('&amp;', '&').trim();
const bodyOf = html => html.match(/<main\b[\s\S]+?<\/main>/)[0];

test('homepage FAQ schema matches all eight visible questions and answers', () => {
  const home = read('index.html');
  const schema = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/g)]
    .map(([, json]) => JSON.parse(json)).find(data => data['@type'] === 'FAQPage');
  const section = home.match(/<section\b[^>]*id="home-faq"[^>]*>([\s\S]*?)<\/section>/)[1];
  const visible = [...section.matchAll(/<summary>(.*?)<\/summary>\s*<p>(.*?)<\/p>/g)]
    .map(([, q, a]) => [text(q), text(a)]);
  assert.equal(visible.length, 8);
  assert.deepEqual(schema.mainEntity.map(q => [q.name, q.acceptedAnswer.text]), visible);
  assert.match(section, /\.\/mock-test\/teaching-exams\/ctet\.html/);
});

test('information pages have valid local links and one canonical each', () => {
  for (const name of ['about', 'privacy', 'disclaimer']) {
    const html = read(`${name}.html`);
    assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m => m[1]),
      [`https://toolshala.in/${name}.html`]);
    const main = bodyOf(html);
    for (const [, href] of main.matchAll(/<a\b[^>]*?\shref="(\.\/[^"#]+)"/g)) {
      assert.ok(fs.existsSync(new URL(href, root)), href);
    }
    for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/g)) JSON.parse(json);
  }
  const disclaimer = bodyOf(read('disclaimer.html'));
  assert.match(disclaimer, /As an Amazon Associate I earn from qualifying purchases\./);
  assert.match(disclaimer, /official answer key/);
  const privacy = bodyOf(read('privacy.html'));
  assert.match(privacy, /Supabase/);
  assert.match(privacy, /mailto:toolshala@gmail\.com/);
});
