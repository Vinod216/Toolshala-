(() => {
  const quiz = document.getElementById('quick-quiz');
  if (!quiz) return;

  // Adapted from the three full papers linked just below the quiz.
  const questions = [
    {
      paper: 'BSTC · टेस्ट 1 · प्रश्न 45',
      prompt: 'अगली संख्या क्या होगी? 2, 3, 8, 27, 112, ?',
      choices: ['560', '452', '565', '555'],
      answer: '565',
      why: 'हर बार अगली गिनती से गुणा करके वही संख्या जोड़ें। 27 × 4 + 4 = 112, फिर 112 × 5 + 5 = 565।'
    },
    {
      paper: 'PTET · टेस्ट 10 · प्रश्न 18',
      prompt: 'अगला अक्षर चुनें। B, E, I, N, T, ?',
      choices: ['Z', 'A', 'Y', 'B'],
      answer: 'A',
      why: 'हर बार 3, 4, 5, 6 और फिर 7 अक्षर आगे बढ़ें। T से छह कदम पर Z आता है और सातवें पर A।'
    },
    {
      paper: 'CET Graduation · टेस्ट 1 · प्रश्न 97',
      prompt: 'अगला पद चुनें। B2E, D5H, F12K, H27N, ?',
      choices: ['J56Q', 'K58R', 'J54P', 'J58Q'],
      answer: 'J58Q',
      why: 'पहला अक्षर 2 और आखिरी 3 स्थान आगे बढ़ता है। बीच की संख्या दोगुनी करके क्रम से 1, 2, 3, 4 जोड़ें। अब 27 × 2 + 4 = 58।'
    }
  ];
  const part = (name) => quiz.querySelector('#quiz-' + name);
  const title = part('title');
  const choices = part('choices');
  const next = part('next');
  const share = part('share');
  const papers = part('papers');
  const feedback = part('feedback');
  const status = part('share-status');
  let index = 0;
  let score = 0;

  function select(button, question) {
    if (!next.hidden) return;
    const correct = button.textContent === question.answer;
    if (correct) score++;
    for (const option of choices.children) {
      option.disabled = true;
      if (option.textContent === question.answer) option.className = 'btn-primary';
    }
    feedback.textContent = (correct ? 'सही! ' : 'सही जवाब ' + question.answer + ' है। ') + question.why;
    next.textContent = index === questions.length - 1 ? 'स्कोर देखें' : 'अगला सवाल';
    next.hidden = false;
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest' });
  }

  function render() {
    const done = index === questions.length;
    const question = questions[index];
    choices.replaceChildren();
    feedback.textContent = '';
    status.textContent = '';
    papers.hidden = share.hidden = !done;
    next.hidden = !done;
    part('step').textContent = done ? 'क्विज़ पूरी हुई' : (index + 1) + '/3 · ' + question.paper;
    if (done) {
      title.textContent = 'आपके ' + score + ' जवाब सही हैं। कुल सवाल 3 थे।';
      next.className = 'btn-secondary';
      next.textContent = 'फिर से खेलें';
      return;
    }
    next.className = 'btn-primary';
    title.textContent = question.prompt;
    for (const label of question.choices) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn-secondary';
      button.textContent = label;
      button.addEventListener('click', () => select(button, question));
      choices.append(button);
    }
  }

  next.addEventListener('click', () => {
    if (index === questions.length) {
      index = 0;
      score = 0;
    } else {
      index++;
    }
    render();
    title.focus({ preventScroll: true });
    quiz.scrollIntoView({ block: 'nearest' });
  });

  share.addEventListener('click', async () => {
    // Keep personal scores and incoming tracking parameters out of shared links.
    const url = 'https://toolshala.in/mock-test.html?utm_source=peer&utm_medium=share&utm_campaign=quick_quiz#quick-quiz';
    const text = 'तीन सवालों में आप कितने सही कर सकते हैं?';
    if (navigator.share) {
      try {
        await navigator.share({ title: 'ToolShala Quiz', text, url });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = 'क्विज़ का लिंक कॉपी हो गया।';
    } catch {
      status.textContent = 'यह लिंक कॉपी करें — ' + url;
    }
  });

  render();
  quiz.hidden = false;
})();
