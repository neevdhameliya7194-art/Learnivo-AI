import { describe, expect, it } from 'vitest';
import { describeDiagram, parseStudyDiagram, parseStudyFigure, samplePlot } from '../src/studyDiagram';
import { parseStudyPack, studyPackCounts } from '../src/studyPack';

const decay = { kind: 'plot', title: 'First order decay', caption: 'Falls by half every 0.693/k.', xLabel: 'time t', yLabel: '[A]', xMin: 0, xMax: 10, curves: [{ label: '[A]', expr: '1*exp(-0.3x)' }], marks: [{ x: 2.31, label: 't½' }] };

describe('study diagrams', () => {
  it('draws a graph exactly from its equation', () => {
    const d = parseStudyDiagram(decay);
    expect(d?.kind).toBe('plot');
    const s = samplePlot(d as Extract<typeof d & object, { kind: 'plot' }>)!;
    const pts = s.curves[0]!.points;
    expect(pts[0]).toEqual([0, 1]);
    // At t = 0.693/k the curve is at half its starting value.
    const near = pts.reduce((a, p) => (Math.abs(p[0] - 2.31) < Math.abs(a[0] - 2.31) ? p : a));
    expect(near[1]).toBeCloseTo(Math.exp(-0.3 * near[0]), 9);
    expect(s.yMin).toBe(0);
  });

  it('rejects code, unknown names and curves that blow up', () => {
    expect(parseStudyDiagram({ ...decay, curves: [{ label: 'x', expr: 'alert(1)' }] })).toBeNull();
    expect(parseStudyDiagram({ ...decay, curves: [{ label: 'x', expr: 'constructor' }] })).toBeNull();
    expect(parseStudyDiagram({ ...decay, curves: [{ label: 'x', expr: 'ln(x-20)' }] })).toBeNull();
    expect(parseStudyDiagram({ ...decay, xMin: 5, xMax: 5 })).toBeNull();
    expect(parseStudyDiagram({ ...decay, title: '' })).toBeNull();
    expect(parseStudyDiagram('<svg onload=alert(1)>')).toBeNull();
  });

  it('keeps marks only inside the range', () => {
    const d = parseStudyDiagram({ ...decay, marks: [{ x: 50, label: 'far' }, { x: 2, label: 'ok' }] });
    expect(d?.kind === 'plot' && d.marks).toEqual([{ x: 2, label: 'ok' }]);
  });

  it('checks an energy profile makes physical sense', () => {
    const ok = parseStudyDiagram({ kind: 'energy', title: 'Exothermic', caption: '', reactants: 40, peak: 85, products: 15, catalystPeak: 60 });
    expect(ok).toMatchObject({ kind: 'energy', catalystPeak: 60, reactantsLabel: 'Reactants' });
    // A peak below the reactants, or a catalyst peak above the uncatalysed one, is wrong.
    expect(parseStudyDiagram({ kind: 'energy', title: 'Bad', reactants: 40, peak: 35, products: 15 })).toBeNull();
    expect(parseStudyDiagram({ kind: 'energy', title: 'Odd', reactants: 40, peak: 85, products: 15, catalystPeak: 95 })).not.toHaveProperty('catalystPeak');
    expect(parseStudyDiagram({ kind: 'energy', title: 'Range', reactants: -5, peak: 85, products: 15 })).toBeNull();
  });

  it('needs at least two steps in a flow', () => {
    expect(parseStudyDiagram({ kind: 'flow', title: 'One', steps: ['only'] })).toBeNull();
    expect(parseStudyDiagram({ kind: 'flow', title: 'Mechanism', steps: ['A', 'B', 'C'], cycle: true })).toMatchObject({ steps: ['A', 'B', 'C'], cycle: true });
  });

  it('describes a diagram for the fact-checker', () => {
    expect(describeDiagram(parseStudyDiagram(decay)!)).toContain('[A] = 1*exp(-0.3x)');
  });

  it('attaches checked diagrams to pack sections and counts them', () => {
    const p = parseStudyPack({ sections: [{ title: 'Decay', points: ['p'], diagram: decay }, { title: 'Bad', points: ['q'], diagram: { kind: 'plot', title: 'x' } }], flashcards: [] });
    expect(p!.sections[0]!.diagram?.kind).toBe('plot');
    expect(p!.sections[1]).not.toHaveProperty('diagram');
    expect(studyPackCounts(p!).diagrams).toBe(1);
  });
});

describe('study figures (Wikimedia Commons)', () => {
  const good = {
    src: '/study/img/neet/z-body-fluids-1.png',
    w: 900,
    h: 709,
    alt: 'Labelled diagram of the human heart.',
    caption: 'The four chambers of the heart.',
    author: 'ZooFari',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Heart_diagram-en.svg',
  };
  it('keeps a freely licensed, credited picture stored with the app', () => {
    expect(parseStudyFigure(good)).toEqual(good);
    expect(parseStudyFigure({ ...good, licence: 'Public domain', author: 'Unknown author (public domain)' })?.licence).toBe('Public domain');
    expect(parseStudyFigure({ ...good, licence: 'CC0' })).not.toBeNull();
  });
  it('refuses non-commercial or no-derivatives licences, missing credit and outside files', () => {
    expect(parseStudyFigure({ ...good, licence: 'CC BY-NC-SA 4.0' })).toBeNull();
    expect(parseStudyFigure({ ...good, licence: 'CC BY-ND 4.0' })).toBeNull();
    expect(parseStudyFigure({ ...good, licence: 'All rights reserved' })).toBeNull();
    expect(parseStudyFigure({ ...good, author: '' })).toBeNull();
    expect(parseStudyFigure({ ...good, src: 'https://example.com/x.png' })).toBeNull();
    expect(parseStudyFigure({ ...good, src: '/study/img/../../secret.png' })).toBeNull();
    expect(parseStudyFigure({ ...good, src: '/study/img/x.svg' })).toBeNull();
    expect(parseStudyFigure({ ...good, source: 'https://example.com/File:x' })).toBeNull();
    expect(parseStudyFigure({ ...good, licenceUrl: 'javascript:alert(1)' })?.licenceUrl).toBe('');
  });
  it('attaches to a pack section and is counted', () => {
    const pack = parseStudyPack({ overview: 'x', sections: [{ title: 'Heart', points: ['Four chambers.'], figure: good }, { title: 'Bad', points: ['y'], figure: { ...good, licence: 'CC BY-NC 4.0' } }], formulas: [], flashcards: [], traps: [], tips: [], mindmap: [] });
    expect(pack?.sections[0]?.figure?.author).toBe('ZooFari');
    expect(pack?.sections[1]?.figure).toBeUndefined();
    expect(studyPackCounts(pack!).figures).toBe(1);
  });
});
