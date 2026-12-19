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
  assert.match(hub, /<aside class="hero-showcase"[\s\S]*?<h2>Practice Snapshot<\/h2>/);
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
  assert.match(read('index.html'), /href="tools\/quiz-mcq-generator\.html"/);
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

test('homepage uses its previous layout without standalone home assets', () => {
  const html = read('index.html');
  assert.match(html, /<h1[^>]*>What do you need <span>today\?<\/span><\/h1>/);
  assert.match(html, /<style>\s*[\s\S]+<\/style>/);
  assert.match(html, /<script type="module">\s*const siteRoot = new URL/);
  assert.doesNotMatch(html, /(?:href|src)="[^"]*home\.(?:css|js)"|id="home-faq-heading"/);
  assert.ok(!fs.existsSync(new URL('home.js', root)));
  assert.ok(!fs.existsSync(new URL('home.css', root)));
});

for (const base of ['https://toolshala.in/', 'https://example.github.io/Toolshala-/']) {
  test(`inline homepage search preserves routes at ${base}`, async t => {
    const element = () => ({ events: {}, hidden: true, children: [], append(n) { this.children.push(n); }, replaceChildren() { this.children = []; }, addEventListener(k, fn) { this.events[k] = fn; } });
    const input = element(), box = element(), button = element(), panel = element(), list = element(), status = element();
    panel.querySelector = s => s === 'ul' ? list : status;
    const nodes = { '.lookup': box, '#home-search': input, '#clear-search': button, '#home-results': panel };
    const ctet = new URL('mock-test/teaching-exams/ctet.html', base);
    t.mock.method(globalThis, 'fetch', async url => {
      assert.equal(url.href, new URL('search-index.json', base).href);
      return { ok: true, json: async () => [['/mock-test/central-govt-exams/ssc-cgl.html', 'SSC CGL']] };
    });
    globalThis.document = {
      activeElement: input, ...element(), querySelector: q => nodes[q], createElement: element,
      querySelectorAll: () => [{ pathname: ctet.pathname, hash: '', textContent: 'CTET', dataset: { keywords: 'सीटेट' } }]
    };
    t.after(() => { delete globalThis.document; });
    const moduleSource = read('index.html').match(/<script type="module">([\s\S]+?)<\/script>/)[1]
      .replace('import.meta.url', JSON.stringify(base));
    await import('data:text/javascript,' + encodeURIComponent(moduleSource));
    input.value = 'CTET';
    input.events.input();
    assert.equal(list.children[0].children[0].href, ctet.href);
    input.value = 'SSC CGL';
    input.events.focus();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(list.children[0].children[0].href, new URL('mock-test/central-govt-exams/ssc-cgl.html', base).href);
    assert.equal(fetch.mock.callCount(), 1);
  });
}
