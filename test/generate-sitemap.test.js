import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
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
  const wanted = ['/', '/guides/unique.html', '/tools/unique.html', '/mock-test/central-govt-exams/unique.html'];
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
  assert.ok(locs.every(url => !new URL(url).pathname.startsWith('/mock-test/exams/')));
  for (const dir of ['guides', 'tools']) {
    for (const file of fs.readdirSync(path.join(root, dir))) {
      if (!file.endsWith('.html')) continue;
      const canonical = `${origin}/${dir}/${file}`;
      const html = fs.readFileSync(path.join(root, dir, file), 'utf8');
      if (dir === 'guides' && /<meta name="robots" content="noindex, follow"/i.test(html) &&
          /<meta http-equiv="refresh" content="0; url=/i.test(html)) {
        const destination = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
        assert.ok(destination && destination !== canonical && urls.has(destination), file);
        assert.ok(!urls.has(canonical), file);
        continue;
      }
      assert.ok(urls.has(canonical), file);
      assert.ok(html.includes(`rel="canonical" href="${canonical}"`), file);
    }
  }
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'data/mock-test-categories.js'), 'utf8'), { window });
  const { exams, categories } = window.mockTestData;
  const primaryUrls = new Set();
  for (const { slug, categorySlug, ctaLink } of Object.values(exams)) {
    const category = categories.find(entry => entry.slug === categorySlug);
    assert.ok(category.exams.includes(slug), slug);
    assert.equal(ctaLink, `/mock-test/${categorySlug}/${slug}.html`);
    assert.ok(!primaryUrls.has(ctaLink), ctaLink);
    primaryUrls.add(ctaLink);
    assert.ok(urls.has(origin + ctaLink), ctaLink);
    const html = fs.readFileSync(path.join(root, ctaLink.slice(1)), 'utf8');
    assert.deepEqual([...html.matchAll(/rel="canonical" href="([^"]+)"/g)].map(m => m[1]), [origin + ctaLink]);
  }
  assert.equal(exams.ras.ctaLink, '/mock-test/rajasthan-govt-exams/ras.html');
  assert.equal(exams.dsssb.ctaLink, '/mock-test/teaching-exams/dsssb.html');
  assert.ok(!fs.existsSync(path.join(root, 'mock-test/exams')));
});
