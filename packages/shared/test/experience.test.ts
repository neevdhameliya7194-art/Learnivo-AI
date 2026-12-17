import { describe, expect, it } from 'vitest';
import { activityCount, disclosure, essentialTools, EXPERIENCE_STEPS, experienceLevel, firstStep, guideSteps } from '../src/experience';
import { STAGES } from '../src/audience';

describe('experience level', () => {
  it('counts finished sessions and hand-written notes, ignoring bad numbers', () => {
    expect(activityCount({ sessions: 2, ownNotes: 1 })).toBe(3);
    expect(activityCount({ sessions: -4, ownNotes: Number.NaN })).toBe(0);
    expect(activityCount({ sessions: 2.7, ownNotes: Infinity })).toBe(2);
  });

  it('is new for 0–2 activities, settling for 3–9 and regular from 10', () => {
    expect(experienceLevel(0)).toBe('new');
    expect(experienceLevel(EXPERIENCE_STEPS.settling - 1)).toBe('new');
    expect(experienceLevel(EXPERIENCE_STEPS.settling)).toBe('settling');
    expect(experienceLevel(EXPERIENCE_STEPS.regular - 1)).toBe('settling');
    expect(experienceLevel(EXPERIENCE_STEPS.regular)).toBe('regular');
    expect(experienceLevel(500)).toBe('regular');
    expect(experienceLevel(-1)).toBe('new');
  });

  it('never goes back down as activity grows', () => {
    const order = { new: 0, settling: 1, regular: 2 };
    let prev = 0;
    for (let n = 0; n < 30; n++) {
      const now = order[experienceLevel(n)];
      expect(now).toBeGreaterThanOrEqual(prev);
      prev = now;
    }
  });
});

describe('disclosure', () => {
  it('keeps Home calm for a new student: no stats or mission, a calm note, tools folded, guide allowed', () => {
    expect(disclosure('new')).toEqual({ stats: false, mission: false, calmNote: true, toolsFolded: true, guide: true });
  });

  it('shows Home in full once settling, still folding the long tool list', () => {
    expect(disclosure('settling')).toEqual({ stats: true, mission: true, calmNote: false, toolsFolded: true, guide: true });
  });

  it('shows everything to regular students and does not start the guide for them', () => {
    expect(disclosure('regular')).toEqual({ stats: true, mission: true, calmNote: false, toolsFolded: false, guide: false });
  });

  it('"Show everything" opens Home and the tool list at once', () => {
    const d = disclosure('new', { showAll: true });
    expect(d.stats && d.mission).toBe(true);
    expect(d.calmNote).toBe(false);
    expect(d.toolsFolded).toBe(false);
  });

  it('remembers the student’s own choice in All tools over the default', () => {
    expect(disclosure('new', { toolsExpanded: true }).toolsFolded).toBe(false);
    expect(disclosure('regular', { toolsExpanded: false }).toolsFolded).toBe(true);
    expect(disclosure('new', { showAll: true, toolsExpanded: false }).toolsFolded).toBe(true);
    expect(disclosure('settling', { toolsExpanded: null }).toolsFolded).toBe(true);
  });
});

describe('essential tools', () => {
  it('gives every stage six distinct essentials, the AI tutor first', () => {
    for (const s of STAGES) {
      const list = essentialTools(s.id);
      expect(list).toHaveLength(6);
      expect(new Set(list).size).toBe(6);
      expect(list[0]).toBe('tutor');
    }
  });

  it('matches the stage: practice for entrance aspirants, PDFs and code for college', () => {
    expect(essentialTools('jee')).toContain('practice');
    expect(essentialTools('neet')).toContain('practice');
    expect(essentialTools('college')).toEqual(expect.arrayContaining(['pdf', 'code']));
    expect(essentialTools('school')).not.toContain('practice');
  });

  it('skips tools that do not exist yet and fills the gap from the stage’s list', () => {
    const available = ['tutor', 'visualize', 'scan', 'quiz', 'flashcards', 'focus', 'formulas'];
    expect(essentialTools('school', available)).toEqual(['tutor', 'visualize', 'scan', 'quiz', 'flashcards', 'focus']);
    expect(essentialTools('school', [...available, 'board'])[1]).toBe('board');
  });
});

describe('starting guide', () => {
  it('has four short steps with the stage’s key tool third', () => {
    expect(guideSteps('college').map((s) => s.id)).toEqual(['ask', 'study', 'import', 'plan']);
    expect(guideSteps('jee')[2]!.action!.href).toBe('/practice');
    expect(guideSteps('neet')[2]!.body).toContain('NEET');
    expect(guideSteps('school')[2]!.action!.href).toBe('/board');
    for (const s of STAGES)
      for (const step of guideSteps(s.id)) {
        expect(step.title.length).toBeLessThanOrEqual(32);
        // One or two short sentences.
        expect(step.body.length).toBeLessThanOrEqual(140);
        expect(step.action?.href.startsWith('/')).toBe(true);
      }
  });

  it('offers one "Do this first" step per stage', () => {
    expect(firstStep('college').href).toBe('/import');
    expect(firstStep('jee').href).toBe('/practice');
    expect(firstStep('school').href).toBe('/visualize');
    for (const s of STAGES) expect(firstStep(s.id).title.startsWith('Do this first')).toBe(true);
  });
});
