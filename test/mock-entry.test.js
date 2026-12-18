import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), 'utf8');

test('exam links and share previews are present before scripts run', () => {
  const hub = read('mock-test.html');
  const links = [...hub.matchAll(/href="\/(mock-test\/[^"]+\.html)"/g)].map(m => m[1]);
  assert.equal(new Set(links).size, 9);
  const titles = new Set();
  for (const exam of ['bstc', 'ptet']) {
    for (let i = 1; i <= 10; i++) links.push(`mock-test/teaching-exams/${exam}-mock-test-${i}.html`);
  }
  for (const file of new Set(['mock-test.html', ...links])) {
    const head = read(file).split('</head>')[0];
    const title = head.match(/<title>(.*?)<\/title>/)[1];
    assert.ok(!titles.has(title), file);
    titles.add(title);
    assert.doesNotMatch(head, /placeholder structure/i);
    const url = 'https://toolshala.in/' + file;
    assert.deepEqual([...head.matchAll(/rel="canonical" href="([^"]+)"/g)].map(m => m[1]), [url]);
    assert.ok(head.includes(`property="og:url" content="${url}"`));
    assert.ok(head.includes(`property="og:title" content="${title}"`));
    const image = new URL(head.match(/property="og:image" content="([^"]+)"/)[1]);
    assert.equal(image.origin, 'https://toolshala.in');
    assert.ok(fs.existsSync(new URL(image.pathname.slice(1), root)));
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
  assert.deepEqual(results('librarian'), ['/mock-test/exams/librarian.html']);
  assert.equal(filter('missing exam name').length, 0);
  assert.equal(grid.children.at(-1).hidden, false);
  assert.deepEqual(filter(''), original);
  assert.equal(grid.children.at(-1).hidden, true);
});
