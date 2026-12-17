import { describe, expect, it } from 'vitest';
import { MAX_NEXT_STEPS, nextSteps, shortTopic, type FeatureId } from '../src/nextSteps';
import { STAGES } from '../src/audience';

const FEATURES: FeatureId[] = ['note_saved', 'review_done', 'visualized', 'focus_done', 'practice_done', 'quiz_done', 'mock_done'];

describe('nextSteps', () => {
  it('suggests at most two different tools for every completion point and stage', () => {
    for (const f of FEATURES)
      for (const s of STAGES) {
        const out = nextSteps(f, { stage: s.id, tried: [], topic: 'Deadlock', noteId: 'n1' });
        expect(out.length).toBeGreaterThan(0);
        expect(out.length).toBeLessThanOrEqual(MAX_NEXT_STEPS);
        expect(new Set(out.map((o) => o.tool)).size).toBe(out.length);
        for (const o of out) {
          expect(o.id).toBe(`${f}/${o.tool}`);
          expect(o.href.startsWith('/')).toBe(true);
        }
      }
  });

  it('after saving a note: quiz and flashcards from that note', () => {
    const out = nextSteps('note_saved', { stage: 'college', tried: [], noteId: 'a b' });
    expect(out.map((o) => o.title)).toEqual(['Make a quiz from this note', 'Turn it into flashcards']);
    expect(out[0]!.href).toBe('/create?fromNote=a%20b&kinds=quiz');
    expect(out[1]!.href).toBe('/create?fromNote=a%20b&kinds=flashcards');
  });

  it('skips tools the student already uses and falls through to the next idea', () => {
    const out = nextSteps('note_saved', { stage: 'college', tried: ['quiz'], noteId: 'n1', topic: 'Paging' });
    expect(out.map((o) => o.tool)).toEqual(['flashcards', 'visualize']);
    expect(out[1]!.href).toBe('/visualize?topic=Paging');
  });

  it('shows nothing once every related tool is tried (no nagging)', () => {
    expect(nextSteps('focus_done', { stage: 'college', tried: new Set(['flashcards', 'planner', 'quiz']) })).toEqual([]);
  });

  it('never shows a dismissed suggestion again', () => {
    const first = nextSteps('review_done', { stage: 'college', tried: [], topic: 'TCP' });
    const after = nextSteps('review_done', { stage: 'college', tried: [], topic: 'TCP', dismissed: first.map((f) => f.id) });
    expect(after.map((a) => a.id)).not.toContain(first[0]!.id);
    expect(after.map((a) => a.id)).not.toContain(first[1]!.id);
  });

  it('leaves out tools the screen already offers', () => {
    const out = nextSteps('focus_done', { stage: 'college', tried: [], exclude: ['flashcards'] });
    expect(out.map((o) => o.tool)).toEqual(['planner', 'quiz']);
  });

  it('after a review: visualize a hard card’s topic', () => {
    const out = nextSteps('review_done', { stage: 'school', tried: [], topic: 'What is osmosis?' });
    expect(out[0]).toMatchObject({ tool: 'visualize', title: 'Visualize “What is osmosis?”', href: '/visualize?topic=What%20is%20osmosis%3F' });
  });

  it('after Visualizer: PYQ practice for JEE/NEET, a topic quiz for others', () => {
    expect(nextSteps('visualized', { stage: 'neet', tried: [], topic: 'Mitosis' })[0]!.href).toBe('/practice');
    const college = nextSteps('visualized', { stage: 'college', tried: [], topic: 'Mitosis' })[0]!;
    expect(college.title).toBe('Quiz yourself on “Mitosis”');
    expect(college.href).toBe('/create?kinds=quiz&topic=Mitosis');
  });

  it('after practice: a timed mock in the right format for the stage', () => {
    expect(nextSteps('practice_done', { stage: 'jee', tried: [] })[0]).toMatchObject({ title: 'Take a timed mock', href: '/practice?mock=1' });
    expect(nextSteps('practice_done', { stage: 'college', tried: [] })[0]!.href).toBe('/mock');
  });

  it('after a focus session: review due cards', () => {
    expect(nextSteps('focus_done', { stage: 'jee', tried: [] })[0]).toMatchObject({ tool: 'flashcards', href: '/review' });
  });

  it('works without a topic', () => {
    expect(nextSteps('visualized', { stage: 'college', tried: [] })[0]).toMatchObject({ title: 'Quiz yourself', href: '/create?kinds=quiz' });
  });
});

describe('shortTopic', () => {
  it('strips Markdown and cuts long topics at a word', () => {
    expect(shortTopic('**Deadlock**  conditions')).toBe('Deadlock conditions');
    const long = shortTopic('Explain the difference between preemptive and non-preemptive scheduling with examples', 40);
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long.endsWith('…')).toBe(true);
    expect(shortTopic(undefined)).toBe('');
  });
});
