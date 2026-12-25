(() => {
  const escapeHtml = (value = '') => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const readArgument = (source, start) => {
    let index = start;
    while (/\s/.test(source[index] || '')) index += 1;
    if (source[index] !== '{') return null;
    let depth = 0;
    let content = '';
    for (let cursor = index; cursor < source.length; cursor += 1) {
      const character = source[cursor];
      if (character === '\\' && /[{}\\]/.test(source[cursor + 1] || '')) {
        if (depth) content += character + source[cursor + 1];
        cursor += 1;
        continue;
      }
      if (character === '{') {
        if (depth) content += character;
        depth += 1;
      } else if (character === '}') {
        depth -= 1;
        if (!depth) return { content, end: cursor + 1 };
        content += character;
      } else {
        content += character;
      }
    }
    return null;
  };

  const symbols = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε',
    theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', sigma: 'σ',
    eta: 'η', chi: 'χ', varepsilon: 'ε', nu: 'ν', rho: 'ρ', tau: 'τ',
    phi: 'φ', omega: 'ω',
    Alpha: 'Α', Beta: 'Β', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ',
    Lambda: 'Λ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Omega: 'Ω',
    times: '×', cdot: '·', div: '÷',
    pm: '±', mp: '∓', leq: '≤', le: '≤', geq: '≥', ge: '≥',
    neq: '≠', ne: '≠', approx: '≈',
    propto: '∝', infty: '∞', rightarrow: '→', leftarrow: '←',
    Rightarrow: '⇒', implies: '⇒', Leftrightarrow: '⇔', iff: '⇔',
    to: '→', leftrightarrow: '↔', uparrow: '↑', downarrow: '↓', circ: '°', degree: '°',
    mid: '|', gg: '≫', ll: '≪', star: '⋆', oplus: '⊕', otimes: '⊗',
    lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', oint: '∮', arg: 'arg',
    angle: '∠', triangle: '△', perp: '⊥', parallel: '∥',
    cup: '∪', cap: '∩', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇',
    in: '∈', notin: '∉', emptyset: '∅', varnothing: '∅',
    forall: '∀', exists: '∃', sum: '∑', prod: '∏', int: '∫',
    equiv: '≡', cong: '≅', sim: '∼', therefore: '∴', because: '∵',
    ldots: '…', dots: '…', cdots: '⋯',
    log: 'log', ln: 'ln', lg: 'lg', exp: 'exp',
    sin: 'sin', cos: 'cos', tan: 'tan', cot: 'cot', sec: 'sec', csc: 'csc', cosec: 'cosec',
    arcsin: 'arcsin', arccos: 'arccos', arctan: 'arctan',
    sinh: 'sinh', cosh: 'cosh', tanh: 'tanh',
    lim: 'lim', max: 'max', min: 'min', sup: 'sup', inf: 'inf',
    det: 'det', gcd: 'gcd', lcm: 'LCM', deg: 'deg', mod: 'mod', bmod: ' mod ', pmod: ' mod ',
    quad: ' ', qquad: '  ', space: ' ', comma: ',',
    ';': ' ', ',': ' ', ':': ' ', '!': ''
  };

  // Keep math markup inside the question/option's phrasing context. An HTML
  // table nested in a question paragraph can be reparented by the browser.
  const renderMatrixEnv = (envName, body) => {
    const rows = body.trim().split(/\\\\/).map(row => row.trim()).filter(Boolean)
      .map(row => row.split(/(?<!\\)&/).map(cell => cell.trim()));
    const columns = Math.max(1, ...rows.map(row => row.length));
    const cells = rows.flatMap(row => Array.from({ length: columns }, (_, i) =>
      `<span class="math-matrix-cell" style="padding:.12em .35em;text-align:${envName === 'cases' ? 'left' : 'center'};white-space:nowrap;line-height:inherit!important;font-size:inherit!important;">${renderMath(row[i] || '')}</span>`)).join('');
    const grid = `<span class="math-matrix" style="display:inline-grid;grid-template-columns:repeat(${columns},auto);align-items:center;vertical-align:middle;line-height:1.45!important;">${cells}</span>`;
    const sides = {
      pmatrix: ['border-left:1.5px solid;border-radius:50% 0 0 50%;', 'border-right:1.5px solid;border-radius:0 50% 50% 0;'],
      bmatrix: ['border:1.5px solid;border-right:0;', 'border:1.5px solid;border-left:0;'],
      vmatrix: ['border-left:1.5px solid;', 'border-right:1.5px solid;'],
      Vmatrix: ['border-left:3px double;', 'border-right:3px double;']
    };
    if (envName === 'cases' || envName === 'Bmatrix') {
      const brace = `<span aria-hidden="true" style="display:inline-flex;align-items:center;align-self:stretch;font-size:${Math.max(1.6, rows.length * 1.1)}em!important;line-height:1!important;">{</span>`;
      const close = envName === 'Bmatrix' ? brace.replace('{</span>', '}</span>') : '';
      return `<span class="math-matrix-wrap" style="display:inline-flex;align-items:center;vertical-align:middle;margin:0 .15em;">${brace}${grid}${close}</span>`;
    }
    if (!sides[envName]) return grid;
    const side = style => `<span aria-hidden="true" style="align-self:stretch;width:.25em;${style}"></span>`;
    return `<span class="math-matrix-wrap" style="display:inline-flex;align-items:center;vertical-align:middle;margin:0 .15em;">${side(sides[envName][0])}${grid}${side(sides[envName][1])}</span>`;
  };

  const recoverControlEscapes = (value = '') => String(value)
    .replace(/\t(?=(?:imes|ext|heta|au|riangle|herefore|anh?|o\b))/g, '\\t')
    .replace(/\f(?=(?:rac|orall))/g, '\\f')
    .replace(/\u0008(?=(?:eta|inom|ar\b|egin|ullet|oldsymbol))/g, '\\b')
    .replace(/\r(?!\n)(?=(?:ightarrow|ight|angle|ho\b))/g, '\\r')
    .replace(/([A-Za-z0-9])\u20d7/g, '\\vec{$1}')
    .replace(/([A-Za-z0-9])\u0302/g, '\\hat{$1}')
    .replace(/([A-Za-z0-9])\u0304/g, '\\bar{$1}');

  const renderMath = (value = '') => {
    const source = recoverControlEscapes(value)
      .replace(/\\cdotk\b/g, '\\cdot k')
      .replace(/\\textstyle\b/g, '')
      .replace(/\\displaystyle\b/g, '');
    let html = '';
    for (let index = 0; index < source.length;) {
      if (source.startsWith('\\begin', index)) {
        const envArg = readArgument(source, index + 6);
        if (envArg) {
          const envName = envArg.content.trim();
          const endTag = `\\end{${envName}}`;
          const endIdx = source.indexOf(endTag, envArg.end);
          if (endIdx !== -1) {
            const body = source.slice(envArg.end, endIdx);
            if (/^(?:p|b|v|B|V|small)?matrix$|^array$|^cases$|^aligned$/.test(envName)) {
              html += renderMatrixEnv(envName, body);
            } else {
              html += renderMath(body);
            }
            index = endIdx + endTag.length;
            continue;
          }
        }
      }
      if (source.startsWith('\\frac', index)) {
        const numerator = readArgument(source, index + 5);
        const denominator = numerator && readArgument(source, numerator.end);
        if (numerator && denominator) {
          html += `<span class="math-fraction" style="display:inline-flex;flex-direction:column;align-items:stretch;justify-content:center;vertical-align:middle;line-height:1.15!important;margin:0 0.14rem;text-align:center;"><span class="math-num" style="display:block;width:100%;text-align:center;border-bottom:1.5px solid currentColor;padding:0 0.2rem 0.08rem;box-sizing:border-box;">${renderMath(numerator.content)}</span><span class="math-den" style="display:block;width:100%;text-align:center;padding:0.08rem 0.2rem 0;box-sizing:border-box;">${renderMath(denominator.content)}</span></span>`;
          index = denominator.end;
          continue;
        }
      }
      if (source.startsWith('\\binom', index)) {
        const nArg = readArgument(source, index + 6);
        const kArg = nArg && readArgument(source, nArg.end);
        if (nArg && kArg) {
          html += `<span class="math-binomial" style="display:inline-flex;align-items:center;vertical-align:middle;">(<span style="display:inline-flex;flex-direction:column;align-items:center;line-height:1.15!important;margin:0 .15em;"><span>${renderMath(nArg.content)}</span><span>${renderMath(kArg.content)}</span></span>)</span>`;
          index = kArg.end;
          continue;
        }
      }
      if (source.startsWith('\\sqrt', index)) {
        let pos = index + 5;
        while (pos < source.length && /\s/.test(source[pos])) pos += 1;
        let rootDegree = '';
        if (source[pos] === '[') {
          const closeBracket = source.indexOf(']', pos + 1);
          if (closeBracket !== -1) {
            rootDegree = source.slice(pos + 1, closeBracket).trim();
            pos = closeBracket + 1;
          }
        }
        const radicand = readArgument(source, pos);
        if (radicand) {
          const degreeHtml = rootDegree ? `<sup style="font-size:0.65em;line-height:0;vertical-align:0.42em;margin-right:-0.12em;">${renderMath(rootDegree)}</sup>` : '';
          html += `<span class="math-root" style="display:inline-flex;align-items:flex-start;vertical-align:middle;white-space:nowrap;">${degreeHtml}<span class="math-radical">√</span><span class="math-radicand" style="display:inline-block;border-top:1px solid currentColor;padding:0 .09em;line-height:1.25!important;font-size:inherit!important;">${renderMath(radicand.content)}</span></span>`;
          index = radicand.end;
          continue;
        }
      }
      if (source.startsWith('\\pmod', index)) {
        const modArg = readArgument(source, index + 5);
        if (modArg) {
          html += ` (mod ${renderMath(modArg.content)})`;
          index = modArg.end;
          continue;
        }
      }
      if (source.startsWith('\\text', index) && !/^\\text(?:bf|it|rm)\b/.test(source.slice(index))) {
        const text = readArgument(source, index + 5);
        if (text) {
          html += escapeHtml(text.content);
          index = text.end;
          continue;
        }
      }
      if (/^\\(?:mathbf|textbf)\b/.test(source.slice(index))) {
        const cmdLen = 7;
        const arg = readArgument(source, index + cmdLen);
        if (arg) {
          html += `<strong>${renderMath(arg.content)}</strong>`;
          index = arg.end;
          continue;
        }
      }
      if (/^\\(?:mathrm|textrm)\b/.test(source.slice(index))) {
        const arg = readArgument(source, index + 7);
        if (arg) {
          html += renderMath(arg.content);
          index = arg.end;
          continue;
        }
      }
      if (/^\\operatorname\*?/.test(source.slice(index))) {
        const cmdMatch = /^\\operatorname\*?/.exec(source.slice(index));
        const arg = readArgument(source, index + cmdMatch[0].length);
        if (arg) {
          html += renderMath(arg.content);
          index = arg.end;
          continue;
        }
      }
      if (source.startsWith('\\xrightarrow', index)) {
        const arg = readArgument(source, index + '\\xrightarrow'.length);
        if (arg) {
          html += `<span class="math-annotated-arrow" style="display:inline-flex;flex-direction:column;align-items:center;justify-content:center;vertical-align:middle;line-height:1.1!important;margin:0 .2em;"><span style="font-size:.75em!important;line-height:1.05!important;white-space:nowrap;">${renderMath(arg.content)}</span><span style="line-height:1!important;">⟶</span></span>`;
          index = arg.end;
          continue;
        }
      }
      if (source.startsWith('\\mathbb', index)) {
        const arg = readArgument(source, index + '\\mathbb'.length);
        if (arg) {
          const doubleStruck = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', H: 'ℍ', P: 'ℙ' };
          html += escapeHtml(doubleStruck[arg.content.trim()]) || renderMath(arg.content);
          index = arg.end;
          continue;
        }
      }
      if (/^\\(?:mbox|hbox|mathit|mathsf|mathcal)\b/.test(source.slice(index))) {
        const cmdMatch = /^\\(?:mbox|hbox|mathit|mathsf|mathcal)/.exec(source.slice(index));
        const arg = readArgument(source, index + cmdMatch[0].length);
        if (arg) {
          html += renderMath(arg.content);
          index = arg.end;
          continue;
        }
      }
      if (/^\\(?:left|right)(?![A-Za-z])/.test(source.slice(index))) {
        const lrMatch = /^\\(?:left|right)\s*(\.|\\[{}|]|\[|\]|\(|\)|\|)?/.exec(source.slice(index));
        if (lrMatch) {
          const delim = lrMatch[1] || '';
          if (delim && delim !== '.') {
            html += escapeHtml(delim.startsWith('\\') ? delim.slice(1) : delim);
          }
          index += lrMatch[0].length;
          continue;
        }
      }
      if (/^\\(?:textit|emph)\b/.test(source.slice(index))) {
        const cmdLen = source.startsWith('\\textit', index) ? 7 : 5;
        const arg = readArgument(source, index + cmdLen);
        if (arg) {
          html += `<em>${renderMath(arg.content)}</em>`;
          index = arg.end;
          continue;
        }
      }
      if (/^\\(?:overline|bar)\b/.test(source.slice(index))) {
        const cmdMatch = /^\\(?:overline|bar)/.exec(source.slice(index));
        const arg = readArgument(source, index + cmdMatch[0].length);
        if (arg) {
          html += `<span style="text-decoration:overline">${renderMath(arg.content)}</span>`;
          index = arg.end;
          continue;
        }
      }
      if (/^\\(?:overrightarrow|vec)\b/.test(source.slice(index))) {
        const cmdMatch = /^\\(?:overrightarrow|vec)/.exec(source.slice(index));
        const arg = readArgument(source, index + cmdMatch[0].length);
        if (arg) {
          html += `<span class="math-vec" style="position:relative;display:inline-block;padding-top:0.57em;line-height:1.1!important;"><span aria-hidden="true" style="position:absolute;left:50%;top:0;transform:translateX(-50%);font-size:0.68em!important;line-height:1!important;pointer-events:none;">→</span>${renderMath(arg.content)}</span>`;
          index = arg.end;
          continue;
        }
      }
      if (/^\\(?:widehat|hat)\b/.test(source.slice(index))) {
        const cmdMatch = /^\\(?:widehat|hat)/.exec(source.slice(index));
        const arg = readArgument(source, index + cmdMatch[0].length);
        if (arg) {
          html += `<span class="math-hat" style="position:relative;display:inline-block;padding-top:0.51em;line-height:1.1!important;"><span aria-hidden="true" style="position:absolute;left:50%;top:0;transform:translateX(-50%);font-size:0.72em!important;line-height:1!important;pointer-events:none;">^</span>${renderMath(arg.content)}</span>`;
          index = arg.end;
          continue;
        }
      }
      if (source[index] === '^') {
        const degMatch = /^\^(?:\{\s*\\(?:circ|degree)\s*\}|\\(?:circ|degree)\b)/.exec(source.slice(index));
        if (degMatch) {
          html += '°';
          index += degMatch[0].length;
          continue;
        }
      }
      const suffix = source[index] === '^' || source[index] === '_' ? source[index] : '';
      if (suffix) {
        const argument = readArgument(source, index + 1);
        const simple = argument || (/^(?:\\[A-Za-z]+|[A-Za-z0-9+-])/.exec(source.slice(index + 1)) || [])[0];
        if (simple) {
          const content = typeof simple === 'string' ? simple : simple.content;
          const end = typeof simple === 'string' ? index + 1 + simple.length : simple.end;
          html += `<${suffix === '^' ? 'sup' : 'sub'}>${renderMath(content)}</${suffix === '^' ? 'sup' : 'sub'}>`;
          index = end;
          continue;
        }
      }
      if (source[index] === '\\') {
        const command = /^\\([A-Za-z]+|.)/.exec(source.slice(index));
        if (command) {
          const symbol = symbols[command[1]];
          html += escapeHtml(symbol ?? (command[1].length === 1 ? command[1] : command[0]));
          index += command[0].length;
          continue;
        }
      }
      if (source[index] === '{') {
        const group = readArgument(source, index);
        if (group) {
          html += renderMath(group.content);
          index = group.end;
          continue;
        }
      }
      html += escapeHtml(source[index]);
      index += 1;
    }
    return html;
  };

  const renderMathInText = (value = '') => {
    const mathPlaceholders = [];
    let source = recoverControlEscapes(value)
      .replace(/(\$\$[\s\S]*?\$\$|\$[^$]+\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/g, (m) => {
        const token = `@@MATH_${mathPlaceholders.length}@@`;
        mathPlaceholders.push(m);
        return token;
      })
      .replace(/&lt;br\s*\/?&gt;/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/&lt;\/?(?:b|i|u|strong|em|br|p|div|span|ul|ol|li|sup|sub)(?:\s+[^&]*?)?&gt;/gi, '')
      .replace(/&lt;\/?[a-z][a-z0-9]*(?:\s+[^&]*?)?&gt;/gi, '')
      .replace(/<\/?[a-z][a-z0-9]*(?:\s+[^>]*)?\/?>/gi, '')
      .replace(/@@MATH_(\d+)@@/g, (_, idx) => mathPlaceholders[Number(idx)]);
    const pattern = /(\$\$[\s\S]*?\$\$|\$([^$]+)\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\\(?:frac|binom|sqrt(?:\s*\[[^\]]*\])?|text|mathbf|textbf|mathrm|textrm|textit|emph|overline|operatorname\*?|mbox|hbox|mathit|mathsf|mathcal|mathbb|xrightarrow|vec|overrightarrow|hat|widehat|bar|pmod|begin)\s*\{|\\[A-Za-z]+)/g;
    const renderedMath = [];
    const pushMath = (html) => {
      const token = `@@RMATH_${renderedMath.length}@@`;
      renderedMath.push(html);
      return token;
    };
    let result = '';
    let last = 0;
    let match;
    while ((match = pattern.exec(source))) {
      result += escapeHtml(source.slice(last, match.index));
      if (match[1].endsWith('{')) {
        const argument = readArgument(source, match.index + match[1].length - 1);
        if (!argument) {
          result += escapeHtml(match[1]);
          last = pattern.lastIndex;
          continue;
        }
        const command = match[1].slice(1, match[1].indexOf('{')).trim();
        if (command === 'begin') {
          const endTag = `\\end{${argument.content.trim()}}`;
          const end = source.indexOf(endTag, argument.end);
          if (end !== -1) {
            last = end + endTag.length;
            result += pushMath(renderMath(source.slice(match.index, last)));
            pattern.lastIndex = last;
            continue;
          }
        }
        if (command === 'frac' || command === 'binom') {
          const denominator = readArgument(source, argument.end);
          if (denominator) {
            result += pushMath(renderMath(`\\${command}{${argument.content}}{${denominator.content}}`));
            last = denominator.end;
            pattern.lastIndex = denominator.end;
            continue;
          }
        }
        result += pushMath(renderMath(`\\${command}{${argument.content}}`));
        last = argument.end;
        pattern.lastIndex = argument.end;
        continue;
      }
      const token = match[1];
      const formula = token.startsWith('$$') ? token.slice(2, -2)
        : token.startsWith('$') ? token.slice(1, -1)
        : token.startsWith('\\(') || token.startsWith('\\[') ? token.slice(2, -2) : token;
      result += pushMath(renderMath(formula));
      last = pattern.lastIndex;
    }
    result += escapeHtml(source.slice(last));
    const protectedBlanks = [];
    const pushBlank = (html) => {
      const idx = protectedBlanks.length;
      protectedBlanks.push(html);
      return `@@RBLANK_${idx}@@`;
    };
    return result
      .replace(/&lt;br\s*\/?&gt;/gi, '<br>')
      .replace(/(^|\n)\s*([-*])\s+/g, '$1<span class="content-list-item">• </span>')
      .replace(/`([^`\n]+)`/g, '<code>$1</code>')
      .replace(/_{2,}\s*\(\s*([0-9A-Za-z]+)\s*\)\s*_{2,}/g, (_, label) => pushBlank(`<span style="display:inline-block;border-bottom:2px solid #475569;padding:0 8px;margin:0 2px;font-weight:700;color:#4f46e5;">(${label})</span>`))
      .replace(/_{3,}/g, () => pushBlank('<span style="display:inline-block;min-width:48px;border-bottom:2px solid #475569;margin:0 3px;vertical-align:baseline;">&nbsp;</span>'))
      .replace(/\*\*([^\n]+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[\s(>'"&#;])__(?!\s)([^_\n]+?)(?<!\s)__(?=[\s.,;:!?)'"<&#;]|$)/g, '$1<strong>$2</strong>')
      .replace(/(^|[\s(>'"&#;])\*(?!\s)([^*\n]+?)(?<!\s)\*(?=[\s.,;:!?)'"<&#;]|$)/g, '$1<em>$2</em>')
      .replace(/@@RBLANK_(\d+)@@/g, (_, idx) => protectedBlanks[Number(idx)])
      .replace(/@@RMATH_(\d+)@@/g, (_, idx) => renderedMath[Number(idx)])
      .replace(/\r?\n/g, '<br>');
  };

  window.ToolshalaQuestionContentRenderer = {
    render: renderMathInText,
    renderMath
  };
  // Standalone mock papers use the shared footer without the site header logic.
  const runnerScript = document.currentScript?.src;
  if (runnerScript && /-mock-test-\d+(?:\.html)?\/?$/i.test(window.location.pathname)) {
    const sharedUrl = new URL('../../script.js', runnerScript).href;
    const loadFooter = () => {
      if (Array.from(document.scripts).some((script) => script.src === sharedUrl)) return;
      const script = document.createElement('script');
      script.src = sharedUrl;
      script.setAttribute('data-toolshala-footer-only', '');
      document.head.appendChild(script);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', loadFooter, { once: true });
    } else {
      loadFooter();
    }
  }
})();
