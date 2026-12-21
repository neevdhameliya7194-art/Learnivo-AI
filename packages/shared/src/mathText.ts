/**
 * Convert common LaTeX into readable Unicode text for native rendering without a
 * WebView. This is presentation only (not a full TeX engine); unknown commands
 * are left visible rather than dropped, so nothing is silently lost.
 */

export const LATEX_SYMBOLS: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', approx: '≈', equiv: '≡', sim: '∼', propto: '∝',
  infty: '∞', partial: '∂', nabla: '∇', sum: 'Σ', prod: 'Π', int: '∫', oint: '∮', forall: '∀', exists: '∃', in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', supset: '⊃', cup: '∪', cap: '∩', emptyset: '∅',
  to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftarrow: '⇐', leftrightarrow: '↔', iff: '⇔', implies: '⇒', mapsto: '↦',
  land: '∧', wedge: '∧', lor: '∨', vee: '∨', lnot: '¬', neg: '¬', oplus: '⊕', otimes: '⊗', angle: '∠', degree: '°', circ: '∘', ldots: '…', cdots: '⋯', dots: '…',
  log: 'log', ln: 'ln', sin: 'sin', cos: 'cos', tan: 'tan', lim: 'lim', max: 'max', min: 'min', exp: 'exp',
  sec: 'sec', csc: 'csc', cot: 'cot', sinh: 'sinh', cosh: 'cosh', tanh: 'tanh', arcsin: 'arcsin', arccos: 'arccos', arctan: 'arctan',
  det: 'det', gcd: 'gcd', lcm: 'lcm', arg: 'arg', deg: 'deg', dim: 'dim', ker: 'ker', Pr: 'Pr', sup: 'sup', inf: 'inf', bmod: 'mod', mod: 'mod',
  ll: '≪', gg: '≫', perp: '⊥', parallel: '∥', hbar: 'ℏ', ell: 'ℓ', prime: '′', star: '⋆', bullet: '•', therefore: '∴', because: '∵',
  uparrow: '↑', downarrow: '↓', Leftrightarrow: '⇔', longrightarrow: '⟶', rightleftharpoons: '⇌', leftrightharpoons: '⇋', setminus: '∖', mid: '|', vert: '|', Vert: '‖',
  langle: '⟨', rangle: '⟩', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', triangle: '△', square: '□', checkmark: '✓', ohm: 'Ω',
  quad: '  ', qquad: '    ', ',': ' ', ';': ' ', ':': ' ', '!': '', '|': '‖', '%': '%', '$': '$', '#': '#', '&': '&', '_': '_',
};

/** A piece that needs no brackets around it in a/b or √x (one number, name or symbol run). */
const ATOMIC = /^[√∛∜]?[\p{L}\p{N}\p{M}.′'!⁰¹²³⁴⁵⁶⁷⁸⁹ⁿⁱˣᵏᵀ⁻₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘₓₐₑₒₜ]+$/u;

const MATRIX_BRACKETS: Record<string, [string, string]> = { matrix: ['', ''], smallmatrix: ['', ''], pmatrix: ['(', ')'], bmatrix: ['[', ']'], Bmatrix: ['{', '}'], vmatrix: ['|', '|'], Vmatrix: ['‖', '‖'] };

/** \begin{env} … \end{env}: matrices as [a b; c d], cases and aligned equations one per line. */
function environment(env: string, body: string): string {
  if (env === 'array') body = body.replace(/^\{[^}]*\}/, '');
  const rows = body
    .split(/\\\\/)
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => r.split('&').map((c) => latexToText(c)));
  if (env === 'cases') return rows.map((r) => `{ ${r.join(', ').replace(/,\s*(if|otherwise)\b/, ' $1').replace(/,\s*,/g, ',')}`).join('\n');
  if (MATRIX_BRACKETS[env] || env === 'array') {
    const [l, r] = MATRIX_BRACKETS[env] ?? ['[', ']'];
    return `${l}${rows.map((row) => row.join(' ')).join('; ')}${r}`;
  }
  return rows.map((r) => r.join(' ').replace(/\s+/g, ' ').trim()).join('\n');
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ', x: 'ˣ', y: 'ʸ', k: 'ᵏ', m: 'ᵐ', a: 'ᵃ', b: 'ᵇ', T: 'ᵀ' };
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
    // Unclosed group: take the rest of the input rather than dropping its last character.
    return depth > 0 ? [s.slice(i + 1), s.length] : [s.slice(i + 1, j - 1), j];
  }
  if (s[i] === '\\') {
    const m = s.slice(i).match(/^\\[a-zA-Z]+/);
    if (m) return [m[0], i + m[0].length];
  }
  return [s[i] ?? '', i + 1];
}

