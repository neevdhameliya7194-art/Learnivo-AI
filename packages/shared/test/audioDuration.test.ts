import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { audioDurationSec, sniffAudio } from '../src';

// 3-second clips cut from the lecture fixture with ffmpeg (ffprobe: 3.000–3.008 s each).
const dir = path.join(__dirname, 'fixtures', 'audio');
const read = (name: string) => new Uint8Array(fs.readFileSync(path.join(dir, name)));
const length = (name: string) => {
  const b = read(name);
  const format = sniffAudio(b.subarray(0, 16));
  expect(format).not.toBeNull();
  return audioDurationSec(b, format!);
};

describe('audioDurationSec', () => {
  it.each([
    ['clip.wav'],
    ['clip.flac'],
    ['clip.m4a'],
    ['clip.mp3'],
    ['clip-vbr.mp3'],
    ['clip.ogg'],
    ['clip-vorbis.ogg'],
    ['clip.webm'],
    // Streamed WebM (what browsers record): no Duration header, so the last cluster is read.
    ['clip-live.webm'],
  ])('reads about 3 s from %s', (name) => {
    const s = length(name);
    expect(s).not.toBeNull();
    expect(s!).toBeGreaterThan(2.8);
    expect(s!).toBeLessThan(3.2);
  });

  it('reads a real 6 s Chrome MediaRecorder file (no Duration header, unknown-size clusters)', () => {
    const s = length('chrome-recorder.webm')!;
    expect(s).toBeGreaterThan(5.5);
    expect(s).toBeLessThan(6.5);
  });

  it('reads the full 24 s lecture fixture', () => {
    const b = new Uint8Array(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'tests', 'e2e', 'fixtures', 'lecture-deadlocks.wav')));
    const s = audioDurationSec(b, 'wav')!;
    expect(s).toBeGreaterThan(20);
    expect(s).toBeLessThan(30);
  });

  it('a WAV that claims more data than was sent is measured by what was sent', () => {
    const b = read('clip.wav');
    const copy = b.slice();
    const data = copy.findIndex((_, i) => String.fromCharCode(...copy.subarray(i, i + 4)) === 'data');
    new DataView(copy.buffer).setUint32(data + 4, 0xffffffff, true);
    const s = audioDurationSec(copy, 'wav')!;
    expect(s).toBeGreaterThan(2.8);
    expect(s).toBeLessThan(3.2);
  });

  it('a long recording reports its real length (repeated MP3 frames)', () => {
    const one = read('clip.mp3');
    const many = new Uint8Array(one.length * 20);
    for (let i = 0; i < 20; i++) many.set(one, i * one.length);
    const s = audioDurationSec(many, 'mp3')!;
    expect(s).toBeGreaterThan(55);
    expect(s).toBeLessThan(65);
  });

  it('returns null instead of guessing for truncated or junk input', () => {
    expect(audioDurationSec(read('clip.m4a').subarray(0, 40), 'm4a')).toBeNull();
    expect(audioDurationSec(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]), 'wav')).toBeNull();
    expect(audioDurationSec(new Uint8Array(4096), 'mp3')).toBeNull();
    expect(audioDurationSec(new Uint8Array([0x4f, 0x67, 0x67, 0x53]), 'ogg')).toBeNull();
    expect(audioDurationSec(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x80]), 'webm')).toBeNull();
    expect(audioDurationSec(new Uint8Array(30), 'flac')).toBeNull();
  });

  it('stays fast on a 24 MB file', () => {
    const big = new Uint8Array(24 * 1024 * 1024);
    big.set(read('clip.mp3'));
    const t = Date.now();
    audioDurationSec(big, 'mp3');
    audioDurationSec(big, 'webm');
    expect(Date.now() - t).toBeLessThan(500);
  });
});
