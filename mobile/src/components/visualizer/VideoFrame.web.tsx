import type { VisualVideo } from '@learnivo/shared';

/** Website: the freely licensed file plays right here (nothing downloads until Play). */
export function VideoFrame({ v }: { v: VisualVideo }) {
  return (
    <video
      src={v.fileUrl}
      poster={v.thumbnail ?? undefined}
      controls
      preload="none"
      playsInline
      aria-label={`Video: ${v.title}`}
      style={{ width: '100%', aspectRatio: '16 / 9', borderRadius: 14, background: '#000', display: 'block' }}
    />
  );
}
