import { evalExpr, parseExpr, type Expr } from './mathlab';

/**
 * Diagrams inside Learnivo's chapter notes (ADR-281). The AI model only chooses what to show (a curve's
 * equation, an energy profile's levels, the steps of a process); the app draws it itself, so a graph is
 * always exactly the equation it is labelled with. Everything here is re-checked before it is drawn:
 * equations go through Learnivo's own safe parser (no code is ever run), numbers are bounded, and a
 * diagram that fails any check is simply left out.
 */
export type StudyDiagram =
  | {
      kind: 'plot';
      title: string;
      caption: string;
      xLabel: string;
      yLabel: string;
      xMin: number;
      xMax: number;
      /** Up to three curves y = f(x), written in x. */
      curves: { label: string; expr: string }[];
      /** Dashed vertical lines with a label, e.g. a half-life. */
      marks: { x: number; label: string }[];
    }
  | {
      kind: 'energy';
      title: string;
      caption: string;
      /** Relative energies on a 0–100 scale. */
      reactants: number;
      peak: number;
      products: number;
      /** The lower peak with a catalyst, if shown. */
      catalystPeak?: number;
      reactantsLabel: string;
      productsLabel: string;
    }
  | { kind: 'flow'; title: string; caption: string; steps: string[]; cycle: boolean };

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);

/** Points sampled along each curve, and a y range that fits them all. */
export interface PlotSamples {
  curves: { label: string; points: [number, number][] }[];
  yMin: number;
  yMax: number;
}

const SAMPLES = 80;

function compile(expr: string): Expr | null {
  if (expr.length > 120) return null;
  const { expr: e } = parseExpr(expr);
  return e ?? null;
}

/** Samples every curve of a plot; null when any curve is undefined over most of the range or blows up. */
export function samplePlot(d: Extract<StudyDiagram, { kind: 'plot' }>): PlotSamples | null {
  const curves: PlotSamples['curves'] = [];
  let lo = Infinity;
  let hi = -Infinity;
  for (const c of d.curves) {
    const e = compile(c.expr);
    if (!e) return null;
    const points: [number, number][] = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const x = d.xMin + ((d.xMax - d.xMin) * i) / SAMPLES;
      const y = evalExpr(e, x);
      if (!Number.isFinite(y) || Math.abs(y) > 1e6) continue;
      points.push([x, y]);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    if (points.length < SAMPLES * 0.8) return null;
    curves.push({ label: c.label, points });
  }
  if (!curves.length || !Number.isFinite(lo)) return null;
  // Start the axis at zero when the curves are all on one side of it and close to it, as textbook graphs do.
  if (lo > 0 && lo < (hi - lo) * 0.6) lo = 0;
  if (hi < 0 && -hi < (hi - lo) * 0.6) hi = 0;
  if (hi - lo < 1e-9) {
    hi += 1;
    lo -= 1;
  }
  const pad = (hi - lo) * 0.06;
  return { curves, yMin: lo === 0 ? 0 : lo - pad, yMax: hi === 0 ? 0 : hi + pad };
}

