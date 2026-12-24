import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), 'utf8');

test('exam links remain available without featured papers or removed share images', () => {
  const hub = read('mock-test.html');
  const links = [...hub.matchAll(/href="\.\/(mock-test\/[^"]+\.html)"/g)].map(m => m[1]);
  assert.equal(new Set(links).size, 9);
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
  assert.equal(original.length, 9);
  assert.deepEqual(results('RAS'), ['/mock-test/rajasthan-govt-exams/ras.html']);
  assert.ok(results('School Test').every(url => !url.includes('/school-test/')));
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
  const mockList = { innerHTML: '<p>Only published papers</p>' };
  const document = {
    body: { getAttribute: key => key === 'data-rajasthan-exam' ? 'jail-prahari' : null },
    getElementById: id => id === 'rajasthan-exam-mocks' ? mockList : undefined
  };
  const context = vm.createContext({ window: { location: { search: '' } }, document, URLSearchParams });
  vm.runInContext(read('data/mock-test-categories.js'), context);
  vm.runInContext(read('mock-test-data-renderer.js'), context);
  assert.equal(mockList.innerHTML, '<p>Only published papers</p>');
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

test('three category pages use exam-specific paper scopes and verified formats', () => {
  const examples = {
    'teaching-exams': [
      ['reet', 'REET Level 1', '150 questions • 150 marks • 150 min'],
      ['ctet', 'CTET Paper 1', '150 questions • 150 marks • 150 min'],
      ['3rd-grade', '3rd Grade Level 1', '150 questions • 300 marks • 150 min'],
      ['2nd-grade', '2nd Grade Paper 1', '100 questions • 200 marks • 120 min'],
      ['assistant-professor', 'RPSC Assistant Professor Paper 3', '100 questions • 50 marks • 120 min'],
      ['ugc-net', 'UGC NET Paper 1', '50 questions • 100 marks • 60 min']
    ],
    'rajasthan-govt-exams': [
      ['ras', 'RPSC RAS Prelims', '150 questions • 200 marks • 180 min'],
      ['sub-inspector', 'Rajasthan Police SI Paper 1 (General Hindi)', '100 questions • 200 marks • 120 min'],
      ['jail-prahari', 'Rajasthan Jail Prahari', '100 questions • 400 marks • 120 min'],
      ['ldc', 'Rajasthan LDC / Junior Assistant Paper 1', '150 questions • 100 marks • 180 min']
    ],
    'central-govt-exams': [
      ['ssc-cgl', 'SSC CGL Tier 1', '100 questions • 200 marks • 60 min'],
      ['ssc-gd', 'SSC GD Constable', '80 questions • 160 marks • 60 min'],
      ['mts', 'SSC MTS Session 1', '40 questions • 120 marks • 45 min'],
      ['ntpc', 'RRB NTPC CBT 1', '100 questions • 100 marks • 90 min'],
      ['technician-grade-3', 'RRB Technician Grade 3 CBT', 'Planned format: 100 questions • 100 marks • 90 min'],
      ['nda', 'NDA Entrance Exam', 'Mock tests not yet published']
    ]
  };
  for (const [slug, rows] of Object.entries(examples)) {
    const sections = {};
    const document = {
      body: { getAttribute: key => key === 'data-mock-category' ? slug : null },
      getElementById: id => id === 'category-exam-sections' ? sections : undefined
    };
    const context = vm.createContext({ window: { location: { search: '' } }, document, URLSearchParams, URL });
    vm.runInContext(read('data/mock-test-categories.js'), context);
    vm.runInContext(read('mock-test-data-renderer.js'), context);
    const { categories, exams, renderCategoryExamSection } = context.window.mockTestData;
    const category = categories.find(cat => cat.slug === slug);
    for (const [index, key] of category.exams.entries()) {
      const exam = exams[key];
      const expected = renderCategoryExamSection(exam, index, exam.ctaLink);
      assert.ok(expected && sections.innerHTML.includes(expected), key);
      assert.equal([...expected.matchAll(/href="([^"]+)"/g)].length, 2);
      for (const match of expected.matchAll(/href="([^"]+)"/g)) assert.equal(match[1], exam.ctaLink);
      assert.ok(!expected.includes('Topic-wise + full-length • Exam-focused preparation'));
    }
    for (const [key, title, format] of rows) {
      const card = renderCategoryExamSection(exams[key], category.exams.indexOf(key), exams[key].ctaLink);
      assert.ok(card.includes(title), key);
      assert.ok(card.includes(format), key);
    }
  }
});
