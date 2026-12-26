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
    zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ',
    lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π',
    rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ',
    varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', varepsilon: 'ε',
    vartheta: 'ϑ',
    Alpha: 'Α', Beta: 'Β', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ',
    Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ',
    Psi: 'Ψ', Omega: 'Ω',
    times: '×', cdot: '·', div: '÷', ast: '∗', star: '⋆',
    pm: '±', mp: '∓',
    leq: '≤', le: '≤', leqslant: '≤',
    geq: '≥', ge: '≥', geqslant: '≥',
    neq: '≠', ne: '≠', approx: '≈', simeq: '≃', asymp: '≍',
    propto: '∝', infty: '∞',
    rightarrow: '→', longrightarrow: '⟶', leftarrow: '←', longleftarrow: '⟵',
    leftrightarrow: '↔', longleftrightarrow: '⟷', rightleftharpoons: '⇌',
    Rightarrow: '⇒', implies: '⇒', Leftarrow: '⇐',
    Leftrightarrow: '⇔', iff: '⇔', to: '→', mapsto: '↦',
    uparrow: '↑', downarrow: '↓', updownarrow: '↕',
    circ: '°', degree: '°', prime: '′',
    gg: '≫', ll: '≪',
    lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉',
    mid: '∣', oplus: '⊕', otimes: '⊗', oint: '∮', partial: '∂', nabla: '∇',
    arg: 'arg', bmod: 'mod',
    angle: '∠', measuredangle: '∡', triangle: '△', perp: '⊥', parallel: '∥',
    cup: '∪', cap: '∩', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇',
    in: '∈', notin: '∉', emptyset: '∅', varnothing: '∅',
    forall: '∀', exists: '∃', neg: '¬', land: '∧', lor: '∨',
    sum: '∑', prod: '∏', int: '∫',
    equiv: '≡', cong: '≅', sim: '∼', therefore: '∴', because: '∵',
    ldots: '…', dots: '…', cdots: '⋯', vdots: '⋮', ddots: '⋱',
    log: 'log', ln: 'ln', lg: 'lg', exp: 'exp',
    sin: 'sin', cos: 'cos', tan: 'tan', cot: 'cot', sec: 'sec', csc: 'csc', cosec: 'cosec',
    arcsin: 'arcsin', arccos: 'arccos', arctan: 'arctan',
    sinh: 'sinh', cosh: 'cosh', tanh: 'tanh',
    lim: 'lim', max: 'max', min: 'min', sup: 'sup', inf: 'inf',
    det: 'det', gcd: 'gcd', lcm: 'LCM', deg: 'deg', mod: 'mod',
    quad: ' ', qquad: '  ', space: ' ', comma: ',',
    ';': ' ', ',': ' ', ':': ' ', '!': ''
  };

  const renderMatrixEnv = (envName, body) => {
    const rows = body
      .trim()
      .split(/\\\\/)
      .map((r) => r.trim())
      .filter((r) => r.length > 0);
    const isCases = envName === 'cases';
    const isAligned = envName === 'aligned' || envName === 'align' || envName === 'align*';
    const cellStyle = isCases || isAligned
      ? 'padding:0.2rem 0.5rem;text-align:left;border:none;font-weight:500;'
      : 'padding:0.28rem 0.7rem;text-align:center;border:1px solid #cbd5e1;font-weight:600;';
    const tableStyle = isCases || isAligned
      ? 'display:inline-table;vertical-align:middle;border-collapse:collapse;margin:0.15rem 0.25rem;'
      : 'display:inline-table;vertical-align:middle;border-collapse:collapse;margin:0.25rem 0.35rem;background:#f8fafc;';
    const rowsHtml = rows
      .map((row) => {
        const cells = row.split('&').map((cell) => renderMath(cell.trim()));
        return `<tr>${cells.map((c) => `<td style="${cellStyle}">${c}</td>`).join('')}</tr>`;
      })
      .join('');
    const tableHtml = `<table class="math-matrix" style="${tableStyle}"><tbody>${rowsHtml}</tbody></table>`;
    if (envName === 'pmatrix') return `(${tableHtml})`;
    if (envName === 'bmatrix') return `[${tableHtml}]`;
    if (envName === 'vmatrix') return `|${tableHtml}|`;
    if (envName === 'Bmatrix') return `{${tableHtml}}`;
    if (envName === 'Vmatrix') return `‖${tableHtml}‖`;
    if (isCases) return `<span style="display:inline-flex;align-items:center;vertical-align:middle;"><span style="font-size:1.6em;line-height:1;margin-right:0.15rem;">{</span>${tableHtml}</span>`;
    return tableHtml;
  };

  const recoverControlEscapes = (value = '') => String(value)
    .replace(/\t(?=(?:imes|ext|heta|au|riangle|herefore|anh?|o\b))/g, '\\t')
    .replace(/\f(?=(?:rac|orall))/g, '\\f')
    .replace(/\u0008(?=(?:eta|inom|ar\b|egin|ullet|oldsymbol|mod|ecause))/g, '\\b')
    .replace(/\r(?!\n)(?=(?:ightarrow|ightleftharpoons|ight|angle|ho\b))/g, '\\r')
    .replace(/([A-Za-z0-9])\u20d7/g, '\\vec{$1}')
    .replace(/([A-Za-z0-9])\u0302/g, '\\hat{$1}')
    .replace(/([A-Za-z0-9])\u0304/g, '\\bar{$1}');

  const renderMath = (value = '') => {
    const source = recoverControlEscapes(value)
      .replace(/\\left\b/g, '')
      .replace(/\\right\b/g, '')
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
            if (/^(?:p|b|v|B|V|small)?matrix$|^array$|^cases$|^aligned$|^align\*?$/.test(envName)) {
              html += renderMatrixEnv(envName, body);
            } else {
              html += renderMath(body);
            }
            index = endIdx + endTag.length;
            continue;
          }
        }
      }
      if (source.startsWith('\\frac', index) || source.startsWith('\\dfrac', index) || source.startsWith('\\tfrac', index)) {
        const cmdLen = source.startsWith('\\frac', index) ? 5 : 6;
        const numerator = readArgument(source, index + cmdLen);
        const denominator = numerator && readArgument(source, numerator.end);
        if (numerator && denominator) {
          html += `<span class="math-fraction" style="display:inline-flex;flex-direction:column;align-items:stretch;justify-content:center;vertical-align:middle;line-height:1.15;margin:0 0.14rem;text-align:center;"><span class="math-num" style="display:block;width:100%;text-align:center;border-bottom:1.5px solid currentColor;padding:0 0.2rem 0.08rem;box-sizing:border-box;">${renderMath(numerator.content)}</span><span class="math-den" style="display:block;width:100%;text-align:center;padding:0.08rem 0.2rem 0;box-sizing:border-box;">${renderMath(denominator.content)}</span></span>`;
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
          html += `<span class="math-root" style="display:inline;white-space:nowrap;">${degreeHtml}<span class="math-radical">√</span><span>${renderMath(radicand.content)}</span></span>`;
          index = radicand.end;
          continue;
        }
      }
      if (source.startsWith('\\xrightarrow', index)) {
        const label = readArgument(source, index + 12);
        if (label) {
          html += `<span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1.15;"><span style="font-size:0.75em;">${renderMath(label.content)}</span><span>⟶</span></span>`;
          index = label.end;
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
        const modulus = /^\s+(\d+)/.exec(source.slice(index + 5));
        if (modulus) {
          html += ` (mod ${modulus[1]})`;
          index += 5 + modulus[0].length;
          continue;
        }
      }
      if (source.startsWith('\\ce', index) && !/^\\ce[A-Za-z]/.test(source.slice(index))) {
        const chem = readArgument(source, index + 3);
        if (chem) {
          const chemHtml = escapeHtml(chem.content)
            .replace(/([A-Za-z)\]])(\d+)/g, '$1<sub>$2</sub>')
            .replace(/&lt;-&gt;/g, '⇌')
            .replace(/-&gt;/g, '→');
          html += `<span class="math-chem">${chemHtml}</span>`;
          index = chem.end;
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
      if (/^\\(?:mathbf|textbf|boldsymbol)\b/.test(source.slice(index))) {
        const cmdMatch = /^\\(?:mathbf|textbf|boldsymbol)/.exec(source.slice(index));
        const arg = readArgument(source, index + cmdMatch[0].length);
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
      if (/^\\(?:mbox|hbox|mathit|mathsf|mathcal|mathbb)\b/.test(source.slice(index))) {
        const cmdMatch = /^\\(?:mbox|hbox|mathit|mathsf|mathcal|mathbb)/.exec(source.slice(index));
        const arg = readArgument(source, index + cmdMatch[0].length);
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
          html += `<span class="math-vec" style="position:relative;display:inline-block;padding-top:0.22em;"><span aria-hidden="true" style="position:absolute;left:50%;top:-0.28em;transform:translateX(-50%);font-size:0.68em;line-height:1;pointer-events:none;">→</span>${renderMath(arg.content)}</span>`;
          index = arg.end;
          continue;
        }
      }
      if (/^\\(?:widehat|hat)\b/.test(source.slice(index))) {
        const cmdMatch = /^\\(?:widehat|hat)/.exec(source.slice(index));
        const arg = readArgument(source, index + cmdMatch[0].length);
        if (arg) {
          html += `<span class="math-hat" style="position:relative;display:inline-block;padding-top:0.18em;"><span aria-hidden="true" style="position:absolute;left:50%;top:-0.26em;transform:translateX(-50%);font-size:0.72em;line-height:1;pointer-events:none;">^</span>${renderMath(arg.content)}</span>`;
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

  // Render Markdown pipe tables (used in CSAT Data Interpretation, Budget/Economic Survey, and GS comparisons)
  const renderMarkdownTables = (text, pushBlock) => {
    const lines = text.split('\n');
    const out = [];
    let i = 0;
    const isTableRow = (line) => /^\s*\|.+\|\s*$/.test(line);
    const isSeparatorRow = (line) => /^\s*\|[\s:|-]+\|\s*$/.test(line) && /-/.test(line);

    while (i < lines.length) {
      if (i + 1 < lines.length && isTableRow(lines[i]) && isSeparatorRow(lines[i + 1])) {
        const parseCells = (row) => row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());

        const headers = parseCells(lines[i]);
        i += 2;
        const bodyRows = [];
        while (i < lines.length && isTableRow(lines[i])) {
          bodyRows.push(parseCells(lines[i]));
          i += 1;
        }
        const thead = `<thead><tr>${headers.map((h) => `<th style="padding:0.45rem 0.7rem;background:#eef2ff;color:#1e1b4b;border:1px solid #cbd5e1;text-align:left;font-weight:700;">${h}</th>`).join('')}</tr></thead>`;
        const tbody = `<tbody>${bodyRows.map((row) => `<tr>${row.map((c) => `<td style="padding:0.42rem 0.7rem;border:1px solid #cbd5e1;vertical-align:top;">${c}</td>`).join('')}</tr>`).join('')}</tbody>`;
        const tableHtml = `<div class="content-table-wrap" style="overflow-x:auto;margin:0.55rem 0;"><table class="content-table" style="width:100%;border-collapse:collapse;font-size:0.95em;background:#ffffff;">${thead}${tbody}</table></div>`;
        out.push(pushBlock(tableHtml));
      } else {
        out.push(lines[i]);
        i += 1;
      }
    }
    return out.join('\n');
  };

  const renderMathInText = (value = '') => {
    const mathPlaceholders = [];
    // Protect math blocks from HTML-tag stripping while avoiding false matches on currency ($650 ... $700)
    const mathProtectPattern = /(\$\$[\s\S]*?\$\$|\$(?!\s)(?:[^$\n]+|[\s\S]*?\\begin\{[\s\S]*?\\end\{[^}]+\}[\s\S]*?)(?<!\s)\$(?![0-9])|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/g;
    let source = recoverControlEscapes(value)
      .replace(/\\\$/g, '@@ESC_DOLLAR@@')
      .replace(mathProtectPattern, (m) => {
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

    const pattern = /(\$\$([\s\S]*?)\$\$|\$(?!\s)((?:[^$\n]+|[\s\S]*?\\begin\{[\s\S]*?\\end\{[^}]+\}[\s\S]*?)(?<!\s))\$(?![0-9])|\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]|\\begin\{([^}]+)\}[\s\S]*?\\end\{\6\}|\\(?:d?t?frac|binom|sqrt(?:\s*\[[^\]]*\])?|ce|text|mathbf|textbf|boldsymbol|mathrm|textrm|textit|emph|overline|bar|vec|overrightarrow|hat|widehat|operatorname\*?|mbox|hbox|mathit|mathsf|mathcal|mathbb)\s*\{|\\[A-Za-z]+)/g;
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
      if (match[2] !== undefined || match[5] !== undefined) {
        // Display math: $$...$$ or \[...\]
        const inner = match[2] ?? match[5];
        result += pushMath(`<span class="math-display" style="display:block;text-align:center;margin:0.45rem 0;">${renderMath(inner.trim())}</span>`);
        last = pattern.lastIndex;
        continue;
      }
      if (match[3] !== undefined || match[4] !== undefined) {
        // Inline math: $...$ or \(...\)
        const inner = match[3] ?? match[4];
        result += pushMath(renderMath(inner));
        last = pattern.lastIndex;
        continue;
      }
      if (match[6] !== undefined) {
        // Standalone \begin{env}...\end{env} outside $...$
        result += pushMath(renderMath(match[1]));
        last = pattern.lastIndex;
        continue;
      }
      if (match[1].endsWith('{')) {
        const argument = readArgument(source, match.index + match[1].length - 1);
        if (!argument) {
          result += escapeHtml(match[1]);
          last = pattern.lastIndex;
          continue;
        }
        const command = match[1].slice(1, match[1].indexOf('{')).trim();
        if (command === 'frac' || command === 'dfrac' || command === 'tfrac' || command === 'binom') {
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
      result += pushMath(renderMath(match[1]));
      last = pattern.lastIndex;
    }
    result += escapeHtml(source.slice(last));

    const protectedBlocks = [];
    const pushBlock = (html) => {
      const idx = protectedBlocks.length;
      protectedBlocks.push(html);
      return `@@RBLOCK_${idx}@@`;
    };

    // Format inline markdown first so table cells and blockquotes get bold/italic/blanks
    result = result
      .replace(/@@ESC_DOLLAR@@/g, '$')
      .replace(/&lt;br\s*\/?&gt;/gi, '<br>')
      .replace(/`([^`\n]+)`/g, '<code>$1</code>')
      .replace(/_{2,}\s*\(\s*([0-9A-Za-z]+)\s*\)\s*_{2,}/g, (_, label) => pushBlock(`<span style="display:inline-block;border-bottom:2px solid #475569;padding:0 8px;margin:0 2px;font-weight:700;color:#4f46e5;">(${label})</span>`))
      .replace(/_{3,}/g, () => pushBlock('<span style="display:inline-block;min-width:48px;border-bottom:2px solid #475569;margin:0 3px;vertical-align:baseline;">&nbsp;</span>'))
      .replace(/\*\*([^\n]+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[\s(>'"&#;])__(?!\s)([^_\n]+?)(?<!\s)__(?=[\s.,;:!?)'"<&#;]|$)/g, '$1<strong>$2</strong>')
      .replace(/(^|[\s(>'"&#;])\*(?!\s)([^*\n]+?)(?<!\s)\*(?=[\s.,;:!?)'"<&#;]|$)/g, '$1<em>$2</em>');

    // Render Markdown pipe tables (CSAT DI / GS comparative data)
    result = renderMarkdownTables(result, pushBlock);

    // Render blockquotes (> Passage / Constitutional Quote) and bullet lists
    result = result
      .replace(/(^|\n)\s*&gt;\s*([^\n]+)/g, (_, lead, quote) => `${lead}${pushBlock(`<div class="content-quote" style="border-left:3px solid #6366f1;background:#f8fafc;padding:0.4rem 0.75rem;margin:0.35rem 0;border-radius:0 6px 6px 0;color:#334155;">${quote}</div>`)}`)
      .replace(/(^|\n)\s*([-*])\s+/g, '$1<span class="content-list-item">• </span>');

    while (/@@RBLOCK_\d+@@/.test(result)) {
      result = result.replace(/@@RBLOCK_(\d+)@@/g, (_, idx) => protectedBlocks[Number(idx)]);
    }
    return result
      .replace(/@@RMATH_(\d+)@@/g, (_, idx) => renderedMath[Number(idx)])
      .replace(/\r?\n/g, '<br>');
  };

  window.ToolshalaQuestionContentRenderer = {
    render: renderMathInText,
    renderMath
  };

  // Standalone Civil Services mock papers use the shared footer without the site header logic.
  const runnerScript = document.currentScript?.src;
  if (runnerScript && /-mock-test-\d+(?:-[a-z0-9-]+)?(?:\.html)?\/?$/i.test(window.location.pathname)) {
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
