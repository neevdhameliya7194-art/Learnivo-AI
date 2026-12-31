/**
 * Rolling update of a service: copies ("pods") of the old version are replaced a few at a time
 * under two limits, maxSurge and maxUnavailable, as in Kubernetes. Every new pod needs the same
 * time to become ready; an old one stops at once. Deterministic, no AI.
 */

export interface RollupdInput {
  pods: number;
  /** Extra pods allowed above the wanted number. */
  surge: number;
  /** Pods that may be missing during the update. */
  unavailable: number;
  /** Seconds a new pod needs before it can serve. */
  ready: number;
  /** Pods needed to carry the traffic. */
  need: number;
  /** The new version never becomes ready. */
  broken: boolean;
}

export interface RollupdFrame {
  time: number;
  old: number;
  starting: number;
  fresh: number;
  serving: number;
  note: string;
}

export interface RollupdResult {
  input: RollupdInput;
  frames: RollupdFrame[];
  /** Groups of new pods started one after another. */
  waves: number;
  seconds: number;
  least: number;
  most: number;
  stuck: boolean;
  enough: boolean;
  answer: string;
}

export type RollupdFields = Record<'pods' | 'surge' | 'unavailable' | 'ready' | 'need', string>;

export const ROLLUPD_EXAMPLES: { label: string; fields: RollupdFields; broken: boolean }[] = [
  { label: 'One extra', fields: { pods: '4', surge: '1', unavailable: '0', ready: '30', need: '4' }, broken: false },
  { label: 'Faster', fields: { pods: '10', surge: '2', unavailable: '3', ready: '30', need: '8' }, broken: false },
  { label: 'Broken version', fields: { pods: '6', surge: '1', unavailable: '1', ready: '30', need: '5' }, broken: true },
  { label: 'All at once', fields: { pods: '4', surge: '0', unavailable: '4', ready: '30', need: '3' }, broken: false },
];

export function parseRollupd(t: RollupdFields, broken: boolean): { values?: RollupdInput; error?: string } {
  const n = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : NaN);
  const v = { pods: n(t.pods), surge: n(t.surge), unavailable: n(t.unavailable), ready: n(t.ready), need: n(t.need), broken };
  if (!(v.pods >= 1 && v.pods <= 12)) return { error: 'The service has 1 to 12 pods.' };
  if (!(v.surge <= v.pods)) return { error: `maxSurge is a whole number from 0 to ${v.pods}.` };
  if (!(v.unavailable <= v.pods)) return { error: `maxUnavailable is a whole number from 0 to ${v.pods}.` };
  if (v.surge + v.unavailable === 0) return { error: 'maxSurge and maxUnavailable cannot both be 0: no pod could ever be replaced.' };
  if (!(v.ready >= 1 && v.ready <= 600)) return { error: 'A new pod needs 1 to 600 seconds to become ready.' };
  if (!(v.need >= 1 && v.need <= v.pods)) return { error: `The traffic needs 1 to ${v.pods} pods.` };
  return { values: v };
}

export function solveRollupd(input: RollupdInput): RollupdResult {
  const { pods, surge, unavailable, ready, need, broken } = input;
  let [old, starting, fresh, time, waves, most] = [pods, 0, 0, 0, 0, pods];
  const count = (k: number, kind: string) => `${k} ${kind} ${k === 1 ? 'pod' : 'pods'}`;
  const frames: RollupdFrame[] = [{ time, old, starting, fresh, serving: old, note: `Before the update: ${count(old, 'old')} serving.` }];
  let least = pods;
  for (;;) {
    // One look by the controller: start and stop pods until a limit forbids more.
    let [started, stopped] = [0, 0];
    for (;;) {
      const add = Math.min(pods - starting - fresh, pods + surge - (old + starting + fresh));
      starting += Math.max(0, add);
      started += Math.max(0, add);
      const remove = Math.min(old, Math.max(0, old + fresh - (pods - unavailable)));
      old -= remove;
      stopped += remove;
      if (add <= 0 && remove === 0) break;
    }
    if (started) waves++;
    most = Math.max(most, old + starting + fresh);
    least = Math.min(least, old + fresh);
    const did = [stopped ? `stop ${count(stopped, 'old')}` : '', started ? `start ${count(started, 'new')}` : ''].filter(Boolean).join(' and ');
    const done = old === 0 && starting === 0;
    frames.push({ time, old, starting, fresh, serving: old + fresh, note: `${did ? `${did.charAt(0).toUpperCase()}${did.slice(1)}` : 'No old pod is left to stop'}. ${done ? 'The update is complete.' : `${old + fresh} serving, ${old + starting + fresh} in all.`}` });
    if (done) break;
    time += ready;
    if (broken) {
      frames.push({ time, old, starting, fresh, serving: old + fresh, note: `The new pods do not become ready, so the update waits here with ${count(old, 'old')} serving.` });
      break;
    }
    const arrived = starting;
    fresh += starting;
    starting = 0;
    frames.push({ time, old, starting, fresh, serving: old + fresh, note: `${count(arrived, 'new')} ${arrived === 1 ? 'is' : 'are'} ready: ${old + fresh} serving.` });
  }
  const enough = least >= need;
  const load = enough ? 'enough for the traffic' : `too few for the traffic, which needs ${need}`;
  const serve = broken ? `${count(least, 'old')} ${least === 1 ? 'keeps' : 'keep'} serving, ${load}` : `At least ${least} ${least === 1 ? 'pod serves' : 'pods serve'} all the time, ${load}`;
  const none = broken ? 'No old pod is left, so the service is down' : 'For a while no pod serves at all, so users see errors';
  return {
    input,
    frames,
    waves,
    seconds: time,
    least,
    most,
    stuck: broken,
    enough,
    answer: `${broken ? 'The update stops by itself.' : `The update takes ${time} s in ${waves} ${waves === 1 ? 'wave' : 'waves'}.`} ${least ? serve : none}.`,
  };
}
