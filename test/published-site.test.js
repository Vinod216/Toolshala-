import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build, socialPreview } from '../scripts/prepare-site.mjs';

test('published pages have one canonical and are reachable from home without JS', async t => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'toolshala-public-'));
  t.after(() => fs.rmSync(output, { recursive: true, force: true }));
  const legacy = build(output);
  const read = file => fs.readFileSync(path.join(output, file), 'utf8');
  const origin = 'https://toolshala.in';
  const urls = new Set([...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]));
  const reached = new Set([origin + '/']);
  for (const url of reached) {
    const page = read(new URL(url).pathname.slice(1) || 'index.html');
    const head = page.split('</head>')[0];
    assert.deepEqual([...head.matchAll(/rel="canonical" href="([^"]+)"/g)].map(m => m[1]), [url]);
    assert.doesNotMatch(head, /noindex|assets\/share-.*\.jpg/i);
    for (const [, href] of page.matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)) {
      const link = new URL(href, url);
      const target = link.origin + link.pathname;
      if (urls.has(target)) reached.add(target);
    }
  }
  assert.deepEqual([...urls].filter(url => !reached.has(url)), []);
  const shareImage = origin + '/og-cover.jpg';
  const previewImage = fs.readFileSync(path.join(output, 'og-cover.jpg'));
  assert.equal(previewImage.readUInt16BE(0), 0xffd8, 'shared asset must be a JPEG');
  assert.ok(previewImage.length < 300_000, 'keep the preview lightweight for social crawlers');
  for (const url of urls) {
    const head = read(new URL(url).pathname.slice(1) || 'index.html').split('</head>')[0];
    for (const [key, value] of Object.entries({
      'og:image': shareImage, 'og:image:type': 'image/jpeg', 'og:image:width': '1200',
      'og:image:height': '630', 'twitter:image': shareImage, 'twitter:card': 'summary_large_image'
    })) {
      assert.deepEqual([...head.matchAll(new RegExp(`(?:name|property)="${key}"\\s+content="([^"]+)"`, 'g'))].map(m => m[1]), [value], `${url} ${key}`);
    }
    for (const key of ['og:title', 'og:description', 'twitter:title', 'twitter:description']) {
      assert.equal([...head.matchAll(new RegExp(`(?:name|property)="${key}"\\s+content="([^"]+)"`, 'g'))].length, 1, `${url} ${key}`);
    }
  }
  const home = read('index.html');
  assert.doesNotMatch(home, /search_term_string/);
  assert.match(home, /id="home-faq"/);
  assert.match(read('mock-test.html'), /href="\.\/mock-test\/teaching-exams\.html"/);
  assert.match(read('mock-test/teaching-exams/3rd-grade.html'), /3rd-grade-mock-test-10\.html/);
  const search = JSON.parse(read('search-index.json'));
  for (const [route, label] of search) {
    assert.ok(label && urls.has(origin + route), route);
  }

  await t.test('legacy exam and guide IDs are removed without losing attribution', async () => {
    fs.mkdirSync(path.join(output, 'edge-functions'));
    fs.writeFileSync(path.join(output, 'package.json'), '{"type":"module"}');
    fs.writeFileSync(path.join(output, 'legacy-targets.js'), 'export default ' + JSON.stringify(legacy));
    const handler = path.join(output, 'edge-functions/legacy-links.js');
    fs.copyFileSync(new URL('../netlify/edge-functions/legacy-links.js', import.meta.url), handler);
    const { default: route, config } = await import(pathToFileURL(handler));
    for (const source of config.path) {
      const { param, targets } = legacy[source.replace(/\.html$/, '')];
      for (const [id, target] of Object.entries(targets)) {
        const response = route(new Request(origin + source + '?' + param + '=' + id + '&utm_source=facebook'));
        assert.equal(response.status, 301);
        assert.equal(response.headers.get('location'), target + '?utm_source=facebook');
        assert.ok(urls.has(origin + target));
      }
      assert.equal(route(new Request(origin + source + '?' + param + '=unknown-404')), undefined);
    }
  });

  const rules = new Map();
  for (const line of read('_redirects').trim().split('\n')) {
    const parts = line.split(' ');
    assert.equal(parts.pop(), '301!');
    const destination = parts.pop();
    const source = parts.join(' ');
    assert.ok(!rules.has(source), source);
    assert.ok(urls.has(origin + destination), destination);
    assert.ok(!urls.has(origin + parts[0]), source);
    rules.set(source, destination);
  }
  assert.equal(rules.get('/index.html'), '/');
  assert.equal(rules.get('/instagram-caption-generator'), '/tools/instagram-caption-generator.html');
  assert.equal(rules.get('/resume-headline-generator'), '/tools/resume-headline-generator.html');
  assert.equal(rules.get('/mock-test'), '/mock-test.html');
  assert.equal(rules.get('/guide.html slug=10th-ke-baad-kya-karein-complete-career-roadmap'), '/guides/10th-ke-baad-kya-karein.html');
  assert.equal(rules.get('/tool tool=photo-to-text'), '/tools/photo-to-text.html');
  assert.ok(!fs.existsSync(path.join(output, 'mock-test/exams')));
  for (const [slug, target] of Object.entries(legacy['/mock-test/exam'].targets)) {
    const source = '/mock-test/exams/' + slug;
    assert.equal(rules.get(source), target);
    assert.equal(rules.get(source + '.html'), target);
    assert.equal(rules.get('/mock-test/exam.html exam=' + slug), target);
    assert.equal(search.filter(([route]) => route === target).length, 1);
  }
  assert.match(read('mock-test/central-govt-exams.html'), /href="\/mock-test\/central-govt-exams\/ssc-cgl\.html"/);
  const ras = '/mock-test/rajasthan-govt-exams/ras.html';
  const civil = read('mock-test/civil-services-exams.html');
  assert.doesNotMatch(civil, /\bRAS\b/i);
  assert.match(civil, /href="\/mock-test\/civil-services-exams\/upsc\.html"/);
  assert.ok(read('mock-test/rajasthan-govt-exams.html').includes(ras));
  assert.equal(rules.get('/mock-test/exams/ras.html'), ras);
  assert.equal(rules.get('/mock-test/exam.html exam=ras'), ras);
  for (const page of ['ras.html', 'ras-syllabus.html', ...Array.from({ length: 10 }, (_, i) => `ras-mock-test-${i + 1}.html`)]) {
    assert.ok(fs.existsSync(path.join(output, 'mock-test/rajasthan-govt-exams', page)), page);
  }
  assert.doesNotMatch(read('mock-test.html'), /school-test|School Test/i);
  assert.ok(!fs.existsSync(path.join(output, 'mock-test/school-test')));
  assert.ok(!fs.existsSync(path.join(output, 'mock-test/school-test.html')));
  assert.ok(!fs.existsSync(path.join(output, 'mock-test/school-tuitions.html')));
  assert.doesNotMatch(read('sitemap.xml') + read('search-index.json') + read('_redirects'),
    /school-test|school-tuitions|(?:exam=|\/mock-test\/exams\/)class-\d/);
  assert.doesNotMatch(read('script.js'), /school-test|School Class Links/);
  assert.ok(Object.keys(legacy['/mock-test/exam'].targets).every(slug => !/^class-\d/.test(slug)));
  assert.equal(rules.get('/mock-test/exam.html exam=bstc'), '/mock-test/teaching-exams/bstc.html');
  assert.equal(rules.has('/mock-test/teaching-exams/3rd-grade-mock-test-10.html'), false);
});

