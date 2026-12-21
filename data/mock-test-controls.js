// Shared controls for the standalone numbered mock tests. Question data,
// scoring and result rendering stay in each paper.
window.ToolShalaMockControls = function ({ state, formatTime, submit, attempted, total, renderPalette }) {
  const byId = id => document.getElementById(id);
  const pause = byId('pause-mock');
  const mark = byId('mark-mock-question');
  const timer = byId('timer');
  const dialog = byId('mock-submit-dialog');
  const palette = byId('palette');
  const options = byId('options');
  const quizButtons = ['prev-btn', 'next-btn', 'submit-btn'].map(byId);
  const marked = new Set();
  let remainingMs = 0;
  let deadline = null;
  let finished = false;
  let started = false;

  function syncQuestion() {
    const flagged = marked.has(state.current);
    mark.setAttribute('aria-pressed', String(flagged));
    mark.textContent = flagged ? 'Unmark Review' : 'Mark for Review';
  }

  function syncPalette() {
    for (const button of palette.querySelectorAll('button[data-idx]')) {
      const flagged = marked.has(Number(button.dataset.idx));
      if (!flagged) continue;
      button.setAttribute('aria-label', `Question ${button.textContent}, marked for review`);
      const dot = document.createElement('span');
      dot.className = 'text-indigo-700 font-bold';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = ' •';
      button.append(dot);
    }
    byId('mock-review-count').textContent = `• Marked for review: ${marked.size}`;
  }

  function display(paused = false) {
    state.remaining = Math.ceil(remainingMs / 1000);
    const label = `Time Left: ${formatTime(state.remaining)}`;
    if (paused) timer.textContent = label + ' (Paused)';
    else if (timer.textContent !== label) timer.textContent = label;
  }

  function tick() {
    remainingMs = Math.max(0, deadline - performance.now());
    display();
    if (!remainingMs) submit();
  }

  function runClock() {
    deadline = performance.now() + remainingMs;
    state.timerId = setInterval(tick, 250);
  }

  function stopClock() {
    clearInterval(state.timerId);
    state.timerId = null;
    deadline = null;
  }

  function setPaused(paused) {
    options.inert = palette.inert = paused;
    mark.disabled = paused;
    for (const button of quizButtons) button.disabled = paused;
    pause.textContent = paused ? 'Resume' : 'Pause';
    byId('mock-pause-status').textContent = paused ? 'Test paused. Select Resume to continue.' : '';
  }

  pause.addEventListener('click', () => {
    if (!started || finished) return;
    if (deadline === null) {
      runClock();
      display();
      setPaused(false);
      return;
    }
    tick(); // Account for elapsed time even between timer callbacks.
    if (finished) return;
    stopClock();
    display(true);
    setPaused(true);
  });

  mark.addEventListener('click', () => {
    if (!started || finished || deadline === null) return;
    if (marked.has(state.current)) marked.delete(state.current);
    else marked.add(state.current);
    syncQuestion();
    renderPalette();
  });

  byId('mock-submit-cancel').addEventListener('click', () => dialog.close());
  byId('mock-submit-confirm').addEventListener('click', () => {
    if (!dialog.open || finished) return;
    tick(); // If time expired while the dialog was open, submit only once.
    if (!finished) submit();
  });

  return {
    syncQuestion,
    syncPalette,
    start() {
      if (started) return;
      started = true;
      remainingMs = state.remaining * 1000;
      runClock();
      tick();
    },
    requestSubmit() {
      if (!started || finished || deadline === null || dialog.open) return;
      tick();
      if (finished) return;
      const count = attempted();
      byId('mock-submit-summary').textContent =
        `Answered: ${count} of ${total()}. Unanswered: ${total() - count}. Marked for review: ${marked.size}.`;
      dialog.showModal();
    },
    finish() {
      if (finished) return false;
      finished = true;
      if (dialog.open) dialog.close();
      stopClock();
      return true;
    }
  };
};
