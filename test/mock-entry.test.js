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
  assert.equal([...cards.matchAll(/Practice format: 100 questions • 60 min • 200 marks/g)].length, 10);
  assert.match(cards, /SSC CGL Tier 1 Mock Test 10/);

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
      ['delhi-police', 'SSC Delhi Police Constable (Executive)', '100 questions • 100 marks • 90 min'],
      ['ssc-chsl', 'SSC CHSL Tier 1', '100 questions • 200 marks • 60 min'],
      ['technician-grade-3', 'RRB Technician Grade 3 CBT', '100 questions • 100 marks • 90 min'],
      ['technician-grade-1', 'RRB Technician Grade 1 Signal CBT', '100 questions • 100 marks • 90 min'],
      ['crpf-constable', 'CRPF Constable (Technical &amp; Tradesmen)', '100 questions • 100 marks • 120 min'],
      ['army', 'Indian Army Agniveer GD', '50 questions • 100 marks • 60 min'],
      ['nda', 'UPSC NDA Paper 1 (Mathematics)', '120 questions • 300 marks • 150 min'],
      ['airforce-x', 'Indian Air Force Agniveer Vayu (Group X)', '70 questions • 70 marks • 60 min'],
      ['airforce-y', 'Indian Air Force Agniveer Vayu (Group Y)', '50 questions • 50 marks • 45 min'],
      ['airforce-x-y', 'Indian Air Force Agniveer Vayu (Group X &amp; Y)', '100 questions • 100 marks • 85 min']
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
      if (slug === 'central-govt-exams') {
        assert.doesNotMatch(card, /not yet published|Planned format/);
        for (const paper of context.window.mockTestData.numberedPapers(exams[key])) assert.ok(fs.existsSync(new URL(paper.path.slice(1), root)), paper.path);
      }
    }
  }
});


test('category exam search filters complete sections and restores every exam', () => {
  const queries = {
    'teaching-exams': ['REET level 1', ['reet', '3rd-grade'], 'सीटेट', ['ctet']],
    'rajasthan-govt-exams': ['CET Graduation', ['cet-graduation'], 'पटवारी', ['patwar']],
    'central-govt-exams': ['technician grade 1', ['technician-grade-1'], 'Air Force X Y', ['airforce-x-y']]
  };
  for (const [slug, [first, expected1, second, expected2]] of Object.entries(queries)) {
    const on = {};
    const input = { value: '', addEventListener: (event, fn) => on[event] = fn, focus() {} };
    const clear = { addEventListener: (event, fn) => on[event] = fn };
    const panel = { hidden: true };
    const status = {};
    const sections = {};
    const doc = { body: { getAttribute: key => key === 'data-mock-category' ? slug : null }, getElementById(id) {
      return ({ 'category-exam-sections': sections, 'category-exam-search': input,
        'category-exam-search-panel': panel, 'category-exam-search-clear': clear,
        'category-exam-search-status': status })[id] || entries[id];
    } };
    const context = vm.createContext({ window: { location: { search: '' } }, document: doc, URLSearchParams, URL });
    vm.runInContext(read('data/mock-test-categories.js'), context);
    const { categories, exams, renderCategoryExamSection } = context.window.mockTestData;
    const keys = Array.from(categories.find(cat => cat.slug === slug).exams);
    const entries = Object.fromEntries(keys.map((key, index) => ['exam-' + key, { hidden: false, querySelector: () => ({ textContent: renderCategoryExamSection(exams[key], index, exams[key].ctaLink).match(/<h3>(.*?)<\/h3>/)[1].replaceAll('&amp;', '&') }) }]));
    vm.runInContext(read('mock-test-data-renderer.js'), context);
    const visible = () => keys.filter(key => !entries['exam-' + key].hidden);
    const filter = value => { input.value = value; on.input(); return visible(); };
    assert.equal(panel.hidden, false);
    assert.deepEqual(visible(), keys);
    assert.deepEqual(filter(first), expected1);
    assert.deepEqual(filter(second), expected2);
    assert.deepEqual(filter('not a real exam zzz'), []);
    assert.match(status.textContent, /No matching exam/);
    on.click();
    assert.equal(input.value, '');
    assert.deepEqual(visible(), keys);
  }
});

test('all 30 Air Force mocks omit the redundant three-card listing', () => {
  for (const slug of ['x', 'y', 'x-y']) {
    for (let i = 1; i <= 10; i++) {
      const file = `mock-test/central-govt-exams/airforce-${slug}-mock-test-${i}.html`;
      const html = read(file);
      assert.doesNotMatch(html, /id="mock-test-listing"|>Exam Hub<|>Official Syllabus<|>Next Set</, file);
      assert.match(html, /id="test-area"/, file);
      assert.match(html, /id="pause-mock"/, file);
    }
  }
});

