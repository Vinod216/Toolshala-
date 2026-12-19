import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import applyRecordingPermission from '../netlify/edge-functions/transcription-permissions.js';

const html = fs.readFileSync(new URL('../transcription-tool.html', import.meta.url), 'utf8');
const js = fs.readFileSync(new URL('../transcription-tool.js', import.meta.url), 'utf8');
const netlify = fs.readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');

function tool({ host = 'toolshala.in', replies = [], recorder = null, mic = null, allows = true } = {}) {
  const elements = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => [id, {
    files: [], value: id === 'languageSelect' ? 'en' : '', checked: id === 'punctuationToggle', hidden: true, handlers: {},
    addEventListener(event, handler) { this.handlers[event] = handler; }
  }]));
  const network = [];
  const copied = [];
  const downloads = [];
  const blobs = [];
  const document = {
    permissionsPolicy: { allowsFeature: () => allows },
    getElementById: (id) => elements.get(id),
    createElement: () => ({ click() { downloads.push(this.download); } })
  };
  const navigator = {
    clipboard: { writeText: async (value) => copied.push(value) },
    mediaDevices: { getUserMedia: mic ?? (() => { throw new Error('Unexpected microphone request'); }) }
  };
  const window = { location: { hostname: host }, isSecureContext: true, MediaRecorder: recorder || function () {} };
  class LocalFileReader {
    readAsDataURL(file) {
      this.result = 'data:' + file.type + ';base64,YQ==';
      this.onload();
    }
  }

  vm.runInNewContext(js, {
    document, navigator, window, FileReader: LocalFileReader, File, Blob, MediaRecorder: window.MediaRecorder,
    URL: { createObjectURL: (blob) => { blobs.push(blob); return 'blob:local'; }, revokeObjectURL() {} },
    fetch: async (route, options) => {
      network.push([route, JSON.parse(options.body)]);
      const response = replies.shift();
      if (response instanceof Error) throw response;
      if (!response) throw new Error('Unexpected request');
      return response;
    }
  });

  const element = (id) => elements.get(id);
  return {
    element, network, copied, downloads, blobs,
    click: (id) => element(id).handlers.click(),
    upload: (type = 'audio/webm', name = 'audio.webm') => {
      element('mediaInput').files = [{ type, size: 1, name }];
      element('mediaInput').handlers.change();
    }
  };
}

test('GitHub Pages keeps manual editing, copy and download local and never uploads', async () => {
  const app = tool({ host: 'vinod216.github.io' });
  assert.match(html, /id="transcriptionPreviewNotice"[\s\S]*?href="https:\/\/toolshala\.in\/transcription-tool\.html"/);
  assert.equal(app.element('transcriptionPreviewNotice').hidden, false);
  assert.equal(app.element('mediaInput').disabled, true);
  assert.equal(app.element('startRecording').disabled, true);
  app.upload();
  await app.click('startRecording');
  app.element('manualInput').value = 'Keep this text local.';
  await app.click('transcribeButton');
  assert.equal(app.element('transcriptOutput').value, 'Keep this text local.');
  await app.click('copyTranscript');
  app.click('downloadTranscript');
  assert.deepEqual(app.copied, ['Keep this text local.']);
  assert.deepEqual(app.downloads, ['transcript.txt']);
  assert.equal(await app.blobs[0].text(), 'Keep this text local.');
  assert.deepEqual(app.network, []);
});

test('successful audio requests use the canonical route only', async () => {
  const app = tool({ replies: [Response.json({ text: 'Transcribed.' })] });
  app.upload('audio/webm;codecs=opus');
  await app.click('transcribeButton');
  assert.deepEqual(app.network.map(([route]) => route), ['/api/transcribe']);
  assert.equal(app.network[0][1].mimeType, 'audio/webm');
  assert.equal(app.element('transcriptOutput').value, 'Transcribed.');
});

test('repeat clicks and Reset cannot enqueue duplicate work while a request is outstanding', async () => {
  let finish;
  const pending = new Promise((resolve) => { finish = resolve; });
  const app = tool({ replies: [pending] });
  app.upload();
  const first = app.click('transcribeButton');
  await app.click('transcribeButton');
  assert.equal(app.element('resetTranscript').disabled, true);
  app.click('resetTranscript');
  await app.click('transcribeButton');
  assert.deepEqual(app.network.map(([route]) => route), ['/api/transcribe']);
  finish(Response.json({ text: 'One result.' }));
  await first;
  assert.equal(app.element('transcriptOutput').value, 'One result.');
  assert.equal(app.element('resetTranscript').disabled, false);
});

test('fallback is sequential and only for a non-handler route 404', async () => {
  const app = tool({ replies: [
    new Response('<h1>404</h1>', { status: 404, headers: { 'Content-Type': 'text/html' } }),
    Response.json({ text: 'Legacy response' })
  ] });
  app.upload();
  await app.click('transcribeButton');
  assert.deepEqual(app.network.map(([route]) => route), ['/api/transcribe', '/.netlify/functions/transcribe']);
  assert.equal(app.element('transcriptOutput').value, 'Legacy response');
});

