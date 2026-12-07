/**
 * Reads how long a recording is from its own headers, without decoding it, so the API can refuse
 * audio longer than a student's remaining speech-to-text time before sending it anywhere.
 *
 * Returns seconds, or null when the file does not say (the API then falls back to holding the
 * student's remaining time and settling to the provider's reported length). A deliberately crafted
 * file can still carry a false length; this check stops ordinary long uploads, not forgeries.
 * Every loop is bounded by the file size, and nothing here allocates per byte.
 */
import type { AudioFormat } from './audio';

type Bytes = Uint8Array;

const u16be = (b: Bytes, i: number) => (b[i]! << 8) | b[i + 1]!;
const u32be = (b: Bytes, i: number) => ((b[i]! << 24) >>> 0) + (b[i + 1]! << 16) + (b[i + 2]! << 8) + b[i + 3]!;
const u32le = (b: Bytes, i: number) => ((b[i + 3]! << 24) >>> 0) + (b[i + 2]! << 16) + (b[i + 1]! << 8) + b[i]!;
const tag = (b: Bytes, i: number) => String.fromCharCode(b[i]!, b[i + 1]!, b[i + 2]!, b[i + 3]!);
const ok = (n: number) => (Number.isFinite(n) && n >= 0 && n < 1e7 ? n : null);

export function audioDurationSec(b: Bytes, format: AudioFormat): number | null {
  try {
    switch (format) {
      case 'wav':
        return wav(b);
      case 'flac':
        return flac(b);
      case 'm4a':
        return m4a(b);
      case 'mp3':
        return mp3(b);
      case 'ogg':
        return ogg(b);
      case 'webm':
        return webm(b);
    }
  } catch {
    return null;
  }
}

// ---------- WAV: data size / byte rate ----------
function wav(b: Bytes): number | null {
  let byteRate = 0;
  // Real files have a handful of chunks before the audio; junk gets no more than 64 tries.
  for (let p = 12, n = 0; p + 8 <= b.length && n < 64; n++) {
    const id = tag(b, p);
    const size = u32le(b, p + 4);
    if (id === 'fmt ' && p + 20 <= b.length) byteRate = u32le(b, p + 16);
    if (id === 'data') {
      if (!byteRate) return null;
      // Streaming writers put 0 or 0xFFFFFFFF here; what was actually sent is the bound.
      const avail = b.length - (p + 8);
      const data = size === 0 || size > avail ? avail : size;
      return ok(data / byteRate);
    }
    p += 8 + size + (size & 1);
  }
  return null;
}

// ---------- FLAC: STREAMINFO total samples / sample rate ----------
function flac(b: Bytes): number | null {
  if (b.length < 26 || (b[4]! & 0x7f) !== 0) return null;
  const rate = (b[18]! << 12) | (b[19]! << 4) | (b[20]! >> 4);
  const total = (b[21]! & 0x0f) * 2 ** 32 + u32be(b, 22);
  return rate && total ? ok(total / rate) : null;
}

// ---------- M4A / MP4: moov → mvhd duration / timescale ----------
function boxes(b: Bytes, start: number, end: number, want: string): number | null {
  for (let p = start; p + 8 <= end; ) {
    let size = u32be(b, p);
    let header = 8;
    if (size === 1) {
      if (p + 16 > end) return null;
      size = u32be(b, p + 8) * 2 ** 32 + u32be(b, p + 12);
      header = 16;
    } else if (size === 0) size = end - p;
    if (size < header) return null;
    if (tag(b, p + 4) === want) return p + header;
    p += size;
  }
  return null;
}
function m4a(b: Bytes): number | null {
  const moov = boxes(b, 0, b.length, 'moov');
  if (moov === null) return null;
  const moovEnd = Math.min(b.length, moov - 8 + u32be(b, moov - 8));
  const mvhd = boxes(b, moov, moovEnd, 'mvhd');
  if (mvhd === null || mvhd + 32 > b.length) return null;
  const v1 = b[mvhd] === 1;
  const scale = u32be(b, mvhd + (v1 ? 20 : 12));
  const dur = v1 ? u32be(b, mvhd + 24) * 2 ** 32 + u32be(b, mvhd + 28) : u32be(b, mvhd + 16);
  if (!scale || (!v1 && dur === 0xffffffff)) return null;
  return ok(dur / scale);
}

