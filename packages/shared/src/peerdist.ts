/**
 * File distribution time: one server sending a file to N computers, against peer-to-peer sharing in
 * which every computer that has a piece passes it on. The usual lower bounds, which a steady flow of
 * bits can reach. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export interface PeerDistInput {
  /** File size, Mbit. */
  file: number;
  /** Upload rate of the server, Mbit/s. */
  server: number;
  peers: number;
  /** Download rate of the slowest computer, and upload rate of a sharing one, Mbit/s. */
  down: number;
  up: number;
  /** How many of the computers upload at all. */
  sharers: number;
}

export type PeerLimit = 'server' | 'download' | 'swarm';

export interface PeerDistResult {
  input: PeerDistInput;
  clientServer: number;
  clientLimit: PeerLimit;
  p2p: number;
  p2pLimit: PeerLimit;
  /** The three terms of the peer-to-peer time, s. */
  terms: { once: number; download: number; swarm: number };
  speedup: number;
  lines: string[];
  answer: string;
}

const s4 = showPlate;

/** Seconds in the unit that reads best. */
export function peerTime(s: number): string {
  if (s < 120) return `${s4(s)} s`;
  if (s < 7200) return `${s4(s / 60)} min`;
  if (s < 172800) return `${s4(s / 3600)} h`;
  return `${s4(s / 86400)} days`;
}

export function parsePeerDist(f: { file: string; server: string; peers: string; down: string; up: string; share: string }): { values?: PeerDistInput; error?: string } {
  const [file, server, peers, down, up, share] = [f.file, f.server, f.peers, f.down, f.up, f.share].map((t) => Number(t.trim() || NaN)) as [number, number, number, number, number, number];
  if (!(file >= 0.001 && file <= 10000)) return { error: 'The file must be 0.001 to 10000 GB.' };
  if (!(server >= 0.1 && server <= 1e6)) return { error: 'The server upload must be 0.1 to 1000000 Mbit/s.' };
  if (!(Number.isInteger(peers) && peers >= 1 && peers <= 100000)) return { error: 'The number of computers must be a whole number from 1 to 100000.' };
  if (!(down >= 0.1 && down <= 1e6)) return { error: 'The download rate must be 0.1 to 1000000 Mbit/s.' };
  if (!(up >= 0 && up <= 1e6)) return { error: 'The upload rate of a computer must be 0 to 1000000 Mbit/s.' };
  if (!(share >= 0 && share <= 100)) return { error: 'The share that uploads must be 0 to 100%.' };
  return { values: { file: file * 8000, server, peers, down, up, sharers: Math.round((peers * share) / 100) } };
}

/** Both times for one set of rates, s. */
export function peerDistTimes({ file, server, peers, down, up, sharers }: PeerDistInput) {
  const once = file / server;
  const download = file / down;
  const copies = (peers * file) / server;
  const swarm = (peers * file) / (server + sharers * up);
  return { once, download, copies, swarm, clientServer: Math.max(copies, download), p2p: Math.max(once, download, swarm) };
}

export function solvePeerDist(input: PeerDistInput): PeerDistResult {
  const { file, server, peers, down, up, sharers } = input;
  const t = peerDistTimes(input);
  const clientLimit: PeerLimit = t.copies >= t.download ? 'server' : 'download';
  const p2pLimit: PeerLimit = t.once >= t.download && t.once >= t.swarm ? 'server' : t.download >= t.swarm ? 'download' : 'swarm';
  const speedup = t.clientServer / t.p2p;
  const total = server + sharers * up;
  const why = {
    server: 'the server must send every bit out at least once',
    download: 'the slowest computer cannot take the file in any faster',
    swarm: 'all the upload rates together have to carry every copy',
  }[p2pLimit];
  return {
    input,
    clientServer: t.clientServer,
    clientLimit,
    p2p: t.p2p,
    p2pLimit,
    terms: { once: t.once, download: t.download, swarm: t.swarm },
    speedup,
    lines: [
      `The file has ${s4(file)} Mbit, because 1 GB is 8000 Mbit. All ${peers} copies together are N × F = ${s4(peers * file)} Mbit.`,
      `Server alone: it uploads every copy itself, N × F ÷ us = ${s4(peers * file)} ÷ ${s4(server)} = ${peerTime(t.copies)}.`,
      `The slowest computer needs F ÷ d = ${s4(file)} ÷ ${s4(down)} = ${peerTime(t.download)} in any case. The larger of the two is ${peerTime(t.clientServer)}.`,
      `Peer-to-peer: the server must still upload one full copy, F ÷ us = ${peerTime(t.once)}.`,
      `${sharers} of ${peers} computers upload, so the total upload rate is ${s4(server)} + ${sharers} × ${s4(up)} = ${s4(total)} Mbit/s, and N × F takes ${s4(peers * file)} ÷ ${s4(total)} = ${peerTime(t.swarm)}.`,
      `The largest of ${peerTime(t.once)}, ${peerTime(t.download)} and ${peerTime(t.swarm)} counts: ${peerTime(t.p2p)}. Here ${why}.`,
    ],
    answer: speedup < 1 + 1e-9 ? `Both ways need ${peerTime(t.p2p)}. Sharing does not help here.` : `The server alone needs ${peerTime(t.clientServer)}. With sharing it takes ${peerTime(t.p2p)}, ${s4(speedup)} times faster.`,
  };
}