test('GitHub Pages build forwards old exam HTML URLs without listing them in the sitemap', t => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'toolshala-pages-'));
  t.after(() => fs.rmSync(output, { recursive: true, force: true }));
  const legacy = build(output, { pages: true });
  const examTargets = legacy['/mock-test/exam'].targets;
  const origin = 'https://toolshala.in';
  for (const [slug, target] of Object.entries(examTargets)) {
    const file = `mock-test/exams/${slug}.html`;
    const html = fs.readFileSync(path.join(output, file), 'utf8');
    assert.ok(html.includes(`rel="canonical" href="${origin}${target}"`));
    const redirect = html.match(/http-equiv="refresh" content="0; url=([^"]+)"/)[1];
    const base = 'https://example.github.io/project';
    assert.equal(new URL(redirect, `${base}/${file}`).href, base + target);
  }
  assert.doesNotMatch(fs.readFileSync(path.join(output, 'sitemap.xml'), 'utf8'), /\/mock-test\/exams\//);
});

test('Pages project navigation stays in the project with production canonicals intact', t => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'toolshala-project-'));
  t.after(() => fs.rmSync(output, { recursive: true, force: true }));
  build(output, { pages: true });
  const base = 'https://example.github.io/Toolshala-/';
  const read = file => fs.readFileSync(path.join(output, file), 'utf8');
  const category = 'mock-test/central-govt-exams.html';
  const exam = 'mock-test/central-govt-exams/ssc-cgl.html';
  const href = read(category).match(/href="([^"]*ssc-cgl\.html)"/)[1];
  assert.equal(new URL(href, base + category).href, base + exam);
  const document = read(exam);
  assert.match(document, /rel="canonical" href="https:\/\/toolshala\.in\/mock-test\/central-govt-exams\/ssc-cgl\.html"/);
  assert.equal(new URL(document.match(/href="([^"]*mock-test\.html)"/)[1], base + exam).href, base + 'mock-test.html');
  assert.doesNotMatch(document, /\s(?:href|src)="\/(?!\/|api\/)/);
});

