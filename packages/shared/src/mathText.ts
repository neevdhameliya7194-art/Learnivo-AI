/**
 * Convert common LaTeX into readable Unicode text for native rendering without a
 * WebView. This is presentation only (not a full TeX engine); unknown commands
 * are left visible rather than dropped, so nothing is silently lost.
 */

const SYMBOLS: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', approx: '≈', equiv: '≡', sim: '∼', propto: '∝',
  infty: '∞', partial: '∂', nabla: '∇', sum: 'Σ', prod: 'Π', int: '∫', oint: '∮', forall: '∀', exists: '∃', in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', supset: '⊃', cup: '∪', cap: '∩', emptyset: '∅',
  to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftarrow: '⇐', leftrightarrow: '↔', iff: '⇔', implies: '⇒', mapsto: '↦',
  land: '∧', wedge: '∧', lor: '∨', vee: '∨', lnot: '¬', neg: '¬', oplus: '⊕', otimes: '⊗', angle: '∠', degree: '°', circ: '∘', ldots: '…', cdots: '⋯', dots: '…',
  log: 'log', ln: 'ln', sin: 'sin', cos: 'cos', tan: 'tan', lim: 'lim', max: 'max', min: 'min', exp: 'exp',
  quad: '  ', qquad: '    ', ',': ' ', ';': ' ', '!': '',
};

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ', x: 'ˣ', k: 'ᵏ', T: 'ᵀ' };
const SUB: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', n: 'ₙ', m: 'ₘ', x: 'ₓ', a: 'ₐ', e: 'ₑ', o: 'ₒ', t: 'ₜ' };

function readGroup(s: string, i: number): [string, number] {
  if (s[i] === '{') {
    let depth = 1;
    let j = i + 1;
    while (j < s.length && depth > 0) {
      if (s[j] === '{') depth++;
      else if (s[j] === '}') depth--;
      j++;
    }
    return [s.slice(i + 1, j - 1), j];
  }
  if (s[i] === '\\') {
    const m = s.slice(i).match(/^\\[a-zA-Z]+/);
    if (m) return [m[0], i + m[0].length];
  }
  return [s[i] ?? '', i + 1];
}

function script(text: string, map: Record<string, string>, marker: string): string {
  const conv = latexToText(text);
  if ([...conv].every((c) => map[c])) return [...conv].map((c) => map[c]).join('');
  return conv.length === 1 ? `${marker}${conv}` : `${marker}(${conv})`;
}

export function latexToText(src: string): string {
  let out = '';
  let i = 0;
  const s = src.replace(/\\left|\\right|\\displaystyle|\\limits/g, '');
  while (i < s.length) {
    const ch = s[i]!;
    if (ch === '\\') {
      const m = s.slice(i).match(/^\\([a-zA-Z]+|[,;!{}\\ ])/);
      if (!m) {
        out += ch;
        i++;
        continue;
      }
      const cmd = m[1]!;
      i += m[0].length;
      if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
        const [num, a] = readGroup(s, i);
        const [den, b] = readGroup(s, a);
        i = b;
        const n = latexToText(num);
        const d = latexToText(den);
        out += `${/^[\w.]+$/.test(n) ? n : `(${n})`}/${/^[\w.]+$/.test(d) ? d : `(${d})`}`;
      } else if (cmd === 'sqrt') {
        let root = '';
        if (s[i] === '[') {
          const end = s.indexOf(']', i);
          root = s.slice(i + 1, end);
          i = end + 1;
        }
        const [body, a] = readGroup(s, i);
        i = a;
        const b = latexToText(body);
        const prefix = root === '3' ? '∛' : root === '4' ? '∜' : root ? `${root}√` : '√';
        out += /^[\w.]+$/.test(b) ? `${prefix}${b}` : `${prefix}(${b})`;
      } else if (['text', 'mathrm', 'mathbf', 'mathit', 'operatorname', 'textbf', 'mathcal', 'mathbb', 'vec', 'hat', 'bar', 'overline'].includes(cmd)) {
        const [body, a] = readGroup(s, i);
        i = a;
        const b = latexToText(body);
        out += cmd === 'vec' ? `${b}⃗` : cmd === 'hat' ? `${b}̂` : cmd === 'bar' || cmd === 'overline' ? `${b}̄` : cmd === 'mathbb' ? ({ R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ' }[b] ?? b) : b;
      } else if (cmd === '{' || cmd === '}' || cmd === '\\' || cmd === ' ') {
        out += cmd === '\\' ? '\n' : cmd === ' ' ? ' ' : cmd;
      } else if (SYMBOLS[cmd] !== undefined) {
        out += SYMBOLS[cmd];
      } else {
        out += `\\${cmd}`;
      }
      continue;
    }
    if (ch === '^' || ch === '_') {
      const [body, a] = readGroup(s, i + 1);
      i = a;
      out += script(body, ch === '^' ? SUP : SUB, ch);
      continue;
    }
    if (ch === '{' || ch === '}') {
      i++;
      continue;
    }
    out += ch;
    i++;
  }
  return out.replace(/[ \t]{2,}/g, ' ').trim();
}
