import { describe, expect, it } from 'vitest';
import { AiVisualCheckSchema, AiVisualSchema, applyVisualChecks, visualCheckItems } from '../src/visualize';

const visual = AiVisualSchema.parse({
  title: 'Photosynthesis',
  oneLiner: 'Plants make glucose from light.',
  summary: 'Plants use light energy to turn carbon dioxide and water into glucose and oxygen in chloroplasts.',
  keyPoints: ['Happens in chloroplasts', '6 CO2 + 6 H2O gives 1 glucose and 6 O2', 'Light reactions make ATP'],
  sections: [
    { kind: 'steps', title: 'How it works', steps: [{ label: 'Light', detail: 'Chlorophyll absorbs light.' }, { label: 'Calvin', detail: '3 CO2 are fixed per G3P made.' }] },
    { kind: 'formula', title: 'Overall equation', formula: '6CO2 + 6H2O -> C6H12O6 + 6O2', symbols: [{ symbol: 'CO2', meaning: 'Carbon dioxide' }], example: 'For one mole of CO2, 6 moles of O2 are produced, and 1 mole of glucose is synthesized.' },
  ],
  mindmap: { center: 'Photosynthesis', branches: [{ label: 'Light', children: [] }, { label: 'Dark', children: [] }] },
  videoQuery: 'photosynthesis explained',
});

describe('Visualizer number check', () => {
  it('asks about the worked example first, then steps and key points with numbers only', () => {
    const items = visualCheckItems(visual);
    expect(items.map((x) => x.id)).toEqual(['s1.ex', 's0.1', 'k1']);
    expect(items[0]!.context).toContain('6CO2 + 6H2O');
  });

  it('replaces a wrong worked example with the correction and keeps the original', () => {
    const items = visualCheckItems(visual);
    const checks = AiVisualCheckSchema.parse({
      checks: [
        { id: 's1.ex', verdict: 'wrong', corrected: 'For one mole of CO2, 1 mole of O2 is produced and 1/6 mole of glucose is made.', reason: 'The ratio CO2 : O2 : glucose is 6 : 6 : 1.' },
        { id: 's0.1', verdict: 'correct' },
        { id: 'k1', verdict: 'correct' },
      ],
    }).checks;
    const { data, marks } = applyVisualChecks(visual, items, checks);
    const f = data.sections[1]!;
    expect(f.kind === 'formula' && f.example).toContain('1/6 mole of glucose');
    expect(marks['s1.ex']).toMatchObject({ verdict: 'wrong', original: expect.stringContaining('6 moles of O2') });
    expect(marks['s0.1']!.verdict).toBe('correct');
    // The input is not changed.
    expect(visual.sections[1]!.kind === 'formula' && visual.sections[1]!.example).toContain('6 moles of O2');
  });

  it('treats "wrong" with no correction, unknown ids and too-long key points safely', () => {
    const items = visualCheckItems(visual);
    const checks = AiVisualCheckSchema.parse({
      checks: [
        { id: 's1.ex', verdict: 'wrong', corrected: '', reason: 'Ratio is off.' },
        { id: 'k9', verdict: 'wrong', corrected: 'x' },
        { id: 'k1', verdict: 'wrong', corrected: 'y'.repeat(300) },
      ],
    }).checks;
    const { data, marks } = applyVisualChecks(visual, items, checks);
    expect(marks['s1.ex']!.verdict).toBe('unsure');
    expect(marks['k9']).toBeUndefined();
    expect(marks['k1']!.verdict).toBe('unsure');
    expect(data.keyPoints[1]).toBe(visual.keyPoints[1]);
  });

  it('rejects links in corrections', () => {
    expect(AiVisualCheckSchema.safeParse({ checks: [{ id: 'k1', verdict: 'wrong', corrected: 'see https://x.y' }] }).success).toBe(false);
  });
});