test('every exam hub links its ten slots; only real papers appear in the sitemap', t => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'toolshala-exams-'));
  t.after(() => fs.rmSync(output, { recursive: true, force: true }));
  build(output);
  const read = file => fs.readFileSync(path.join(output, file), 'utf8');
  const nursing = read('mock-test/nursing-exams.html');
  assert.doesNotMatch(nursing, /dsssb/i);
  assert.match(read('mock-test/teaching-exams.html'), /href="\/mock-test\/teaching-exams\/dsssb\.html"/);
  const folder = 'mock-test/rajasthan-govt-exams';
  const slugs = ['ras', 'sub-inspector', 'constable', 'jail-prahari'];
  for (const slug of slugs) {
    const page = `${folder}/${slug}.html`;
    for (const html of [read(page), fs.readFileSync(new URL('../' + page, import.meta.url), 'utf8')]) {
      const cards = [...html.matchAll(/<article[^>]+data-paper-number="(\d+)">([\s\S]*?)<\/article>/g)];
      assert.deepEqual(cards.map(([, n]) => Number(n)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], page);
      for (const [, n, card] of cards) {
        assert.ok(card.includes(`href="./${slug}-mock-test-${n}.html"`), page);
        assert.match(card, />Attempt Test<\/a>/);
      }
    }
  }
  const context = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync(new URL('../data/mock-test-categories.js', import.meta.url), 'utf8'), context);
  const { exams, numberedPapers } = context.window.mockTestData;
  const examTitles = new Set();
  const examDescriptions = new Set();
  let checkedCards = 0;
  for (const exam of Object.values(exams)) {
    const file = exam.ctaLink.slice(1);
    const hub = read(file);
    const seoTitle = hub.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim();
    const description = hub.match(/<meta\s+name="description"\s+content="([^"]+)"/i)?.[1]?.trim();
    assert.ok(seoTitle && !examTitles.has(seoTitle), file + ' title');
    assert.ok(description && !examDescriptions.has(description), file + ' description');
    examTitles.add(seoTitle);
    examDescriptions.add(description);
    const articles = [...hub.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g)].map(([article]) => article);
    for (const paper of numberedPapers(exam)) {
      const card = articles.find(article => [...article.matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)].some(([, href]) =>
        new URL(href, 'https://toolshala.in/' + file).pathname === paper.path));
      assert.ok(card, paper.path);
      assert.match(card, /<h3[^>]*>[^<]*Mock Test /i, paper.path);
      assert.match(card, /<p(?:\s[^>]*)?>[^<]{8,}<\/p>/i, paper.path);
      assert.match(card, /class="template-meta[^"]*"[^>]*>[^<]*\d+\s*(?:questions|qs)[^<]*\d+\s*min/i, paper.path);
      checkedCards++;
    }
  }
  assert.equal(checkedCards, Object.keys(exams).length * 10);
  const ssc = read('mock-test/central-govt-exams/ssc-cgl.html');
  assert.match(ssc, /<title>SSC CGL Mock Tests \| ToolShala<\/title>/);
  assert.match(ssc, /<h1 id="exam-title"[^>]*>SSC CGL Mock Tests<\/h1>/);
  assert.match(ssc, /ssc-cgl-mock-test-10\.html" rel="nofollow"/);
  const jail = read(folder + '/jail-prahari.html');
  assert.match(jail, /100 questions • 120 min/);
  assert.doesNotMatch(jail, /jail-prahari-mock-test-1\.html" rel="nofollow"/);
  const sitemap = read('sitemap.xml');
  for (const paper of ['sub-inspector-mock-test-4.html', 'jail-prahari-mock-test-1.html']) {
    assert.ok(fs.existsSync(path.join(output, folder, paper)));
    assert.ok(sitemap.includes(`https://toolshala.in/${folder}/${paper}</loc>`));
  }
  assert.doesNotMatch(sitemap, /jail-prahari-mock-test-10\.html|ssc-cgl-mock-test-10\.html/);
  const warder = read(`${folder}/jail-prahari.html`);
  assert.match(warder, /href="\.\/jail-prahari-syllabus\.html"/);
  for (const slug of ['cet-12th', 'cet-graduation', 'patwar', 'vdo']) {
    const html = read(`${folder}/${slug}.html`);
    const references = [...html.matchAll(new RegExp(`href="\\./${slug}-mock-test-(\\d+)\\.html"`, 'g'))].map(([, n]) => Number(n));
    assert.deepEqual([...new Set(references)].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], slug);
  }
});


test('social previews preserve exam metadata and custom images and are idempotent', () => {
  const html = '<html><head><title>Exam &amp; test</title><meta name="description" content="Specific practice set" />' +
    '<meta property="og:image" content="https://toolshala.in/custom.png" /><meta property="og:image:type" content="image/png" />' +
    '</head><body>Unchanged questions</body></html>';
  const result = socialPreview(html);
  assert.match(result, /property="og:title" content="Exam &amp; test"/);
  assert.match(result, /name="twitter:description" content="Specific practice set"/);
  assert.match(result, /property="og:image" content="https:\/\/toolshala.in\/custom.png"/);
  assert.match(result, /property="og:image:type" content="image\/png"/);
  assert.match(result, /name="twitter:image" content="https:\/\/toolshala.in\/custom.png"/);
  assert.match(result, /<body>Unchanged questions<\/body>/);
  assert.equal(socialPreview(result), result);
});
