/**
 * Scan pages into a document: photos of printed or handwritten pages are shrunk on the device
 * (as for doubts), sent one at a time to the Learnivo API, which forwards each only to an AI
 * provider approved for private material, and the text that comes back becomes a normal
 * document with page numbers. Photos are kept in memory only and never saved.
 */
import { type AiPageText, cleanPageText, PAGE_SCAN_LIMITS, type PageScanRequest, type ScannedPage, scannedDocumentPages } from '@learnivo/shared';
import { uuid } from '@/utils/ids';
import type { DocumentRec } from '@/types/models';
import { ApiError, postJson } from './api';
import { DoubtError, pickPhoto, preparePhoto, type PreparedImage } from './doubt';
import { ImportError, saveScannedDocument } from './documents';

export interface PagePhoto {
  key: string;
  /** Local address of the original, for the thumbnail only. */
  uri: string;
  image: PreparedImage;
}

/** Takes one photo with the camera, or picks several from the gallery, and shrinks each. */
export async function pickPagePhotos(source: 'camera' | 'library', room: number): Promise<PagePhoto[]> {
  if (room <= 0) throw new ImportError(`A scanned document can have up to ${PAGE_SCAN_LIMITS.maxPages} pages. Save this one and start another for the rest.`);
  let picked: { uri: string; width: number; height: number }[];
  if (source === 'camera') {
    const one = await pickPhoto('camera');
    picked = one ? [one] : [];
  } else {
    const ImagePicker = await import('expo-image-picker');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, exif: false, allowsMultipleSelection: true, selectionLimit: room, orderedSelection: true });
    picked = res.canceled ? [] : (res.assets ?? []).map((a) => ({ uri: a.uri, width: a.width, height: a.height }));
  }
  const out: PagePhoto[] = [];
  for (const p of picked.slice(0, room)) out.push({ key: uuid(), uri: p.uri, image: await preparePhoto(p) });
  return out;
}

/** Reads one page. An unreadable photo comes back as status 'unreadable'; a failed request throws. */
export async function readPage(photo: PagePhoto, page: number, signal?: AbortSignal): Promise<ScannedPage> {
  const req: PageScanRequest = { requestId: uuid(), image: photo.image.dataUrl, page };
  let data: AiPageText;
  try {
    ({ data } = await postJson<{ data: AiPageText }>('/api/ai/page-scan', req, signal, 120_000));
  } catch (e) {
    if (e instanceof ApiError && e.code === 'network_error') throw new ApiError('Reading pages needs an internet connection. Photos you added are kept until you leave this screen.', e.code, e.status);
    if (e instanceof ApiError && e.code === 'no_private_provider') throw new ApiError('No AI service approved for private photos is set up on this server, so the photos were not sent.', e.code, e.status);
    throw e;
  }
  const text = data.legible ? cleanPageText(data.text) : '';
  if (!text) return { page, status: 'unreadable', text: '', unclear: data.unclear ?? [], handwritten: false, reason: data.unclear?.[0] || 'The text in this photo could not be read.' };
  return { page, status: 'read', text, unclear: data.unclear ?? [], handwritten: !!data.handwritten };
}

/** Saves the pages as a document labelled as read by AI from photos. */
export function saveScan(title: string, pages: ScannedPage[], subjectId?: string | null): DocumentRec {
  return saveScannedDocument(title.trim().slice(0, PAGE_SCAN_LIMITS.titleChars) || 'Scanned pages', scannedDocumentPages(pages), subjectId);
}

export { DoubtError };

/** Most waits for a busy free AI service before a page is given up (the vision model allows only a few pages a minute). */
export const BUSY_RETRIES = 4;

function pause(seconds: number, signal: AbortSignal | undefined, onTick: (left: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new ApiError('Stopped', 'cancelled', 0));
    let left = seconds;
    onTick(left);
    const t = setInterval(() => {
      left -= 1;
      onTick(Math.max(0, left));
      if (left <= 0) {
        clearInterval(t);
        resolve();
      }
    }, 1000);
    signal?.addEventListener(
      'abort',
      () => {
        clearInterval(t);
        reject(new ApiError('Stopped', 'cancelled', 0));
      },
      { once: true },
    );
  });
}

/**
 * Reads a page, and when the free AI service says it is busy (its per-minute limit), waits as
 * long as it asks (at most a minute) and tries again, up to BUSY_RETRIES times. `onWait` gets the
 * seconds left, then null when the wait is over. The daily allowance being used up is not waited out.
 */
export async function readPagePatiently(photo: PagePhoto, page: number, signal: AbortSignal | undefined, onWait: (secondsLeft: number | null) => void): Promise<ScannedPage> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await readPage(photo, page, signal);
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'providers_busy' && attempt < BUSY_RETRIES)) throw e;
      await pause(Math.min(60, Math.max(5, e.retryAfterSeconds ?? 30)), signal, onWait);
      onWait(null);
    }
  }
}
