import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const script = path.join(root, 'scripts/generate-sitemap.mjs');
const origin = 'https://toolshala.in';

test('sitemap lists existing preferred HTML URLs, not shell, duplicate, or noindex URLs', (t) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'toolshala-sitemap-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const add = (file, head = '') => {
    const dest = path.join(cwd, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, `<!doctype html><head>${head}</head><body></body>`);
  };
  const wanted = ['/', '/guides/unique.html', '/tools/unique.html', '/mock-test/exams/unique.html'];
  for (const route of wanted) {
    add(route === '/' ? 'index.html' : route.slice(1), `<link href="${route}" rel="canonical">`);
  }
  for (const file of ['guide.html', 'tool.html', 'mock-test/exam.html', '404.html', '_site/copied.html', 'tests/fixture.html']) add(file);
  add('old.html', '<link href="/tools/unique.html" REL=canonical>');
  add('hidden.html', '<meta content="follow, noindex" name="googlebot">');
  execFileSync(process.execPath, [script], { cwd });
  const xml = fs.readFileSync(path.join(cwd, 'sitemap.xml'), 'utf8');
  assert.deepEqual([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url).sort(),
    wanted.map((route) => origin + route).sort());
});

test('checked-in sitemap includes the canonical of every generated detail page and no query URLs', () => {
  const xml = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);
  const urls = new Set(locs);
  assert.equal(locs.length, urls.size);
  assert.ok(locs.every((url) => !new URL(url).search));
  for (const dir of ['guides', 'tools', 'mock-test/exams']) {
    for (const file of fs.readdirSync(path.join(root, dir))) {
      if (!file.endsWith('.html')) continue;
      const dedicated = dir === 'mock-test/exams' && ['teaching-exams', 'rajasthan-govt-exams']
        .find(folder => fs.existsSync(path.join(root, 'mock-test', folder, file)));
      const source = `${origin}/${dir}/${file}`;
      const preferred = dedicated ? `${origin}/mock-test/${dedicated}/${file}` : source;
      assert.ok(urls.has(preferred), file);
      if (dedicated) assert.ok(!urls.has(source), file);
      assert.ok(fs.readFileSync(path.join(root, dir, file), 'utf8').includes(`rel="canonical" href="${preferred}"`), file);
    }
  }
});
