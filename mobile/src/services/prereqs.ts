/**
 * Learning order for Knowledge DNA: which topics to learn before others.
 * Stored per topic in the synced `topics` collection; the logic lives in @learnivo/shared/prereqs.
 *
 * The read functions take their data as arguments (defaulting to the store) so React screens can
 * pass what they subscribed to: the React Compiler memoizes on the values a function receives.
 */
import { buildPrereqLinks, createsCycle, type PrereqEdge, type PrereqLink } from '@learnivo/shared';
import { getState, live } from '@/stores/db';
import type { Evidence, Topic } from '@/types/models';

function topicRecords(): Topic[] {
  return live(getState().data.topics);
}

/** Every topic the student has evidence for or has used in a link. */
export function knownTopicKeys(topics: Topic[] = topicRecords(), evidence: Evidence[] = live(getState().data.evidence)): string[] {
  const keys = new Set(evidence.map((e) => e.topicKey));
  for (const t of topics) {
    keys.add(t.key);
    t.requires.forEach((k) => keys.add(k));
  }
  return [...keys].sort();
}

/** The links in use: suggestions not switched off, plus the student's own. */
export function prereqLinks(topics: Topic[] = topicRecords(), keys: string[] = knownTopicKeys(topics)): PrereqLink[] {
  const records = topics;
  const mine: PrereqEdge[] = records.flatMap((t) => t.requires.map((requires) => ({ topicKey: t.key, requires })));
  const ignored: PrereqEdge[] = records.flatMap((t) => t.ignored.map((requires) => ({ topicKey: t.key, requires })));
  return buildPrereqLinks(keys, mine, ignored);
}

/** Topics that can be added as "learn first" for `topicKey` without making a loop. */
export function possiblePrereqs(topicKey: string, keys: string[] = knownTopicKeys(), links: PrereqLink[] = prereqLinks()): string[] {
  return keys.filter((k) => k !== topicKey && !links.some((l) => l.topicKey === topicKey && l.requires === k) && !createsCycle(links, { topicKey, requires: k }));
}

/** Two devices can each create a record for the same topic before syncing, so changes apply to all of them. */
function recordsFor(key: string): Topic[] {
  return topicRecords().filter((t) => t.key === key);
}

/** Adds "learn `requires` before `topicKey`". Throws with a plain message if it would make a loop. */
export function addPrereq(topicKey: string, requires: string): void {
  if (createsCycle(prereqLinks(), { topicKey, requires })) throw new Error('That would make a loop: each topic would need the other first.');
  const s = getState();
  const recs = recordsFor(topicKey);
  if (!recs.length) {
    s.create('topics', { key: topicKey, requires: [requires], ignored: [] });
    return;
  }
  recs.forEach((r, i) =>
    s.update('topics', r.id, {
      requires: i === 0 ? [...new Set([...r.requires, requires])] : r.requires,
      // Adding a link the student had switched off as a suggestion switches it back on.
      ignored: r.ignored.filter((k) => k !== requires),
    }),
  );
}

/** Removes a link, whether the student added it or it was suggested; it stays off until added again. */
export function removePrereq(link: PrereqEdge): void {
  const s = getState();
  const recs = recordsFor(link.topicKey);
  if (!recs.length) {
    s.create('topics', { key: link.topicKey, requires: [], ignored: [link.requires] });
    return;
  }
  recs.forEach((r, i) =>
    s.update('topics', r.id, {
      requires: r.requires.filter((k) => k !== link.requires),
      ignored: i === 0 ? [...new Set([...r.ignored, link.requires])] : r.ignored,
    }),
  );
}
