#!/usr/bin/env node
// Reads the section headings ("1.2 Types of ...") of NCERT chapter PDFs, so the study packs cover
// exactly what the current NCERT book covers. PDFs are downloaded to <dir> (outside the repository)
// and only their headings are kept, in <dir>/headings.json.
//   node scripts/study-content/ncert-headings.mjs <dir> <code> [<code> ...]     e.g. jesc101 iemh107
import fs from 'node:fs';
import path from 'node:path';
import { getDocumentProxy } from 'unpdf';

const [dir, ...codes] = process.argv.slice(2);
if (!dir || !codes.length) throw new Error('usage: ncert-headings.mjs <dir> <code...>');
fs.mkdirSync(path.join(dir, 'ncert'), { recursive: true });
const file = path.join(dir, 'headings.json');
const out = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
for (const code of codes) {
  const pdfPath = path.join(dir, 'ncert', `${code}.pdf`);
  if (!fs.existsSync(pdfPath)) {
    let r, buf;
    for (let t = 0; t < 5; t++) {
      try {
        r = await fetch(`https://ncert.nic.in/textbook/pdf/${code}.pdf`, { headers: { 'user-agent': 'LearnivoStudyPacks' } });
        buf = Buffer.from(await r.arrayBuffer());
        break;
      } catch (e) {
        console.log(code, 'retry', t + 1, String(e.message).slice(0, 40));
        await new Promise((res) => setTimeout(res, 3000));
      }
    }
    if (!buf) continue;
    if (!r.ok || buf.subarray(0, 5).toString('latin1') !== '%PDF-') {
      console.log(code, 'not a PDF', r.status);
      continue;
    }
    fs.writeFileSync(pdfPath, buf);
  }
  const pdf = await getDocumentProxy(new Uint8Array(fs.readFileSync(pdfPath)));
  const lines = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const tc = await (await pdf.getPage(p)).getTextContent();
    let line = '';
    let y = null;
    for (const it of tc.items) {
      const yy = Math.round(it.transform[5]);
      if (y !== null && Math.abs(yy - y) > 2) {
        lines.push(line.trim());
        line = '';
      }
      y = yy;
      line += it.str;
    }
    lines.push(line.trim());
  }
  const title = lines.find((l) => /[A-Za-z]{4}/.test(l) && l.length < 80 && !/^chapter|^\d+$/i.test(l)) ?? '';
  const heads = [...new Set(lines.filter((l) => /^\d{1,2}\.\d{1,2}(\.\d{1,2})?\s+[A-Z][^.]{3,90}$/.test(l)).map((l) => l.replace(/\s+/g, ' ')))];
  out[code] = { title, headings: heads.slice(0, 40), pages: pdf.numPages };
  fs.writeFileSync(file, JSON.stringify(out, null, 1));
  console.log(code, `(${pdf.numPages} pages)`, '|', title, '\n  ' + heads.slice(0, 25).join('\n  '));
}
fs.writeFileSync(file, JSON.stringify(out, null, 1));
