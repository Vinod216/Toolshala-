import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const repo = new URL('../', import.meta.url);
const read = (file) => readFileSync(new URL(file, repo), 'utf8');
const source = read('script.js');
const render = source.replace('  renderSeoGuideDetail();', '  renderSeoGuideDetail();\n  return;');
assert.notEqual(render, source);

class Node {
  attrs = {};
  children = new Map();
  innerHTML = '';
  textContent = '';
  classList = { add() {}, remove() {}, toggle() {} };
  querySelector(key) {
    if (!this.children.has(key)) this.children.set(key, new Node());
    return this.children.get(key);
  }
  getAttribute(key) { return this.attrs[key]; }
  setAttribute(key, value) { this.attrs[key] = value; }
  appendChild() {}
}

function runtime(base) {
  const document = {
    readyState: 'loading',
    currentScript: { src: new URL('script.js', base).href, hasAttribute: () => false },
    head: new Node(),
    createElement: () => new Node(),
    querySelector(selector) { return selector === 'link[rel="canonical"]' ? this.canonical : null; },
    querySelectorAll: () => [],
    getElementById(key) { return this.nodes[key] || null; },
    addEventListener(event, fn) { if (event === 'DOMContentLoaded') this.start = fn; }
  };
  const window = { addEventListener() {} };
  const context = vm.createContext({ URL, URLSearchParams, document, window, console: { warn() {} } });
  for (const file of ['data/content.js', 'data/articles.js']) vm.runInContext(read(file), context);
  vm.runInContext(render, context);
  const articleList = window.ToolShalaArticleContent.collections.seoGuides;
  const articleSlug = (article) => article.slug.replace(/^\/guides\//, '');

  return {
    articleList, articleSlug,
    page(file, slug, ids) {
      window.location = new URL(file, base);
      document.body = new Node();
      document.body.dataset = { guideSlug: slug };
      document.canonical = new Node();
      document.nodes = Object.fromEntries(ids.map((key) => [key, new Node()]));
      document.start();
      return { nodes: document.nodes, canonical: document.canonical };
    }
  };
}

const hrefs = (html) => [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(([, value]) => value.replaceAll('&amp;', '&'));
function checkLocal(href, base, from) {
  const root = new URL(base);
  const url = new URL(href, new URL(from, root));
  if (url.origin !== root.origin) return;
  assert.ok(url.pathname.startsWith(root.pathname), `${from}: ${href} leaves the site root`);
  const file = url.pathname.slice(root.pathname.length) || 'index.html';
  assert.doesNotMatch(file, /^Toolshala-\//, `${from}: ${href} has two project prefixes`);
  assert.ok(existsSync(new URL(file, repo)), `${from}: no file at ${href}`);
}

for (const base of ['https://example.github.io/Toolshala-/', 'https://toolshala.in/']) {
  test(`every registered guide is discoverable, with valid Career and Home links on ${base}`, () => {
    const { articleList, articleSlug, page } = runtime(base);
    const { nodes } = page('guides.html', undefined, ['featuredSeoGuidesGrid', 'seoGuidesGrid']);
    const links = [...hrefs(nodes.featuredSeoGuidesGrid.innerHTML), ...hrefs(nodes.seoGuidesGrid.innerHTML)];
    const registered = new Set(articleList.map(articleSlug));
    assert.equal(links.length, registered.size);
    assert.equal(new Set(links).size, registered.size);
    assert.ok(links.some((href) => href.endsWith('/local-seo-specialist-roadmap-for-small-businesses.html')));
    for (const href of links) checkLocal(href, base, 'guides.html');

    for (const [file, id, count] of [
      ['career.html', 'careerGuidesGrid', 6], ['index.html', 'homeCareerGuidesGrid', 4]
    ]) {
      const cardLinks = hrefs(page(file, undefined, [id]).nodes[id].innerHTML);
      assert.equal(cardLinks.length, count);
      cardLinks.forEach((href) => checkLocal(href, base, file));
    }
  });

  test(`guide article buttons, related resources and retired query alias stay valid on ${base}`, () => {
    const { articleList, articleSlug, page } = runtime(base);
    for (const article of articleList) {
      const slug = articleSlug(article);
      const file = `guides/${slug}.html`;
      const detail = page(file, slug, ['seoGuideDetailPage']).nodes.seoGuideDetailPage;
      assert.equal(detail.children.get('[data-guide-title]')?.textContent, article.title);
      for (const node of detail.children.values()) {
        if (node.attrs.href) checkLocal(node.attrs.href, base, file);
        hrefs(node.innerHTML).forEach((href) => checkLocal(href, base, file));
      }
    }
    const legacy = 'guide.html?slug=no-code-automation-specialist-roadmap-for-beginners';
    const { nodes, canonical } = page(legacy, undefined, ['seoGuideDetailPage']);
    assert.match(nodes.seoGuideDetailPage.children.get('[data-guide-title]').textContent, /Business Automation Specialist/i);
    assert.equal(canonical.attrs.href, 'https://toolshala.in/guides/business-automation-specialist-roadmap.html');
  });
}

test('guide registry and no-script Career cards no longer point at absent resources', () => {
  const { articleList } = runtime('https://toolshala.in/');
  const slugs = new Set(articleList.map((item) => item.slug));
  for (const article of articleList) {
    for (const href of article.relatedLinks || []) {
      if (href.startsWith('/guides/')) assert.ok(slugs.has(href), `${article.slug}: ${href}`);
    }
    const cta = (article.guideContent || article.content)?.cta;
    for (const href of [cta?.primaryLink, cta?.secondaryLink]) {
      assert.notEqual(href, './professional-email-template.html');
      assert.notEqual(href, './resume-summary-generator.html');
    }
  }
  const career = read('career.html');
  assert.doesNotMatch(career, /Quiz Launching Soon|>Notify Me<|href="\.\/career\.html"[^>]*>Read Guide</);
  assert.match(career, /href="\.\/tools\/career-path-quiz\.html"[^>]*>Take Career Quiz</);
  assert.equal([...career.matchAll(/href="(\.\/guides\/[^"]+)"[^>]*>Read Guide</g)].length, 4);
});
