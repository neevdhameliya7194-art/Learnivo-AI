import { Platform, Share } from 'react-native';

/** Safe file name: letters, digits, dash, underscore and dot only. */
export function safeFileName(name: string, ext: string): string {
  const base = name.replace(/[^a-z0-9_.-]+/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'learnivo';
  return `${base}.${ext}`;
}

/**
 * Save text as a file the student controls.
 * Web: browser download. Native: write to the app cache and open the share sheet
 * (Files, Drive, email… chosen by the student). Nothing is uploaded by Learnivo.
 */
export async function exportTextFile(fileName: string, content: string, mimeType = 'text/plain'): Promise<void> {
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return;
  }
  const { File, Paths } = await import('expo-file-system');
  const Sharing = await import('expo-sharing');
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(content);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: fileName });
}

/**
 * Save binary data (for example a .pptx) the same way as exportTextFile.
 * With `share`, browsers that can share files (most phone browsers) open the system share sheet
 * instead of downloading; others download as usual.
 */
export async function exportBinaryFile(fileName: string, bytes: Uint8Array, mimeType: string, opts: { share?: boolean } = {}): Promise<void> {
  if (Platform.OS === 'web') {
    if (opts.share && touchBrowser() && typeof navigator.canShare === 'function' && typeof globalThis.File === 'function') {
      const file = new globalThis.File([bytes as BlobPart], fileName, { type: mimeType });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: fileName });
          return;
        } catch (e) {
          // The student closed the share sheet: nothing to do. Anything else falls back to a download.
          if (e instanceof Error && e.name === 'AbortError') return;
        }
      }
    }
    const blob = new Blob([bytes as BlobPart], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return;
  }
  const { File, Paths } = await import('expo-file-system');
  const Sharing = await import('expo-sharing');
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(bytes);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: fileName });
}

/**
 * Draws an SVG picture onto a canvas and returns PNG bytes (browsers only; phones share the SVG).
 * `scale` 2 gives a sharp picture on high-density screens and in documents. The SVG is loaded from
 * a blob URL, which the site's image policy allows; nothing leaves the device.
 */
export async function svgToPng(svg: string, scale = 2): Promise<Uint8Array> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') throw new Error('PNG pictures can be saved from the website; on a phone, save the .svg picture.');
  const w = Number(/<svg[^>]*\swidth="([\d.]+)"/.exec(svg)?.[1] ?? 0);
  const h = Number(/<svg[^>]*\sheight="([\d.]+)"/.exec(svg)?.[1] ?? 0);
  if (!w || !h) throw new Error('This picture has no size, so it cannot be turned into a PNG.');
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('The picture could not be drawn.'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    // Browsers cap canvas size; very large maps are drawn at a lower scale instead of failing.
    const s = Math.min(scale, 8000 / Math.max(w, h));
    canvas.width = Math.round(w * s);
    canvas.height = Math.round(h * s);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser cannot draw pictures.');
    ctx.scale(s, s);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('The picture could not be saved as PNG.');
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Phone or tablet browser (touch screen): the share sheet is what people expect there; computers download or copy. */
function touchBrowser(): boolean {
  return typeof navigator !== 'undefined' && typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
}

/**
 * Share plain text (a note, an outline) through the system share sheet, for example straight into a
 * chat message. Browsers without a share sheet copy it instead. Returns what happened.
 */
export async function shareText(title: string, text: string): Promise<'shared' | 'copied' | 'cancelled'> {
  if (Platform.OS === 'web') {
    if (touchBrowser() && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text });
        return 'shared';
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return 'cancelled';
      }
    }
    await navigator.clipboard.writeText(text);
    return 'copied';
  }
  const r = await Share.share({ title, message: text }, { dialogTitle: title });
  return r.action === Share.dismissedAction ? 'cancelled' : 'shared';
}
