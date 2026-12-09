/**
 * Voice: recording (only while the student presses record), speech to text through the Learnivo
 * API (Groq Whisper; audio is not kept), and reading answers aloud with the device's own voice.
 */
import type { AudioQuality, IOSOutputFormat, RecordingOptions } from 'expo-audio';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { AUDIO_LIMITS, slideText, type AudioPurpose, type TranscribeResponse } from '@learnivo/shared';
import { uuid } from '@/utils/ids';
import { ApiError, postBytes } from './api';

/** Mono AAC at 32 kbps (about 240 KB a minute): plenty for speech, and a long lecture fits the 24 MB limit. */
export const SPEECH_RECORDING: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 16_000,
  numberOfChannels: 1,
  bitRate: 32_000,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  // Literal enum values (IOSOutputFormat.MPEG4AAC, AudioQuality.MEDIUM) so this file loads without the native module.
  ios: { outputFormat: 'aac ' as IOSOutputFormat, audioQuality: 64 as AudioQuality, linearPCMBitDepth: 16, linearPCMIsBigEndian: false, linearPCMIsFloat: false },
  web: { mimeType: 'audio/webm', bitsPerSecond: 32_000 },
};

export class SpeechError extends Error {}

/** Asks for the microphone at the moment the student taps record. */
export async function prepareMicrophone(): Promise<void> {
  const Audio = await import('expo-audio');
  const perm = await Audio.requestRecordingPermissionsAsync();
  if (!perm.granted) {
    throw new SpeechError(perm.canAskAgain ? 'Microphone permission is needed to record. You can type instead.' : 'Microphone access is turned off for Learnivo. Turn it on in your phone settings, or type instead.');
  }
  await Audio.setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
}

export async function releaseMicrophone(): Promise<void> {
  const Audio = await import('expo-audio');
  await Audio.setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
}

/** Reads a recording or a picked file into memory. */
export async function readAudio(uri: string): Promise<Uint8Array> {
  if (Platform.OS === 'web') return new Uint8Array(await (await fetch(uri)).arrayBuffer());
  const { File } = await import('expo-file-system');
  return new File(uri).bytes();
}

/** Deletes a native recording file once it has been turned into text. */
export async function discardRecording(uri: string | null | undefined): Promise<void> {
  if (!uri || Platform.OS === 'web') return;
  try {
    const { File } = await import('expo-file-system');
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // The OS clears the cache folder eventually; nothing private is uploaded or kept by Learnivo.
  }
}

/** Speech → text. Uses the separate daily audio allowance (not AI requests). */
export async function transcribeAudio(bytes: Uint8Array, purpose: AudioPurpose, signal?: AbortSignal): Promise<TranscribeResponse> {
  const max = purpose === 'voice' ? AUDIO_LIMITS.voiceBytes : AUDIO_LIMITS.lectureBytes;
  if (bytes.length > max) throw new SpeechError(purpose === 'voice' ? 'That recording is too long. Keep spoken questions under a minute.' : 'That recording is over 24 MB. Split it into shorter parts.');
  try {
    return await postBytes<TranscribeResponse>(`/api/ai/transcribe?purpose=${purpose}&requestId=${uuid()}&language=en`, bytes, 'application/octet-stream', signal, purpose === 'voice' ? 45_000 : 180_000);
  } catch (e) {
    if (e instanceof ApiError && e.code === 'network_error') throw new ApiError('Turning speech into text needs an internet connection. You can type instead.', e.code, e.status);
    throw e;
  }
}

// ---------- Reading aloud (device text-to-speech, nothing is sent anywhere) ----------

/** Text suitable for speaking: code blocks skipped, Markdown and math markers removed. */
export function spokenText(md: string): string {
  const noCode = md.replace(/```[\s\S]*?```/g, ' (code shown on screen) ');
  return slideText(noCode).slice(0, Math.max(500, (Speech.maxSpeechInputLength || 4000) - 50));
}

export const useSpeaking = create<{ id: string | null }>(() => ({ id: null }));

export function speak(id: string, md: string) {
  void Speech.stop();
  const done = () => {
    if (useSpeaking.getState().id === id) useSpeaking.setState({ id: null });
  };
  useSpeaking.setState({ id });
  // Long notes are read in sentence-sized pieces, queued one after another: Android's engine rejects
  // text over about 4,000 characters, and Chrome stops long single utterances early.
  const parts = speechChunks(spokenText(md));
  parts.forEach((part, i) => {
    const last = i === parts.length - 1;
    Speech.speak(part, { language: 'en-IN', rate: 1, onDone: last ? done : undefined, onStopped: done, onError: done });
  });
}

/** Splits text at sentence ends (or spaces, for very long sentences) into pieces of at most `max` characters. */
export function speechChunks(text: string, max = 1200): string[] {
  const out: string[] = [];
  let cur = '';
  const push = () => {
    if (cur.trim()) out.push(cur.trim());
    cur = '';
  };
  for (const sentence of text.split(/(?<=[.!?:;])\s+/)) {
    let rest = sentence;
    while (rest.length > max) {
      const cut = rest.lastIndexOf(' ', max) > max / 2 ? rest.lastIndexOf(' ', max) : max;
      push();
      out.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut);
    }
    if ((cur + ' ' + rest).length > max) push();
    cur = cur ? cur + ' ' + rest : rest;
  }
  push();
  return out;
}

export function stopSpeaking() {
  useSpeaking.setState({ id: null });
  void Speech.stop();
}
