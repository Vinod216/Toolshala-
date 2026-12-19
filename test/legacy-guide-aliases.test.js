import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from '../scripts/prepare-site.mjs';

const aliases = {
  '10th-ke-baad-kya-karein-complete-career-roadmap': '10th-ke-baad-kya-karein',
  '12th-ke-baad-best-career-options-in-india': '12th-ke-baad-best-career-options',
  'best-skills-to-learn-in-2026-for-students': 'best-skills-to-learn-in-2026',
  'business-analyst-roadmap-for-beginners': 'business-analyst-roadmap',
  'graphic-designer-roadmap-for-beginners': 'graphic-designer-roadmap',
  'no-code-automation-specialist-roadmap-for-beginners': 'business-automation-specialist-roadmap',
  'how-to-find-internship': 'internship-kaise-dhoondein',
};
const root = fileURLToPath(new URL('../', import.meta.url));
const pathFor = (slug) => '/guides/' + slug + '.html';
const origin = 'https://toolshala.in';

test('legacy direct HTML forwards work in raw and built GitHub Pages under the project prefix', (t) => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'legacy-guide-pages-'));
  t.after(() => fs.rmSync(output, { recursive: true, force: true }));
  build(output, { pages: true });
  for (const [old, target] of Object.entries(aliases)) {
    const oldPath = pathFor(old);
    const targetPath = pathFor(target);
    for (const directory of [root, output]) {
      const wrapper = fs.readFileSync(path.join(directory, oldPath), 'utf8');
      const refresh = wrapper.match(/<meta http-equiv="refresh" content="0; url=([^"]+)"/i)?.[1];
      const fallback = wrapper.match(/<a href="([^"]+)">Continue to the current career guide/);
      const canonicals = [...wrapper.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((match) => match[1]);
      assert.match(wrapper, /<meta name="robots" content="noindex, follow"/i, old);
      assert.deepEqual(canonicals, [origin + targetPath], old);
      assert.ok(refresh, old);
      assert.ok(fallback, old);
      assert.equal(fallback[1], refresh, old);
      const current = path.join(directory, targetPath);
      assert.ok(fs.existsSync(current), old);
      const currentHtml = fs.readFileSync(current, 'utf8');
      assert.match(currentHtml, /<h1\b/i, target);
      assert.doesNotMatch(currentHtml, /<meta[^>]+http-equiv="refresh"/i, target);
      for (const deployment of [origin, 'https://vinod216.github.io/Toolshala-']) {
        const forward = new URL(refresh, deployment + oldPath).href;
        assert.equal(forward, deployment + targetPath, old);
        assert.equal(new URL('../guides.html', deployment + oldPath).href, deployment + '/guides.html', old);
      }
    }
  }
  assert.match(fs.readFileSync(path.join(output, pathFor('business-automation-specialist-roadmap')), 'utf8'), /A No-Code Automation Specialist business processes/i);
});

test('Netlify builds forced direct and query redirects without exposing legacy duplicates in search or sitemap', (t) => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'legacy-guide-production-'));
  t.after(() => fs.rmSync(output, { recursive: true, force: true }));
  const legacy = build(output);
  const redirects = fs.readFileSync(path.join(output, '_redirects'), 'utf8').trim().split('\n');
  const searchEntries = JSON.parse(fs.readFileSync(path.join(output, 'search-index.json'), 'utf8'));
  assert.deepEqual(
    fs.readFileSync(path.join(output, 'sitemap.xml')),
    fs.readFileSync(path.join(root, 'sitemap.xml')),
  );
  const before = fs.readFileSync(path.join(output, 'sitemap.xml'), 'utf8');
  execFileSync(process.execPath, [path.join(root, 'scripts/generate-sitemap.mjs')], { cwd: output });
  const regenerated = fs.readFileSync(path.join(output, 'sitemap.xml'), 'utf8');
  for (const [old, target] of Object.entries(aliases)) {
    const oldPath = pathFor(old);
    const targetPath = pathFor(target);
    for (const from of [oldPath, oldPath.replace(/\.html$/, '')]) {
      assert.deepEqual(redirects.filter((rule) => rule.split(' ')[0] === from), [`${from} ${targetPath} 301!`], old);
    }
    const query = `/guide.html slug=${old} ${targetPath} 301!`;
    assert.ok(redirects.includes(query) && redirects.indexOf(query) < redirects.indexOf('/guide.html /guides.html 301!'), old);
    assert.equal(legacy['/guide'].targets[old], targetPath, old);
    for (const sitemap of [before, regenerated]) {
      assert.ok(!sitemap.includes(`<loc>${origin + oldPath}</loc>`), old);
      assert.ok(sitemap.includes(`<loc>${origin + targetPath}</loc>`), target);
    }
    assert.ok(!searchEntries.some(([route]) => route === oldPath), old);
    assert.ok(searchEntries.some(([route]) => route === targetPath), target);
  }
});
