// Produce the static site for Netlify or GitHub Pages without editing source files.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'https://toolshala.in';
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\"', '&quot;');
const withoutExtension = file => file.replace(/\.html$/, '');
const sitePath = file => file === 'index.html' ? '/' : '/' + file;
const routes = new Set([...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map(([, url]) => new URL(url).pathname.slice(1) || 'index.html'));
const { window } = vm.createContext({ window: {} });
vm.runInNewContext(read('data/mock-test-categories.js'), { window });
const { categories, exams, numberedPapers, renderNumberedPaperCard, examHubSeo, renderCategoryExamSection } = window.mockTestData;

function link(file, title) {
  if (!routes.has(file)) throw new Error(`Missing directory target: ${file}`);
  return `<a class="btn-secondary" href="/${file}">${escape(title)}</a>`;
}

// Only populate empty placeholders. The interactive filters replace these links.
function fill(html, id, content) {
  const pattern = new RegExp(`(<[^>]+ id="${id}"[^>]*>)\\s*(?=</)`);
  return html.replace(pattern, (_, open) => open + content);
}

// Regenerate only the marked Rajasthan grids. Checked-in cards also work on
// Pages when the repository is published directly, without this build step.
const rajasthanCardBlock = /(<!-- rajasthan-cards:start -->)[\s\S]*?(<!-- rajasthan-cards:end -->)/;

function renderRajasthanCards(html, exam) {
  const cards = numberedPapers(exam).map(paper =>
    renderNumberedPaperCard(exam, paper, './' + paper.path.split('/').at(-1), { discoverable: routes.has(paper.path.slice(1)) })
  ).join('\n');
  return html.replace(rajasthanCardBlock, (_, start, end) => `${start}\n${cards}\n          ${end}`);
}

function syncRajasthanCards() {
  for (const exam of Object.values(exams)) {
    if (exam.categorySlug !== 'rajasthan-govt-exams') continue;
    const file = exam.ctaLink.slice(1);
    const html = read(file);
    if (!rajasthanCardBlock.test(html)) continue;
    const updated = renderRajasthanCards(html, exam);
    if (updated !== html) fs.writeFileSync(path.join(root, file), updated);
  }
}

function renderHub(html, file) {
  if (file === 'mock-test.html') {
    return fill(html, 'mock-test-categories', categories.map(cat =>
      link(`mock-test/${cat.slug}.html`, cat.title)).join('\n'));
  }
  const category = categories.find(cat => file === `mock-test/${cat.slug}.html`);
  if (category) {
    html = fill(html, 'category-title', escape(category.title));
    html = fill(html, 'category-intro', escape(category.description));
    const links = category.exams.map((key, idx) => {
      const exam = exams[key];
      const fallback = link(exam.ctaLink.slice(1), exam.title);
      return renderCategoryExamSection(exam, idx, exam.ctaLink, { reveal: false }) ?? fallback;
    });
    return fill(html, 'category-exam-sections', links.join('\n'));
  }
  const match = html.match(/<body [^>]*data-(mock|rajasthan)-exam="([^"]+)"/);
  if (!match) return html;
  const [, kind, key] = match;
  const exam = exams[key];
  if (!exam || exam.ctaLink !== '/' + file) return html;
  if (kind === 'rajasthan' && rajasthanCardBlock.test(html)) return renderRajasthanCards(html, exam);
  const generated = html.includes('id="mock-exam-page"');
  const cards = numberedPapers(exam).map(paper =>
    renderNumberedPaperCard(exam, paper, paper.path, {
      configuredFormat: generated,
      discoverable: routes.has(paper.path.slice(1))
    })
  ).join('\n');
  if (generated) {
    const { heading, title, description } = examHubSeo(exam);
    html = html.replace(/<title>[^<]*<\/title>/i, () => `<title>${escape(title)}</title>`);
    html = html.replace(/(<meta\s+(?:name|property)="(?:description|og:description|twitter:description)"\s+content=")[^"]*/gi,
      (_, open) => open + escape(description));
    html = html.replace(/(<meta\s+(?:name|property)="(?:og:title|twitter:title)"\s+content=")[^"]*/gi,
      (_, open) => open + escape(title));
    html = html.replace(/(<h1 id="exam-title"[^>]*>)[^<]*/i, (_, open) => open + escape(heading));
    if (html.includes('id="numbered-exam-mocks"')) return html;
    return html.replace(/(<article id="mock-exam-page"[^>]*>[\s\S]*?<\/article>)/, (_, article) => `${article}
      <section id="numbered-exam-mocks" class="mt-8" aria-labelledby="numbered-exam-mocks-title">
        <div class="section-head"><h2 id="numbered-exam-mocks-title">Mock tests and practice sets</h2><p>Choose a test from 1 to 10. Papers that are not yet published may not open.</p></div>
        <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
${cards}
        </div>
      </section>`);
  }
  const prefix = kind === 'mock' ? 'teaching' : 'rajasthan';
  html = fill(html, prefix + '-exam-title', escape(exam.title) + ' Mock Tests');
  html = fill(html, prefix + '-exam-intro', escape(exam.description));
  // BSTC and PTET have a static anchor-only fallback. Upgrade its links to
  // full cards in the export without replacing any hand-authored card grids.
  const anchorFallback = new RegExp(`(<div\\s+id="${prefix}-exam-mocks"[^>]*>)\\s*(?:<a\\b[^>]*>[^<]*<\\/a>\\s*)+(<\\/div>)`, 'i');
  html = html.replace(anchorFallback, (_, open, close) => `${open}\n${cards}\n${close}`);
  return fill(html, prefix + '-exam-mocks', cards);
}