test('provider errors, network errors, and non-404 platform failures never resubmit audio', async () => {
  const cases = [
    [Response.json({ error: 'Provider model not found.' }, { status: 404 }), /Provider model not found/],
    [Response.json({ error: 'Service returned an error.' }, { status: 503 }), /Service returned an error/],
    [new Error('Connection failed.'), /Connection failed/],
    [new Response('Not available', { status: 503 }), /Transcription failed/],
    [new Response('<h1>Wrong response</h1>'), /unexpected response/]
  ];
  for (const [reply, expected] of cases) {
    const app = tool({ replies: [reply] });
    app.upload();
    await app.click('transcribeButton');
    assert.deepEqual(app.network.map(([route]) => route), ['/api/transcribe']);
    assert.match(app.element('actionStatus').textContent, expected);
  }
});

test('recording prompts once, stays local until Transcribe, and normalizes the codec suffix', async () => {
  let used = 0;
  let stopped = 0;
  let releaseMic;
  const pendingMic = new Promise((resolve) => { releaseMic = resolve; });
  class Recorder {
    static isTypeSupported(type) { return type === 'audio/webm;codecs=opus'; }
    mimeType = 'audio/webm;codecs=opus';
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      this.ondataavailable({ data: new Blob(['demo']) });
      this.onstop();
    }
  }
  const app = tool({ replies: [Response.json({ text: 'Spoken words.' })], recorder: Recorder, mic: () => { used += 1; return pendingMic; } });
  const first = app.click('startRecording');
  assert.equal(app.element('startRecording').disabled, true);
  await app.click('startRecording');
  assert.equal(used, 1);
  releaseMic({ getTracks: () => [{ stop() { stopped += 1; } }] });
  await first;
  app.click('stopRecording');
  assert.equal(stopped, 1);
  assert.deepEqual(app.network, []);
  await app.click('transcribeButton');
  assert.deepEqual(app.network.map(([route]) => route), ['/api/transcribe']);
  assert.equal(app.network[0][1].mimeType, 'audio/webm');
  assert.equal(app.element('transcriptOutput').value, 'Spoken words.');
});

test('Netlify grants microphone only to successful transcription documents and keeps the site-wide deny', async () => {
  assert.match(netlify, /for = "\/\*"[\s\S]*?Permissions-Policy = "camera=\(\), microphone=\(\), geolocation=\(\), payment=\(\), usb=\(\)"/);
  const matches = [...netlify.matchAll(/\[\[edge_functions\]\]\s*function = "transcription-permissions"\s*path = "([^"]+)"/g)];
  assert.deepEqual(matches.map((match) => match[1]).sort(), ['/transcription-tool', '/transcription-tool.html']);
  const defaultPolicy = 'camera=(), microphone=(), geolocation=(), payment=(), usb=()';
  const securedHtml = (status = 200) => new Response('Page', { status, headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Permissions-Policy': defaultPolicy,
    'X-Frame-Options': 'DENY'
  } });
  for (const page of ['/transcription-tool', '/transcription-tool.html', '/transcription-tool.html?ref=test']) {
    const result = await applyRecordingPermission(new Request('https://toolshala.in' + page), { next: async () => securedHtml() });
    assert.equal(result.headers.get('Permissions-Policy'), defaultPolicy.replace('microphone=()', 'microphone=(self)'));
    assert.equal(result.headers.get('X-Frame-Options'), 'DENY');
    assert.equal(await result.text(), 'Page');
  }
  for (const page of ['/', '/tools.html', '/mock-test/teaching-exams/ctet.html']) {
    const response = securedHtml();
    assert.equal(await applyRecordingPermission(new Request('https://toolshala.in' + page), { next: async () => response }), response);
  }
  const notModified = new Response(null, { status: 304, headers: { 'Permissions-Policy': defaultPolicy } });
  const revalidated = await applyRecordingPermission(new Request('https://toolshala.in/transcription-tool.html', { method: 'HEAD' }), { next: async () => notModified });
  assert.equal(revalidated.status, 304);
  assert.match(revalidated.headers.get('Permissions-Policy'), /microphone=\(self\)/);
  const redirect = new Response(null, { status: 301, headers: { Location: '/transcription-tool.html' } });
  assert.equal(await applyRecordingPermission(new Request('https://toolshala.in/transcription-tool'), { next: async () => redirect }), redirect);
  const error = securedHtml(404);
  assert.equal(await applyRecordingPermission(new Request('https://toolshala.in/transcription-tool.html'), { next: async () => error }), error);
});

test('a browser policy denial disables recording without affecting ordinary uploads', () => {
  const app = tool({ allows: false });
  assert.equal(app.element('startRecording').disabled, true);
  assert.equal(app.element('mediaInput').disabled, false);
  assert.match(app.element('recordingStatus').textContent, /does not allow microphone/);
});