test('Central maths formatter preserves notation, group boundaries and safe inline markup', () => {
  const context = vm.createContext({ window: { location: { pathname: '/' } }, document: {} });
  vm.runInContext(read('mock-test/central-govt-exams/question-content-renderer.js'), context);
  const { render } = context.window.ToolshalaQuestionContentRenderer;
  assert.equal(render(String.raw`$P(A \mid B), \eta, \chi, \varepsilon, \nu, \rho, \tau, \mathbb{R}$`), 'P(A | B), η, χ, ε, ν, ρ, τ, ℝ');
  assert.equal(render(String.raw`$a \leftrightarrow b, x \gg y, a \oplus b, \lfloor x\rfloor, \oint$`), 'a ↔ b, x ≫ y, a ⊕ b, ⌊ x⌋, ∮');
  assert.match(render(String.raw`$\sqrt{9-x^2}$`), /class="math-radicand"[^>]*border-top[^>]*>9-x<sup>2<\/sup><\/span>/);
  assert.match(render(String.raw`$\frac{1}{\sqrt{x}}$`), /math-den[^>]*>.*math-radicand/);
  assert.match(render(String.raw`$\binom{5}{2}$`), /math-binomial/);
  assert.match(render(String.raw`$\xrightarrow{\text{heat}}$`), /math-annotated-arrow.*heat.*⟶/);
  const matrix = render(String.raw`$\begin{pmatrix}1 & 2 \\ 3 & 4\end{pmatrix}$`);
  assert.equal([...matrix.matchAll(/math-matrix-cell/g)].length, 4);
  assert.match(matrix, /repeat\(2,auto\)/);
  assert.doesNotMatch(matrix, /<table/);
  assert.match(render(String.raw`$f(x)=\begin{cases}x^2,&x>0\\0,&x\leq0\end{cases}$`), /math-matrix-wrap.*\{<\/span>.*math-matrix/);
  assert.equal(render(String.raw`\(x^2\) and \[y_1\]`), 'x<sup>2</sup> and y<sub>1</sub>');
  assert.equal(render(String.raw`$\left\{x : x<0\right\}$`), '{x : x&lt;0}');
  assert.equal(render(String.raw`$\unknown$`), String.raw`\unknown`);
  assert.equal(render(String.raw`$a<b$`), 'a&lt;b');
  assert.equal(render('ab_a_bc_ab_a'), 'ab_a_bc_ab_a');
  assert.equal(render('$\u0008eta$'), 'β');
});

test('all central mock banks use the same renderer and leave no unresolved math tokens', () => {
  const folder = 'mock-test/central-govt-exams';
  const context = vm.createContext({ window: { location: { pathname: '/' } }, document: {} });
  vm.runInContext(read(`${folder}/question-content-renderer.js`), context);
  const { render } = context.window.ToolshalaQuestionContentRenderer;
  const files = fs.readdirSync(new URL(folder + '/', root)).filter(file => /-mock-test-\d+\.html$/.test(file));
  assert.equal(files.length, 140);
  let total = 0, fields = 0;
  for (const file of files) {
    const html = read(`${folder}/${file}`);
    assert.match(html, /<script src="\.\/question-content-renderer\.js"><\/script>/, file);
    assert.match(html, /function formatText\(value=''\)\{return window\.ToolshalaQuestionContentRenderer\.render\(value\);\}/, file);
    const config = JSON.parse(html.match(/const\s+testConfig\s*=\s*(\{[^\r\n]*\});/)[1]);
    const questions = config.sections.flatMap(section => section.questions);
    assert.equal(questions.length, config.totalQuestions, file);
    total += questions.length;
    for (const q of questions) for (const raw of [q.question, ...q.options, q.explanation]) {
      const result = render(raw);
      assert.doesNotMatch(result, /@@(?:R?MATH|RBLANK)_\d+@@|\\[A-Za-z]+|\$|[\x00-\x08\x0b\x0c\x0e-\x1f]/, `${file}, question ${q.id}`);
      fields++;
    }
  }
  assert.equal(total, 12100);
  assert.equal(fields, total * 6);
});

test('Army and NDA mock info boxes match the actual paper configuration', () => {
  for (const slug of ['army', 'nda']) for (let n = 1; n <= 10; n++) {
    const file = `mock-test/central-govt-exams/${slug}-mock-test-${n}.html`;
    const html = read(file);
    const config = JSON.parse(html.match(/const\s+testConfig\s*=\s*(\{[^\r\n]*\});/)[1]);
    for (const [label, value] of [['Total Questions', config.totalQuestions], ['Total Marks', config.totalMarks], ['Duration', config.durationMinutes + ' मिनट']]) {
      assert.ok(html.includes(`<strong>${label}:</strong> ${value}</p>`), `${file}: ${label}`);
    }
    if (slug === 'nda') {
      assert.match(html, /120 Questions • 150 Minutes • Hard/);
      assert.match(config.negativeMarking, /1\/3rd.*-0\.83/);
    }
  }
});
