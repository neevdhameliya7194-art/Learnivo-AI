import { computeAllMastery, recommendNext } from '@learnivo/shared';
import { recordEvidence } from '@/services/learning';
import { addPrereq, knownTopicKeys, possiblePrereqs, prereqLinks, removePrereq } from '@/services/prereqs';
import { getState, live } from '@/stores/db';
import { freshStore, restart } from './helpers';

beforeEach(async () => {
  await freshStore();
});

const answer = (topicKey: string, right: number, wrong: number) => {
  for (let i = 0; i < right; i++) recordEvidence(topicKey, true, 'quiz');
  for (let i = 0; i < wrong; i++) recordEvidence(topicKey, false, 'quiz');
};
const recs = () => recommendNext(computeAllMastery(live(getState().data.evidence), new Date()), prereqLinks());

describe('learning order (Knowledge DNA prerequisites)', () => {
  it('uses a built-in suggestion between the student’s own topics to recommend the foundation first', () => {
    answer('dsa/dynamic programming', 1, 4);
    answer('dsa/recursion', 1, 1); // too few answers to estimate: unknown
    expect(prereqLinks()).toEqual([{ topicKey: 'dsa/dynamic programming', requires: 'dsa/recursion', origin: 'suggested' }]);
    expect(recs()[0]).toMatchObject({ topicKey: 'dsa/recursion', forTopic: 'dsa/dynamic programming' });
  });

  it('saves the student’s own links, which survive a restart', async () => {
    answer('os/paging', 1, 4);
    answer('os/memory basics', 0, 1);
    addPrereq('os/paging', 'os/memory basics');
    await restart();
    expect(prereqLinks()).toContainEqual({ topicKey: 'os/paging', requires: 'os/memory basics', origin: 'mine' });
    expect(recs()[0]).toMatchObject({ topicKey: 'os/memory basics', forTopic: 'os/paging' });
  });

  it('refuses a link that would make a loop and does not offer it', () => {
    answer('a', 1, 0);
    answer('b', 1, 0);
    answer('c', 1, 0);
    addPrereq('a', 'b');
    addPrereq('b', 'c');
    expect(() => addPrereq('c', 'a')).toThrow(/loop/);
    expect(possiblePrereqs('c')).toEqual([]);
    expect(possiblePrereqs('a')).toEqual(['c']);
    expect(knownTopicKeys()).toEqual(['a', 'b', 'c']);
  });

  it('removing a suggestion keeps it off after a restart; adding it back switches it on', async () => {
    answer('os/deadlocks', 1, 4);
    answer('os/process synchronization', 1, 0);
    const [link] = prereqLinks();
    expect(link).toMatchObject({ origin: 'suggested' });
    removePrereq(link!);
    await restart();
    expect(prereqLinks()).toEqual([]);
    addPrereq('os/deadlocks', 'os/process synchronization');
    expect(prereqLinks()).toEqual([{ topicKey: 'os/deadlocks', requires: 'os/process synchronization', origin: 'mine' }]);
    removePrereq({ topicKey: 'os/deadlocks', requires: 'os/process synchronization' });
    expect(prereqLinks()).toEqual([]); // removing your own copy of a suggestion does not bring the suggestion back
  });

  it('applies changes to every record for a topic (two devices may each have made one)', () => {
    const s = getState();
    s.create('topics', { key: 't', requires: ['x'], ignored: [] });
    s.create('topics', { key: 't', requires: ['x', 'y'], ignored: [] });
    expect(prereqLinks().filter((l) => l.topicKey === 't').map((l) => l.requires)).toEqual(['x', 'y']);
    removePrereq({ topicKey: 't', requires: 'x' });
    expect(prereqLinks().map((l) => l.requires)).toEqual(['y']);
  });
});
