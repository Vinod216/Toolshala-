#!/usr/bin/env node
/**
 * ToolShala SEO Pre-renderer & Canonical Fixer (Fixed)
 * ----------------------------------------------------
 * 1. Patches guide.html, tool.html, mock-test/exam.html with a single synchronous <head> canonical + robots tag.
 * 2. Pre-renders static HTML pages in /guides/, /tools/, and /mock-test/exams/ with:
 *    - Strictly ONE <link rel="canonical"> (removes the dynamic canonical script from static outputs)
 *    - Updated <title>, <meta description>, og:title, og:description, og:url, twitter:title, twitter:description
 *    - Fixed relative CSS/JS/Nav links (handles both "file" and "./file" and "../file")
 *    - Indexable page content from the same registries used by the browser
 *
 * Note: Ensure script.js and mock-test-data-renderer.js fall back to
 *   document.body.dataset.guideSlug / dataset.toolId / dataset.mockExam
 *   when window.location.search has no query param.
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const SITE_ORIGIN = 'https://toolshala.in';
const TODAY = new Date().toISOString().slice(0, 10);

function readIfExists(relPath) {
  const full = path.join(ROOT, relPath);
  return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null;
}

function writeFileEnsureDir(relPath, content) {
  const full = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadBrowserDataFile(relPath) {
  const code = readIfExists(relPath);
  if (!code) return {};
  const sandbox = { window: {}, globalThis: {}, console };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  try {
    vm.runInContext(code, sandbox, { filename: relPath });
  } catch (err) {
    console.warn(`[WARN] Could not evaluate ${relPath}:`, err.message);
  }
  return sandbox;
}

const SYNC_HEAD_CANONICAL = `    <meta name="robots" content="index, follow" />
    <script data-sync-canonical="true">
      (function () {
        var p = new URLSearchParams(window.location.search);
        var pathname = window.location.pathname;
        var param = pathname.endsWith('/guide.html') ? 'slug'
                  : pathname.endsWith('/tool.html') ? 'tool'
                  : pathname.endsWith('/mock-test/exam.html') ? 'exam' : '';
        var val = param ? p.get(param) : '';
        var canonicalHref = '${SITE_ORIGIN}' + pathname + (val ? '?' + param + '=' + encodeURIComponent(val) : '');
        var existing = document.querySelector('link[rel="canonical"]');
        if (existing) {
          existing.setAttribute('href', canonicalHref);
        } else {
          var link = document.createElement('link');
          link.setAttribute('rel', 'canonical');
          link.setAttribute('href', canonicalHref);
          document.head.appendChild(link);
        }
      })();
    </script>`;

function stripDynamicCanonical(html) {
  return html
    .replace(/^[\t ]*<script\b([^>]*)>([\s\S]*?)<\/script>[\t ]*\r?\n?|<script\b([^>]*)>([\s\S]*?)<\/script>/gim,
      (block, lineAttrs, lineCode, inlineAttrs, inlineCode) => {
        const attrs = lineAttrs ?? inlineAttrs;
        const code = lineCode ?? inlineCode;
        // Inspect each script separately, so unrelated inline code and JSON-LD survive.
        if (/\bsrc\s*=/i.test(attrs) || /\btype\s*=\s*['"]?application\//i.test(attrs)) return block;
        const canonicalValue = /['"]canonical['"]/i.test(code);
        const writesRel = /\.rel\s*=|\.setAttribute\s*\(\s*['"]rel['"]/i.test(code);
        const looksUpCanonical = /link\s*\[\s*rel\s*=\s*['"]?canonical\b/i.test(code);
        return /\bdata-sync-canonical\b/i.test(attrs) ||
          (canonicalValue && writesRel) || looksUpCanonical ? '' : block;
      })
    .replace(/^[\t ]*<link\b[^>]*>[\t ]*\r?\n?|<link\b[^>]*>/gim, (tag) => {
      const rel = tag.match(/\srel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s/>]+))/i);
      return (rel?.slice(1).find((value) => value != null) || '').split(/\s+/).some((value) =>
        value.toLowerCase() === 'canonical') ? '' : tag;
    });
}

// These slots come from the three known shells; the original children are placeholders.
function fillSlot(html, tag, marker, content) {
  const slot = new RegExp('(<'+tag+'\\b(?=[^>]*\\s'+marker+'(?:\\s|>))[^>]*>)[\\s\\S]*?(<\\/'+tag+'>)', 'i');
  if (!slot.test(html)) throw new Error('Missing template slot: ' + marker);
  return html.replace(slot, (_, open, close) => open + content + close);
}

const list = (values) => Array.isArray(values) ? values : [];
const paragraphs = (values) => list(values).map((text) => `<p>${escapeHtml(text)}</p>`).join('');
const items = (values) => list(values).map((text) => `<li>${escapeHtml(text)}</li>`).join('');
const bullets = (values) => list(values).length
  ? `<ul class="mt-3 list-disc space-y-2 pl-5 text-slate-700">${items(values)}</ul>`
  : '';
const id = (value) => `id=["']${value}["']`;

function fillGuide(html, guide, title, description, url) {
  const content = guide.guideContent || guide.content || {};
  const excerpt = guide.shortExcerpt || description;
  const introduction = content.intro || content.overview || guide.body || excerpt;
  const sections = list(content.sections).map((section) =>
    `<section><h2 class="text-2xl font-extrabold text-slate-900">${escapeHtml(section.heading)}</h2>` +
    `<div class="mt-3 space-y-3 text-slate-700">${paragraphs(section.paragraphs)}</div>` +
    bullets(section.bullets) + list(section.subSections).map((sub) =>
      `<div class="mt-4"><h3 class="text-lg font-bold text-slate-900">${escapeHtml(sub.heading)}</h3>` +
      paragraphs(sub.paragraphs) + bullets(sub.bullets) + '</div>').join('') + '</section>').join('');
  const faq = list(content.faq).map(({ question, answer }, index) =>
    `<details class="faq-item"${index === 0 ? ' open' : ''}><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}</p></details>`).join('');

  for (const [tag, name, value] of [
    ['h1', 'title', title], ['span', 'breadcrumb-current', title], ['p', 'intro', introduction],
    ['p', 'excerpt', excerpt], ['blockquote', 'snippet', content.featuredSnippet],
    ['p', 'conclusion', content.conclusion], ['span', 'keyword', guide.primaryKeyword],
    ['span', 'intent', guide.searchIntent], ['span', 'reading', guide.readingTime],
    ['span', 'status', guide.status], ['span', 'publish', guide.publishDate],
    ['span', 'author', guide.author || 'ToolShala Editorial Team'],
    ['h2', 'cta-title', content.cta?.title || 'Next Step'],
    ['p', 'cta-text', content.cta?.text || 'Explore related resources to take action.']
  ]) html = fillSlot(html, tag, 'data-guide-' + name, escapeHtml(value));

  html = fillSlot(html, 'div', 'data-guide-sections', sections);
  html = fillSlot(html, 'div', 'data-guide-faq-list', faq);
  for (const [marker, value] of [
    ['snippet', content.featuredSnippet], ['faq-wrap', faq], ['conclusion-wrap', content.conclusion]
  ]) {
    if (!value) {
      html = html.replace(new RegExp('<(?:section|blockquote)\\b[^>]*\\sdata-guide-' + marker + '(?=\\s|>)[^>]*>', 'i'),
        (tag) => tag.replace(/\bclass="/i, 'class="hidden '));
    }
  }

  const schema = {
    '@context': 'https://schema.org', '@type': 'Article', headline: title, description, url,
    mainEntityOfPage: url,
    datePublished: guide.publishDate, dateModified: guide.publishDate,
    author: { '@type': 'Organization', name: guide.author || 'ToolShala Editorial Team' },
    publisher: { '@type': 'Organization', name: 'ToolShala', url: SITE_ORIGIN + '/' }
  };
  return fillSlot(html, 'script', id('guideSchema'), '\n' +
    JSON.stringify(schema, null, 2).replace(/</g, '\\u003c') + '\n    ');
}

function fillTool(html, tool, title, description) {
  const fields = list(tool.fields).length ? tool.fields : list(tool.inputs);
  const labels = fields.filter((field) => field.label && field.required).map((field) => field.label);
  const cta = tool.ctaLabel || 'Generate';
  const steps = [
    labels.length ? `Provide: ${labels.join(', ')}.` : `Enter the details needed for ${title}.`,
    `Select “${cta}” to run ${title}.`,
    ...list(tool.tips)
  ];
  for (const [tag, name, value] of [
    ['h1', 'title', title], ['p', 'category', tool.category || 'Tool'],
    ['p', 'description', tool.description || description],
    ['h2', 'overview-title', `${title}: quick overview`],
    ['p', 'overview-text', tool.helperText || description],
    ['p', 'helper-text', tool.helperText], ['button', 'submit', cta]
  ]) html = fillSlot(html, tag, 'data-tool-' + name, escapeHtml(value));
  html = fillSlot(html, 'ul', 'data-tool-tips', items(tool.tips));
  return fillSlot(html, 'ul', 'data-tool-how-to', items(steps));
}

function getExamLink(exam, key, categories) {
  const base = new URL('/mock-test/exam.html', SITE_ORIGIN);
  if (exam.ctaLink) {
    const url = new URL(exam.ctaLink, base);
    if (url.origin === SITE_ORIGIN && url.pathname !== base.pathname && readIfExists(url.pathname.slice(1))) {
      return { href: url.pathname + url.search + url.hash, text: exam.ctaText || 'Start Mock Test' };
    }
  }
  const category = categories.find((entry) => list(entry.exams).includes(key));
  if (!category) return null;
  const hub = `/mock-test/${category.slug}/${key}.html`;
  if (readIfExists(hub.slice(1))) return { href: hub, text: exam.ctaText || 'Start Mock Test' };
  const categoryPath = `/mock-test/${category.slug}.html`;
  return readIfExists(categoryPath.slice(1)) ? { href: categoryPath, text: `Browse ${category.title}` } : null;
}

function fillExam(html, exam, key, categories) {
  const meta = [exam.category, exam.questionsCount && `${exam.questionsCount} questions`, exam.duration, exam.difficulty]
    .filter(Boolean).join(' • ');
  const link = getExamLink(exam, key, categories);
  html = fillSlot(html, 'h1', id('exam-title'), escapeHtml(exam.title || key));
  html = fillSlot(html, 'p', id('exam-description'), escapeHtml(exam.description || exam.practiceIntro));
  html = fillSlot(html, 'p', id('exam-meta'), escapeHtml(meta));
  return html.replace(/<\/article>/i, () =>
    (exam.practiceIntro ? `<p class="mt-4 text-slate-600">${escapeHtml(exam.practiceIntro)}</p>\n      ` : '') +
    (link ? `<p class="mt-4"><a class="btn-secondary" href="${escapeHtml(link.href)}">${escapeHtml(link.text)}</a></p>\n      ` : '') +
    '</article>');
}

function updateSocialMeta(html, { title, desc, url }) {
  const updates = [
    [/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`],
    [/<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${desc}" />`],
    [/<meta\s+property=["']og:title["'][^>]*>/i, `<meta property="og:title" content="${title}" />`],
    [/<meta\s+property=["']og:description["'][^>]*>/i, `<meta property="og:description" content="${desc}" />`],
    [/<meta\s+property=["']og:url["'][^>]*>/i, `<meta property="og:url" content="${url}" />`],
    [/<meta\s+name=["']twitter:title["'][^>]*>/i, `<meta name="twitter:title" content="${title}" />`],
    [/<meta\s+name=["']twitter:description["'][^>]*>/i, `<meta name="twitter:description" content="${desc}" />`],
  ];
  let out = html;
  for (const [pattern, replacement] of updates) {
    if (pattern.test(out)) {
      out = out.replace(pattern, () => replacement);
    } else {
      out = out.replace(/<\/head>/i, () => `    ${replacement}\n  </head>`);
    }
  }
  return out;
}

function rewriteRootRelativePaths(html, prefix) {
  const rootFiles = [
    'styles.css',
    'script.js',
    'mock-test-data-renderer.js',
    'toolshala-ai-provider.js',
    'tools-engine.js',
    'index.html',
    'guide.html',
    'tool.html',
    'mock-test.html',
    'about.html',
    'contact.html',
    'tools.html',
    'opportunities.html',
    'career.html',
    'templates.html',
    'guides.html',
  ];
  let out = html;
  for (const file of rootFiles) {
    const escaped = file.replace('.', '\\.');
    out = out.replace(new RegExp(`(href|src)=["'](?:\\.\\.?/)*${escaped}([?#][^"']*)?["']`, 'gi'), `$1="${prefix}${file}$2"`);
  }
  out = out.replace(/(href|src)=["'](?:\.\.?\/)*data\/([^"']*)["']/gi, `$1="${prefix}data/$2"`);
  return out;
}

function patchShellFile(relPath) {
  let html = readIfExists(relPath);
  if (!html) return false;
  html = stripDynamicCanonical(html);
  html = html.replace(/^[ \t]*<meta\s+name=["']robots["'][^>]*>[ \t]*\r?\n?/gim, '');
  html = html.replace(/^[ \t]*<\/head>/im, `${SYNC_HEAD_CANONICAL}\n  </head>`);
  writeFileEnsureDir(relPath, html);
  console.log(`[PATCHED] ${relPath} (synchronous <head> canonical + robots)`);
  return true;
}

patchShellFile('guide.html');
patchShellFile('tool.html');
patchShellFile('mock-test/exam.html');

const articlesEnv = loadBrowserDataFile('data/articles.js');
const toolsEnv = loadBrowserDataFile('data/tool-definitions.js');
const mockEnv = loadBrowserDataFile('data/mock-test-categories.js');

const articlesList = Array.isArray(articlesEnv.ARTICLES)
  ? articlesEnv.ARTICLES
  : Array.isArray(articlesEnv.articles)
  ? articlesEnv.articles
  : Array.isArray(articlesEnv.ToolShalaArticleContent?.collections?.seoGuides)
  ? articlesEnv.ToolShalaArticleContent.collections.seoGuides
  : [];

const toolDefinitions = toolsEnv.TOOL_DEFINITIONS || toolsEnv.toolDefinitions || toolsEnv.ToolShalaToolDefinitions || {};
const toolsObj = Array.isArray(toolDefinitions)
  ? Object.fromEntries(toolDefinitions.filter((tool) => tool?.id).map((tool) => [tool.id, tool]))
  : toolDefinitions;
const mockData = mockEnv.MOCK_TEST_DATA || mockEnv.mockTestData || {};
const examsObj = mockData.exams || {};

const prerenderedUrls = [];

// 1. Pre-render static guides (/guides/<slug>.html)
const guideShell = readIfExists('guide.html');
if (guideShell && articlesList.length > 0) {
  for (const item of articlesList) {
    if (!item || !item.slug) continue;
    const slug = String(item.slug).replace(/^\/?guides\//, '').replace(/^\/+/, '');
    if (!slug) continue;
    const heading = item.title || slug;
    const description = item.metaDescription || item.description || item.shortExcerpt || item.summary;
    const title = escapeHtml(item.metaTitle || `${heading} | ToolShala`);
    const desc = escapeHtml(description);
    const url = `${SITE_ORIGIN}/guides/${slug}.html`;
    let out = stripDynamicCanonical(guideShell);
    out = updateSocialMeta(out, { title, desc, url });
    out = rewriteRootRelativePaths(out, '../');
    out = out.replace(/^[ \t]*<\/head>/im, `    <link rel="canonical" href="${url}" />\n  </head>`);
    out = out.replace(/<body([^>]*)>/i, `<body$1 data-guide-slug="${escapeHtml(slug)}">`);
    out = fillGuide(out, item, heading, description, url);
    writeFileEnsureDir(`guides/${slug}.html`, out);
    prerenderedUrls.push({ loc: url, priority: '0.75' });
  }
  console.log(`[SSG] Pre-rendered ${articlesList.length} static guide pages in /guides/`);
}

// 2. Pre-render static tools (/tools/<slug>.html)
const toolShell = readIfExists('tool.html');
const toolKeys = Object.keys(toolsObj);
if (toolShell && toolKeys.length > 0) {
  for (const key of toolKeys) {
    const t = toolsObj[key];
    if (!t) continue;
    const heading = t.title || key;
    const description = t.metaDescription || t.description || t.helperText || heading;
    const title = escapeHtml(`${heading} | ToolShala`);
    const desc = escapeHtml(description);
    const url = `${SITE_ORIGIN}/tools/${key}.html`;
    let out = stripDynamicCanonical(toolShell);
    out = updateSocialMeta(out, { title, desc, url });
    out = rewriteRootRelativePaths(out, '../');
    out = out.replace(/^[ \t]*<\/head>/im, `    <link rel="canonical" href="${url}" />\n  </head>`);
    out = out.replace(/<body([^>]*)>/i, `<body$1 data-tool-id="${escapeHtml(key)}">`);
    out = fillTool(out, t, heading, description);
    writeFileEnsureDir(`tools/${key}.html`, out);
    prerenderedUrls.push({ loc: url, priority: '0.80' });
  }
  console.log(`[SSG] Pre-rendered ${toolKeys.length} static tool pages in /tools/`);
}

// 3. Pre-render static exam hubs (/mock-test/exams/<slug>.html)
const examShell = readIfExists('mock-test/exam.html');
const examKeys = Object.keys(examsObj);
if (examShell && examKeys.length > 0) {
  for (const key of examKeys) {
    const ex = examsObj[key];
    if (!ex) continue;
    const title = escapeHtml(`${ex.title || key} Mock Test | ToolShala`);
    const desc = escapeHtml(ex.description || `Attempt free ${ex.title || key} mock tests on ToolShala.`);
    const url = `${SITE_ORIGIN}/mock-test/exams/${key}.html`;
    let out = stripDynamicCanonical(examShell);
    out = updateSocialMeta(out, { title, desc, url });
    out = rewriteRootRelativePaths(out, '../../');
    out = out.replace(/^[ \t]*<\/head>/im, `    <link rel="canonical" href="${url}" />\n  </head>`);
    out = out.replace(/<body([^>]*)>/i, `<body$1 data-mock-exam="${escapeHtml(key)}">`);
    out = fillExam(out, ex, key, list(mockData.categories));
    writeFileEnsureDir(`mock-test/exams/${key}.html`, out);
    prerenderedUrls.push({ loc: url, priority: '0.80' });
  }
  console.log(`[SSG] Pre-rendered ${examKeys.length} static exam pages in /mock-test/exams/`);
}

console.log(`[DONE] SEO fix complete (${TODAY}). Total pre-rendered static URLs: ${prerenderedUrls.length}`);
