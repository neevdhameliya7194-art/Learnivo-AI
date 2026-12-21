import { storage } from '@/storage/backend';
import { closeStagePrompt, decideStagePrompt, dismissSuggestions, finishGuide, loadGuide, setGuideStep, showEverything, useGuide } from '@/services/guide';
import { markTried } from '@/services/toolUsage';
import { getState } from '@/stores/db';
import { freshStore } from './helpers';

const settle = () => new Promise((r) => setTimeout(r, 0));
const saved = async () => JSON.parse((await storage.getMeta('first-days')) ?? '{}') as Record<string, unknown>;

beforeEach(async () => {
  // resetAll wipes device storage and (through the sign-out hook) the guide's in-memory copy.
  await freshStore();
});

describe('calm first days: device state', () => {
  it('starts with the guide not done and nothing decided', async () => {
    await loadGuide();
    expect(useGuide.getState()).toMatchObject({ loaded: true, done: false, step: 0, stagePrompt: null, showAll: false, toolsExpanded: null, dismissed: [] });
  });

  it('reads saved progress and ignores values it does not understand', async () => {
    await storage.setMeta('first-days', JSON.stringify({ done: true, step: -3, stagePrompt: 'bogus', showAll: 'yes', dismissed: ['note_saved/quiz', 5] }));
    await loadGuide();
    expect(useGuide.getState()).toMatchObject({ done: true, step: 0, stagePrompt: null, showAll: false, dismissed: ['note_saved/quiz'] });
  });

  it('keeps a change made before the saved copy is read, and saves it', async () => {
    await storage.setMeta('first-days', JSON.stringify({ done: true, showAll: false }));
    showEverything();
    expect(useGuide.getState().showAll).toBe(true);
    await loadGuide();
    await settle();
    expect(useGuide.getState()).toMatchObject({ done: true, showAll: true });
    expect(await saved()).toMatchObject({ done: true, showAll: true });
  });

  it('remembers the guide step, finishing, the stage card decision and dismissed suggestions', async () => {
    await loadGuide();
    setGuideStep(2);
    decideStagePrompt(true);
    dismissSuggestions(['review_done/visualize', 'review_done/focus']);
    dismissSuggestions(['review_done/visualize']);
    await settle();
    expect(await saved()).toMatchObject({ step: 2, stagePrompt: 'eligible', dismissed: ['review_done/visualize', 'review_done/focus'] });
    finishGuide();
    closeStagePrompt();
    await settle();
    expect(await saved()).toMatchObject({ done: true, step: 0, stagePrompt: 'done' });
  });

  it('starts afresh for the next person after sign-out', async () => {
    await loadGuide();
    finishGuide();
    markTried('quiz');
    await settle();
    expect(await storage.getMeta('tools-tried')).toContain('quiz');
    await getState().resetAll();
    expect(useGuide.getState()).toMatchObject({ loaded: false, done: false });
    expect(await storage.getMeta('first-days')).toBeNull();
    expect(await storage.getMeta('tools-tried')).toBeNull();
    await loadGuide();
    expect(useGuide.getState().done).toBe(false);
  });
});
