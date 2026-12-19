import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), 'utf8');

test('exam links remain available without featured papers or removed share images', () => {
  const hub = read('mock-test.html');
  const links = [...hub.matchAll(/href="\.\/(mock-test\/[^"]+\.html)"/g)].map(m => m[1]);
  assert.equal(new Set(links).size, 10);
  for (const file of links) assert.ok(fs.existsSync(new URL(file, root)), file);
  assert.match(hub, /<h1[^>]*>Mock Test<\/h1>/);
  assert.doesNotMatch(hub, /Practice Snapshot|Mock test highlights/);
  assert.doesNotMatch(read('index.html'), /Why Students Choose ToolShala|ToolShala dashboard preview/);
  assert.match(hub, /<h2>Browse by Category<\/h2>/);
  const hero = hub.slice(hub.indexOf('<section class="page-hero'), hub.indexOf('id="mock-test-library"'));
  assert.doesNotMatch(hero, /Choose an exam/);
  assert.doesNotMatch(hub, /featured-mock-tests|featured-test-grid|Try the full papers/i);
  links.push('mock-test/rajasthan-govt-exams/cet-graduation-mock-test-1.html');
  const titles = new Set();
  for (const exam of ['bstc', 'ptet']) {
    for (let i = 1; i <= 10; i++) links.push(`mock-test/teaching-exams/${exam}-mock-test-${i}.html`);
  }
  for (const file of new Set(['mock-test.html', ...links.filter(link => link.includes('-mock-test-'))])) {
    const head = read(file).split('</head>')[0];
    const title = head.match(/<title>(.*?)<\/title>/)[1];
    assert.ok(!titles.has(title), file);
    titles.add(title);
    assert.doesNotMatch(head, /placeholder structure/i);
    const url = 'https://toolshala.in/' + file;
    assert.deepEqual([...head.matchAll(/rel="canonical" href="([^"]+)"/g)].map(m => m[1]), [url]);
    assert.ok(head.includes(`property="og:url" content="${url}"`));
    assert.ok(head.includes(`property="og:title" content="${title}"`));
    assert.doesNotMatch(head, /assets\/share-[\w-]+\.jpg/);
    assert.match(head, /name="twitter:card" content="summary"/);
  }
});

test('exam search returns direct links and recovers from a miss', () => {
  const node = () => ({
    style: {}, children: [], append(child) { this.children.push(child); },
    replaceChildren() { this.children = []; },
    get childElementCount() { return this.children.length; }
  });
  const grid = node();
  const input = { value: '', addEventListener(event, fn) { this[event] = fn; } };
  const document = {
    createElement: node, body: { getAttribute: () => null },
    getElementById: id => ({ 'mock-test-categories': grid, 'mock-test-search': input })[id]
  };
  const context = vm.createContext({ window: { location: { search: '' } }, document, URLSearchParams });
  vm.runInContext(read('data/mock-test-categories.js'), context);
  vm.runInContext(read('mock-test-data-renderer.js'), context);
  const filter = term => {
    input.value = term;
    input.input();
    return grid.children.slice(0, -1).filter(el => !el.style.display);
  };
  const results = term => filter(term).flatMap(el => el.children[0].children.map(a => a.href));
  const original = filter('');
  assert.equal(original.length, 10);
  assert.equal(results('CET mock test').length, 2);
  assert.deepEqual(results('सीईटी'), results('cet'));
  assert.deepEqual(results('BSTC'), ['/mock-test/teaching-exams/bstc.html']);
  assert.deepEqual(results('Pre D.El.Ed'), results('BSTC'));
  assert.deepEqual(results('librarian'), ['/mock-test/rajasthan-govt-exams/librarian.html']);
  assert.deepEqual(results('SSC CGL'), ['/mock-test/central-govt-exams/ssc-cgl.html']);
  assert.equal(filter('missing exam name').length, 0);
  assert.equal(grid.children.at(-1).hidden, false);
  assert.deepEqual(filter(''), original);
  assert.equal(grid.children.at(-1).hidden, true);
});

test('the warm-up quiz and its shortcut are removed without removing the exam or MCQ tools', () => {
  assert.doesNotMatch(read('mock-test.html'), /quick-quiz|quiz-papers|mock-test-warmup/);
  assert.doesNotMatch(read('index.html'), /#quick-quiz|class="warmup"/);
  assert.match(read('data/tool-definitions.js'), /id: 'quiz-mcq-generator'/);
  assert.ok(fs.existsSync(new URL('tools/quiz-mcq-generator.html', root)));
  assert.ok(!fs.existsSync(new URL('quick-quiz.js', root)));
});

test('dynamic category links stay under the GitHub Pages project folder', () => {
  const sections = {};
  const document = {
    currentScript: { src: 'https://example.github.io/Toolshala-/mock-test-data-renderer.js' },
    body: { getAttribute: key => key === 'data-mock-category' ? 'central-govt-exams' : null },
    getElementById: id => id === 'category-exam-sections' ? sections : undefined
  };
  const context = vm.createContext({ window: { location: { search: '' } }, document, URLSearchParams, URL });
  vm.runInContext(read('data/mock-test-categories.js'), context);
  vm.runInContext(read('mock-test-data-renderer.js'), context);
  assert.match(sections.innerHTML, /href="\/Toolshala-\/mock-test\/central-govt-exams\/ssc-cgl\.html"/);
  assert.doesNotMatch(sections.innerHTML, /href="\/mock-test\//);
});

test('the Rajasthan renderer does not overwrite the build-verified paper list', () => {
  const mockList = { innerHTML: '<p>Verified published details</p>', querySelector: selector => selector === '[data-rajasthan-scheme]' ? {} : null };
  const document = {
    body: { getAttribute: key => key === 'data-rajasthan-exam' ? 'jail-prahari' : null },
    getElementById: id => id === 'rajasthan-exam-mocks' ? mockList : undefined
  };
  const context = vm.createContext({ window: { location: { search: '' } }, document, URLSearchParams });
  vm.runInContext(read('data/mock-test-categories.js'), context);
  vm.runInContext(read('mock-test-data-renderer.js'), context);
  assert.equal(mockList.innerHTML, '<p>Verified published details</p>');
});

test('homepage restores the original hero, full sections and FAQs without standalone home assets', () => {
  const html = read('index.html');
  assert.match(html, /<h1>Everything Students Need, All in One Place<\/h1>/);
  for (const id of ['quick-actions-title', 'featured-categories-title', 'popular-tools-title',
    'latest-opportunities-heading', 'career-preview-title', 'templates-preview-title', 'home-faq']) {
    assert.ok(html.includes(`id="${id}"`), `Missing original home section ${id}`);
  }
  const faq = html.match(/<section\b[^>]*id="home-faq"[^>]*>([\s\S]+?)<\/section>/)[1];
  assert.equal([...faq.matchAll(/<details\b/g)].length, 8);
  assert.equal([...html.matchAll(/<link rel="canonical" href="https:\/\/toolshala\.in\/"\s*\/>/g)].length, 1);
  assert.match(html, /href="\.\/mock-test\.html"/);
  assert.doesNotMatch(html, /(?:href|src)="\/(?!\/)|(?:href|src)="[^"]*home\.(?:css|js)"|id="finder-title"/);
  assert.ok(!fs.existsSync(new URL('home.js', root)));
  assert.ok(!fs.existsSync(new URL('home.css', root)));
});

test('homepage puts the main resources first as crawlable links', () => {
  const html = read('index.html');
  const hero = html.match(/<nav class="hero-cta-row"[^>]*>([\s\S]*?)<\/nav>/)[1];
  const paths = links => [...links.matchAll(/href="\.\/([^"]+)"/g)].map(([, file]) => file);
  const primary = ['mock-test.html', 'tools.html', 'guides.html', 'opportunities.html'];
  assert.deepEqual(paths(hero), primary);
  for (const file of primary) assert.ok(fs.existsSync(new URL(file, root)), file);
  const featured = html.match(/<section\b[^>]*id="featured-categories"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.deepEqual(paths(featured), [...primary, 'templates.html']);
  assert.ok(html.indexOf('id="featured-categories"') < html.indexOf('id="quick-actions"'));
  assert.match(html, /<title>[^<]*Free Mock Tests/);
});

test('branch-based GitHub Pages renders ten future links on a generated exam hub', () => {
  let cards = '';
  const examPage = { insertAdjacentHTML(where, html) {
    assert.equal(where, 'afterend');
    cards = html;
  } };
  const document = {
    currentScript: { src: 'https://example.github.io/Toolshala-/mock-test-data-renderer.js' },
    body: { dataset: { mockExam: 'ssc-cgl' }, getAttribute: () => null },
    getElementById: id => id === 'mock-exam-page' ? examPage : null
  };
  const context = vm.createContext({ window: { location: { search: '' } }, document, URLSearchParams, URL });
  vm.runInContext(read('data/mock-test-categories.js'), context);
  vm.runInContext(read('mock-test-data-renderer.js'), context);
  assert.equal([...cards.matchAll(/data-paper-number=/g)].length, 10);
  assert.equal([...cards.matchAll(/class="mock-paper-description"/g)].length, 10);
  assert.equal([...cards.matchAll(/Practice format: 50 questions • 60 min/g)].length, 10);
  assert.match(cards, /SSC CGL Mock Test 10/);

  assert.match(cards, /href="\/Toolshala-\/mock-test\/central-govt-exams\/ssc-cgl-mock-test-10\.html"/);
});

test('stale Rajasthan HTML receives descriptions, source and ten links without rewriting the heading', () => {
  const grid = { innerHTML: '<article><h3>SI Mock Test 1</h3></article>', querySelector: () => null };
  const document = {
    body: { getAttribute: key => key === 'data-rajasthan-exam' ? 'sub-inspector' : null },
    currentScript: { src: 'https://example.github.io/Toolshala-/mock-test-data-renderer.js' },
    getElementById: id => id === 'rajasthan-exam-mocks' ? grid : null
  };
  const context = vm.createContext({ window: { location: { search: '' } }, document, URLSearchParams, URL });
  vm.runInContext(read('data/mock-test-categories.js'), context);
  vm.runInContext(read('mock-test-data-renderer.js'), context);
  assert.equal([...grid.innerHTML.matchAll(/class="mock-paper-description"/g)].length, 10);
  assert.match(grid.innerHTML, /100 questions • 120 min • 200 marks/);
  assert.match(grid.innerHTML, /https:\/\/rpsc\.rajasthan\.gov\.in/);
  assert.match(grid.innerHTML, /href="\/Toolshala-\/mock-test\/rajasthan-govt-exams\/sub-inspector-mock-test-4\.html"/);
});
