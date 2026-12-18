// Minimal, dependency-free walker for the NTA "Online Question Paper" PDFs (Chrome/Skia output).
// It does not trust the xref table (two official files have a broken one): objects are found by scanning.
// Output: for every page, the drawing-order list of tokens: { t: 'text', s } and { t: 'img', obj, off, len, w, h }.
import { inflateSync } from 'node:zlib';

const latin1 = (buf, a = 0, b = buf.length) => buf.toString('latin1', a, b);

export function walk(buf) {
  const src = latin1(buf);
  // 1. object table by scanning "N G obj" (last definition wins, as in incremental updates)
  const objs = new Map();
  for (const m of src.matchAll(/(?:^|[\r\n\s])(\d+)\s+(\d+)\s+obj\b/g)) {
    objs.set(Number(m[1]), m.index + m[0].length);
  }
  const cache = new Map();
  function obj(n) {
    if (cache.has(n)) return cache.get(n);
    const start = objs.get(n);
    if (start === undefined) throw new Error(`object ${n} not found`);
    const endobj = src.indexOf('endobj', start);
    const si = src.indexOf('stream', start);
    let body, stream = null;
    if (si !== -1 && si < endobj) {
      body = src.slice(start, si);
      let p = si + 6;
      if (src[p] === '\r') p++;
      if (src[p] === '\n') p++;
      let len = /\/Length\s+(\d+)(\s+\d+\s+R)?/.exec(body);
      if (!len) { const o = { n, body, stream: { off: p, len: -1, bad: true } }; cache.set(n, o); return o; }
      let n2 = Number(len[1]);
      if (len[2]) n2 = Number(/\s*(\d+)/.exec(src.slice(objs.get(Number(len[1])), objs.get(Number(len[1])) + 40))[1]);
      stream = { off: p, len: n2 };
    } else body = src.slice(start, endobj);
    const o = { n, body, stream };
    cache.set(n, o);
    return o;
  }
  const ref = (s, key) => { const m = new RegExp(`/${key}\\s+(\\d+)\\s+\\d+\\s+R`).exec(s); return m ? Number(m[1]) : null; };
  function dictAt(s, key) {
    // returns the text of the << ... >> value of /key in s (balanced), or the referenced object's body
    const i = s.search(new RegExp(`/${key}\\s*(<<|\\d+\\s+\\d+\\s+R)`));
    if (i === -1) return null;
    const rest = s.slice(i + key.length + 1).trimStart();
    if (!rest.startsWith('<<')) return obj(Number(/^(\d+)/.exec(rest)[1])).body;
    let depth = 0, j = 0;
    for (; j < rest.length; j++) {
      if (rest.startsWith('<<', j)) { depth++; j++; } else if (rest.startsWith('>>', j)) { depth--; j++; if (!depth) break; }
    }
    return rest.slice(0, j + 1);
  }
  const streamBytes = (o) => {
    const raw = buf.subarray(o.stream.off, o.stream.off + o.stream.len);
    return /\/FlateDecode/.test(o.body) ? inflateSync(raw) : raw;
  };

  // 2. pages in order from the root
  const trailerRoot = [...src.matchAll(/\/Root\s+(\d+)\s+\d+\s+R/g)].pop();
  const root = obj(Number(trailerRoot[1]));
  const pages = [];
  (function kids(n, inherited) {
    const o = obj(n);
    const res = /\/Resources/.test(o.body) ? dictAt(o.body, 'Resources') : inherited;
    if (/\/Type\s*\/Pages\b/.test(o.body)) {
      const k = /\/Kids\s*\[([^\]]*)\]/.exec(o.body)[1];
      for (const m of k.matchAll(/(\d+)\s+\d+\s+R/g)) kids(Number(m[1]), res);
    } else pages.push({ o, res });
  })(ref(root.body, 'Pages'), null);

  // 3. fonts: ToUnicode maps (2-byte or 1-byte codes)
  const fontCache = new Map();
  function font(n) {
    if (fontCache.has(n)) return fontCache.get(n);
    const o = obj(n);
    const tu = ref(o.body, 'ToUnicode');
    const map = new Map();
    let bytes = 1;
    if (tu) {
      const cm = latin1(streamBytes(obj(tu)));
      const cs = /<([0-9A-Fa-f]+)>\s*<[0-9A-Fa-f]+>\s*endcodespacerange/.exec(cm) || /begincodespacerange\s*<([0-9A-Fa-f]+)>/.exec(cm);
      if (cs) bytes = cs[1].length / 2;
      const hexToStr = (h) => { let s = ''; for (let i = 0; i < h.length; i += 4) s += String.fromCharCode(parseInt(h.slice(i, i + 4), 16)); return s; };
      for (const block of cm.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
        for (const m of block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) map.set(parseInt(m[1], 16), hexToStr(m[2]));
      for (const block of cm.matchAll(/beginbfrange([\s\S]*?)endbfrange/g))
        for (const m of block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(<([0-9A-Fa-f]+)>|\[([^\]]*)\])/g)) {
          const a = parseInt(m[1], 16), b = parseInt(m[2], 16);
          if (m[4]) { const base = parseInt(m[4], 16); for (let c = a; c <= b; c++) map.set(c, String.fromCharCode(base + c - a)); }
          else { const list = [...m[5].matchAll(/<([0-9A-Fa-f]+)>/g)]; for (let c = a; c <= b; c++) if (list[c - a]) map.set(c, hexToStr(list[c - a][1])); }
        }
    }
    const f = { map, bytes };
    fontCache.set(n, f);
    return f;
  }
  const decode = (f, bytesStr) => {
    let s = '';
    for (let i = 0; i < bytesStr.length; i += f.bytes) {
      const code = f.bytes === 2 ? (bytesStr.charCodeAt(i) << 8) | bytesStr.charCodeAt(i + 1) : bytesStr.charCodeAt(i);
      s += f.map.get(code) ?? (f.bytes === 1 ? String.fromCharCode(code) : '');
    }
    return s;
  };

  // 4. content streams -> tokens
  const out = [];
  let curFont = null;
  for (const [pi, { o, res }] of pages.entries()) {
    const xo = res && /\/XObject/.test(res) ? dictAt(res, 'XObject') : '';
    const fo = res && /\/Font/.test(res) ? dictAt(res, 'Font') : '';
    const xmap = new Map([...(xo || '').matchAll(/\/([^\s/<>]+)\s+(\d+)\s+\d+\s+R/g)].map((m) => [m[1], Number(m[2])]));
    const fmap = new Map([...(fo || '').matchAll(/\/([^\s/<>]+)\s+(\d+)\s+\d+\s+R/g)].map((m) => [m[1], Number(m[2])]));
    const contents = /\/Contents\s*\[([^\]]*)\]/.exec(o.body);
    const cnums = contents ? [...contents[1].matchAll(/(\d+)\s+\d+\s+R/g)].map((m) => Number(m[1])) : [ref(o.body, 'Contents')];
    const cs = cnums.map((n) => (objs.has(n) ? latin1(streamBytes(obj(n))) : ' BT (@@MISSINGPAGE@@) Tj ET ')).join('\n');
    const toks = [];
    let line = '';
    curFont = null;
    const flush = () => { if (line.trim()) toks.push({ t: 'text', s: line.replace(/\s+/g, ' ').trim() }); line = ''; };
    // tokenizer for operands/operators
    const re = /\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f\s]*>|\[|\]|\/[^\s/\[\]()<>]+|[+-]?\d*\.?\d+|[A-Za-z'"*]+/g;
    let stack = [];
    for (const m of cs.matchAll(re)) {
      const tk = m[0];
      if (/^[A-Za-z'"*]+$/.test(tk)) {
        switch (tk) {
          case 'BT': flush(); break;
          case 'Tf': { const fn = fmap.get(stack[0].slice(1)); curFont = fn !== undefined && objs.has(fn) ? font(fn) : null; break; }
          case 'Tj': case "'": line += str(stack[stack.length - 1]); break;
          case 'TJ': {
            for (const el of stack) {
              if (el === '[' || el === ']') continue;
              if (/^[+-]?\d*\.?\d+$/.test(el)) { if (Number(el) < -200) line += ' '; }
              else line += str(el);
            }
            break;
          }
          case 'Td': case 'TD': case 'T*': line += ' '; break;
          case 'Do': {
            flush();
            const n = xmap.get(stack[0].slice(1));
            if (n === undefined || !objs.has(n)) { toks.push({ t: 'missing', obj: n }); break; }
            const x = obj(n);
            if (x.stream?.bad) { toks.push({ t: 'missing', obj: n }); break; }
            if (/\/Subtype\s*\/Image/.test(x.body)) {
              const w = Number(/\/Width\s+(\d+)/.exec(x.body)[1]), h = Number(/\/Height\s+(\d+)/.exec(x.body)[1]);
              const dct = /\/DCTDecode/.test(x.body) && !/\/FlateDecode/.test(x.body);
              toks.push({ t: 'img', obj: n, off: x.stream.off, len: x.stream.len, w, h, dct });
            } else toks.push({ t: 'form', obj: n });
            break;
          }
          default: break;
        }
        stack = [];
      } else stack.push(tk);
    }
    flush();
    out.push({ page: pi + 1, toks });
  }
  return out;

  function str(tok) {
    if (!tok) return '';
    let bytes;
    if (tok.startsWith('<')) { const h = tok.slice(1, -1).replace(/\s+/g, ''); bytes = ''; for (let i = 0; i < h.length; i += 2) bytes += String.fromCharCode(parseInt(h.slice(i, i + 2).padEnd(2, '0'), 16)); }
    else if (tok.startsWith('(')) bytes = tok.slice(1, -1).replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (_, e) => ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' })[e] ?? String.fromCharCode(parseInt(e, 8)));
    else return '';
    return curFont ? decode(curFont, bytes) : bytes;
  }
}
