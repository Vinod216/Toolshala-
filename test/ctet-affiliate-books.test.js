import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

test('CTET retains the ten free mocks without affiliate book recommendations', () => {
  const path = new URL('../mock-test/teaching-exams/ctet.html', import.meta.url);
  const html = fs.readFileSync(path, 'utf8');
  assert.doesNotMatch(html, /ctet-paper-1-books|ctet-affiliate-disclosure|https:\/\/www\.amazon\.in\//i);
  for (let n = 1; n <= 10; n++) assert.ok(html.includes(`href="./ctet-mock-test-${n}.html"`));
  for (const page of ['syllabus', 'practice-sets']) assert.ok(html.includes(`href="./ctet-${page}.html"`));
});
