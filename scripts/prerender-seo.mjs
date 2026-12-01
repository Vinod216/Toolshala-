#!/usr/bin/env node
/**
 * ToolShala SEO Pre-renderer & Canonical Fixer (Fixed)
 * ----------------------------------------------------
 * 1. Patches guide.html, tool.html, mock-test/exam.html with a single synchronous <head> canonical + robots tag.
 * 2. Pre-renders static HTML pages in /guides/, /tools/, and /mock-test/exams/ with:
 *    - Strictly ONE <link rel="canonical"> (removes the dynamic canonical script from static outputs)
 *    - Updated <title>, <meta description>, og:title, og:description, og:url, twitter:title, twitter:description
 *    - Fixed relative CSS/JS/Nav links (handles both "file" and "./file" and "../file")
 *    - Body data attributes (data-guide-slug, data-tool-id, data-mock-exam) + populated <h1>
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
    .replace(/\s*<script[^>]*data-sync-canonical="true"[^>]*>[\s\S]*?<\/script>\s*/gi, '\n')
    .replace(/\s*<script>\s*\(function\s*\(\)\s*\{[\s\S]*?var canonicalHref[\s\S]*?\}\)\(\);\s*<\/script>\s*/gi, '\n')
    .replace(/\s*<link\s+rel=["']canonical["'][^>]*>\s*/gi, '\n');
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
      out = out.replace(pattern, replacement);
    } else {
      out = out.replace(/<\/head>/i, `    ${replacement}\n  </head>`);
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
  html = html.replace(/\s*<meta\s+name=["']robots["'][^>]*>\s*/gi, '\n');
  html = html.replace(/<\/head>/i, `${SYNC_HEAD_CANONICAL}\n  </head>`);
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
const examsObj = mockEnv.MOCK_TEST_DATA?.exams || mockEnv.mockTestData?.exams || {};

const prerenderedUrls = [];

// 1. Pre-render static guides (/guides/<slug>.html)
const guideShell = readIfExists('guide.html');
if (guideShell && articlesList.length > 0) {
  for (const item of articlesList) {
    if (!item || !item.slug) continue;
    const slug = String(item.slug).replace(/^\/?guides\//, '').replace(/^\/+/, '');
    if (!slug) continue;
    const title = escapeHtml(item.metaTitle || `${item.title || slug} | ToolShala`);
    const desc = escapeHtml(item.description || item.metaDescription || item.summary || `Read ${item.title || slug} on ToolShala.`);
    const url = `${SITE_ORIGIN}/guides/${slug}.html`;
    let out = stripDynamicCanonical(guideShell);
    out = updateSocialMeta(out, { title, desc, url });
    out = rewriteRootRelativePaths(out, '../');
    out = out.replace(/<\/head>/i, `    <link rel="canonical" href="${url}" />\n  </head>`);
    out = out.replace(/<body([^>]*)>/i, `<body$1 data-guide-slug="${escapeHtml(slug)}">`);
    if (item.title) {
      out = out.replace(/(<h1[^>]*data-guide-title[^>]*>)(<\/h1>)/i, `$1${escapeHtml(item.title)}$2`);
    }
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
    const title = escapeHtml(`${t.title || key} | ToolShala`);
    const desc = escapeHtml(t.description || `Use free online ${t.title || key} on ToolShala.`);
    const url = `${SITE_ORIGIN}/tools/${key}.html`;
    let out = stripDynamicCanonical(toolShell);
    out = updateSocialMeta(out, { title, desc, url });
    out = rewriteRootRelativePaths(out, '../');
    out = out.replace(/<\/head>/i, `    <link rel="canonical" href="${url}" />\n  </head>`);
    out = out.replace(/<body([^>]*)>/i, `<body$1 data-tool-id="${escapeHtml(key)}">`);
    if (t.title) {
      out = out.replace(/(<h1[^>]*>)(<\/h1>)/i, `$1${escapeHtml(t.title)}$2`);
    }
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
    out = out.replace(/<\/head>/i, `    <link rel="canonical" href="${url}" />\n  </head>`);
    out = out.replace(/<body([^>]*)>/i, `<body$1 data-mock-exam="${escapeHtml(key)}">`);
    if (ex.title) {
      out = out.replace(/(<h1[^>]*id=["']exam-title["'][^>]*>)(<\/h1>)/i, `$1${escapeHtml(ex.title)} Mock Tests$2`);
    }
    writeFileEnsureDir(`mock-test/exams/${key}.html`, out);
    prerenderedUrls.push({ loc: url, priority: '0.80' });
  }
  console.log(`[SSG] Pre-rendered ${examKeys.length} static exam pages in /mock-test/exams/`);
}

console.log(`[DONE] SEO fix complete (${TODAY}). Total pre-rendered static URLs: ${prerenderedUrls.length}`);
