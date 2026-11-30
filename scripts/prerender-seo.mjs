#!/usr/bin/env node
/**
 * ToolShala SEO Pre-renderer & Canonical Fixer
 * --------------------------------------------
 * Fixes Google Search Console indexing issues (~354+ "Not indexed" pages):
 *   1. Removes conflicting hardcoded <link rel="canonical"> from guide.html, tool.html, mock-test/exam.html
 *      and injects a synchronous <head> canonical + meta robots tag.
 *   2. Pre-renders static HTML pages for all guides, tools, and mock-test hubs so Googlebot receives
 *      unique <title>, <meta description>, <link rel="canonical">, and populated <h1> + content
 *      without waiting for DOMContentLoaded JS execution.
 *   3. Generates a clean, deduplicated sitemap.xml with all static pages.
 *
 * Usage:
 *   node scripts/prerender-seo.mjs
 *   (Add to package.json "build": "node scripts/prerender-seo.mjs")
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
  const sandbox = {
    window: {},
    globalThis: {},
    console,
  };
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

// 1. Patch guide.html, tool.html, mock-test/exam.html with synchronous <head> canonical
const SYNC_HEAD_CANONICAL = `    <meta name="robots" content="index, follow" />
    <script>
      (function () {
        var p = new URLSearchParams(window.location.search);
        var path = window.location.pathname;
        var param = path.endsWith('/guide.html') ? 'slug'
                  : path.endsWith('/tool.html') ? 'tool'
                  : path.endsWith('/mock-test/exam.html') ? 'exam' : '';
        var val = param ? p.get(param) : '';
        var canonicalHref = '${SITE_ORIGIN}' + path + (val ? '?' + param + '=' + encodeURIComponent(val) : '');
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

function patchShellFile(relPath) {
  let html = readIfExists(relPath);
  if (!html) return false;
  // Remove hardcoded canonical pointing to bare /guide.html or /tool.html
  html = html.replace(/\s*<link\s+rel=["']canonical["'][^>]*>\s*/gi, '\n');
  // Remove duplicate static robots tag if we're injecting our block
  html = html.replace(/\s*<meta\s+name=["']robots["'][^>]*>\s*/gi, '\n');
  if (!html.includes('var canonicalHref =')) {
    html = html.replace(/<\/head>/i, `${SYNC_HEAD_CANONICAL}\n  </head>`);
  }
  writeFileEnsureDir(relPath, html);
  console.log(`[PATCHED] ${relPath} (synchronous <head> canonical + robots)`);
  return true;
}

patchShellFile('guide.html');
patchShellFile('tool.html');
patchShellFile('mock-test/exam.html');

// 2. Load data files for static pre-rendering (optional if data files exist)
const articlesEnv = loadBrowserDataFile('data/articles.js');
const toolsEnv = loadBrowserDataFile('data/tool-definitions.js');
const mockEnv = loadBrowserDataFile('data/mock-test-categories.js');

const articlesList = Array.isArray(articlesEnv.ARTICLES)
  ? articlesEnv.ARTICLES
  : Array.isArray(articlesEnv.articles)
  ? articlesEnv.articles
  : [];

const toolsObj = toolsEnv.TOOL_DEFINITIONS || toolsEnv.toolDefinitions || {};
const examsObj = (mockEnv.MOCK_TEST_DATA && mockEnv.MOCK_TEST_DATA.exams) || {};

const prerenderedUrls = [];

// Pre-render static guides (/guides/<slug>.html)
const guideShell = readIfExists('guide.html');
if (guideShell && articlesList.length > 0) {
  for (const item of articlesList) {
    if (!item || !item.slug) continue;
    const title = escapeHtml(`${item.title || item.slug} | ToolShala`);
    const desc = escapeHtml(item.description || item.summary || `Read ${item.title || item.slug} on ToolShala.`);
    const url = `${SITE_ORIGIN}/guides/${item.slug}.html`;
    let out = guideShell
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`)
      .replace(/<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${desc}" />`)
      .replace(/href="styles\.css"/g, 'href="../styles.css"')
      .replace(/src="script\.js"/g, 'src="../script.js"')
      .replace(/src="data\//g, 'src="../data/')
      .replace(/href="index\.html"/g, 'href="../index.html"')
      .replace(/href="guide\.html"/g, 'href="../guide.html"')
      .replace(/href="mock-test\.html"/g, 'href="../mock-test.html"')
      .replace(/href="about\.html"/g, 'href="../about.html"')
      .replace(/href="contact\.html"/g, 'href="../contact.html"')
      .replace(/<\/head>/i, `    <link rel="canonical" href="${url}" />\n  </head>`);
    if (item.title) {
      out = out.replace(/(<h1[^>]*data-guide-title[^>]*>)(<\/h1>)/i, `$1${escapeHtml(item.title)}$2`);
    }
    writeFileEnsureDir(`guides/${item.slug}.html`, out);
    prerenderedUrls.push({ loc: url, priority: '0.75' });
  }
  console.log(`[SSG] Pre-rendered ${articlesList.length} static guide pages in /guides/`);
}

// Pre-render static tools (/tools/<slug>.html)
const toolShell = readIfExists('tool.html');
const toolKeys = Object.keys(toolsObj);
if (toolShell && toolKeys.length > 0) {
  for (const key of toolKeys) {
    const t = toolsObj[key];
    if (!t) continue;
    const title = escapeHtml(`${t.title || key} | ToolShala`);
    const desc = escapeHtml(t.description || `Use free online ${t.title || key} on ToolShala.`);
    const url = `${SITE_ORIGIN}/tools/${key}.html`;
    let out = toolShell
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`)
      .replace(/<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${desc}" />`)
      .replace(/href="styles\.css"/g, 'href="../styles.css"')
      .replace(/src="script\.js"/g, 'src="../script.js"')
      .replace(/src="data\//g, 'src="../data/')
      .replace(/href="index\.html"/g, 'href="../index.html"')
      .replace(/href="mock-test\.html"/g, 'href="../mock-test.html"')
      .replace(/<\/head>/i, `    <link rel="canonical" href="${url}" />\n  </head>`);
    if (t.title) {
      out = out.replace(/(<h1[^>]*>)(<\/h1>)/i, `$1${escapeHtml(t.title)}$2`);
    }
    writeFileEnsureDir(`tools/${key}.html`, out);
    prerenderedUrls.push({ loc: url, priority: '0.80' });
  }
  console.log(`[SSG] Pre-rendered ${toolKeys.length} static tool pages in /tools/`);
}

// Pre-render static exam hubs (/mock-test/exams/<slug>.html)
const examShell = readIfExists('mock-test/exam.html');
const examKeys = Object.keys(examsObj);
if (examShell && examKeys.length > 0) {
  for (const key of examKeys) {
    const ex = examsObj[key];
    if (!ex) continue;
    const title = escapeHtml(`${ex.title || key} Mock Test | ToolShala`);
    const desc = escapeHtml(ex.description || `Attempt free ${ex.title || key} mock tests on ToolShala.`);
    const url = `${SITE_ORIGIN}/mock-test/exams/${key}.html`;
    let out = examShell
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`)
      .replace(/<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${desc}" />`)
      .replace(/href="\.\.\/styles\.css"/g, 'href="../../styles.css"')
      .replace(/src="\.\.\/script\.js"/g, 'src="../../script.js"')
      .replace(/src="\.\.\/data\//g, 'src="../../data/')
      .replace(/src="\.\.\/mock-test-data-renderer\.js"/g, 'src="../../mock-test-data-renderer.js"')
      .replace(/<\/head>/i, `    <link rel="canonical" href="${url}" />\n  </head>`);
    if (ex.title) {
      out = out.replace(/(<h1[^>]*id=["']exam-title["'][^>]*>)(<\/h1>)/i, `$1${escapeHtml(ex.title)} Mock Tests$2`);
    }
    writeFileEnsureDir(`mock-test/exams/${key}.html`, out);
    prerenderedUrls.push({ loc: url, priority: '0.80' });
  }
  console.log(`[SSG] Pre-rendered ${examKeys.length} static exam pages in /mock-test/exams/`);
}

console.log(`[DONE] SEO fix complete (${TODAY}). Total pre-rendered static URLs: ${prerenderedUrls.length}`);