function script(text: string, map: Record<string, string>, marker: string): string {
  const conv = latexToText(text);
  // Half-life and similar: t_{1/2} reads as t½, not t_(1/2).
  if (marker === '_' && conv === '1/2') return '½';
  if ([...conv].every((c) => map[c])) return [...conv].map((c) => map[c]).join('');
  // A word-like subscript reads better bare (K_eq, t_75%) than bracketed; anything else keeps its brackets.
  if (marker === '_' && /^[\w%.,′']+$/.test(conv)) return `_${conv}`;
  return conv.length === 1 ? `${marker}${conv}` : `${marker}(${conv})`;
}

/** Nesting deeper than this is shown as the raw text (protects against stack overflows). */
const MAX_DEPTH = 40;
let nesting = 0;

export function latexToText(src: string): string {
  if (nesting >= MAX_DEPTH) return src;
  nesting++;
  try {
    return convert(src);
  } finally {
    nesting--;
  }
}

function convert(src: string): string {
  let out = '';
  let i = 0;
  const s = src.replace(/\\(left|right)\.|\\(left|right)(?![a-zA-Z])|\\(displaystyle|textstyle|limits|nolimits)(?![a-zA-Z])/g, '');
  while (i < s.length) {
    const ch = s[i]!;
    if (ch === '\\') {
      const m = s.slice(i).match(/^\\([a-zA-Z]+|[,;:!{}\\ |%$#&_])/);
      if (!m) {
        out += ch;
        i++;
        continue;
      }
      const cmd = m[1]!;
      i += m[0].length;
      if (cmd === 'begin') {
        const [env, a] = readGroup(s, i);
        const endTag = `\\end{${env}}`;
        const end = s.indexOf(endTag, a);
        if (end < 0) {
          out += `\\begin{${env}}`;
          i = a;
          continue;
        }
        out += environment(env, s.slice(a, end));
        i = end + endTag.length;
      } else if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac' || cmd === 'binom' || cmd === 'dbinom' || cmd === 'tbinom') {
        const [num, a] = readGroup(s, i);
        const [den, b] = readGroup(s, a);
        i = b;
        const n = latexToText(num);
        const d = latexToText(den);
        out += cmd.endsWith('binom') ? `C(${n}, ${d})` : `${ATOMIC.test(n) ? n : `(${n})`}/${ATOMIC.test(d) ? d : `(${d})`}`;
      } else if (cmd === 'xrightarrow' || cmd === 'xleftarrow') {
        if (s[i] === '[') {
          const end = s.indexOf(']', i);
          if (end >= 0) i = end + 1;
        }
        const [body, a] = readGroup(s, i);
        i = a;
        const b = latexToText(body);
        out += cmd === 'xrightarrow' ? (b ? ` —${b}→ ` : ' → ') : b ? ` ←${b}— ` : ' ← ';
      } else if (cmd === 'pmod') {
        const [body, a] = readGroup(s, i);
        i = a;
        out += ` (mod ${latexToText(body)})`;
      } else if (cmd === 'sqrt') {
        let root = '';
        const end = s[i] === '[' ? s.indexOf(']', i) : -1;
        if (end >= 0) {
          root = s.slice(i + 1, end);
          i = end + 1;
        }
        const [body, a] = readGroup(s, i);
        i = a;
        const b = latexToText(body);
        const prefix = root === '3' ? '∛' : root === '4' ? '∜' : root ? `${root}√` : '√';
        out += ATOMIC.test(b) ? `${prefix}${b}` : `${prefix}(${b})`;
      } else if (['text', 'textit', 'textrm', 'mathrm', 'mathbf', 'mathit', 'mathsf', 'mathtt', 'operatorname', 'textbf', 'mathcal', 'mathbb', 'boldsymbol', 'boxed', 'vec', 'overrightarrow', 'hat', 'widehat', 'bar', 'overline', 'dot', 'ddot', 'tilde', 'widetilde', 'underline'].includes(cmd)) {
        const [body, a] = readGroup(s, i);
        i = a;
        const b = cmd.startsWith('text') || cmd === 'operatorname' ? body.replace(/\\([%$#&_ ])/g, '$1') : latexToText(body);
        const mark = ({ vec: '⃗', overrightarrow: '⃗', hat: '̂', widehat: '̂', bar: '̄', overline: '̄', dot: '̇', ddot: '̈', tilde: '̃', widetilde: '̃', underline: '̲' } as Record<string, string>)[cmd];
        out += mark ? `${b}${mark}` : cmd === 'mathbb' ? ({ R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ' }[b] ?? b) : b;
      } else if (cmd === '{' || cmd === '}' || cmd === '\\' || cmd === ' ') {
        out += cmd === '\\' ? '\n' : cmd === ' ' ? ' ' : cmd;
      } else if (LATEX_SYMBOLS[cmd] !== undefined) {
        out += LATEX_SYMBOLS[cmd];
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