/** A diagram from untrusted JSON, or null when it fails any check. */
export function parseStudyDiagram(raw: unknown): StudyDiagram | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const title = text(r.title, 80);
  const caption = text(r.caption, 240);
  if (!title) return null;
  if (r.kind === 'plot') {
    const xMin = num(r.xMin);
    const xMax = num(r.xMax);
    if (xMin === null || xMax === null || !(xMax > xMin) || xMax - xMin > 1e5) return null;
    const curves = (Array.isArray(r.curves) ? r.curves : [])
      .map((c) => {
        const o = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
        return { label: text(o.label, 40), expr: text(o.expr, 120) };
      })
      .filter((c) => c.expr)
      .slice(0, 3);
    if (!curves.length) return null;
    const marks = (Array.isArray(r.marks) ? r.marks : [])
      .map((m) => {
        const o = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
        return { x: num(o.x), label: text(o.label, 30) };
      })
      .filter((m): m is { x: number; label: string } => m.x !== null && m.x > xMin && m.x < xMax && !!m.label)
      .slice(0, 3);
    const d: StudyDiagram = { kind: 'plot', title, caption, xLabel: text(r.xLabel, 40) || 'x', yLabel: text(r.yLabel, 40) || 'y', xMin, xMax, curves, marks };
    return samplePlot(d) ? d : null;
  }
  if (r.kind === 'energy') {
    const reactants = num(r.reactants);
    const peak = num(r.peak);
    const products = num(r.products);
    const cat = num(r.catalystPeak);
    const ok = (v: number | null): v is number => v !== null && v >= 0 && v <= 100;
    if (!ok(reactants) || !ok(peak) || !ok(products)) return null;
    // The peak must stand clearly above both ends; a catalyst's peak sits between them and the uncatalysed peak.
    if (peak < Math.max(reactants, products) + 8) return null;
    const catalystPeak = ok(cat) && cat < peak - 4 && cat > Math.max(reactants, products) + 3 ? cat : undefined;
    return { kind: 'energy', title, caption, reactants, peak, products, ...(catalystPeak !== undefined ? { catalystPeak } : {}), reactantsLabel: text(r.reactantsLabel, 30) || 'Reactants', productsLabel: text(r.productsLabel, 30) || 'Products' };
  }
  if (r.kind === 'flow') {
    const steps = (Array.isArray(r.steps) ? r.steps : []).map((s) => text(s, 70)).filter(Boolean).slice(0, 6);
    if (steps.length < 2) return null;
    return { kind: 'flow', title, caption, steps, cycle: r.cycle === true };
  }
  return null;
}

/** One line describing a diagram, for a fact-checker to read. */
export function describeDiagram(d: StudyDiagram): string {
  if (d.kind === 'plot')
    return `Graph "${d.title}": x axis "${d.xLabel}" from ${d.xMin} to ${d.xMax}, y axis "${d.yLabel}"; curves ${d.curves.map((c) => `${c.label || 'y'} = ${c.expr}`).join('; ')}${d.marks.length ? `; marked ${d.marks.map((m) => `${m.label} at x = ${m.x}`).join(', ')}` : ''}. Caption: ${d.caption}`;
  if (d.kind === 'energy')
    return `Energy profile "${d.title}": ${d.reactantsLabel} at ${d.reactants}, transition state at ${d.peak}${d.catalystPeak !== undefined ? `, with catalyst ${d.catalystPeak}` : ''}, ${d.productsLabel} at ${d.products} (0-100 scale). Caption: ${d.caption}`;
  return `Flow "${d.title}": ${d.steps.join(' -> ')}${d.cycle ? ' -> back to start' : ''}. Caption: ${d.caption}`;
}

/**
 * A freely licensed picture from Wikimedia Commons attached to a notes section (ADR-282). The file is stored with
 * the app's own study files; the credit (author, licence, source page) is required and always shown with it.
 */
export interface StudyFigure {
  src: string;
  w: number;
  h: number;
  alt: string;
  caption: string;
  author: string;
  licence: string;
  licenceUrl: string;
  source: string;
}

/** Licences that allow reuse with credit; anything non-commercial or no-derivatives is refused. */
export const isFreeLicence = (name: string): boolean =>
  !/\bNC\b|\bND\b|non-?commercial|no-?deriv|fair use|copyrighted/i.test(name) && /^(CC0|Public domain|PD\b|PD-|CC[ -]BY(-SA)?[ -]\d(\.\d)?)/i.test(name.trim());

/** Checks a figure: a local study image, a free licence, a credited author and a Commons source page; null otherwise. */
export function parseStudyFigure(raw: unknown): StudyFigure | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  const src = str(o.src, 200);
  const source = str(o.source, 300);
  const licenceUrl = str(o.licenceUrl, 300);
  const w = Number(o.w);
  const h = Number(o.h);
  const figure = { src, w, h, alt: str(o.alt, 240), caption: str(o.caption, 200), author: str(o.author, 100), licence: str(o.licence, 40), licenceUrl: /^https:\/\//.test(licenceUrl) ? licenceUrl : '', source };
  if (!/^\/study\/img\/[\w/.-]+\.(png|jpg|webp)$/.test(src) || src.includes('..')) return null;
  if (!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(source)) return null;
  if (!(w > 0 && h > 0 && w <= 4000 && h <= 4000) || !figure.author || !isFreeLicence(figure.licence)) return null;
  return figure;
}