function pageTitle(file) {
  const title = read(file).match(/<title>([^<]+)<\/title>/i)?.[1];
  if (!title) throw new Error('Missing title on ' + file);
  return title.split(' | ')[0].replaceAll('&amp;', '&').replaceAll('&#39;', "'").trim();
}

function directory(items) {
  return items.map(([file, title]) => link(file, title)).join('\n');
}

function redirects(legacy) {
  const rules = [];
  const redirect = (from, file) => {
    if (!routes.has(file)) throw new Error('Invalid redirect target ' + file);
    rules.push(`${from} ${sitePath(file)} 301!`);
  };
  // Only forward known old IDs, before the rules for empty detail pages.
  const aliases = {
    '10th-ke-baad-kya-karein-complete-career-roadmap': '10th-ke-baad-kya-karein',
    '12th-ke-baad-best-career-options-in-india': '12th-ke-baad-best-career-options',
    'best-skills-to-learn-in-2026-for-students': 'best-skills-to-learn-in-2026',
    'business-analyst-roadmap-for-beginners': 'business-analyst-roadmap',
    'graphic-designer-roadmap-for-beginners': 'graphic-designer-roadmap',
    'no-code-automation-specialist-roadmap-for-beginners': 'business-automation-specialist-roadmap',
    'how-to-find-internship': 'internship-kaise-dhoondein'
  };
  for (const [base, param, folder, fallback] of [
    ['guide', 'slug', 'guides/', 'guides.html'],
    ['tool', 'tool', 'tools/', 'tools.html'],
    ['mock-test/exam', 'exam', null, 'mock-test.html']
  ]) {
    const targets = new Map();
    for (const file of routes) {
      if (folder && file.startsWith(folder)) targets.set(withoutExtension(file.slice(folder.length)), file);
    }
    if (param === 'exam') {
      for (const { slug, ctaLink } of Object.values(exams)) {
        const file = ctaLink.slice(1);
        const oldPath = '/mock-test/exams/' + slug + '.html';
        targets.set(slug, file);
        redirect(oldPath, file);
        redirect(withoutExtension(oldPath), file);
      }
    }
    if (base === 'guide') {
      for (const [alias, slug] of Object.entries(aliases)) {
        const target = targets.get(slug);
        const oldPath = '/guides/' + alias + '.html';
        if (!target || !fs.existsSync(path.join(root, target))) {
          throw new Error(`Missing canonical guide for ${oldPath}: ${slug}`);
        }
        if (routes.has(oldPath.slice(1))) throw new Error(`Legacy guide must stay out of the sitemap: ${oldPath}`);
        // The static HTML forwards also cover raw-branch GitHub Pages. Serve a
        // forced 301 on Netlify for both old direct URL forms instead.
        redirect(oldPath, target);
        redirect(withoutExtension(oldPath), target);
        targets.set(alias, target);
      }
    }
    legacy['/' + base] = { param, targets: Object.fromEntries([...targets].map(([slug, file]) => [slug, sitePath(file)])) };
    for (const source of ['/' + base, '/' + base + '.html']) {
      for (const [slug, file] of targets) redirect(`${source} ${param}=${slug}`, file);
      redirect(source, fallback);
    }
  }
  // Set 10 now has its own slot. Do not send it to the retired duplicate set 8.
  // Keep the legacy standalone forms available at their explicit .html paths.
  for (const slug of ['instagram-caption-generator', 'leave-application-generator', 'resume-headline-generator']) {
    redirect('/' + slug, 'tools/' + slug + '.html');
  }
  redirect('/index.html', 'index.html');
  for (const file of routes) redirect('/' + withoutExtension(file), file);
  return rules.join('\n') + '\n';
}

