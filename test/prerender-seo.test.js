import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const generator = path.join(project, 'scripts/prerender-seo.mjs');
const sources = ['data/articles.js', 'data/tool-definitions.js', 'data/mock-test-categories.js'];
const shells = ['guide.html', 'tool.html', 'mock-test/exam.html'];

const canonical = (html) => [...html.matchAll(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi)];
const escaped = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

test('generates raw, route-specific content and exactly one canonical for every SEO page', (t) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'toolshala-seo-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const { window } = vm.createContext({ window: {} });
  for (const file of sources) {
    const content = fs.readFileSync(path.join(project, file), 'utf8');
    fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
    fs.writeFileSync(path.join(cwd, file), content);
    vm.runInNewContext(content, { window });
  }

  const legacyHead = [
    '<script>window.keepPrerenderScript = true;</script>',
    '<SCRIPT nonce="test">var link = document.createElement("link"); link.rel = "canonical";</SCRIPT>',
    '<link href="https://toolshala.in/wrong" rel=CANONICAL>',
    '<link href="https://toolshala.in/wrong-again" REL="canonical" />'
  ].join('\n');
  for (const file of shells) {
    const content = fs.readFileSync(path.join(project, file), 'utf8');
    fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
    fs.writeFileSync(path.join(cwd, file), content.replace('</head>', legacyHead + '\n  </head>'));
  }

  const reetHub = 'mock-test/teaching-exams/reet.html';
  fs.mkdirSync(path.dirname(path.join(cwd, reetHub)), { recursive: true });
  fs.copyFileSync(path.join(project, reetHub), path.join(cwd, reetHub));
  const originalReetHub = fs.readFileSync(path.join(cwd, reetHub), 'utf8');
  const example = 'mock-test/central-govt-exams/ssc-cgl';
  fs.mkdirSync(path.dirname(path.join(cwd, example)), { recursive: true });
  for (const suffix of ['-syllabus', '-mock-test-2', '-mock-test-10', '-extra']) {
    fs.writeFileSync(path.join(cwd, example + suffix + '.html'), '<!doctype html>');
  }
  const run = () => execFileSync(process.execPath, [generator], { cwd, encoding: 'utf8' });
  run();

  const check = (file, title) => {
    const html = fs.readFileSync(path.join(cwd, file), 'utf8');
    const url = 'https://toolshala.in/' + file;
    assert.deepEqual(canonical(html).map(([tag]) => tag), [`<link rel="canonical" href="${url}" />`], file);
    assert.doesNotMatch(html, /createElement\(\s*['"]link['"]\s*\)|Section Placeholder|FAQ placeholder|Guide Title|Guide excerpt appears here|Guide conclusion appears here|This guide route is metadata-ready|This exam module is being prepared/, file);
    assert.match(html, /<script>window.keepPrerenderScript = true;<\/script>/, file);
    assert.ok(html.includes('>' + escaped(title) + '</h1>'), file);
    return { html, url };
  };

  for (const g of window.ToolShalaArticleContent.collections.seoGuides) {
    const { html, url } = check(g.slug.slice(1) + '.html', g.title);
    assert.ok(html.includes(escaped(g.shortExcerpt)));
    const schema = JSON.parse(html.match(/<script id="guideSchema"[^>]*>([\s\S]*?)<\/script>/i)[1]);
    assert.equal(schema.headline, g.title);
    assert.equal(schema.description, g.metaDescription);
    assert.equal(schema.url, url);
    if (!g.guideContent) continue;
    const content = g.guideContent;
    assert.ok(html.includes(escaped(content.intro || content.overview)));
    for (const section of content.sections || []) {
      assert.ok(html.includes(escaped(section.heading)));
      for (const para of section.paragraphs || []) assert.ok(html.includes('<p>' + escaped(para) + '</p>'));
    }
    for (const entry of content.faq || []) {
      assert.ok(html.includes('<summary>' + escaped(entry.question) + '</summary>'));
      assert.ok(html.includes('<p>' + escaped(entry.answer) + '</p>'));
    }
    if (content.conclusion) assert.ok(html.includes(escaped(content.conclusion)));
  }
  for (const tool of window.ToolShalaToolDefinitions) {
    const { html } = check('tools/' + tool.id + '.html', tool.title);
    assert.ok(html.includes(escaped(tool.description)));
    assert.ok(html.includes(escaped(tool.category)));
    assert.match(html, /data-tool-how-to><li>.+<\/li><\/ul>/);
  }
  for (const [key, exam] of Object.entries(window.mockTestData.exams)) {
    if (key === 'reet') continue;
    const seo = window.mockTestData.examHubSeo(exam);
    const { html } = check(exam.ctaLink.slice(1), seo.heading);
    assert.ok(html.includes('<title>' + escaped(seo.title) + '</title>'));
    assert.ok(html.includes('name="description" content="' + escaped(seo.description) + '"'));
    assert.ok(html.includes(`href="../${exam.categorySlug}.html"`));
    assert.ok(html.includes(escaped(exam.description)));
    assert.ok(html.includes(escaped(exam.practiceIntro)));
    assert.ok(html.includes(escaped(`${exam.questionsCount} questions • ${exam.duration}`)));
    assert.ok(!html.includes(`href="${exam.ctaLink}"`), 'no self-link');
  }

  const ssc = fs.readFileSync(path.join(cwd, example + '.html'), 'utf8');
  assert.match(ssc, /href="\.\/ssc-cgl-syllabus\.html"/);
  assert.match(ssc, /href="\.\/ssc-cgl-mock-test-2\.html"[\s\S]+href="\.\/ssc-cgl-mock-test-10\.html"/);
  assert.doesNotMatch(ssc, /ssc-cgl-extra|ssc-cgl-mock-test-1\.html/);
  assert.equal(fs.readFileSync(path.join(cwd, reetHub), 'utf8'), originalReetHub);
  assert.ok(!fs.existsSync(path.join(cwd, 'mock-test/exams')));
  const checkPaths = [...shells, 'guides/food-technologist-roadmap.html', 'tools/photo-to-text.html', reetHub, example + '.html'];
  const before = checkPaths.map((file) => fs.readFileSync(path.join(cwd, file), 'utf8'));
  run();
  for (const [i, file] of checkPaths.entries()) {
    assert.equal(fs.readFileSync(path.join(cwd, file), 'utf8'), before[i], 'repeat run must not change ' + file);
  }
});