// ---------- MP3: walk every frame header and add up its samples ----------
const BR = {
  v1l1: [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
  v1l2: [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  v1l3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  v2l1: [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
  v2l23: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const SR: Record<number, number[]> = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

function mp3Frame(b: Bytes, p: number): { len: number; seconds: number } | null {
  if (b[p] !== 0xff || (b[p + 1]! & 0xe0) !== 0xe0) return null;
  const ver = (b[p + 1]! >> 3) & 3; // 3 = MPEG-1, 2 = MPEG-2, 0 = MPEG-2.5
  const layer = (b[p + 1]! >> 1) & 3; // 3 = I, 2 = II, 1 = III
  const bi = b[p + 2]! >> 4;
  const si = (b[p + 2]! >> 2) & 3;
  if (ver === 1 || layer === 0 || bi === 0 || bi === 15 || si === 3) return null;
  const pad = (b[p + 2]! >> 1) & 1;
  const rate = SR[ver]![si]!;
  const v1 = ver === 3;
  const kbps = (layer === 3 ? (v1 ? BR.v1l1 : BR.v2l1) : layer === 2 ? (v1 ? BR.v1l2 : BR.v2l23) : v1 ? BR.v1l3 : BR.v2l23)[bi]!;
  const bps = kbps * 1000;
  if (layer === 3) return { len: (Math.floor((12 * bps) / rate) + pad) * 4, seconds: 384 / rate };
  const samples = layer === 2 || v1 ? 1152 : 576;
  return { len: Math.floor(((samples / 8) * bps) / rate) + pad, seconds: samples / rate };
}

function mp3(b: Bytes): number | null {
  let p = 0;
  if (tag(b, 0).startsWith('ID3') && b.length >= 10) {
    p = 10 + (((b[6]! & 0x7f) << 21) | ((b[7]! & 0x7f) << 14) | ((b[8]! & 0x7f) << 7) | (b[9]! & 0x7f)) + (b[5]! & 0x10 ? 10 : 0);
  }
  let seconds = 0;
  let frames = 0;
  let skipped = 0;
  while (p + 4 <= b.length) {
    const f = mp3Frame(b, p);
    if (f && f.len > 0) {
      seconds += f.seconds;
      frames++;
      p += f.len;
      skipped = 0;
    } else {
      // Resync over junk (tags, padding), but a long stretch of non-audio ends the walk.
      if (++skipped > 64 * 1024) break;
      p++;
    }
  }
  return frames ? ok(seconds) : null;
}

// ---------- Ogg (Opus / Vorbis): last page's granule position / sample rate ----------
function ogg(b: Bytes): number | null {
  if (tag(b, 0) !== 'OggS' || b.length < 28) return null;
  const body = 27 + b[26]!;
  let rate = 0;
  let preSkip = 0;
  if (tag(b, body) === 'Opus' && tag(b, body + 4) === 'Head') {
    rate = 48000;
    preSkip = b[body + 10]! | (b[body + 11]! << 8);
  } else if (b[body] === 1 && tag(b, body + 1) === 'vorb') {
    rate = u32le(b, body + 12);
  }
  if (!rate) return null;
  // Pages are at most ~64 KB, so the last real page starts within the final 70 KB.
  for (let p = b.length - 27; p >= Math.max(0, b.length - 70_000); p--) {
    if (b[p] !== 0x4f || tag(b, p) !== 'OggS' || b[p + 4] !== 0) continue;
    const lo = u32le(b, p + 6);
    const hi = u32le(b, p + 10);
    if (hi === 0xffffffff && lo === 0xffffffff) continue; // page with no finished packet
    return ok((hi * 2 ** 32 + lo - preSkip) / rate);
  }
  return null;
}

// ---------- WebM: Info → Duration, or else the last cluster's time + its last block ----------
function vint(b: Bytes, p: number, keepMarker: boolean): { value: number; len: number; unknown: boolean } | null {
  const first = b[p];
  if (first === undefined || first === 0) return null;
  let len = 1;
  while (!(first & (0x80 >> (len - 1)))) len++;
  if (len > 8 || p + len > b.length) return null;
  let value = keepMarker ? first : first & (0xff >> len);
  let allOnes = value === (0xff >> len);
  for (let i = 1; i < len; i++) {
    value = value * 256 + b[p + i]!;
    if (b[p + i] !== 0xff) allOnes = false;
  }
  return { value, len, unknown: !keepMarker && allOnes };
}

function uintAt(b: Bytes, p: number, n: number) {
  let v = 0;
  for (let i = 0; i < n; i++) v = v * 256 + b[p + i]!;
  return v;
}

function find(b: Bytes, seq: number[], from: number, to: number, step: 1 | -1): number {
  for (let p = from; step > 0 ? p <= to : p >= to; p += step) {
    let hit = true;
    for (let i = 0; i < seq.length; i++)
      if (b[p + i] !== seq[i]) {
        hit = false;
        break;
      }
    if (hit) return p;
  }
  return -1;
}

const INFO = [0x15, 0x49, 0xa9, 0x66];
const CLUSTER = [0x1f, 0x43, 0xb6, 0x75];
/** A cluster holds at most ~32 s (16-bit block times), well under 1 MB of speech audio. */
const WEBM_TAIL = 1024 * 1024;

function webm(b: Bytes): number | null {
  let scale = 1_000_000; // nanoseconds per timecode unit
  const info = find(b, INFO, 0, Math.min(b.length - 4, 65_536), 1);
  if (info >= 0) {
    const size = vint(b, info + 4, false);
    if (size && !size.unknown) {
      const end = Math.min(b.length, info + 4 + size.len + size.value);
      let duration: number | null = null;
      for (let p = info + 4 + size.len; p < end; ) {
        const id = vint(b, p, true);
        const sz = id && vint(b, p + id.len, false);
        if (!id || !sz || sz.unknown) break;
        const data = p + id.len + sz.len;
        if (id.value === 0x2ad7b1) scale = uintAt(b, data, sz.value);
        if (id.value === 0x4489) {
          const view = new DataView(b.buffer, b.byteOffset + data, sz.value);
          duration = sz.value === 4 ? view.getFloat32(0) : sz.value === 8 ? view.getFloat64(0) : null;
        }
        p = data + sz.value;
      }
      if (duration !== null && duration > 0 && scale > 0) return ok((duration * scale) / 1e9);
    }
  }
  // Recorders that stream (browsers' MediaRecorder) write no Duration: read the last cluster.
  for (let c = find(b, CLUSTER, b.length - 4, Math.max(0, b.length - WEBM_TAIL), -1); c >= 0; c = find(b, CLUSTER, c - 1, Math.max(0, b.length - WEBM_TAIL), -1)) {
    const t = lastClusterTime(b, c);
    if (t !== null) return ok((t * scale) / 1e9);
  }
  return null;
}

function lastClusterTime(b: Bytes, c: number): number | null {
  const size = vint(b, c + 4, false);
  if (!size) return null;
  const end = size.unknown ? b.length : Math.min(b.length, c + 4 + size.len + size.value);
  let base: number | null = null;
  let maxRel = 0;
  const block = (p: number) => {
    const track = vint(b, p, false);
    if (track && p + track.len + 2 <= b.length) {
      const rel = (u16be(b, p + track.len) << 16) >> 16; // signed 16-bit
      if (rel > maxRel) maxRel = rel;
    }
  };
  for (let p = c + 4 + size.len; p < end; ) {
    const id = vint(b, p, true);
    const sz = id && vint(b, p + id.len, false);
    if (!id || !sz || sz.unknown) break;
    const data = p + id.len + sz.len;
    if (id.value === 0xe7) base = uintAt(b, data, sz.value);
    else if (id.value === 0xa3) block(data);
    else if (id.value === 0xa0) {
      // BlockGroup: its Block (0xA1) carries the same header.
      for (let q = data; q < data + sz.value; ) {
        const cid = vint(b, q, true);
        const csz = cid && vint(b, q + cid.len, false);
        if (!cid || !csz || csz.unknown) break;
        if (cid.value === 0xa1) block(q + cid.len + csz.len);
        q += cid.len + csz.len + csz.value;
      }
    } else if (id.value === 0x1f43b675) break; // next cluster (unknown-size clusters run into it)
    p = data + sz.value;
  }
  return base === null ? null : base + maxRel;
}