// GitHub Pages does not process Netlify's _redirects file. Generate lightweight
// forwards in its artifact only; they are not source pages or sitemap entries.
function writePagesExamForwards(output) {
  const folder = 'mock-test/exams';
  fs.mkdirSync(path.join(output, folder), { recursive: true });
  for (const { slug, ctaLink } of Object.values(exams)) {
    const canonical = escape(origin + ctaLink);
    const target = escape(path.posix.relative(folder, ctaLink.slice(1)));
    fs.writeFileSync(path.join(output, folder, slug + '.html'),
      `<!doctype html>
<html lang="en"><head>
  <meta charset="utf-8">
  <title>Exam page moved | ToolShala</title>
  <link rel="canonical" href="${canonical}">
  <meta http-equiv="refresh" content="0; url=${target}">
</head><body><p>This exam page moved. <a href="${target}">Continue to the new page</a>.</p></body></html>
`);
  }
}

// Social crawlers read static head markup; they may not render JavaScript or SVG.
// Use one branded JPEG for the shared image without changing page-specific SEO.
export function socialPreview(html) {
  return html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i, head => {
    const attr = (tag, name) => tag.match(new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, 'is'))?.[2];
    const key = tag => (attr(tag, 'property') || attr(tag, 'name') || '').toLowerCase();
    const tags = () => [...head.matchAll(/<meta\b[^>]*>/gi)].map(([tag]) => tag);
    const get = name => attr(tags().find(tag => key(tag) === name) || '', 'content');
    const image = origin + '/og-cover.jpg';
    const alt = 'ToolShala — free mock tests, AI and study tools, and career guides';
    const set = (name, value, replace = false) => {
      const tag = tags().find(tag => key(tag) === name);
      if (tag && !replace) return;
      const markup = `<meta ${name.startsWith('og:') ? 'property' : 'name'}="${name}" content="${value}" />`;
      head = tag ? head.replace(tag, () => markup) : head.replace('</head>', () => `  ${markup}\n  </head>`);
    };
    const title = head.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim().replaceAll('"', '&quot;');
    if (title) set('og:title', title);
    const description = get('og:description') || get('description') || (title && `Explore ${title} on ToolShala.`);
    if (description) set('og:description', description.replaceAll('"', '&quot;'));
    const canonical = head.match(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/i)?.[1];
    if (canonical) set('og:url', canonical);
    set('og:type', 'website');
    set('og:site_name', 'ToolShala');
    const oldImage = get('og:image');
    const shared = !oldImage || oldImage === origin + '/og-cover.svg' || oldImage === image;
    if (shared) {
      set('og:image', image, true);
      set('og:image:type', 'image/jpeg', true);
      set('og:image:width', '1200', true);
      set('og:image:height', '630', true);
      set('og:image:alt', alt, true);
    }
    const twitterImage = get('twitter:image');
    if (!twitterImage || twitterImage === origin + '/og-cover.svg' || twitterImage === image) {
      set('twitter:image', shared ? image : oldImage, true);
      if (shared) set('twitter:image:alt', alt, true);
    }
    set('twitter:card', 'summary_large_image', true);
    if (get('og:title')) set('twitter:title', get('og:title').replaceAll('"', '&quot;'));
    if (get('og:description')) set('twitter:description', get('og:description').replaceAll('"', '&quot;'));
    return head;
  });
}

// Static markup must stay within a GitHub Pages project path. Use portable
// relative URLs rather than guessing the repository name. Never alter inline
// scripts, production canonicals, protocol-relative URLs, or Netlify APIs.
function portablePageLinks(html, file) {
  const depth = file.split('/').length - 1;
  const prefix = '../'.repeat(depth) || './';
  const makePortable = tag => tag.replace(
    /(\s(?:href|src|poster)\s*=\s*)(["'])\/(?!\/|api\/|\.netlify\/)([^"']*)\2/gi,
    (_, attr, quote, value) => attr + quote + prefix + value + quote);
  return html.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)|<!--[\s\S]*?-->|<[a-z][^>]*>/gi,
    (tag, open, code, close) => open ? makePortable(open) + code + close : tag.startsWith('<!--') ? tag : makePortable(tag));
}

