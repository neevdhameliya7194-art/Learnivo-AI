import { describe, expect, it } from 'vitest';
import { parseStudyPack, studyPackCounts } from '../src/studyPack';

describe('study packs', () => {
  it('keeps well-formed parts and drops broken ones', () => {
    const p = parseStudyPack({
      overview: ' About gases. ',
      sections: [{ title: 'Ideal gas', points: ['$PV = nRT$', 7, ''] }, { title: '', points: ['x'] }, 'junk'],
      formulas: [{ name: 'rms speed', tex: 'v=\\sqrt{3RT/M}', note: 'M in kg/mol' }, { name: 'no tex' }],
      flashcards: [{ front: 'Degrees of freedom of a monatomic gas?', back: '3' }, { front: 'empty back' }],
      traps: ['a', 5],
      tips: 'not a list',
    });
    expect(p).not.toBeNull();
    expect(p!.overview).toBe('About gases.');
    expect(p!.sections).toEqual([{ title: 'Ideal gas', points: ['$PV = nRT$'] }]);
    expect(p!.formulas).toHaveLength(1);
    expect(p!.flashcards).toHaveLength(1);
    expect(p!.traps).toEqual(['a']);
    expect(p!.tips).toEqual([]);
    expect(studyPackCounts(p!)).toEqual({ points: 1, formulas: 1, cards: 1, traps: 1, branches: 0, examples: 0, diagrams: 0, figures: 0 });
  });

  it('rejects files with nothing to show', () => {
    expect(parseStudyPack(null)).toBeNull();
    expect(parseStudyPack([])).toBeNull();
    expect(parseStudyPack({ overview: 'x', sections: [], flashcards: [] })).toBeNull();
  });
  it('keeps a valid mind map tree and drops a broken one', () => {
    const base = { sections: [{ title: 'A', points: ['b'] }] };
    const ok = parseStudyPack({ ...base, mindmap: [{ id: 'n0', label: 'Root', parentId: null }, { id: 'n1', label: 'Branch', note: 'why', parentId: 'n0' }] });
    expect(ok!.mindmap).toHaveLength(2);
    expect(ok!.mindmap[1]).toEqual({ id: 'n1', label: 'Branch', note: 'why', parentId: 'n0' });
    const orphan = parseStudyPack({ ...base, mindmap: [{ id: 'n0', label: 'Root', parentId: null }, { id: 'n1', label: 'Lost', parentId: 'x' }] });
    expect(orphan!.mindmap).toEqual([]);
    expect(parseStudyPack(base)!.mindmap).toEqual([]);
  });
});
