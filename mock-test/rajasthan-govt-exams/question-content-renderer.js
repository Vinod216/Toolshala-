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
    phi: 'φ', omega: 'ω', times: '×', cdot: '·', div: '÷',
    pm: '±', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', approx: '≈',
    propto: '∝', infty: '∞', rightarrow: '→', leftarrow: '←',
    Rightarrow: '⇒', implies: '⇒', Leftrightarrow: '⇔', iff: '⇔', to: '→', circ: '°', degree: '°',
    angle: '∠', triangle: '△', perp: '⊥', parallel: '∥',
    cup: '∪', cap: '∩', subset: '⊂', in: '∈', notin: '∉',
    forall: '∀', exists: '∃', sum: '∑', prod: '∏', int: '∫',
    equiv: '≡', cong: '≅', sim: '∼', therefore: '∴', because: '∵',
    ldots: '…', dots: '…', cdots: '⋯',
    quad: ' ', qquad: '  ', space: ' ', comma: ',',
    ';': ' ', ',': ' ', ':': ' ', '!': ''
  };

  const renderMath = (value = '') => {
    const source = String(value)
      .replace(/\\left\b/g, '')
      .replace(/\\right\b/g, '')
      .replace(/\\textstyle\b/g, '')
      .replace(/\\displaystyle\b/g, '');
    let html = '';
    for (let index = 0; index < source.length;) {
      if (source.startsWith('\\frac', index)) {
        const numerator = readArgument(source, index + 5);
        const denominator = numerator && readArgument(source, numerator.end);
        if (numerator && denominator) {
          html += `<span class="math-fraction"><span>${renderMath(numerator.content)}</span><span>${renderMath(denominator.content)}</span></span>`;
          index = denominator.end;
          continue;
        }
      }
      if (source.startsWith('\\binom', index)) {
        const nArg = readArgument(source, index + 6);
        const kArg = nArg && readArgument(source, nArg.end);
        if (nArg && kArg) {
          html += `C(${renderMath(nArg.content)}, ${renderMath(kArg.content)})`;
          index = kArg.end;
          continue;
        }
      }
      if (source.startsWith('\\sqrt', index)) {
        const radicand = readArgument(source, index + 5);
        if (radicand) {
          html += `<span class="math-root"><span class="math-radical">√</span><span>${renderMath(radicand.content)}</span></span>`;
          index = radicand.end;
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
        const cmdLen = source.startsWith('\\mathbf', index) ? 7 : 7;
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
      if (/^\\(?:textit|emph)\b/.test(source.slice(index))) {
        const cmdLen = source.startsWith('\\textit', index) ? 7 : 5;
        const arg = readArgument(source, index + cmdLen);
        if (arg) {
          html += `<em>${renderMath(arg.content)}</em>`;
          index = arg.end;
          continue;
        }
      }
      if (source.startsWith('\\overline', index)) {
        const arg = readArgument(source, index + 9);
        if (arg) {
          html += `<span style="text-decoration:overline">${renderMath(arg.content)}</span>`;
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
          html += escapeHtml(symbol ?? (command[1].length === 1 ? command[1] : ''));
          index += command[0].length;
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
    let source = String(value)
      .replace(/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/g, (m) => {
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
    const pattern = /(\$\$[\s\S]*?\$\$|\$([^$\n]+)\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\\(?:frac|binom|sqrt|text|mathbf|textbf|mathrm|textrm|textit|emph|overline)\s*\{|\\[A-Za-z]+)/g;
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
      result += pushMath(renderMath(match[2] ?? match[3] ?? match[4] ?? match[5] ?? match[1]));
      last = pattern.lastIndex;
    }
    result += escapeHtml(source.slice(last));
    return result
      .replace(/&lt;br\s*\/?&gt;/gi, '<br>')
      .replace(/(^|\n)\s*([-*])\s+/g, '$1<span class="content-list-item">• </span>')
      .replace(/`([^`\n]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^\n]+?)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
      .replace(/(^|[\s(>'"&#;])\*(?!\s)([^*\n]+?)(?<!\s)\*(?=[\s.,;:!?)'"<&#;]|$)/g, '$1<em>$2</em>')
      .replace(/@@RMATH_(\d+)@@/g, (_, idx) => renderedMath[Number(idx)])
      .replace(/\r?\n/g, '<br>');
  };

  window.ToolshalaQuestionContentRenderer = {
    render: renderMathInText,
    renderMath
  };
})();