export function build(output, { pages = false } = {}) {
  fs.mkdirSync(output, { recursive: true });
  for (const file of fs.readdirSync(root)) {
    if (['data', 'guides', 'mock-test', 'tools', 'assets', '.nojekyll', 'robots.txt', 'sitemap.xml', 'site.webmanifest'].includes(file)
      || /\.(?:css|html|js|svg|png|jpg|webp|ico)$/.test(file)) {
      fs.cpSync(path.join(root, file), path.join(output, file), { recursive: true });
    }
  }
  const save = (file, content) => fs.writeFileSync(path.join(output, file), content);
  const byPrefix = prefix => [...routes].filter(file => file.startsWith(prefix)).map(file => [file, pageTitle(file)]);
  const guides = byPrefix('guides/');
  const tools = [...byPrefix('tools/'), ['text-to-speech.html', 'Text to Speech'], ['transcription-tool.html', 'Audio Transcription']];
  const search = [...tools, ...[...routes].filter(file => file.endsWith('-template.html')).map(file => [file, pageTitle(file)])];
  for (const category of categories) {
    search.push([`mock-test/${category.slug}.html`, category.title]);
  }
  for (const exam of Object.values(exams)) search.push([exam.ctaLink.slice(1), exam.title + ' Mock Tests']);
  search.push(...guides);
  save('search-index.json', JSON.stringify(search.map(([file, title]) => [sitePath(file), title])));
  const legacy = {};
  save('_redirects', redirects(legacy));
  for (const file of routes) {
    let html = read(file);
    const expected = origin + sitePath(file);
    const head = html.split('</head>')[0];
    const canonicals = [...head.matchAll(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/gi)];
    if (!canonicals.length) {
      html = html.replace('</head>', `  <link rel="canonical" href="${expected}" />\n  </head>`);
    } else if (canonicals.length !== 1 || canonicals[0][1] !== expected) {
      throw new Error(`Conflicting sitemap and canonical for ${file}`);
    }
    html = html.replace(/(<a\b[^>]*?\shref=")(?:(?:\.\.?\/)+|\/)?index\.html"/g, '$1/"');
    if (file.startsWith('mock-test')) html = renderHub(html, file);
    if (file === 'tools.html') {
      html = html.replace(/<!-- Tools are rendered [^>]*-->/, () => directory(tools.filter(([file]) => file.startsWith('tools/'))));
    }
    if (file === 'guides.html') {
      html = html.replace('<article class="feature-card"><h3>Loading guide topics...</h3></article>', () => directory(guides.slice(0, 6)));
      html = html.replace('<article class="item-card"><h3>Loading guides...</h3></article>', () => directory(guides.slice(6)));
    }
    html = socialPreview(html);
    save(file, pages ? portablePageLinks(html, file) : html);
  }
  // Newly added mock papers can exist before they are included in the sitemap.
  // Give them the same preview without changing indexing or canonical policy.
  for (const file of fs.readdirSync(output, { recursive: true })) {
    const relative = file.split(path.sep).join('/');
    if (routes.has(relative) || !/^mock-test\/.+-mock-test-\d+\.html$/i.test(relative)) continue;
    const html = fs.readFileSync(path.join(output, file), 'utf8');
    if (/<title>[^<]+<\/title>/i.test(html)) save(file, socialPreview(html));
  }
  if (pages) {
    for (const shell of ['404.html', 'guide.html', 'tool.html', 'mock-test/exam.html']) {
      save(shell, portablePageLinks(read(shell), shell));
    }
    writePagesExamForwards(output);
  }
  return legacy;
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv.includes('--sync-rajasthan-cards')) {
  syncRajasthanCards();
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const output = path.join(root, '_site');
  fs.rmSync(output, { recursive: true, force: true });
  const legacy = build(output, { pages: process.argv.includes('--pages') || (process.env.GITHUB_ACTIONS === 'true' && !process.env.NETLIFY) });
  // Bundle only public ID lookups with the six legacy URL handlers.
  fs.writeFileSync(path.join(root, 'netlify/legacy-targets.js'), 'export default ' + JSON.stringify(legacy) + ';\n');
  console.log(`Prepared ${routes.size} canonical pages.`);
}
