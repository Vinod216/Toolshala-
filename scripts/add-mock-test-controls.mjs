// Adapt the existing standalone paper markup and inline engines at build time.
// Do not duplicate the shared controls in every question-bank HTML file.
export function addMockTestControls(html, file, scriptPath) {
  if (!/id="submit-btn"|function submitTest\(/.test(html)) return html;

  function replaceOne(pattern, replacement) {
    const matches = html.match(new RegExp(pattern.source, 'g'));
    if (matches?.length !== 1) throw new Error(`Unsupported mock test engine: ${file} (${pattern})`);
    html = html.replace(pattern, replacement);
  }

  replaceOne(/<\/head>/, `  <script src="${scriptPath}"></script>\n  </head>`);
  replaceOne(/(<button id="submit-btn"[^>]*>Submit Test<\/button>)/,
    '<button id="pause-mock" class="btn-secondary" type="button">Pause</button>' +
    '<button id="mark-mock-question" class="btn-secondary" type="button" aria-pressed="false">Mark for Review</button>$1' +
    '<p id="mock-pause-status" class="w-full text-sm text-slate-600 empty:hidden" role="status"></p>');
  replaceOne(/(<h3 class="text-xl font-bold">Question Palette<\/h3>)/,
    '$1<p id="mock-review-count" class="mt-2 text-sm text-slate-600" aria-live="polite">• Marked for review: 0</p>');
  replaceOne(/(<section class="section-wrap hidden" id="result-area">)/, `
    <dialog id="mock-submit-dialog" class="feature-card m-auto w-11/12 max-w-md hover:transform-none backdrop:bg-slate-900/50"
            aria-labelledby="mock-submit-title" aria-describedby="mock-submit-summary">
      <h2 id="mock-submit-title" class="text-xl font-bold">Submit Test?</h2>
      <p id="mock-submit-summary" class="mt-3"></p>
      <div class="template-actions mt-5 flex flex-wrap gap-2">
        <button id="mock-submit-cancel" class="btn-secondary" type="button" autofocus>Continue Test</button>
        <button id="mock-submit-confirm" class="btn-primary" type="button">Confirm Submit</button>
      </div>
    </dialog>
    $1`);

  replaceOne(/function renderPalette\(\)\{/, `const mockControls = window.ToolShalaMockControls({
        state, formatTime, submit: submitTest, total: () => data.length,
        attempted: () => data.filter(q => state.answers[q.id]).length,
        renderPalette
      });
      function renderPalette(){`);
  replaceOne(/(state\.current=Number\(b\.dataset\.idx\)\|\|0;renderQuestion\(\);\}\)\);)\}/,
    '$1mockControls.syncPalette();}');
  replaceOne(/function renderQuestion\(\)\{/, 'function renderQuestion(){mockControls.syncQuestion();');
  replaceOne(/state\.timerId=setInterval\(\(\)=>\{state\.remaining-=1;\s*timerEl\.textContent=[^;]+;\s*if\(state\.remaining<=0\) submitTest\(\);\},1000\);/,
    'mockControls.start();');
  replaceOne(/submitBtn\.addEventListener\('click',submitTest\);/,
    "submitBtn.addEventListener('click',mockControls.requestSubmit);");
  replaceOne(/function submitTest\(\)\{clearInterval\(state\.timerId\);/,
    'function submitTest(){if(!mockControls.finish()) return;');
  return html;
}
